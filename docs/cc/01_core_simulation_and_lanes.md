# 01 — Core Simulation & Lanes `[DONE]`

- **Owner:** CC (`cc-work`)
- **Depends on:** None
- **Unblocks:** 02 (CC), 05 (OC), 07 (AGY)

## Goal

A headless, deterministic, pure-TypeScript 5-lane battle simulation that UI and rendering can drive and replay.

## Scope

- 5 lanes (0..4) with shared Player and Enemy Fort HP.
- `walk` units on the ground layer are body-blocked by enemy ground units; `fly` units on the air layer pass over them.
- Attacks target the nearest enemy ahead, in range, on a layer the attack can hit.
- Breaching a fort line deals `breachDamage` to that side's shared Fort HP; the unit then stays and keeps attacking the fort (siege) until killed. *(Changed from "despawns" at the user's request; see `fortDamaged.hit`.)*
- Summon checks: battle points, per-card cooldown, per-lane and total unit caps.
- Point generator: 10 levels, 1/s → 10/s (originally 2/s → 3/s → 5/s; expanded in v1.0.0 and PR #73), upgrade costs and point cap from `BattleConfig`.
- Seeded RNG, replay log, and a state hash for comparing runs.
- `BattleSession` with fixed-tick `advance(elapsedMs)` for UI/rendering.

## Files

| File | Purpose |
| ---- | ------- |
| `src/core/types.ts` | Shared contracts |
| `src/core/battle/config.ts` | Default battle tuning |
| `src/core/battle/simulation.ts` | `createBattle`, `applyAction`, `spawnUnit`, `stepBattle` |
| `src/core/battle/session.ts` | `createBattleSession` (entry point for OC/AGY) |
| `src/core/economy/generator.ts` | Income, upgrade cost, display points |
| `src/core/replay/rng.ts` | Seeded PRNG |
| `src/core/replay/replay.ts` | Recorder, `runReplay`, `hashBattleState` |
| `scripts/sim-check.ts` | Headless checks (`npm run check:sim`) |

## Acceptance Criteria

- [x] `npm run typecheck` and `npm run build` pass.
- [x] `npm run check:sim` passes: generator rates, upgrades and max level, point and cooldown rejections, lane cap, walk blocking, fly bypass, melee combat, multi-lane shared Fort HP, victory, identical hashes for identical runs, exact replay, and seed sensitivity.
- [ ] Balance pass once Codex's roster (Task 03) lands: tune `DEFAULT_BATTLE_CONFIG` (fort HP, caps, upgrade costs).
- [ ] Skill effects (`MonsterDef.skill`) hooked into combat once Codex defines skill behavior.

## Notes for Other Agents

- **OC / AGY:** Create a session with `createBattleSession(config, catalog)`, call `advance(delta)` each frame, draw from `session.state`, and react to the returned `BattleEvent`s. Send input with `session.queue({ type: 'summon', monsterId, lane })` or `{ type: 'upgradeGenerator' }`. `UnitState.activity` (`advancing` / `attacking` / `blocked`) and `layer` (`ground` / `air`) drive animation.
- **Codex:** Build a `MonsterCatalog` matching `MonsterDef`. Set `attack.targets` deliberately: ground melee units usually `['ground']`; anti-air or ranged units include `'air'`.
