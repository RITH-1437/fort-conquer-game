# Fort Conquer Rebuild: Audit Report

**Date:** 2026-12-14 (rev. 4, after the follow-up round) · **Auditor:** CC · **Baseline:** `origin/main` @ `b0524a1` (PR #90) plus the `cc-work` follow-up PR. Game rules and balance are unchanged.

---

## 1. Executive Snapshot

| Check | Result on `cc-work` |
| --- | --- |
| `npm run typecheck` | ✅ pass |
| `npm run build` | ✅ pass (entry 127 kB · Phaser 1.19 MB · Supabase 219 kB, loaded at idle) |
| `npm run check:sim` | ✅ 51 / 51 |
| `npm run check:data` | ✅ 1530 / 1530 (+1: generator cost tables must match) |
| `npm run check:profile` | ✅ 101 / 101 (in CI) |
| `npx vitest run` | ✅ 4 / 4 |

**Sign counts:** ✅ 34 · 🔧 2 · ⚡ 2 · 🗑️ 3

Round outcome: every 🔧 item is resolved or documented, the ⚡ items are done or reasoned out, and the 🗑️ items are cleared except those needing your OK.

---

## 2. ✅ Progress

| # | Area | Status | What's done | Where |
| --- | --- | :---: | --- | --- |
| 1 | Lanes | ✅ | 5 lanes, `LaneIndex = 0..4` | `src/core/types.ts:17` |
| 2 | Blocking | ✅ | Walk units are body-blocked by enemy ground units; fly units pass over; yellow clash marker when blocked | `simulation.ts:254`, `UnitView.ts` |
| 3 | Forts and caps | ✅ | Player fort 1000–10000 HP by level; enemy fort 2000 + 1000/stage; unit caps; card cooldowns | `config.ts`, `profile.ts` |
| 4 | Summon costs | ✅ | Dog 2 · Tiger 5 · Lion 6, every cost validated against `costForStats` | `src/data/monsters/base.ts` |
| 5 | Waves | ✅ | `normal → mid → final` = Easy → Medium → Hard to Break | `src/core/types.ts:154` |
| 6 | Bosses | ✅ | Boss on `stage === 1 \|\| stage % 5 === 0`; Final Boss cutscene every stage | `stages.ts`, PR #85 |
| 7 | Determinism | ✅ | No `Math.random` / clock / Phaser / DOM in core; replays reproduce exactly | `src/core/` |
| 8 | Monster Lab | ✅ | Head / Body / Limbs, **slot order matters** (user request); consumes 3; hybrids to 10★ | `matcher.ts`, PR #86 |
| 9 | Gait | ✅ | Gorilla (two-foot) outranges four-foot walkers; gait is display-only (`locomotionOf`) and documented | PR #87, `ARCHITECTURE.md` |
| 10 | Motion | ✅ | `popUp`, `drop`, `reveal`, `shake` presets | `rendering/motion/presets.ts` |
| 11 | Auth | ✅ | Supabase Google OAuth, lazy client, loaded at idle so it never blocks first paint | `src/ui/cloud/` |
| 12 | Deploy and SEO | ✅ | Vercel caching, PWA, description, canonical, Open Graph and Twitter tags, `robots.txt`, `sitemap.xml` | `index.html`, `public/` |
| 13 | Onboarding | ✅ | First-battle guide and weekly challenge | PR #89 |
| 14 | Secrets (repo) | ✅ | `.gitignore` blocks `secrets/`, OAuth / credential / key files | PR #90 |
| 15 | Secrets (local) | ✅ | Shared `pre-commit` hook and `.git/info/exclude` in every worktree | `.git/hooks/pre-commit` |
| 16 | CI | ✅ | Adds `check:profile`, npm cache and run cancelling; duplicate job removed | PR #90 |
| 17 | Core purity | ✅ | `pwa.ts` moved to `src/ui` | PR #90 |
| 18 | First load | ✅ | Lazy scenes; entry chunk 277 → 127 kB (−54%) | PR #90 |
| 19 | Home nav bug | ✅ | STAGES button shown on first boot; early taps wait for lazy scenes | PR #90 |
| 20 | Agent rules | ✅ | Only CC and AGY open and merge PRs; Codex and OC push to their own branch only | `AGENTS.md` §3 |
| 21 | `main` folder | ✅ | Fast-forwarded to `origin/main` and clean; old local edits kept in a stash | integration folder |
| 22 | Generator spec | ✅ | Docs now match the shipped 10-level curve (1 → 10 pts/s), with a full cost table | `rules.md`, `ARCHITECTURE.md` |
| 23 | Fusion spec | ✅ | Docs and Codex skill now say slot order matters; contract request closed | `rules.md`, `lab.md`, `skills/codex` |
| 24 | Stale numbers | ✅ | Fort HP and generator coin prices in `ARCHITECTURE.md` corrected | `ARCHITECTURE.md` |
| 25 | Cost drift guard | ✅ | New data check: core `generatorUpgradeCosts` must equal the store table | `scripts/fusion-check.ts` |
| 26 | Planning docs | ✅ | intro / mvp / proposal / checklist / session / draft carry a "source of truth is ARCHITECTURE.md" banner | `docs/` |
| 27 | Cloud-off UX | ✅ | Players see "progress is safe on this device"; setup steps only in dev builds | `CloudModals.ts` |
| 28 | Supabase loading | ✅ | Confirmed: not preloaded, fetched at idle after Home paints | `HomeScene.ts` |
| 29 | Lane feedback | ✅ | Confirmed: blocked marker and air layer already render | `UnitView.ts` |
| 30 | Task 06 | ✅ | Marked `[DONE]` | `docs/oc/06_*.md` |
| 31 | OC retired | ✅ | Agent docs mark OC retired; its work is all on `main` (PRs #71, #76) | `AGENTS.md`, `ARCHITECTURE.md` |
| 32 | Branches | ✅ | `codex-work`, `agy-work`, `cc-new-user-experience`, `oc-work` have no unmerged work | git |
| 33 | Release tag | ✅ | `v1.2.0` is tagged on GitHub, so the local release branch is redundant | git |
| 34 | Dead code | ✅ | Removed `showPlaytestControls` and the empty `write_storage_scene.py` | PR #90 |

---

## 3. 🔧 Should Improve

| # | Pri | Issue | Where |
| --- | --- | --- | --- |
| 1 | **P0** | 🔧 **Rotate the Google OAuth client secret** if `secrets/oauth.json` was ever shared, emailed or uploaded. Only you can do this, in Google Cloud Console. | Google Cloud |
| 2 | P2 | 🔧 **Worktrees from WSL:** they were created by Windows Git with `D:/` paths. Relative paths would need Git ≥ 2.48 everywhere, but WSL has 2.43 and would then fail to open the repo. **Workaround:** run git from Windows, or set `GIT_DIR` / `GIT_WORK_TREE` / `GIT_COMMON_DIR`. Never `git worktree prune` from WSL. | worktrees |

---

## 4. ⚡ Should Enhance

- ⚡ **Balance tooling (needs a design call):** I tried a bot that plays all 100 stages with only Store beasts. It won 2–3 stages, because it lacks hybrids, coin skills and hero ranks, so I didn't commit it: its numbers would wrongly suggest the game is unwinnable. A useful check needs a model of real progression (hybrid tiers, hero rank, fort level by stage). What I learned while trying:
  - Stacking units in one lane breaks through, while spreading them thin loses.
  - On stage 1, Dogs can't stop the boss; racing the enemy fort wins.
- ⚡ **Phaser bundle (1.19 MB):** a custom Phaser build with only the modules the game uses could cut it substantially. Medium effort; needs a build-config change and a full visual check.

*Reasoned out this round:* lossless PNG recompression saves only about 11% (~600 KB) and would add about 5 MB of new blobs to git history, while the service worker already caches sprites. Not worth it.

---

## 5. 🗑️ Should Remove

| Item | Status | Note |
| --- | --- | --- |
| 🗑️ `oc-work` branch and `../fc-oc` worktree | Pending your OK | 0 unique commits; the only leftover file is the body of merged PR #76 |
| 🗑️ Local branch `agy-release-v1.2.0` | Pending your OK | 0 unique commits; `v1.2.0` tag exists on GitHub |
| 🗑️ Superseded `fc-cc` stash (two-foot request) | Pending your OK | Already done on `main` (PR #87) |

*Kept on purpose:*
- **`public/assets/monsters/gifs/` (9.2 MB):** the game never loads them, but they are approved preview art, so deleting them needs your OK.
- **Blueprint PDF (14 MB):** deleting it would not shrink the repo, since git history keeps it and rewriting history is forbidden.
- **Root planning docs and `tasks/`:** still referenced, now bannered.
- **The `main` folder stash** (`@vercel/analytics` and others): keep it until you decide on analytics.

---

## 6. Next Action Order

1. **You:** rotate the OAuth secret if it was shared. Decide on `@vercel/analytics`, the monster GIFs, and balance tooling.
2. **`cc-work`:** merge the follow-up PR (spec alignment, cost guard, cloud-off UX, OC retirement, this report).
3. **Cleanup (after your OK):** delete `oc-work` (remote and local), the `../fc-oc` worktree, the local `agy-release-v1.2.0` branch, and the superseded stash.
4. **`codex-work` / `agy-work`:** merge `origin/main` before their next task. Codex: no more `gh pr` commands, per the new §3.
5. **`main`:** after each merge, `git pull --ff-only` in the integration folder and rerun the Definition of Done.
