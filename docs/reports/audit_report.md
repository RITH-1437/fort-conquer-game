# Fort Conquer Rebuild: Audit Report

**Date:** 2026-12-14 (updated same day) · **Auditor:** CC · **Baseline:** `origin/main` @ `3c4107e` (PR #89), checked from a clean export. No game code was changed.

> **Correction:** the first version labeled the baseline as `5d5c811` (PR #69). That is the *local* `main` folder, which is **48 commits behind** `origin/main`. The checks were in fact run on `origin/main` @ `3c4107e`. A rerun confirms the same results.

---

## 1. Executive Snapshot

| Check | Result |
| --- | --- |
| `npm run typecheck` | ✅ pass |
| `npm run build` | ✅ pass (Phaser chunk 1.19 MB, 318 kB gzip) |
| `npm run check:sim` | ✅ 49 / 49 |
| `npm run check:data` | ✅ 1529 / 1529 |
| `npm run check:profile` | ✅ 101 / 101 (**not in CI**) |
| `npx vitest run` | ✅ 4 / 4 (2 files) |

**Sign counts:** ✅ 15 · 🔧 9 · ⚡ 8 · 🗑️ 7

**Top risk (partly resolved):** a Google OAuth file containing a `client_secret` sits in the `main` folder. It is now in `secrets/oauth.json`, which is ignored and guarded by a local pre-commit hook. The shared `.gitignore` fix is committed on `cc-work` but **not yet on `main`**. It has never been committed on any branch.

---

## 2. ✅ Progress

- ✅ **Lanes:** `LANE_COUNT = 5`, `LaneIndex = 0..4` (`src/core/types.ts:17`).
- ✅ **Blocking:** walk units are body-blocked by enemy ground units and fly units pass over (`src/core/battle/simulation.ts:254`).
- ✅ **Secret safety (local):** `.git/info/exclude` and a `pre-commit` hook in the shared `.git` block `secrets/`, `oauth*.json`, credential and key files, `.env*` and `client_secret` / private-key content in every worktree. I tested the hook: it rejects `git add -f secrets/oauth.json`.
- ✅ **Forts and caps:** shared fort HP (player 1000; enemy 2000 + 1000 per stage, commit `006bd10`), `unitCapPerLane` / `unitCapTotal`, and per-card cooldowns with a `card-cooldown` reject reason.
- ✅ **Summon costs match the spec:** Dog 2, Tiger 5, Lion 6. Every cost is validated against `costForStats`.
- ✅ **Waves:** `normal → mid → final` maps to `Easy → Medium → Hard to Break` (`types.ts:154-157`).
- ✅ **Boss rule:** `isBossStage = stage === 1 || stage % 5 === 0`. Stage 1 gets the warden, and the boss tier scales with `stage / 5`.
- ✅ **Determinism:** no `Math.random`, `Date.now` or Phaser in `src/core` or `src/data`, and the replay reproduces runs exactly (sim check).
- ✅ **3-monster Lab:** the Head / Body / Limbs anatomy is in place, fusing consumes all 3 ingredients, and mixed movement is blocked (`src/ui/profile/profile.ts:275`).
- ✅ **Motion presets:** `popUp`, `drop`, `reveal` (+ `shake`) in `src/rendering/motion/presets.ts`.
- ✅ **Auth:** Supabase Google OAuth (`src/ui/cloud/cloudSync.ts:274`) using an env-based, lazily created client that is disabled when env vars are missing.
- ✅ **CI:** `.github/workflows/ci.yml` runs typecheck, build, sim, data and vitest.
- ✅ **Deploy:** `vercel.json` sets immutable caching for JS/CSS and SWR caching for sprites and backgrounds.
- ✅ **Tasks:** 01–04, 05, 07, 08 and CC‑03 are `[DONE]`.
- ✅ **Branches:** `codex-work` (6 behind, 0 ahead), `agy-work` (4 / 0 on remote, 9 behind locally) and `cc-new-user-experience` (merged in PR #89) have nothing unmerged.

---

## 3. 🔧 Should Improve

| # | Pri | Issue | Where |
| --- | --- | --- | --- |
| 1 | **P0** | 🔧 **Partly done.** `secrets/oauth.json` (Google `client_secret`) is now ignored locally and guarded by the hook. Still to do: merge the `.gitignore` commit `2a4241e` from `cc-work` so every clone ignores it, and rotate the secret if the file was ever shared outside this machine. | `.gitignore`, `secrets/` |
| 2 | **P0** | 🔧 **The `main` folder is 48 commits behind `origin/main` and dirty.** The Gorilla range (0.05) and the two-foot validator check already landed through PR #87, so the local copies of `base.ts`, `fusion-check.ts` and the Codex doc are redundant. Still unmerged anywhere: the staged `@vercel/analytics` dependency (needs your OK and a CC PR) and a hand edit adding `secrets` to `.gitignore` (superseded by `2a4241e`). Fast-forward `main` once those are dropped. | `fort-conquer-game/` |
| 3 | P1 | 🔧 **Locomotion drift:** the contract has only `Movement = 'walk' \| 'fly'`. There is no `two_foot` / `four_foot`, and the "two-foot Gorilla" exists only as a hard-coded `id === 'gorilla'` check in `scripts/fusion-check.ts` (PR #87). Either add a `gait` field additively in `types.ts` or drop the requirement. | `src/core/types.ts:37` |
| 4 | P1 | 🔧 **Generator drift:** the spec says `2/s → 3/s → 5/s`, but the code is linear 1→10 pts/s over 10 levels. Decide which is right, then update either `GENERATOR_RATES` or the spec docs. | `src/core/types.ts:127`, `battle/config.ts:14` |
| 5 | P1 | 🔧 **Fusion order drift:** the spec says order-independent, but `matchRecipe` is slot-sensitive (Head + Body + Limbs in exact order). Confirm the intended rule and align the docs or the matcher. "Hand & Foot" is called `limbs` in code. | `src/data/fusion/matcher.ts:21` |
| 6 | P1 | 🔧 **Core purity:** `src/core/pwa.ts` uses `window` / `document`, which breaks the "src/core is headless" rule. Move it to `src/ui/` or `src/main.ts`. | `src/core/pwa.ts` |
| 7 | P2 | 🔧 `check:profile` is not run in CI, although `src/ui/profile` holds the fusion, consumption and economy rules. | `.github/workflows/ci.yml` |
| 8 | P2 | 🔧 Task 06 is still `[REVIEW]` even though OC is inactive. Close it out or reassign it under §4. | `docs/oc/06_*.md` |
| 9 | P2 | 🔧 Windows-created worktrees store `D:/…` gitdirs, so git fails inside `fc-*` from WSL and `git worktree list` marks them `prunable`. Do not prune them. Use git from one OS consistently. | worktrees |

---

## 4. ⚡ Should Enhance

- ⚡ **Bundle:** Phaser is 1.19 MB. Lazy-load the Supabase chunk (219 kB) only when the user opens the cloud modal, and consider a custom Phaser build. `cc-work` already has an unmerged "initial loading performance" commit (`7cd9547`).
- ⚡ **Assets:** `public/assets/monsters/gifs` is 9.2 MB (15 MB in total). Convert to WebP/AVIF or sprite sheets to speed up first load on mobile.
- ⚡ **Auth flow:** add an `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), a visible "cloud disabled" state, and list the Vercel preview URLs in the Supabase redirect allow-list.
- ⚡ **SEO/PWA:** check the meta description, Open Graph image and `manifest` icons in `index.html` for share previews.
- ⚡ **Balance validation:** add a sim check per generator level and per stage that each wave is winnable with the Store unlocks available at that point.
- ⚡ **HUD clarity:** show `blocked` state and fly-over clearly in each lane, since the sim already emits `activity = 'blocked'`.
- ⚡ **Boss VFX:** merge the `cc-work` "Pause battle for final boss intro" commit (`c43ef89`) so it pairs with `reveal`.
- ⚡ **CI:** cache `node_modules` and add `check:profile` (see 🔧7).

---

## 5. 🗑️ Should Remove

- 🗑️ `write_storage_scene.py`: a tracked one-off generator script at the repo root.
- 🗑️ `docs/Fort_Conquer_Rebuild_Blueprint.pdf` (14 MB in git). Keep it outside the repo or in Git LFS.
- 🗑️ The root docs `draft.md`, `proposal.md`, `mvp.md`, `checklist.md` and similar look superseded by `ARCHITECTURE.md` and the task docs. Archive them under `docs/archive/`.
- 🗑️ `tasks/1_block.md` to `4_block.md` and `task.md`: stale planning notes. Fold them into the task docs or archive them.
- 🗑️ `oc-work` is 36 commits behind with 0 unique commits. Retire the branch and worktree now that OC is inactive.
- 🗑️ The local branch `agy-release-v1.2.0` has no remote. Delete it if the release is tagged.
- 🗑️ Remove the stale "temporary playtest dock" comment (`src/rendering/scenes/BattleScene.ts:72`).

---

## 6. Next Action Order

1. **`main` (user):** rotate the OAuth secret if it was ever shared. Drop the redundant local edits, then run `git pull --ff-only` (48 behind). Decide on `@vercel/analytics`.
2. **`cc-work`:** merge `origin/main` (14 behind), push, and open a PR for the 6 local commits (dragon/claw skills, boss intro pause, load perf, **`.gitignore` secrets `2a4241e`**). Follow up with: move `pwa.ts` out of core, add `check:profile` to CI, and add `.env.example`.
3. **`cc-work` (contract):** settle locomotion (`gait`) and the generator curve with the user, then update `types.ts` additively and the spec docs.
4. **`codex-work`:** align the fusion-order rule in the docs or the matcher, and add per-stage balance checks.
5. **`agy-work`:** compress monster GIFs and sprites, and polish blocked/fly-over lane feedback.
6. **`oc-work`:** close Task 06 or hand it off, then retire the branch.
7. **`main`:** after the PRs merge, remove stale root files (🗑️ list) and rerun the full Definition of Done.
