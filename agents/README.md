# Site agents
Run four cooperating AI agents that scan your sites, study similar ones, sketch improvements and report to you

## Live
N/A: runs on a schedule in GitHub Actions (`.github/workflows/site-agents.yml`); results land in `agents/reports/LATEST.md` and as GitHub issues.

## What it does
| Agent | File | Job |
| --- | --- | --- |
| Scanner | `scanner.mjs` | Fetches each site and checks SEO, mobile, accessibility, speed and broken links; with an API key Claude also reviews UX and content |
| Competitor analyst | `competitor.mjs` | Uses Claude web search to find similar sites, compare them and collect ideas worth borrowing |
| Designer | `designer.mjs` | Turns findings and competitor ideas into proposals with an ASCII sketch, steps and likely files |
| Manager | `manager.mjs` | Reads everything, remembers past runs, picks the top actions, opens GitHub issues and leaves instructions for the other agents |

## How to use
1. Add your sites to `agents/config.json` (`id`, `url`, `pages`, `purpose`, `audience`). The quiet-water-finder URL there is a guess: fix it if it is wrong.
2. In the repo, go to **Settings → Secrets and variables → Actions** and add `ANTHROPIC_API_KEY`. Without it only the scanner runs. The reason: the other three agents need a model to reason and search.
3. Go to **Actions → Site agents → Run workflow** to try it, or wait for Monday 13:17 UTC.
4. Read the notification: a new `Site agents digest` issue (GitHub emails you) and `agents/reports/LATEST.md`.

## Run locally
```bash
node agents/run.mjs                       # scanner only
ANTHROPIC_API_KEY=sk-... node agents/run.mjs   # all four agents
```
Set `GITHUB_TOKEN` and `GITHUB_REPOSITORY=owner/repo` to let the manager open issues; otherwise it only writes files.

## How it's built
- Plain Node 22 ES modules, no dependencies, no build step.
- Agents hand work over through JSON in `agents/reports/<date>/`; the manager's memory is `agents/state/ledger.json` (every finding and proposal, when first and last seen, linked issue).
- **Autonomy loop:** the manager writes `agents/state/directives.json` (per-site focus for each agent), and the agents read it next run, so the team adjusts what it looks at without you. It only opens issues (capped by `maxNewIssuesPerRun`); it never edits site code.
- A finding that disappears is marked resolved; one surfaced 3+ runs is flagged as stuck.

## Deploy
Scheduled by GitHub Actions on `main`. The workflow commits reports and state back to `main` so memory persists between runs.
