// Agent 2 — Competitor analyst: finds similar sites and compares them with ours.
// Needs ANTHROPIC_API_KEY (uses Claude's web search); skips cleanly without it.
import path from 'node:path';
import { config, ask, parseJson, hasLLM, runDir, writeJson, readJson, directives, log, STATE } from './lib.mjs';

export async function runCompetitor() {
  const dir = runDir();
  if (!hasLLM()) { log('competitor', 'no ANTHROPIC_API_KEY — skipped'); writeJson(path.join(dir, 'competitors.json'), []); return []; }
  const known = readJson(path.join(STATE, 'competitors.json'), {});
  const dirv = directives();
  const out = [];
  for (const site of config().sites) {
    log('competitor', `researching peers of ${site.name}`);
    const seen = known[site.id] || site.seedCompetitors || [];
    const system = 'You are a competitive-research analyst. Use web search to verify sites exist and to see what they offer. Reply with JSON only.';
    const prompt = `Find 3–5 real websites/apps similar to the one below and compare them to it.
Our site: ${site.name} — ${site.url}
Purpose: ${site.purpose}
Audience: ${site.audience}
Already tracked (re-check these and add NEW ones where you can): ${JSON.stringify(seen)}
${dirv.competitorFocus?.[site.id] ? `Manager asks you to focus on: ${dirv.competitorFocus[site.id]}\n` : ''}
Return {"peers":[{"name":"","url":"","summary":"one line","theyDoBetter":["..."],"weDoBetter":["..."],"ideasToBorrow":["concrete, specific feature/UX ideas"]}],"marketNotes":"2-3 sentences on trends"}.
Only include sites you actually found via search; do not invent URLs.`;
    try {
      // Retry: web search sometimes returns prose or runs out of tokens before the JSON appears.
      let r = { peers: [] };
      for (let attempt = 1; attempt <= 3 && !(r.peers || []).length; attempt++) {
        const reply = await ask({ system, search: true, maxTokens: 8000,
          prompt: attempt === 1 ? prompt : `${prompt}\n\nYour previous reply had no usable JSON. Search at most 3 times, then reply with ONLY the JSON object.` });
        r = parseJson(reply, { peers: [] }) || { peers: [] };
        if (!(r.peers || []).length) log('competitor', `${site.name}: attempt ${attempt} gave no peers (${reply.slice(0, 120).replace(/\s+/g, ' ')})`);
      }
      out.push({ site: site.id, ...r });
      known[site.id] = [...new Set([...seen, ...(r.peers || []).map((p) => p.url)])];
      log('competitor', `${site.name}: ${(r.peers || []).length} peer(s)`);
    } catch (e) { log('competitor', `failed for ${site.name}: ${e.message}`); }
  }
  writeJson(path.join(STATE, 'competitors.json'), known);
  writeJson(path.join(dir, 'competitors.json'), out);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) runCompetitor();
