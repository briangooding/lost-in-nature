# Working in this repository

## Branches: `main` is the one branch to run

`main` is the only long-lived branch and must always hold the latest work. The
owner runs the app from `main`; work left only on a side branch gets lost or
drifts out of date (this happened once: a session built on a stale branch and
had to merge eight commits of conflicts).

- **Start from current `main`.** At the start of every session run
  `git fetch origin main`. If you are working on another branch (for example a
  session branch you were assigned), bring it up to date first:
  `git merge --no-edit origin/main`. Never start work from a stale branch.
- **Keep `main` current.** After each change is committed and pushed, also
  update `main`: `git push origin HEAD:main`. The owner has given standing
  permission for this; no need to ask each time.
- **If that push is rejected** because `main` moved, merge `origin/main` into
  your branch, resolve conflicts, re-check the app, then push again.
  Never force-push `main` and never rewrite its history.
- **Don't leave extra branches behind.** Once a side branch is fully in `main`,
  delete it (`git push origin --delete <branch>`). If the session isn't allowed
  to delete branches, tell the owner which ones to delete on GitHub.

## README standard (all repos)

Every README in every repo uses these headings, in this order. A section that doesn't apply says `N/A`
(with a short reason if useful); never delete a heading. Use "Live" (not "Open") for any label that
links to a published page.

```
# <Name>
<One sentence: what it is and who it's for.>
## Live            <- the published URL, or "N/A: <why>"
## What it does    <- short bullets; for multi-project repos a table: Project | What it is | Live | Folder
## How to use
## Run locally     <- exact command, or "N/A"
## How it's built
## Deploy          <- e.g. GitHub Pages from `main`, or the Actions build
```

Every app folder gets its own README in this format. Put this same rule in each repo's `CLAUDE.md`.
