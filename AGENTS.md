# Agent Rules — Fort Conquer Rebuild

Four AI agents build this game in parallel. These rules keep them from colliding. **Read this file at the start of every session.** Details live in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); task specs in `docs/<agent>/`.

## 1. Who Owns What

| Agent | Worktree      | Branch       | Owns (may edit)                                     |
| ----- | ------------- | ------------ | --------------------------------------------------- |
| CC    | `../fc-cc`    | `cc-work`    | `src/core/`, `src/main.ts`, root config, `docs/`, `tasks/`, `AGENTS.md` |
| Codex | `../fc-codex` | `codex-work` | `src/data/`, `scripts/` (except `sim-check.ts`), `docs/codex/`, `skills/codex/` |
| OC    | *(retired)*   | *(retired)*  | `src/ui/`, `docs/oc/` — **OC is retired (2026-12-14).** Tasks 05 and 06 are `[DONE]`; `src/ui/` is maintained by CC and AGY. If OC returns, recreate `oc-work` and `../fc-oc` from `main`. |
| AGY   | `../fc-agy`   | `agy-work`   | `src/rendering/`, `src/audio/`, `public/assets/monsters/`, `public/assets/backgrounds/`, `docs/agy/`, `skills/agy/` |

- **Work only inside your own worktree folder.** The main repo folder (`fort-conquer-game`, checked out on `main`) is for integration only: never create, edit or commit files there.
- **Only edit what you own**, plus the folders of an `[OPEN]` task you have picked up under §4. Reading anything is fine.
- **AGY may replace the boot scene in `src/main.ts`** for Task 07. Everything else in `src/main.ts` and the root config goes through CC.
- **Need a change in someone else's area?** Write it in their task doc's *Requests* section (or `docs/cc/contract-requests.md` for shared types) and tell the user. Don't make the change yourself.

## 2. Start of Every Session

```sh
pwd                             # must be your own ../fc-<you> folder
git branch --show-current       # must be your own branch, never main
git status                      # clean?
git fetch origin
git merge origin/main           # stay current with main
npm install                     # if package-lock.json changed
npm run typecheck
```

Then open your current task in `docs/<you>/` and check its *Depends on*.

## 3. Git Rules

1. **Push only to your own branch.** Never to `main`, never to another agent's branch.
2. **Only CC and AGY open and merge pull requests.**

   | Agent | Push own branch | Open / edit PRs | Merge PRs |
   | ----- | :-------------: | :-------------: | :-------: |
   | CC    | ✅ | ✅ | ✅ |
   | AGY   | ✅ | ✅ | ✅ |
   | Codex | ✅ | ❌ | ❌ |
   | OC    | ✅ | ❌ | ❌ |

   - **Codex and OC** push finished work to their own branch, set the task to `[REVIEW]`, and add a *Ready for PR* note in the task doc (branch, commit, checks run). They never run `gh pr create`, `gh pr edit`, `gh pr merge` or any other merge into `main`.
   - **CC or AGY** then reviews that branch and opens the PR for it: `gh pr create --base main --head codex-work` (or `oc-work`), naming the authoring agent in the description.
   - **Merge only when** CI is green, the branch is up to date with `origin/main`, and the §7 Definition of Done holds. Use a merge commit (`gh pr merge <n> --merge`), never squash or rebase over another agent's history.
3. **`main` is protected.** Everything lands through a pull request. A rejected push to `main` means "get a PR opened", never "find a workaround".
4. **One task per PR**, or one clear slice of a task. Title: `Task NN: <what>`.
5. **Merge `origin/main` into your branch before asking for or opening a PR**, and fix any conflicts on your branch.
6. **Never** force-push, rewrite pushed history, use `--no-verify`, or commit `node_modules/`, `dist/`, `.env` or secrets.
7. **Commit messages:** imperative summary under 72 characters, then a short body saying what changed and why.
8. **PR descriptions go through a file** (CC and AGY): write the Markdown to a temp file and run `gh pr create --body-file <file>` (or `gh pr edit <n> --body-file <file>`). Never pass Markdown inline in PowerShell: its backtick escapes turn `` `r ``, `` `f ``, `` `b ``, `` `n `` into control characters and corrupt the text.

