// Agent 4 — Manager: reads every agent's output, remembers what it has told you before,
// decides what matters, notifies you (GitHub digest issue + issues for top actions),
// and leaves directives that steer the other agents on their next run.
import fs from 'node:fs';
import path from 'node:path';
import { config, ask, parseJson, hasLLM, runDir, writeJson, readJson, log, today, STATE, REPORTS, SEVERITY, EFFORT } from './lib.mjs';

const gh = async (method, url, body) => {
  const res = await fetch(`https://api.github.com/${url}`, {
    method, headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'x-github-api-version': '2022-11-28' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && res.status !== 422) throw new Error(`GitHub ${method} ${url} → ${res.status}`);
  return res.status === 204 ? null : res.json();
};

function collect(dir) {
  const scan = readJson(path.join(dir, 'scan.json'), []);
  const props = readJson(path.join(dir, 'proposals.json'), []);
  const comps = readJson(path.join(dir, 'competitors.json'), []);
  const items = [];
  for (const s of scan) for (const f of s.findings)
    items.push({ key: `${s.site}:${f.id}`, kind: 'finding', site: s.site, title: f.title, detail: f.detail, severity: f.severity, score: SEVERITY[f.severity] * 3 });
  for (const p of props) for (const x of p.proposals)
    items.push({ key: `${p.site}:proposal:${x.id}`, kind: 'proposal', site: p.site, title: x.title, detail: x.why, severity: x.impact, effort: x.effort,
      score: (SEVERITY[x.impact] || 1) * 3 / (EFFORT[x.effort] || 2) + 2 });
  return { scan, props, comps, items };
}

function updateLedger(ledger, items) {
  const seen = new Set(items.map((i) => i.key));
  const isNew = [], recurring = [], resolved = [];
  for (const it of items) {
    const e = ledger[it.key];
    if (!e) { ledger[it.key] = { ...it, firstSeen: today(), lastSeen: today(), runs: 1, status: 'open' }; isNew.push(it); }
    else { Object.assign(e, { ...it, lastSeen: today(), runs: e.runs + 1, status: e.status === 'resolved' ? 'open' : e.status }); recurring.push(e); }
  }
  for (const [k, e] of Object.entries(ledger))
    if (e.kind === 'finding' && e.status !== 'resolved' && !seen.has(k)) { e.status = 'resolved'; e.resolvedOn = today(); resolved.push(e); }
  return { isNew, recurring, resolved };
}

const line = (i) => `- **${i.title}** _(${i.site}, ${i.severity}${i.runs > 1 ? `, seen ${i.runs} runs` : ''})_${i.detail ? ` — ${String(i.detail).split('\n')[0].slice(0, 160)}` : ''}`;

async function judge(ctx) {
  const system = 'You are the manager of a small team of website-improvement agents (scanner, competitor analyst, designer). You report to the site owner. Be brief, decisive, honest. Reply with JSON only.';
  const prompt = `Run ${today()}. Owner's sites: ${ctx.sites.map((s) => s.name).join(', ')}.
New items: ${JSON.stringify(ctx.isNew.map((i) => [i.key, i.severity, i.title]))}
Recurring (runs seen): ${JSON.stringify(ctx.recurring.filter((i) => i.runs > 1).map((i) => [i.key, i.runs, i.title]))}
Resolved since last run: ${JSON.stringify(ctx.resolved.map((i) => i.title))}
Competitor notes: ${JSON.stringify(ctx.comps.map((c) => ({ site: c.site, notes: c.marketNotes })))}

Return {"summary":"3-5 sentence plain-language activity summary of what each agent did and found","topActions":[{"key":"item key","why":"one sentence"}] (max 3, the best things for the owner to do first),"directives":{"scannerFocus":{"<siteId>":"what to look at harder next run"},"competitorFocus":{"<siteId>":"..."},"designerFocus":{"<siteId>":"..."}},"note":"anything the owner should decide or that the agents are stuck on, or empty"}`;
  return parseJson(await ask({ system, prompt }), null);
}

export async function runManager() {
  const cfg = config(), mcfg = cfg.manager || {};
  const dir = runDir();
  const { items, comps, props, scan } = collect(dir);
  const ledger = readJson(path.join(STATE, 'ledger.json'), {});
  const delta = updateLedger(ledger, items);

  let verdict = null;
  if (hasLLM()) { try { verdict = await judge({ sites: cfg.sites, comps, ...delta }); } catch (e) { log('manager', `judgement skipped: ${e.message}`); } }

  // Top actions: the LLM's picks if valid, otherwise highest score among open, un-issued items.
  const open = Object.values(ledger).filter((e) => e.status === 'open');
  let top = (verdict?.topActions || []).map((a) => ledger[a.key] && { ...ledger[a.key], key: a.key, why: a.why }).filter(Boolean);
  if (!top.length) top = [...open].sort((a, b) => b.score - a.score || b.runs - a.runs).slice(0, 3);

  const agentsRan = { scanner: scan.length > 0, competitor: comps.length > 0, designer: props.length > 0 };
  const md = [
    `# Site agents digest — ${today()}`, '',
    verdict?.summary || `Scanner covered ${scan.length} site(s) and found ${items.filter((i) => i.kind === 'finding').length} issue(s). ` +
      (agentsRan.competitor ? '' : 'Competitor and designer agents were skipped (no ANTHROPIC_API_KEY). ') +
      `${delta.isNew.length} new, ${delta.resolved.length} resolved since last run.`, '',
    '## Do these first', ...(top.length ? top.map((t) => `${line(t)}${t.why ? `\n  - ${t.why}` : ''}`) : ['- Nothing urgent.']), '',
    `## New (${delta.isNew.length})`, ...(delta.isNew.map(line).slice(0, 25) || []), '',
    `## Resolved (${delta.resolved.length})`, ...delta.resolved.map((i) => `- ✅ ${i.title} (${i.site})`), '',
    `## Stuck — surfaced 3+ runs`, ...(open.filter((i) => i.runs >= 3).map(line)), '',
    ...(verdict?.note ? ['## Needs your decision', verdict.note, ''] : []),
    ...comps.flatMap((c) => c.peers?.length ? [`## Peers of ${c.site}`, ...c.peers.map((p) => `- [${p.name}](${p.url}) — ${p.summary}`), ''] : []),
    '_Full detail: `agents/reports/' + today() + '/`_',
  ].join('\n');

  fs.writeFileSync(path.join(dir, 'DIGEST.md'), md);
  fs.writeFileSync(path.join(REPORTS, 'LATEST.md'), md);
  if (verdict?.directives) writeJson(path.join(STATE, 'directives.json'), verdict.directives);

  // Notify: one digest issue per run, plus issues for the top new actions (autonomous, capped).
  const repo = process.env.GITHUB_REPOSITORY;
  if (mcfg.autoIssues && process.env.GITHUB_TOKEN && repo) {
    const label = mcfg.issueLabel || 'site-agents';
    await gh('POST', `repos/${repo}/labels`, { name: label, color: '0e8a16' }).catch(() => {});
    const d = await gh('POST', `repos/${repo}/issues`, { title: `${mcfg.digestIssueTitlePrefix || 'Site agents digest'} — ${today()}`, body: md, labels: [label, 'digest'] });
    log('manager', `digest issue #${d.number}`);
    let n = 0;
    for (const t of top) {
      if (n >= (mcfg.maxNewIssuesPerRun ?? 3) || ledger[t.key].issue || t.kind !== 'proposal' && t.severity !== 'high') continue;
      const i = await gh('POST', `repos/${repo}/issues`, { title: t.title, labels: [label], body: `${t.detail || ''}\n\n${t.why ? `**Why now:** ${t.why}\n\n` : ''}Site: \`${t.site}\` · key: \`${t.key}\`\n\nSee \`agents/reports/${today()}/\` for the sketch and steps.` });
      ledger[t.key].issue = i.number; n++;
      log('manager', `issue #${i.number}: ${t.title}`);
    }
  } else log('manager', 'issue creation skipped (no GITHUB_TOKEN/GITHUB_REPOSITORY or autoIssues off) — digest is in agents/reports/LATEST.md');

  writeJson(path.join(STATE, 'ledger.json'), ledger);
  console.log('\n' + md);
  return md;
}

if (import.meta.url === `file://${process.argv[1]}`) runManager();
