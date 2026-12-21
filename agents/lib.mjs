// Shared helpers for the site agents: paths, fetching, the Claude API and JSON state.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const STATE = path.join(ROOT, 'state');
export const REPORTS = path.join(ROOT, 'reports');
export const today = () => new Date().toISOString().slice(0, 10);
export const runDir = () => ensure(path.join(REPORTS, today()));

export const config = () => {
  const c = readJson(path.join(ROOT, 'config.json'), {});
  // SITES_OVERRIDE lets tests or a one-off run point at other URLs without editing config.json.
  if (process.env.SITES_OVERRIDE) c.sites = JSON.parse(process.env.SITES_OVERRIDE);
  return c;
};

export function ensure(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }
export function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
export function writeJson(file, data) {
  ensure(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
export const log = (agent, msg) => console.log(`[${agent}] ${msg}`);

export async function fetchPage(url, { timeout = 15000, method = 'GET' } = {}) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      method, redirect: 'follow', signal: AbortSignal.timeout(timeout),
      headers: { 'user-agent': 'site-agents/1.0 (+self-audit)' },
    });
    const body = method === 'HEAD' ? '' : await res.text();
    return { ok: res.ok, status: res.status, ms: Date.now() - t0, body, headers: res.headers };
  } catch (e) {
    return { ok: false, status: 0, ms: Date.now() - t0, body: '', error: String(e.message || e) };
  }
}

export const hasLLM = () => !!process.env.ANTHROPIC_API_KEY;

// Call Claude. Returns the text of the reply. `search: true` lets it use web search.
export async function ask({ system, prompt, search = false, maxTokens = 4000 }) {
  if (!hasLLM()) throw new Error('ANTHROPIC_API_KEY not set');
  const body = {
    model: process.env.AGENT_MODEL || config().model || 'claude-sonnet-5-5',
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }],
  };
  if (search) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 6 }];
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
}

// Pull the first JSON object/array out of a model reply.
export function parseJson(text, fallback = null) {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, text];
  const s = m[1];
  const start = s.search(/[\[{]/);
  if (start < 0) return fallback;
  for (let end = s.length; end > start; end--) {
    const ch = s[end - 1];
    if (ch !== '}' && ch !== ']') continue;
    try { return JSON.parse(s.slice(start, end)); } catch { /* keep trimming */ }
  }
  return fallback;
}

export const SEVERITY = { high: 3, medium: 2, low: 1 };
export const EFFORT = { s: 1, m: 2, l: 3 };

// Manager directives: instructions the manager leaves for the other agents' next run.
export const directives = () => readJson(path.join(STATE, 'directives.json'), {});
