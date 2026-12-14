# Fort Conquer Rebuild: Audit Report

**Date:** 2026-12-14 (rev. 3) · **Auditor:** CC · **Baseline:** `origin/main` @ `3c4107e` (PR #89) plus the `cc-work` cleanup PR (#90), checked from clean exports. Game rules and balance are unchanged.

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

**Sign counts:** ✅ 24 · 🔧 6 · ⚡ 6 · 🗑️ 4

**Top risk:** `secrets/oauth.json` (Google `client_secret`) is safe locally (ignored and blocked by a hook) and has never been committed. It stays only locally protected until PR #90 (`.gitignore` rules) merges.

---

## 2. ✅ Progress

| # | Area | Status | What's done | Where |
| --- | --- | :---: | --- | --- |
| 1 | Lanes | ✅ | 5 lanes, `LaneIndex = 0..4` | `src/core/types.ts:17` |
| 2 | Blocking | ✅ | Walk units are body-blocked by enemy ground units; fly units pass over | `src/core/battle/simulation.ts:254` |
| 3 | Forts and caps | ✅ | Player fort 1000 HP; enemy fort 2000 + 1000/stage; unit caps per lane and total; card cooldowns | `src/core/battle/config.ts` |
| 4 | Summon costs | ✅ | Dog 2 · Tiger 5 · Lion 6, every cost validated against `costForStats` | `src/data/monsters/base.ts` |
| 5 | Waves | ✅ | `normal → mid → final` = Easy → Medium → Hard to Break | `src/core/types.ts:154` |
| 6 | Bosses | ✅ | Boss on `stage === 1 \|\| stage % 5 === 0`; Final Boss cutscene every stage | `src/core/waves/stages.ts`, PR #85 |
| 7 | Determinism | ✅ | No `Math.random` / clock / Phaser in core or data; replays reproduce exactly | `src/core/replay/` |
| 8 | Monster Lab | ✅ | Head / Body / Limbs fusion consumes all 3 ingredients and blocks mixed movement; hybrids up to 10★ | `src/ui/profile/profile.ts`, PR #86 |
| 9 | Two-foot walkers | ✅ | Gorilla outranges four-foot walkers (0.05 vs 0.04); stage 9 final wave mixes all three gaits | PR #87 |
| 10 | Motion | ✅ | `popUp`, `drop`, `reveal`, `shake` presets | `src/rendering/motion/presets.ts` |
| 11 | Auth | ✅ | Supabase Google OAuth via an env-based, lazily created client | `src/ui/cloud/` |
| 12 | Deploy | ✅ | Vercel caching for hashed JS/CSS and sprites; PWA install and auto-update | `vercel.json`, `src/ui/pwa.ts` |
| 13 | Onboarding | ✅ | First-battle guide and weekly challenge | PR #89 |
| 14 | Secrets (repo) | ✅ | `.gitignore` blocks `secrets/`, OAuth / credential / key files; `.env.example` stays trackable | PR #90 |
| 15 | Secrets (local) | ✅ | Shared `pre-commit` hook and `.git/info/exclude` block secret files and content in every worktree; tested with `git add -f` | `.git/hooks/pre-commit` |
| 16 | CI | ✅ | Adds `check:profile`, npm cache and run cancelling; duplicate `check-sim` job removed | PR #90 |
| 17 | Core purity | ✅ | `pwa.ts` moved from `src/core` to `src/ui` | PR #90 |
| 18 | First load | ✅ | Lazy scene loading; entry chunk 277 → 127 kB (−54%) | PR #90 |
| 19 | Home nav bug | ✅ | STAGES button no longer hidden on first boot; early taps wait for lazy scenes (`goTo`) | PR #90 |
| 20 | Boss intro merge | ✅ | Two separate boss-intro pauses reduced to one (AGY's cutscene) | PR #90 |
| 21 | Env template | ✅ | `.env.example` documents all four `VITE_` variables | PR #90 |
| 22 | Agent rules | ✅ | Only CC and AGY open and merge PRs; Codex and OC push to their own branch only | `AGENTS.md` §3, PR #90 |
| 23 | Task 06 | ✅ | All criteria ticked and screens on `main`, so marked `[DONE]` | `docs/oc/06_*.md` |
| 24 | Branches | ✅ | `codex-work`, `agy-work`, `cc-new-user-experience` have no unmerged work | git |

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

1. **`cc-work`:** merge PR #90 once CI is green (secrets, CI, core purity, lazy-load fix, agent rules).
2. **`main` folder (you):** decide on `@vercel/analytics`, drop the redundant local edits, then `git pull --ff-only`. Rotate the OAuth secret if it was shared.
3. **Design calls (you):** settle the generator curve and fusion order (🔧3, 🔧4). CC then updates the code or the docs.
4. **`codex-work`:** merge `origin/main` (6 behind) and add per-stage winnability checks.
5. **`agy-work`:** merge `origin/main`, compress monster GIFs and sprites, lazy-load Supabase, and polish lane feedback.
6. **`oc-work`:** retire the branch (Task 06 is now `[DONE]`).
7. **`main`:** after the merges, rerun the full Definition of Done.