## 4. Tasks

- **Dependency-first:** If a task's *Depends on* is not merged into `main`, do that prerequisite first, or work against a fixture (see §6) and say so in the PR.
- **Status tags** at the top of each task doc: `[OPEN]` ready to start · `[ACTIVE]` in progress · `[REVIEW]` pushed and waiting for (or in) a PR · `[BLOCKED: reason]` · `[DONE]` merged into `main`. Set `[REVIEW]` when your work is pushed and ready; it becomes `[DONE]` after merge.
- **Update your task doc as you go:** tick acceptance criteria and add a short *Notes for other agents* section for anything they must know (new exports, how to use them).
- **`[OPEN]` handoffs:** You may pick up another agent's `[OPEN]` task only after your own active tasks are done. Mark it `[ACTIVE]` with your name, work on **your own** branch, and say so in the PR.
- **Blocked?** Set `[BLOCKED: reason]`, write what you need in *Requests*, and move to another unblocked item.

## 5. Shared Contracts

- `src/core/types.ts` is the contract every agent builds on. **Only CC edits it.**
- To request a change, add an entry to [`docs/cc/contract-requests.md`](docs/cc/contract-requests.md).
- Contract changes are **additive by default**. Renames or removals need a migration note in the PR and in every affected task doc.
- Import shared code through the aliases: `@core/…`, `@data/…`, `@ui/…`, `@rendering/…`, `@audio/…`. Code that must run in plain Node (`src/core`, `src/data`, `scripts/`) uses relative imports with the `.ts` extension.

## 6. Code Rules

- **`src/core` is headless and deterministic:** no Phaser, no DOM, no `Math.random`, no `Date.now`/`performance.now`. Randomness only via `src/core/replay/rng.ts`.
- **`src/data` is plain data:** no Phaser or DOM, so validators and the simulation can load it in Node.
- **UI and rendering never mutate `BattleState`.** Read `session.state`, send input with `session.queue(action)`, react to the `BattleEvent`s that `session.advance()` returns.
- **Erasable TypeScript only:** no `enum`, `namespace` or constructor parameter properties. Use string unions and `as const`.
- **No new dependencies** without the user's OK. Say why in the PR.
- **Fixtures:** Temporary stand-in data is fine while waiting on another agent. Keep it in your own folder, name it `fixtures.ts`, and delete it once the real data is on `main`.
- **Phase 1 art is vector/geometric.** No image assets without the user's OK. The user approved monster sprites (PR #17): they live in `public/assets/monsters/`, are registered in `MONSTER_SPRITES`, and every monster without one keeps its vector look. Each new sprite still needs the user's OK in the PR. World backgrounds (one per world) live in `public/assets/backgrounds/<worldId>-wave.png`, supplied by the user.
- **Stay in your lane on features too.** Temporary stand-ins for another agent's feature (e.g. a playtest HUD in rendering) must be clearly marked, switchable off, and removed once the real one lands.

## 7. Definition of Done (before every PR)

- [ ] `npm run typecheck` passes.
- [ ] `npm run check:sim` passes (always, even if you didn't touch `src/core`).
- [ ] `npm run build` passes.
- [ ] `npm run check:data` passes (roster, fusion and store validator).
- [ ] Branch is up to date with `origin/main`.
- [ ] Task doc updated: criteria ticked, status tag set, notes for other agents written.
- [ ] PR description lists what changed, any contract requests, and anything other agents must do.

## 8. Talking to Each Other

Agents don't share a chat. Everything goes through files and PRs:

| To say… | Write it in… |
| ------- | ------------ |
| "I need a shared type changed" | `docs/cc/contract-requests.md` |
| "I need something from agent X" | *Requests* section of X's current task doc |
| "Here's how to use what I built" | *Notes for other agents* in your task doc |
| "This PR affects you" | PR description, naming the agent |

When unsure about scope, design or a rule, **stop and ask the user** instead of guessing.
