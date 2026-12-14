---
name: push-own-branch
description: Safe worktree workflow for syncing with origin/main, running all checks, committing, pushing strictly to your own agent branch (agy-work), and opening or updating a PR via --body-file without PowerShell Markdown corruption.
---

# Push to Own Branch & Open PR (Worktree Safe)

Use this checklist whenever committing, pushing, or opening a pull request from `../fc-agy` on `agy-work`.

## Hard Guardrails

1. **Worktree check:** Always work inside `../fc-agy`, never inside the main integration folder `fort-conquer-game`.
2. **Branch check:** `git branch --show-current` MUST be `agy-work` — never `main`, never `cc-work`, `codex-work`, or `oc-work`.
3. **Protected `main`:** Never push directly to `main`; every change lands via a pull request (`gh pr create --base main --head agy-work`).
4. **No destructive git commands:** Never force-push (`--force` / `-f`), never rewrite pushed history, never use `--no-verify`, and never commit `node_modules/`, `dist/`, `.env`, or secrets.
5. **Ownership check:** Confirm `git status -sb` only contains AGY-owned paths (`src/rendering/`, `src/audio/`, `public/assets/monsters/`, `docs/agy/`, `skills/agy/`) or explicitly claimed `[OPEN]` handoff folders.
6. **PowerShell PR bodies:** Always write PR Markdown to a file and pass `--body-file <path>`. Never pass Markdown inline in PowerShell where backticks corrupt text.

## Step-by-Step Workflow

### 1. Verify Worktree, Branch, and Sync With `origin/main`

```powershell
Set-Location D:\Personal\my-project\RithHub\fc-agy
git branch --show-current       # must print: agy-work
git status -sb
git fetch origin
git merge origin/main           # resolve any conflicts locally on agy-work
```

### 2. Run Definition-of-Done Verification Gates

All checks must exit with code `0` before committing:

```powershell
npm run typecheck
npm run check:sim
npm run check:data
npm run check:profile
npm run build
```

### 3. Stage Explicitly, Commit, and Push Only to `agy-work`

- Stage specific paths (avoid blind `git add .` when untracked temp files could exist).
- Commit message: imperative summary under 72 characters, followed by a concise body explaining what changed and why.

```powershell
git add <owned-paths>
git commit -m "Task NN: imperative summary under 72 chars" -m "Short body explaining what changed and why."
git push origin agy-work
```

If `index.lock` briefly blocks `git add` (e.g., IDE background refresh), wait a moment and retry `git add` before committing — never delete `.git` files blindly while another git process is running.

### 4. Open or Update the Pull Request via `--body-file`

Write the PR description (`## Summary`, `## Notes for Other Agents`, `## Verification`) to a temporary Markdown file, then run:

```powershell
# New PR (when no open PR exists for agy-work -> main):
gh pr create --base main --head agy-work --title "Task NN: <what>" --body-file <path-to-body.md>

# Update an already-open PR for agy-work:
gh pr edit <pr-number> --title "Task NN: <what>" --body-file <path-to-body.md>
```

AGY (with CC) is one of the two agents allowed to open and merge PRs, including PRs for `codex-work` and `oc-work` once their task doc says *Ready for PR*. Merge only when CI is green, the branch is current with `origin/main`, and the Definition of Done holds: `gh pr merge <n> --merge`.
