# Block 4 Integration & Release Prompts — Fort Conquer Rebuild

## Branch Protection on `main`

`main` is protected on GitHub. Nobody can push to it directly, admins included; changes land only through a pull request.

- No approvals are required, but every review conversation must be resolved before merging.
- New commits dismiss earlier approvals.
- Force-pushes and deleting `main` are blocked.
- Never try to bypass protection or push to `main`; a rejected push means "open a PR".

## Execution Order

1. Run CC first as integration lead (`../fc-cc`). CC merges `cc-work`, `codex-work`, `oc-work` and `agy-work` on its integration branch `cc-integration`, resolves contract and merge conflicts there, and opens one pull request into `main`.
2. After that PR is merged, sync `main` into `codex-work`, `oc-work` and `agy-work`. Then run Codex, OC and AGY to verify their subsystems against the integrated `main`. Any fixes go on their own branch and reach `main` through a pull request.

---

## 1. CC Integration Prompt (`../fc-cc` → `cc-integration`) — Run First

You are CC (Claude Code), the integration lead for the Fort Conquer Rebuild project (TypeScript + Phaser 3 + Vite).

### CC rules

- Push ONLY to `cc-work` and `cc-integration`. Never push to `main` (it is protected) or another agent's branch.
- Everything reaches `main` through a pull request.

### CC merge cadence & conflict protocol

1. `git fetch origin` to get the latest `main`, `cc-work`, `codex-work`, `oc-work` and `agy-work`.
2. In `../fc-cc`, create the integration branch from the latest `main`: `git switch -c cc-integration origin/main` (if it already exists, reset it to `origin/main` first).
3. Merge the agent branches into `cc-integration` one at a time, in dependency order: `origin/cc-work`, `origin/codex-work`, `origin/oc-work`, `origin/agy-work`. Run `npm run typecheck` after each merge.
4. If a merge conflicts in shared contracts (`src/core/types.ts`), `docs/ARCHITECTURE.md` or cross-module interfaces, resolve it on `cc-integration` as architectural authority. If a merge gets messy, `git merge --abort`, reset `cc-integration` to the last good commit, and retry that branch alone.
5. Push `cc-integration` and open a pull request into `main`:

   ```sh
   git push -u origin cc-integration
   gh pr create --base main --head cc-integration --title "Block 4: integrate tasks 01-08"
   ```

   List every merged branch and every conflict resolution in the PR description.
6. Resolve all review conversations, then merge the PR (`gh pr merge --merge`). Do not squash, so each agent's history stays intact.
7. Sync `cc-work` from the new `main` (`git switch cc-work && git merge origin/main && git push`).

### CC Block 4 deliverables

1. Integrate Tasks 01–08 through the `cc-integration` PR and verify all mechanics work together without contract mismatches: 5 lanes (0..4), shared Fort HP, walk vs. fly blocker behavior, per-card cooldowns, generator upgrades (2/s → 3/s → 5/s), scaled summon costs (Dog: 2, Tiger: 5, Lion: 6), 3 waves per lane (Easy → Medium → Hard to Break), boss stages (`stage === 1` and `stage % 5 === 0`), Monster Store by type, and 3-monster fusion (Head, Body, Hand & Foot; Tiger + Lion + Dog, Dragon + Falcon + Angel).
2. Run `npm run typecheck` and `npm run build` on `cc-integration` before opening the PR, and again on `main` after it merges.
3. Any later integration fix goes on `cc-integration` (or `cc-work`) and reaches `main` through a new PR.

---

## 2. Codex Verification Prompt (`fc-codex` → `codex-work`)

You are Codex, working inside `../fc-codex` on branch `codex-work` for the Fort Conquer Rebuild project.

### Codex rules

- Commit and push ONLY to `codex-work`. Never push to `main` (it is protected) or another agent's branch.
- Fixes reach `main` only through a pull request from `codex-work`.
- Check *Depends on* before any task edits; finish incomplete prerequisites first.

### Codex Block 4 deliverables

1. After the CC integration PR is merged, run `git fetch origin && git merge origin/main` on `codex-work`.
2. Re-run `npm run typecheck` and the data/fusion validation script in `scripts/` to verify:
   - All monster entries (walk/fly, durability, combat style, skill, element, costs incl. Dog: 2, Tiger: 5, Lion: 6) are valid.
   - All 3-monster fusion recipes match order-independently, map Head / Body / Hand & Foot cleanly, consume their inputs, and pass balance checks.
   - Store grouping by type and generator upgrade rules (2/s → 3/s → 5/s) align with core types.
3. Commit and push any data or validation fixes to `codex-work`, then open a PR: `gh pr create --base main --head codex-work`.

---

## 3. OC Verification Prompt (`fc-oc` → `oc-work`)

You are OC (OpenCode), working inside `../fc-oc` on branch `oc-work` for the Fort Conquer Rebuild project.

### OC rules

- Commit and push ONLY to `oc-work`. Never push to `main` (it is protected) or another agent's branch.
- Fixes reach `main` only through a pull request from `oc-work`.
- Check *Depends on* before any task edits; finish incomplete prerequisites first.

### OC Block 4 deliverables

1. After the CC integration PR is merged, run `git fetch origin && git merge origin/main` on `oc-work`.
2. Verify the end-to-end UI flow across `src/ui/` (stages, store, lab, hud, deck) against `docs/ARCHITECTURE.md` and `src/core/types.ts`:
   - Stage selector highlights Stage 1 and every `stage % 5 === 0` stage as boss stages.
   - Monster Store groups units by type and shows costs/stats clearly.
   - The 3-slot Monster Lab supports order-independent combinations, clear Head / Body / Hand & Foot traits, ingredient consumption feedback and hybrid preview.
   - Battle HUD and deck show points, generator upgrades (2/s → 3/s → 5/s), 5-lane summon selection (0..4), card cooldowns and wave status.
3. Run `npm run typecheck`. Commit and push any UI or type fixes to `oc-work`, then open a PR: `gh pr create --base main --head oc-work`.

---

## 4. AGY Verification Prompt (`fc-agy` → `agy-work`)

You are AGY (Antigravity), working inside `../fc-agy` on branch `agy-work` for the Fort Conquer Rebuild project.

### AGY rules

- Commit and push ONLY to `agy-work`. Never push to `main` (it is protected) or another agent's branch.
- Fixes reach `main` only through a pull request from `agy-work`.
- Check *Depends on* before any task edits; finish incomplete prerequisites first.

### AGY Block 4 deliverables

1. After the CC integration PR is merged, run `git fetch origin && git merge origin/main` on `agy-work`.
2. Verify rendering, motion, VFX and audio across `src/rendering/` (scenes, entities, motion, vfx) and `src/audio/`:
   - The 5-lane battlefield, shared Fort HP visuals and vector/geometric Phase 1 units clearly distinguish walk from fly units (including fly units bypassing ground blockers).
   - `popUp`, `drop` and `reveal` presets play cleanly for summons, fusions, wave escalations and boss entrances.
   - `src/audio` event hooks fire without errors or runtime warnings.
3. Run `npm run typecheck`. Commit and push any rendering, motion or audio fixes to `agy-work`, then open a PR: `gh pr create --base main --head agy-work`.
