# 02 — Wave Stages & Boss Rules `[DONE]`

- **Owner:** CC (`cc-work`)
- **Depends on:** `01_core_simulation_and_lanes.md`
- **Unblocks:** 06 (OC stage selector), 08 (AGY wave/boss VFX)

## Goal

Drive enemy pressure through 3 escalating waves per lane and Critical / Final Boss stages, deterministically, from `src/core/waves/`.

## Design

### Stage builder (`src/core/waves/stages.ts`)

`buildStageDef(stage, pool)` turns a stage number and an `EnemyPool` (supplied by Codex's data) into a `StageDef`. It is pure: the same inputs always give the same stage.

| Wave | Difficulty | Contents (every lane) |
| ---- | ---------- | --------------------- |
| normal | Easy | Walkers; count grows every 4 stages |
| mid | Medium | Walkers + one flier per lane; elites in alternate lanes from Stage 3 |
| final | Hard to Break | Extra walkers, fliers, an elite per lane; boss + escorts on boss stages |

- **Regular enemy scaling:** HP × (1 + 0.08 × (stage − 1)), damage × (1 + 0.05 × (stage − 1)); the mid wave adds +10%, the final wave +20%.
- **Spawn gap:** 1500 ms, 50 ms shorter per stage, minimum 600 ms.
- **Boss stages:** `isBossStage(stage)` → `stage === 1 || stage % 5 === 0`.
  - **Stage 1:** The pool's `warden` at base stats with 1 escort: a moderate, learnable boss.
  - **Milestones:** `tier = stage / 5`. The pool's `boss` gets HP × (1 + 0.75·tier), damage × (1 + 0.25·tier), attack speed × (1 + 0.1·tier), with `2 + tier` escorts.
  - The boss spawns in `bossLaneOf(stage)` (varies by stage, deterministic; escorts flank it), at least `BOSS_WARNING_MS` (3 s) after the final wave starts. Read the lane from the `bossIncoming` event, never assume lane 2.

### Wave runner (`src/core/waves/runner.ts`)

- Progress is stored on `BattleState.waves` (`WaveProgress`), so the HUD can read it and the replay hash covers it.
- Each wave: **countdown** (3 s) → **spawning** → **clearing** → next wave.
- A non-final wave moves on when its enemies are gone, or 25 s after its last spawn.
- The final wave must be fully cleared.
- If unit caps block a spawn, it retries on the next tick.

### Win / loss

- **Victory:** Enemy Fort HP reaches 0, **or** all 3 waves (including any boss) are cleared.
- **Defeat:** Player Fort HP reaches 0.

### Contract changes (`src/core/types.ts`)

- New: `UnitScale`, `EnemyPool`, `WaveStatus`, `WaveProgress`.
- `WaveSpawn.scale` (optional).
- `UnitState`: `maxHp`, `power`, `haste`, `isBoss`.
- `BattleState.waves`.
- New events: `waveStarted` (`waveIndex`, `kind`, `difficulty`), `bossIncoming` (`stage`, `tier`, `lane`, `monsterId`), `wavesCleared`.
- `spawnUnit` takes optional `scale` and `isBoss` arguments.

## Usage

```ts
import { buildStageDef } from '@core/waves/stages.ts';
import { createStageSession, stageTickHook } from '@core/waves/runner.ts';

const stage = buildStageDef(5, enemyPool);            // enemyPool from @data
const session = createStageSession(config, catalog, stage);
// each frame: const events = session.advance(deltaMs);

// replay:
runReplay(session.replayLog, catalog, session.state.tick, stageTickHook(stage, catalog));
```

## Acceptance Criteria

- [x] `buildStageDef` works for any stage ≥ 1; boss flags match `isBossStage`.
- [x] Waves run normal (Easy) → mid (Medium) → final (Hard to Break), each covering all 5 lanes and growing in size.
- [x] Boss stats scale with tier; Stage 1 stays moderate.
- [x] `waveStarted`, `bossIncoming` and `wavesCleared` events fire; clearing all waves gives victory.
- [x] `npm run check:sim` covers stage building, the wave runner, and an exact replay with waves running.
- [x] `npm run typecheck` and `npm run build` pass.

## Follow-ups

- Codex: export an `EnemyPool` from `src/data/stages/` once the roster exists.
- OC: show `state.waves` (wave name, countdown) and boss badges from `isBossStage`.
- AGY: banners and VFX on `waveStarted` / `bossIncoming`; boss visuals from `UnitState.isBoss`.
- Balance pass on the scaling numbers once real roster stats exist.
