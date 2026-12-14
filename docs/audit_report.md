# Fort Conquer Rebuild: Audit Report

**Date:** 2026-12-14 (rev. 3) · **Auditor:** CC · **Baseline:** `origin/main` @ `3c4107e` (PR #89) plus the `cc-work` cleanup PR, checked from clean exports. Game rules and balance are unchanged.

---

## 1. Executive Snapshot

| Check | `origin/main` | `cc-work` (this PR) |
| --- | --- | --- |
| `npm run typecheck` | ✅ pass | ✅ pass |
| `npm run build` | ✅ pass | ✅ pass (entry chunk 277 → **127 kB**) |
| `npm run check:sim` | ✅ 49 / 49 | ✅ 51 / 51 |
| `npm run check:data` | ✅ 1529 / 1529 | ✅ 1529 / 1529 |
| `npm run check:profile` | ✅ 101 / 101 (not in CI) | ✅ 101 / 101 (**now in CI**) |
| `npx vitest run` | ✅ 4 / 4 | ✅ 4 / 4 |

**Sign counts:** ✅ 23 · 🔧 6 · ⚡ 6 · 🗑️ 4

**Top risk:** `secrets/oauth.json` (Google `client_secret`) is safe locally (ignored and blocked by a hook) and has never been committed. It stays only locally protected until the `cc-work` PR with the `.gitignore` rules merges.

---

## 2. ✅ Progress

**Game rules**
- ✅ **Lanes:** `LANE_COUNT = 5`, `LaneIndex = 0..4` (`src/core/types.ts:17`).
- ✅ **Blocking:** walk units are body-blocked by enemy ground units and fly units pass over (`src/core/battle/simulation.ts:254`).
- ✅ **Forts and caps:** player fort 1000 HP; enemy fort 2000 + 1000 per stage. `unitCapPerLane` / `unitCapTotal` and per-card cooldowns are enforced.
- ✅ **Summon costs:** Dog 2, Tiger 5, Lion 6. Every cost is validated against `costForStats`.
- ✅ **Waves:** `normal → mid → final` maps to `Easy → Medium → Hard to Break`.
- ✅ **Boss rule:** `isBossStage = stage === 1 || stage % 5 === 0`, and every stage ends with a Final Boss cutscene (AGY, PR #85).
- ✅ **Determinism:** no `Math.random`, `Date.now` or Phaser in `src/core` / `src/data`, and replays reproduce runs exactly.
- ✅ **Lab:** Head / Body / Limbs fusion consumes all 3 ingredients and blocks mixed movement. Hybrids go up to 10★ (PR #86).
- ✅ **Two-foot walkers:** Gorilla outranges four-foot walkers (0.05 vs 0.04), and the stage 9 final wave mixes four-foot, two-foot and fly enemies (PR #87).
- ✅ **Motion:** the `popUp`, `drop`, `reveal` and `shake` presets are in place.

**Platform**
- ✅ **Auth:** Supabase Google OAuth through an env-based, lazily created client.
- ✅ **Deploy:** `vercel.json` caching for hashed JS/CSS and sprites, plus PWA install and auto-update.
- ✅ **Onboarding:** first-battle guide and weekly challenge (PR #89).

**Fixed in the `cc-work` PR**
- ✅ **Secrets:** `.gitignore` now blocks `secrets/`, `oauth*.json`, `*client_secret*.json`, credentials and key files; `.env.example` stays trackable.
- ✅ **Local safety net:** a shared `pre-commit` hook and `.git/info/exclude` block secret files and content in every worktree. Tested against `git add -f secrets/oauth.json`.
- ✅ **CI:** runs `check:profile`, caches npm and cancels superseded runs. The duplicate `check-sim` job is gone; no required checks depended on it.
- ✅ **Core purity:** `pwa.ts` moved from `src/core` to `src/ui`.
- ✅ **First load:** scenes load lazily and the entry chunk is 54% smaller.
- ✅ **Bug fix:** the STAGES button was hidden on first boot and early taps were dropped. Home now waits for lazy scenes (`goTo`).
- ✅ **Merge:** two separate boss-intro pauses were merged into one (AGY's cutscene).
- ✅ **Task 06:** all criteria were ticked and the screens are on `main`, so it is marked `[DONE]`.
- ✅ **Env template:** `.env.example` documents all four `VITE_` variables.
- ✅ **Branches:** `codex-work`, `agy-work` and `cc-new-user-experience` have no unmerged work.

---

## 3. 🔧 Should Improve

| # | Pri | Issue | Where |
| --- | --- | --- | --- |
| 1 | **P0** | 🔧 **Merge the `cc-work` PR** so the secret rules reach every clone. **Rotate the Google client secret** if `oauth.json` was ever shared, emailed or uploaded. | GitHub, Google Cloud Console |
| 2 | **P0** | 🔧 **The `main` folder is 48 commits behind and dirty.** Its edits to `base.ts`, `fusion-check.ts` and the Codex doc already landed in PR #87. Its `.gitignore` edit is superseded by the PR. Only the staged **`@vercel/analytics`** is new, and it is not imported anywhere, so it needs your decision. | `fort-conquer-game/` |
| 3 | P1 | 🔧 **Generator drift:** the spec says `2/s → 3/s → 5/s`; the code is linear 1→10 pts/s over 10 levels. This is a design decision: pick one, then align `GENERATOR_RATES` or the docs. | `src/core/types.ts:127` |
| 4 | P1 | 🔧 **Fusion order drift:** the spec says order-independent; `matchRecipe` is slot-sensitive (Head, Body, Limbs in order), and the recipes and sprites are built per order (52 hybrids). This is a design decision; updating the spec to "slot-sensitive" is probably right. | `src/data/fusion/matcher.ts` |
| 5 | P2 | 🔧 **Locomotion is UI-only:** `two_foot` / `four_foot` lives in `src/ui/profile/profile.ts` (`locomotionOf`) and the sim only knows `walk` / `fly`. That is fine unless gait should affect combat. If it should, add a `gait` field to `MonsterDef`. | `src/ui/profile/profile.ts:254` |
| 6 | P2 | 🔧 The worktrees were created on Windows (`D:/` gitdirs), so plain `git` fails inside `fc-*` from WSL. Use one OS for git, or set `GIT_DIR` explicitly. **Don't run `git worktree prune`**: it would treat these worktrees as gone and remove them. | worktrees |

---

## 4. ⚡ Should Enhance

- ⚡ **Bundle:** Phaser is still 1.19 MB (318 kB gzip), and Supabase (219 kB) is loaded at boot. Load Supabase only when the cloud modal opens.
- ⚡ **Assets:** `public/assets/monsters` is about 15 MB (GIFs 9.2 MB). Convert to WebP/AVIF or sprite sheets for mobile.
- ⚡ **Auth UX:** show a clear "cloud disabled" state when env vars are missing, and add the Vercel preview URLs to the Supabase redirect allow-list.
- ⚡ **SEO/share:** check the meta description, Open Graph image and manifest icons in `index.html`.
- ⚡ **Balance:** add a sim check per stage that each wave is winnable with the Store unlocks available then.
- ⚡ **HUD:** show the `blocked` state and fly-over more clearly in each lane.

---

## 5. 🗑️ Should Remove

- 🗑️ `docs/Fort_Conquer_Rebuild_Blueprint.pdf` (14 MB in git). Keep it outside the repo or in Git LFS (your call).
- 🗑️ `oc-work`: 36 commits behind with no unique work. Retire the branch and the `fc-oc` worktree.
- 🗑️ Local branch `agy-release-v1.2.0` (no remote). Delete it once `v1.2.0` is tagged.
- 🗑️ A `fc-cc` stash holding a superseded two-foot request, already done on `main`. Drop it with `git stash drop`.

*Not stale (corrected from rev. 1):* the root docs (`rules.md`, `lab.md` and others) and `tasks/` are referenced by code, `AGENTS.md` and the skills, so keep them.

---

## 6. Next Action Order

1. **`cc-work`:** review and merge the cleanup PR (secrets, CI, core purity, lazy-load fix).
2. **`main` folder (you):** decide on `@vercel/analytics`, drop the redundant local edits, then `git pull --ff-only`. Rotate the OAuth secret if it was shared.
3. **Design calls (you):** settle the generator curve and fusion order (🔧3, 🔧4). CC then updates the code or the docs.
4. **`codex-work`:** merge `origin/main` (6 behind) and add per-stage winnability checks.
5. **`agy-work`:** merge `origin/main`, compress monster GIFs and sprites, lazy-load Supabase, and polish lane feedback.
6. **`oc-work`:** retire the branch (Task 06 is now `[DONE]`).
7. **`main`:** after the merges, rerun the full Definition of Done.
