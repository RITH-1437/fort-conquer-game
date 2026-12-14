# Fort Conquer Rebuild: Audit Report

**Updated:** 2026-12-14 · **Auditor:** CC · **Scope:** `main` (`b0524a1`) + PR #91 · Game rules and balance unchanged.

---

## 1. Snapshot

| Check | Result |
| --- | --- |
| Typecheck · Build | ✅ pass · ✅ pass |
| `check:sim` · `check:data` · `check:profile` | ✅ 51/51 · ✅ 1530/1530 · ✅ 101/101 |
| Vitest | ✅ 4/4 |
| CI (GitHub Actions + Vercel) | ✅ green on PR #91 |
| Bundle | Entry 127 kB · Phaser 1.19 MB · Supabase 219 kB (loaded at idle) |

**Signs:** ✅ 20 · 🔧 2 · ⚡ 2 · 🗑️ 1

---

## 2. ✅ Progress

| # | Area | Done | Where |
| --- | --- | --- | --- |
| 1 | Lanes and blocking | ✅ 5 lanes (`0..4`); walk units are blocked by ground enemies, fly units pass over; blocked marker shown | `src/core/battle/simulation.ts` |
| 2 | Forts, caps, cooldowns | ✅ Player fort 1000–10000 HP by level; enemy 2000 + 1000/stage; unit caps; card cooldowns | `config.ts`, `profile.ts` |
| 3 | Costs and generator | ✅ Dog 2 · Tiger 5 · Lion 6; 10-level generator (1 → 10 pts/s); cost tables guarded against drift | `base.ts`, `types.ts`, `check:data` |
| 4 | Waves and bosses | ✅ Easy → Medium → Hard to Break; boss on `stage === 1 \|\| stage % 5 === 0`; boss cutscene every stage | `stages.ts` |
| 5 | Monster Lab | ✅ Head / Body / Hand & Foot, slot order matters, 3 ingredients consumed, hybrids to 10★ | `matcher.ts`, `profile.ts` |
| 6 | Gait | ✅ Gorilla (two-foot) outranges four-foot walkers; gait is display-only | `ARCHITECTURE.md` |
| 7 | Motion and VFX | ✅ `popUp`, `drop`, `reveal`, `shake`; boss and fusion reveals | `src/rendering/` |
| 8 | Determinism | ✅ Headless core, seeded RNG, exact replays | `src/core/` |
| 9 | Auth | ✅ Supabase Google OAuth; friendly message for players when cloud is off | `src/ui/cloud/` |
| 10 | Deploy and SEO | ✅ Vercel caching, PWA, meta / Open Graph / Twitter tags, robots, sitemap | `index.html`, `public/` |
| 11 | First load | ✅ Lazy scenes, entry chunk −54%; Home waits for scenes (STAGES button fix) | `main.ts`, `HomeScene.ts` |
| 12 | Onboarding | ✅ First-battle guide and weekly challenge | PR #89 |
| 13 | Secrets | ✅ `secrets/` ignored, plus a shared pre-commit hook; never committed | `.gitignore`, `.git/hooks` |
| 14 | CI | ✅ Typecheck, build, sim, data, profile, vitest; npm cache | `.github/workflows/ci.yml` |
| 15 | Core purity | ✅ No DOM in `src/core` (`pwa.ts` moved to `src/ui`) | PR #90 |
| 16 | Docs | ✅ Specs match the shipped generator and fusion; planning docs bannered | `docs/` |
| 17 | Agent rules | ✅ Only CC and AGY open and merge PRs; OC retired | `AGENTS.md` |
| 18 | Tasks | ✅ All task docs `[DONE]` | `docs/*/0*.md` |
| 19 | `main` folder | ✅ Up to date with GitHub and clean | integration folder |
| 20 | Cleanup | ✅ Removed `oc-work`, `fc-oc`, `agy-release-v1.2.0`, dead code and stale stash | git |

---

## 3. 🔧 Should Improve

| Pri | Item | Action |
| --- | --- | --- |
| **P0** | 🔧 **OAuth secret:** `secrets/oauth.json` is safe locally, but may have been exposed earlier | Rotate it in Google Cloud Console if it was ever shared |
| P2 | 🔧 **WSL git:** worktrees use Windows `D:/` paths, and WSL Git 2.43 can't use the relative-path fix | Run git from Windows, or set `GIT_DIR`; never `git worktree prune` from WSL |

---

## 4. ⚡ Should Enhance

| Item | Why | Effort |
| --- | --- | --- |
| ⚡ **Balance tooling** | A Store-only bot wins just 2–3/100 stages, so a real check must model hybrids, hero rank and fort level | Medium, needs a design call |
| ⚡ **Smaller Phaser build** | 1.19 MB of the bundle; a custom build with only the modules the game uses could shrink it | Medium, needs a full visual check |

---

## 5. 🗑️ Should Remove

| Item | Note |
| --- | --- |
| 🗑️ `cc-new-user-experience` branch + `../fc-cc-new-user-experience` worktree | Merged in PR #89 with 0 unique commits; safe to delete |

**Kept on purpose:** monster preview GIFs (9.2 MB; unused by the game but approved art), the blueprint PDF (deleting it doesn't shrink git history), and the `main`-folder stash holding `@vercel/analytics` (waiting on your decision).

---

## 6. Next Actions

1. **You:** merge PR #91. Rotate the OAuth secret if needed. Decide on `@vercel/analytics`, the GIFs and balance tooling.
2. **`main` folder:** `git pull --ff-only` after the merge.
3. **`codex-work` / `agy-work`:** merge `origin/main` before their next task (20 and 18 commits behind).
4. **Cleanup:** delete `cc-new-user-experience` and its worktree.
