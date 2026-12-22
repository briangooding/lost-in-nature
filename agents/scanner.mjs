// Agent 1 — Scanner: audits each site and reports findings.
// Deterministic checks always run; Claude adds a UX/content review when a key is set.
import path from 'node:path';
import { config, fetchPage, ask, parseJson, hasLLM, runDir, writeJson, directives, log, slug } from './lib.mjs';

const attr = (tag, name) => (tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i')) || [])[1];
const all = (html, re) => [...html.matchAll(re)].map((m) => m[0]);

function auditPage(url, res) {
  const f = [];
  const add = (id, severity, area, title, detail) => f.push({ id, severity, area, title, detail, page: url });
  const html = res.body;
  if (!res.ok) { add('page-unreachable', 'high', 'availability', `Page returned ${res.status || 'no response'}`, res.error || ''); return f; }
  if (res.ms > 3000) add('slow-response', 'medium', 'performance', `Slow first response (${res.ms} ms)`, 'Server took over 3 s to deliver the HTML.');
  if (html.length > 400000) add('heavy-html', 'medium', 'performance', `HTML is ${(html.length / 1024).toFixed(0)} KB`, 'Move inline script/style into cached files.');

  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim();
  if (!title) add('no-title', 'high', 'seo', 'Missing <title>', '');
  else if (title.length < 15 || title.length > 65) add('title-length', 'low', 'seo', `Title is ${title.length} characters`, `"${title}" — aim for 15–65.`);

  const metas = all(html, /<meta\b[^>]*>/gi);
  const meta = (n) => metas.find((m) => new RegExp(`(name|property)\\s*=\\s*["']${n}["']`, 'i').test(m));
  const desc = meta('description');
  if (!desc) add('no-meta-description', 'medium', 'seo', 'Missing meta description', 'Search results and link previews will show arbitrary text.');
  else if ((attr(desc, 'content') || '').length < 50) add('short-meta-description', 'low', 'seo', 'Meta description is very short', '');
  if (!meta('viewport')) add('no-viewport', 'high', 'mobile', 'Missing viewport meta tag', 'Page will render zoomed-out on phones.');
  if (!meta('og:title') || !meta('og:image')) add('no-open-graph', 'low', 'seo', 'Incomplete Open Graph tags', 'Shared links will have no preview card.');
  if (!meta('theme-color')) add('no-theme-color', 'low', 'mobile', 'No theme-color meta tag', '');
  if (!/<html[^>]*\blang=/i.test(html)) add('no-lang', 'medium', 'accessibility', '<html> has no lang attribute', 'Screen readers guess the language.');
  if (!/<link[^>]*rel=["']canonical["']/i.test(html)) add('no-canonical', 'low', 'seo', 'No canonical link', '');
  if (!/<link[^>]*rel=["']manifest["']/i.test(html)) add('no-manifest', 'low', 'pwa', 'No web app manifest linked', 'Not installable to a home screen.');

  const h1 = all(html, /<h1\b/gi).length;
  if (h1 !== 1) add('h1-count', 'low', 'accessibility', `Page has ${h1} <h1> elements`, 'Use exactly one top-level heading.');

  const imgs = all(html, /<img\b[^>]*>/gi);
  const noAlt = imgs.filter((t) => attr(t, 'alt') === undefined).length;
  if (noAlt) add('img-no-alt', 'medium', 'accessibility', `${noAlt} image(s) without alt text`, '');

  const inputs = all(html, /<(input|select|textarea)\b[^>]*>/gi).filter((t) => !/type=["'](hidden|submit|button|checkbox|radio)["']/i.test(t));
  const unlabeled = inputs.filter((t) => {
    const id = attr(t, 'id');
    return !attr(t, 'aria-label') && !attr(t, 'aria-labelledby') && !attr(t, 'placeholder') && !(id && new RegExp(`for=["']${id}["']`).test(html));
  }).length;
  if (unlabeled) add('input-no-label', 'medium', 'accessibility', `${unlabeled} form field(s) with no label`, 'Add <label for> or aria-label.');

  const emptyBtn = all(html, /<button\b[^>]*>\s*<\/button>/gi).filter((t) => !attr(t, 'aria-label')).length;
  if (emptyBtn) add('button-no-name', 'medium', 'accessibility', `${emptyBtn} button(s) with no accessible name`, '');

  const extScripts = all(html, /<script\b[^>]*\bsrc=["']https?:\/\/[^"']+/gi).length;
  if (extScripts > 4) add('many-external-scripts', 'low', 'performance', `${extScripts} third-party scripts`, 'Each is a speed, privacy and offline risk.');
  if (/http:\/\/(?!localhost|127\.)/i.test(all(html, /(src|href)=["']http:\/\/[^"']+/gi).join(' '))) add('mixed-content', 'high', 'security', 'Insecure http:// resource references', '');
  return f;
}

async function checkLinks(base, html) {
  const hrefs = [...new Set(all(html, /<(?:a|link|script|img)\b[^>]*(?:href|src)=["'][^"'#]+/gi)
    .map((t) => t.match(/(?:href|src)=["']([^"']+)/i)[1])
    // Skip non-web schemes and unrendered template placeholders such as ${url}, {{url}} or %7B...%7D.
    .filter((h) => !/^(mailto:|tel:|javascript:|data:)/i.test(h) && !/\$\{|\{\{|%7B|%24%7B/i.test(h)))].slice(0, 30);
  const broken = [];
  await Promise.all(hrefs.map(async (h) => {
    let u; try { u = new URL(h, base).href; } catch { return; }
    let r = await fetchPage(u, { method: 'HEAD', timeout: 10000 });
    if (r.status === 405 || r.status === 403 || r.status === 400) r = await fetchPage(u, { timeout: 10000 });
    // 401/403/429/999 mean the host refuses automated checks, not that the link is dead.
    const blocked = [401, 403, 429, 999].includes(r.status);
    if (!r.ok && !blocked) broken.push(`${u} → ${r.status || r.error}`);
  }));
  return broken;
}

async function llmReview(site, pages, extra) {
  const system = 'You are a sharp web product reviewer. Reply with JSON only.';
  const prompt = `Review this site for improvements to usability, content clarity, conversion/engagement, trust and mobile experience. Do NOT repeat mechanical issues already listed.
Site: ${site.name} (${site.url})
Purpose: ${site.purpose}
Audience: ${site.audience}
${extra ? `Manager focus for this run: ${extra}\n` : ''}Already-found mechanical issues: ${JSON.stringify(pages.flatMap((p) => p.findings.map((x) => x.id)))}
HTML excerpt (first page):
${pages[0].excerpt}

Return {"findings":[{"id":"kebab-slug","severity":"high|medium|low","area":"ux|content|trust|mobile|performance|accessibility","title":"...","detail":"what is wrong and why it matters"}]} with at most 8 findings, most valuable first.`;
  return parseJson(await ask({ system, prompt }), { findings: [] }).findings || [];
}

export async function runScanner() {
  const cfg = config();
  const dir = runDir();
  const dir_ = directives();
  const results = [];
  for (const site of cfg.sites) {
    log('scanner', `scanning ${site.name}`);
    const pages = [];
    for (const url of site.pages || [site.url]) {
      const res = await fetchPage(url);
      const findings = auditPage(url, res);
      if (res.ok) {
        const broken = await checkLinks(url, res.body);
        if (broken.length) findings.push({ id: 'broken-links', severity: 'high', area: 'availability', title: `${broken.length} broken link(s)/resource(s)`, detail: broken.join('\n'), page: url });
      }
      pages.push({ url, status: res.status, ms: res.ms, bytes: res.body.length, findings, excerpt: res.body.slice(0, 9000) });
    }
    let llmFindings = [];
    if (hasLLM() && pages[0].status) {
      try { llmFindings = (await llmReview(site, pages, dir_.scannerFocus?.[site.id])).map((x) => ({ ...x, id: `ux-${slug(x.id)}`, page: site.url, source: 'llm' })); }
      catch (e) { log('scanner', `LLM review skipped: ${e.message}`); }
    }
    const findings = [...pages.flatMap((p) => p.findings), ...llmFindings];
    results.push({ site: site.id, name: site.name, url: site.url, scannedAt: new Date().toISOString(),
      pages: pages.map(({ url, status, ms, bytes }) => ({ url, status, ms, bytes })), findings });
    log('scanner', `${site.name}: ${findings.length} finding(s)`);
  }
  writeJson(path.join(dir, 'scan.json'), results);
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) runScanner();
