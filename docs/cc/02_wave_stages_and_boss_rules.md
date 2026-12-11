# 02 — Wave Stages & Boss Rules `[OPEN]`

- **Owner:** CC (`cc-work`)
- **Depends on:** `01_core_simulation_and_lanes.md`
- **Unblocks:** 06 (OC stage selector), 08 (AGY wave/boss VFX)

## Goal

Drive enemy pressure through 3 escalating waves per lane and Critical / Final Boss stages, deterministically, from `src/core/waves/`.

## Scope

- **Waves per lane:** normal (Easy) → mid (Medium) → final (Hard to Break), using `WaveDef` / `WaveSpawn` from `types.ts`.
- **Spawning:** A wave runner plugs into `createBattleSession(config, catalog, beforeTick)` and calls `spawnUnit(state, catalog, 'enemy', …)`. Spawn timing must come from `state.timeMs` only, so replays stay exact.
- **Wave progression:** The next wave starts when the current wave's spawns are done and its units are cleared, or after a timeout, whichever is first.
- **Boss stages:** `isBossStage(stage)` — `stage === 1 || stage % 5 === 0`.
  - **Stage 1:** Introductory Warden mini-boss in the final wave; moderate durability and telegraphed attacks.
  - **Milestones (5, 10, 15, …):** `tier = stage / 5` scales boss durability, skill frequency and escort density.
- **Win condition:** Victory requires Enemy Fort HP 0, or all 3 waves cleared including the boss (decide which and document it in `ARCHITECTURE.md`).
- **Events:** Add `waveStarted` (kind, difficulty) and `bossIncoming` to `BattleEvent` so OC and AGY can show banners and alerts.

## Acceptance Criteria

- [ ] Stage generator produces `StageDef`s for any stage number; boss flags match `isBossStage`.
- [ ] Waves escalate Easy → Medium → Hard to Break in every lane.
- [ ] Boss scaling increases with tier; Stage 1 stays approachable.
- [ ] `npm run check:sim` gains wave/boss checks, including an exact replay with waves enabled.
- [ ] `npm run typecheck` and `npm run build` pass.
