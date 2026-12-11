# 05 — Battle HUD, Deck & Lane Picker `[OPEN]`

- **Original owner:** OC (inactive). **Suggested helper:** AGY.
- **Depends on:** `01_core_simulation_and_lanes.md` ✅, `02_wave_stages_and_boss_rules.md` ✅, `07_phaser_renderer_and_motion_presets.md` ✅ — all on `main`.
- **Unblocks:** `06_store_fusion_and_stage_screens.md`, Block 4 playthrough.

> **Handoff (AGENTS.md §4):** The helper marks this `[ACTIVE] (helper: <name>)`, works on **their own branch**, and may edit `src/ui/hud/`, `src/ui/deck/` and this file for this task.

## Goal

Replace AGY's temporary playtest dock with the real battle HUD and deck, built in `src/ui/` on top of `BattleScene`.

## Scope

### HUD (`src/ui/hud/`)

- Points: `displayPoints(state)` (`@core/economy/generator.ts`).
- Generator: current rate (2/s, 3/s, 5/s) and an **Upgrade** button showing `nextUpgradeCost(state)`, disabled when unaffordable or at max level. Clicking queues `{ type: 'upgradeGenerator' }`.
- Shared Player and Enemy Fort HP bars from `state.forts`.
- Wave status from `state.waves`: wave name + difficulty (`WAVE_DIFFICULTY`), countdown during `countdown`, and a boss badge when `isBossStage(stage)` (Stage 1: "Intro Boss", milestones: "Boss Tier N").
- Messages for `waveStarted`, `bossIncoming`, `wavesCleared`, `outcome` and `actionRejected` events. Reuse AGY's banners and `REJECT_LABELS` style where they exist instead of duplicating them.

### Deck & lane picker (`src/ui/deck/`)

- One card per deck monster: name, cost, walk/fly tag, element colour (`@data/monsters/elements.ts`).
- Cooldown meter from `state.cardReadyAtMs[id] - state.timeMs` over `summonCooldownMs`; greyed out when unaffordable or cooling down.
- Lane picker for lanes 0..4 (click a lane or keys 1–5); summoning queues `{ type: 'summon', monsterId, lane }`.
- Keyboard: 1–5 select lane, Q/W/E/R/T/Y summon cards, U upgrade.

### Integration

- Start the battle with `BattleScene` data `{ stage, catalog: MONSTER_CATALOG, enemyPool: ENEMY_POOL, showPlaytestControls: false }` and read the session with `scene.getSession()`.
- The HUD only reads `session.state` and sends `session.queue(action)`; it never mutates state.
- Phase 1 look: vector/geometric shapes and text, matching AGY's palette in `src/rendering/constants.ts`.

## Acceptance Criteria

- [ ] With `showPlaytestControls: false`, a full stage is playable with mouse and with keyboard alone.
- [ ] Points, generator rate, upgrade cost, both Fort HP bars and wave status update live.
- [ ] Cards show cost and cooldown, and grey out correctly; rejected actions show a clear message.
- [ ] Boss stages show the boss badge and the `bossIncoming` warning.
- [ ] `npm run typecheck`, `npm run check:sim`, `npm run check:data`, `npm run build` pass.
- [ ] AGY's playtest dock can be deleted afterwards (note it in the PR for AGY).

## Requests

_None._
