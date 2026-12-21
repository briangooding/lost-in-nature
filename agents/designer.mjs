// Agent 3 — Designer: turns scan findings + competitor ideas into sketched proposals.
import fs from 'node:fs';
import path from 'node:path';
import { config, ask, parseJson, hasLLM, runDir, writeJson, readJson, directives, log } from './lib.mjs';

const render = (site, proposals) => `# Proposed changes — ${site.name}\n\n` + proposals.map((p, i) => `## ${i + 1}. ${p.title}\n\n` +
  `**Impact:** ${p.impact} · **Effort:** ${p.effort}\n\n${p.why}\n\n` +
  (p.sketch ? `**Sketch**\n\n\`\`\`\n${p.sketch}\n\`\`\`\n\n` : '') +
  `**Changes**\n\n${(p.changes || []).map((c) => `- ${c}`).join('\n')}\n\n` +
  (p.files?.length ? `Files: ${p.files.map((f) => `\`${f}\``).join(', ')}\n` : '')).join('\n---\n\n');

export async function runDesigner() {
  const dir = runDir();
  const scan = readJson(path.join(dir, 'scan.json'), []);
  const comps = readJson(path.join(dir, 'competitors.json'), []);
  const dirv = directives();
  const out = [];
  if (!hasLLM()) { log('designer', 'no ANTHROPIC_API_KEY — skipped'); writeJson(path.join(dir, 'proposals.json'), out); return out; }
  for (const site of config().sites) {
    const s = scan.find((x) => x.site === site.id);
    if (!s) continue;
    const c = comps.find((x) => x.site === site.id);
    log('designer', `sketching changes for ${site.name}`);
    const system = 'You are a product designer who writes concrete, small, buildable proposals. Reply with JSON only.';
    const prompt = `Propose the 3–5 highest-value improvements for this site.
Site: ${site.name} (${site.url}) — ${site.purpose}. Audience: ${site.audience}.
${dirv.designerFocus?.[site.id] ? `Manager focus: ${dirv.designerFocus[site.id]}\n` : ''}
Scanner findings: ${JSON.stringify(s.findings.map(({ id, severity, title, detail }) => ({ id, severity, title, detail: String(detail).slice(0, 200) })))}
Competitor insights: ${JSON.stringify(c ? { peers: (c.peers || []).map((p) => ({ name: p.name, theyDoBetter: p.theyDoBetter, ideas: p.ideasToBorrow })) } : 'none')}

Each proposal: {"id":"kebab-slug","title":"","why":"1-2 sentences","impact":"high|medium|low","effort":"s|m|l","sketch":"ASCII wireframe of the changed screen/area, max 18 lines x 50 cols","changes":["specific steps"],"files":["likely files"],"addresses":["finding ids or peer names"]}
Return {"proposals":[...]}. The static app has no backend; keep proposals compatible with that.`;
    try {
      const proposals = parseJson(await ask({ system, prompt, maxTokens: 5000 }), { proposals: [] }).proposals || [];
      out.push({ site: site.id, proposals });
      if (proposals.length) fs.writeFileSync(path.join(dir, `${site.id}-proposals.md`), render(site, proposals));
      log('designer', `${site.name}: ${proposals.length} proposal(s)`);
    } catch (e) { log('designer', `failed for ${site.name}: ${e.message}`); }
  }
  writeJson(path.join(dir, 'proposals.json'), out);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) runDesigner();
