# Contract Change Requests

Requests to change shared contracts in `src/core/types.ts` (or other `src/core` APIs).

## Open

### Order-sensitive 3-slot Monster Lab fusion (optional follow-up)
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:** Optional future switch of `src/data/fusion/matcher.ts` from order-independent multiset keys to order-sensitive keys (`Dog + Lion + Tiger !== Lion + Dog + Tiger`) once additional ordered hybrid variants & art are authored.
- **Blocking?** no.

## Done

- **PR #54 (completed by AGY with explicit user authorization while CC/Codex were rate-limited):**
  - Mobile responsive scaling (`Phaser.Scale.FIT` + `CENTER_BOTH` in `src/main.ts`, `overflow: hidden` in `index.html`), `StageSelectScene` registration, and `vercel.json` asset caching headers.
  - 10-level Point Generator curve (`1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5` pts/s) across `src/core/types.ts`, `config.ts`, `generator.ts`, `src/data/store/store.ts`, and `src/ui/profile/profile.ts`.
  - Player Lv 1 Town Hall = `1,000` HP (`1,000..10,000`) & Enemy Lv 1 Base = `2,000` HP scaling `×1.5` per world.
  - Hard-to-break Final Boss on **every stage (1–100)**, Wave 1/2/3 speed pacing (`speedMul`), and **infinite enemy beast reinforcements** while `state.forts.enemy.hp > 0` (`src/core/waves/stages.ts`, `runner.ts`, `simulation.ts`).
  - Stage 1 Dog-only opening (`PROFILE_VERSION = 3`, `STARTING_COUNT = 1` → Storage `1/3`, `boar: 2`, `fox: 2`), Tier-3 hybrid cap (`MAX_HYBRID_TIER = 3`), and beast/hybrid sell-back economy (`sellBeast`, `sellHybrid`, Store `SELL` button).
- **PR #53:** Cleaned up `HomeScene` splash page with `? GUIDE` & `UPDATES` modals and opaque countdown transition.
- **PR #51 & #52:** Google Search Console verification `<meta>` tag and Vercel Web Analytics in `index.html`.
- **PR #34–#37 (CC):** `PopupCard` wiring, Fort Lv 1–10 tied to Storage (3–25 beasts), battle result persistence.

## Declined

_None._
