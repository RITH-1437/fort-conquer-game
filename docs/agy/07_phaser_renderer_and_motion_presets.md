# 07 — Phaser Renderer & Motion Presets `[DONE]`

- **Owner:** AGY (`agy-work`)
- **Depends on:** `01_core_simulation_and_lanes.md` *(complete on `main`)*
- **Unblocks:** `08_pop_drop_reveal_and_vfx.md`

## Goal

Deliver the Phase 1 Phaser 3 5-lane battlefield renderer, reusable motion presets (`popUp`, `drop`, `reveal`), geometric `walk` vs. `fly` unit visuals, and shared Fort HP presentation driven strictly from `BattleSession` state and `BattleEvent`s.

## Scope

- **Motion presets (`src/rendering/motion/`):** Reusable Phaser tween helpers `popUp`, `drop`, and `reveal` with clean options and safe cleanup so battle summons, wave banners, boss entrances, and future Monster Lab fusions share consistent motion language.
- **5-lane battlefield scene (`src/rendering/scenes/`):**
  - Replace the placeholder `BootScene` in `src/main.ts` with `BattleScene`.
  - Run a stage battle via `createStageSession` + `buildStageDef`, stepping `session.advance(delta)` each frame.
  - Render 5 distinct horizontal lanes (`0..4`) between the Player Fort (left, `position = 0`) and Enemy Fort (right, `position = 1`).
  - Support optional injected `{ stage, catalog, enemyPool, config, session }` scene data so OC's HUD/stage selector and Codex's real roster plug in cleanly.
- **Units (`src/rendering/entities/UnitView.ts`):**
  - Map `UnitState.position` (`0..1`) to lane x-coordinates.
  - Visually distinguish `walk` (ground layer on lane floor) from `fly` (elevated aerial layer + detached ground shadow + wings/hover bob) so aerial units visibly pass over ground blockers.
  - Render Phase 1 geometric silhouettes keyed by `MonsterType` / role and side, live HP bars from `hp / maxHp`, larger crowned visuals for `isBoss` units, and distinct animations for `advancing`, `attacking`, and `blocked`.
- **Shared Fort HP (`src/rendering/entities/FortView.ts`):**
  - Render left Player Fort and right Enemy Fort spanning all 5 lanes with shared HP bars and hit reactions (flash, shake, breach spark, damage pop) on `fortDamaged`.
- **Data binding (`@data/*` + `src/rendering/constants.ts`):**
  - Bound directly to Codex's `MONSTER_CATALOG`, `ENEMY_POOL`, `BASE_MONSTERS`, `FUSION_RECIPES`, and `elementColor` (temporary `fixtures.ts` deleted after PR #10 merged).

## Files

| File | Purpose |
| ---- | ------- |
| `src/rendering/motion/presets.ts` | `popUp`, `drop`, `reveal` Phaser tween presets |
| `src/rendering/motion/index.ts` | Barrel export for motion presets and option types |
| `src/rendering/constants.ts` | Shared `FLY_ELEVATION_PX`, `WALK_BASE_Y`, and `@data` `elementColor` tints |
| `src/rendering/entities/UnitView.ts` | Phase 1 vector/geometric unit renderer (`walk` vs. `fly`, HP, activity, boss) |
| `src/rendering/entities/FortView.ts` | Shared Player/Enemy Fort renderer and `fortDamaged` hit reactions |
| `src/rendering/scenes/BattleScene.ts` | 5-lane Phaser battlefield scene bound to `BattleSession` |
| `src/main.ts` | Boots Phaser with `BattleScene` |

## Acceptance Criteria

- [x] `popUp`, `drop`, and `reveal` presets implemented and used for summons, wave announcements, and boss entrances.
- [x] 5 lanes (`0..4`) with left Player Fort and right Enemy Fort rendered and synchronized to `session.state`.
- [x] `walk` and `fly` units are visually distinct at a glance; `fly` units hover above ground blockers with a ground shadow.
- [x] `advancing`, `attacking`, and `blocked` states animate cleanly; `isBoss` units are larger and distinct; HP bars track `hp / maxHp`.
- [x] Shared Fort visuals react to `fortDamaged` (flash, shake, impact feedback) and display remaining HP.
- [x] Zero mutations to `BattleState` outside `BattleSession`; `npm run typecheck` and `npm run build` pass.

## Integration Notes

- **Codex (Task 03):** Switched from temporary fixtures to `@data/monsters/catalog.ts`, `@data/monsters/elements.ts`, and `@data/fusion/recipes.ts`; `src/rendering/fixtures.ts` has been removed.
- **OC (Task 05 / 06):** `BattleScene` exposes `getSession()` and accepts `{ stage, catalog, enemyPool, config, session }` via `scene.start('battle', data)` so DOM/HUD controls can drive the active session without modifying renderer internals.
