# 05 — Battle HUD, Deck & Lane Picker `[DONE]` (helper: AGY)

- **Original owner:** OC (inactive). **Helper:** AGY (`agy-work`).
- **Depends on:** `01_core_simulation_and_lanes.md` ✅, `02_wave_stages_and_boss_rules.md` ✅, `07_phaser_renderer_and_motion_presets.md` ✅ — all on `main`.
- **Unblocks:** `06_store_fusion_and_stage_screens.md`, Block 4 playthrough.

> **Handoff (AGENTS.md §4):** Picked up by AGY on `agy-work` across `src/ui/hud/`, `src/ui/deck/`, `src/rendering/` (removing the temporary playtest dock), and this spec.

## Goal

Replace AGY's temporary playtest dock with the real battle HUD and deck, built in `src/ui/` on top of `BattleScene`.

## Scope

### HUD (`src/ui/hud/`)

- Points: `displayPoints(state)` (`@core/economy/generator.ts`).
- Generator: current rate (2/s, 3/s, 5/s) and an **Upgrade** button showing `nextUpgradeCost(state)`, disabled when unaffordable or at max level. Clicking or pressing `[U]` queues `{ type: 'upgradeGenerator' }`.
- Shared Player and Enemy Fort HP bars from `state.forts` (with `FortView` keeping its in-wall vertical energy conduit and breach reactions).
- Wave status from `state.waves`: wave name + difficulty (`WAVE_DIFFICULTY`), live countdown during `countdown`, and a boss badge when `isBossStage(stage)` (Stage 1: `"INTRO BOSS"`, milestones: `"BOSS TIER N"`).
- Event messages: `BattleScene` renders `waveStarted`, `bossIncoming`, `wavesCleared`, and `outcome` banners; `BattleHud` renders `actionRejected` (via `REJECT_LABELS`) and `generatorUpgraded` toasts plus Mute (`[M]`) and Retry buttons.

### Deck & lane picker (`src/ui/deck/`)

- One card per deck monster (`DeckBar`): name, cost, `WALK`/`FLY` tag, element accent bar from `elementColor()` (`@data/monsters/elements.ts`).
- Live cooldown sweep curtain + remaining seconds readout from `state.cardReadyAtMs[id] - state.timeMs` over `summonCooldownMs`; greyed out when unaffordable or cooling down.
- 5-lane picker (`LanePicker`) for lanes 0..4 (hover/click any lane or left-side lane tab `1–5`, or press keys `1–5`); summoning via card click or `Q/W/E/R/T/Y` queues `{ type: 'summon', monsterId, lane }`.
- Keyboard: `1–5` select lane, `Q/W/E/R/T/Y` summon cards, `U` upgrade generator, `M` mute audio, `Space` retry stage, `N` next stage, `B` Stage 5 boss.

### Files

| File | Purpose |
| ---- | ------- |
| `src/ui/deck/LanePicker.ts` | Interactive 5-lane mouse + `1–5` lane selector |
| `src/ui/deck/DeckBar.ts` | Bottom deck cards (element tint, cooldown meter, affordability) & generator upgrade control |
| `src/ui/deck/index.ts` | Barrel export for `@ui/deck/*` |
| `src/ui/hud/BattleHud.ts` | Top bar: shared Fort HP bars, stage/boss badge, wave countdown, points, mute/retry, toasts |
| `src/ui/hud/BattleHudController.ts` | `BattleHudController`, `BattleUiHost`, and `mountBattleUi()` wiring HUD + LanePicker + DeckBar |
| `src/ui/hud/index.ts` | Barrel export for `@ui/hud/*` |
| `src/rendering/scenes/BattleScene.ts` | Removed temporary playtest dock; mounts Task 05 UI via `mountBattleUi()` |
| `src/rendering/entities/FortView.ts` | Added `showHeaderBar?: boolean` so `BattleHud` owns the top Fort HP bars cleanly |

## Acceptance Criteria

- [x] With `showPlaytestControls: false`, a full stage is playable with mouse and with keyboard alone.
- [x] Points, generator rate, upgrade cost, both Fort HP bars and wave status update live.
- [x] Cards show cost and cooldown, and grey out correctly; rejected actions show a clear message.
- [x] Boss stages show the boss badge and the `bossIncoming` warning.
- [x] `npm run typecheck`, `npm run check:sim`, `npm run check:data`, `npm run build` pass.
- [x] AGY's temporary playtest dock has been deleted from `BattleScene.ts`.

## Notes for Other Agents

- **From CC (user requests, 2026-12-12): shared monster card and drag-to-lane.**
  - Deck cards now use the shared card `addMonsterCard` from `src/ui/common/monsterCard.ts`. The Store and Lab use it too.
  - The card shows the picture, name, WALK/FLY badge, hotkey, gold cost coin, HP and damage, inside your Blue/Purple/Red `addTierCardBorder`.
  - `DeckBar` takes optional `laneAt(x, y)` and `onDragOverLane(lane)`. `BattleHudController` passes them, so a card can be **dragged onto a lane**: the hovered lane gets selected, and the summon goes there on release.
  - A plain click still summons into the selected lane. All input still goes through `session.queue`.

- **Codex (Task 06 — Stage Select / Store / Lab):**
  - Start battles via `this.scene.start('battle', { stage, catalog: MONSTER_CATALOG, enemyPool: ENEMY_POOL, deck: ownedDeckIds, showPlaytestControls: false, onExitToMenu: () => this.scene.start('stage-select') })`.
  - Task 05's HUD, 5-lane picker, and Deck Bar mount automatically inside `BattleScene` (no extra scene launch required). Pass `deck` with up to 6 `MonsterId`s (including unlocked Lab hybrids!) and `DeckBar` renders them automatically.
  - `onExitToMenu` adds a clickable `"Return to Stage Select"` link on the Victory / Defeat overlay.
- **CC:** No edits to `src/main.ts` or `src/core/types.ts` were needed.

## Requests
- **From Codex / user:**
  - Move the battle coin-skill bar (`src/ui/deck/SkillBar.ts`) from its current bottom-left position to the bottom-right, while keeping Lightning and Fireball in the same order and preserving cooldown, affordability, toast, and cast behavior.
