# 03 — First-Battle Guide & Weekly Challenge `[REVIEW]`

- **Owner:** CC (`cc-new-user-experience`)
- **Depends on:** Current `main`; uses existing battle/profile contracts.
- **Scope:** Add an optional one-time first-battle guide and a deterministic weekly challenge entry point.

## Acceptance Criteria

- [x] A new Stage 1 player can step through and skip a short guide before battle; returning players do not see it.
- [x] The Home screen exposes a weekly challenge that rotates on Monday UTC and applies a deterministic gameplay modifier.
- [x] Challenge attempts show a locally saved best clear time and otherwise use the existing battle flow.
- [x] `npm run check:challenge` verifies stable weekly rules, rotating seeds, and each modifier.
- [x] `npm run check:guide` verifies first-battle guide eligibility and one-time dismissal.
- [x] Updated README, app version, and required changelog mirrors.
- [x] `npm run typecheck`, `npm run check:sim`, `npm run build`, `npm run check:data`, and `npm run check:profile` pass.

## Notes for Other Agents

- The first-battle guide is a one-time, skippable briefing before a new player's first Stage 1 battle.
- Weekly rule definitions and config application live in `src/core/challenge/weeklyChallenge.ts`; the UI selects the player's next campaign stage.
- Challenge outcomes use the existing campaign reward/progression flow; personal best times are stored locally per week and stage.
