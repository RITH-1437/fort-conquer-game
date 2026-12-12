/**
 * Wave runner (Task 02). Runs a StageDef's 3 waves inside a battle.
 *
 * Progress lives on BattleState.waves, so it is part of the replay hash and
 * visible to the HUD. Every decision depends only on battle state and the
 * StageDef, which keeps replays exact.
 *
 * Per wave: countdown → spawning → clearing → next wave.
 * The final wave must be fully cleared; earlier waves also advance after
 * WAVE_TIMEOUT_MS so a stalled lane cannot freeze the stage.
 *
 * Victory: Enemy Fort HP reaches 0, OR all 3 waves (including any boss) are
 * cleared. Defeat: Player Fort HP reaches 0.
 */
import { createBattleSession, type BattleSession } from '../battle/session.ts';
import { spawnUnit } from '../battle/simulation.ts';
import {
  WAVE_DIFFICULTY,
  type BattleConfig,
  type BattleEvent,
  type BattleState,
  type EnemyPool,
  type LaneIndex,
  type MonsterCatalog,
  type MonsterId,
  type StageDef,
} from '../types.ts';
import { spawnGapMs, stageScale } from './stages.ts';

const ENDLESS_LANES: readonly LaneIndex[] = [2, 0, 4, 1, 3];

const pickEndlessMonster = (pool: EnemyPool, index: number): MonsterId | undefined => {
  if (index % 5 === 4 && pool.elites.length > 0) {
    return pool.elites[Math.floor(index / 5) % pool.elites.length];
  }
  if (index % 3 === 2 && pool.fliers.length > 0) {
    return pool.fliers[Math.floor(index / 3) % pool.fliers.length];
  }
  return pool.walkers[index % pool.walkers.length];
};

/** Pause before each wave, for the HUD banner. */
export const WAVE_COUNTDOWN_MS = 3000;
/** After a non-final wave's last spawn, move on even if enemies remain. */
export const WAVE_TIMEOUT_MS = 25_000;

export const startStage = (state: BattleState, stage: StageDef): void => {
  state.waves = {
    stage: stage.stage,
    isBoss: stage.isBoss,
    bossTier: stage.bossTier,
    waveIndex: 0,
    status: 'countdown',
    waveStartAtMs: state.timeMs + WAVE_COUNTDOWN_MS,
    spawned: 0,
    lastSpawnAtMs: state.timeMs,
    endlessSpawned: 0,
  };
};

const enemiesAlive = (state: BattleState): boolean => state.units.some((u) => u.side === 'enemy');

/** Advances wave progress by one tick. Call before stepBattle. */
export const stepWaves = (
  state: BattleState,
  catalog: MonsterCatalog,
  stage: StageDef,
  events: BattleEvent[],
): void => {
  const progress = state.waves;
  if (!progress || state.outcome !== 'ongoing') return;
  const wave = stage.waves[progress.waveIndex];
  if (!wave) return;

  if (progress.status === 'countdown') {
    if (state.timeMs < progress.waveStartAtMs) return;
    progress.status = 'spawning';
    events.push({
      type: 'waveStarted',
      waveIndex: progress.waveIndex,
      kind: wave.kind,
      difficulty: WAVE_DIFFICULTY[wave.kind],
    });
    const boss = wave.spawns.find((s) => s.isBoss);
    if (boss) {
      events.push({ type: 'bossIncoming', stage: stage.stage, tier: stage.bossTier, lane: boss.lane, monsterId: boss.monsterId });
    }
  }

  if (progress.status === 'spawning') {
    while (progress.spawned < wave.spawns.length) {
      const spawn = wave.spawns[progress.spawned]!;
      if (progress.waveStartAtMs + spawn.atMs > state.timeMs) break;
      const placed = spawnUnit(state, catalog, 'enemy', spawn.monsterId, spawn.lane, events, spawn.scale, spawn.isBoss ?? false);
      // Unit cap reached: retry this spawn next tick.
      if (typeof placed === 'string' && placed !== 'unknown-monster') break;
      progress.spawned++;
      progress.lastSpawnAtMs = state.timeMs;
    }
    if (progress.spawned >= wave.spawns.length) progress.status = 'clearing';
    return;
  }

  if (progress.status === 'clearing') {
    const isFinal = progress.waveIndex === stage.waves.length - 1;
    const alive = enemiesAlive(state);
    if (isFinal) {
      // Infinite enemy reinforcements while the Enemy Fort still has HP:
      // victory requires destroying the Enemy Fort (state.forts.enemy.hp <= 0).
      if (state.forts.enemy.hp > 0 && stage.endlessPool) {
        const gap = spawnGapMs(stage.stage);
        if (state.timeMs - progress.lastSpawnAtMs >= gap) {
          const idx = progress.endlessSpawned ?? 0;
          const monsterId = pickEndlessMonster(stage.endlessPool, idx);
          const lane = ENDLESS_LANES[idx % ENDLESS_LANES.length]!;
          if (monsterId) {
            const placed = spawnUnit(
              state,
              catalog,
              'enemy',
              monsterId,
              lane,
              events,
              stageScale(stage.stage, 'final'),
              false,
            );
            if (typeof placed !== 'string') {
              progress.endlessSpawned = idx + 1;
              progress.lastSpawnAtMs = state.timeMs;
            }
          }
        }
      }
      return;
    }
    if (alive && state.timeMs - progress.lastSpawnAtMs < WAVE_TIMEOUT_MS) return;
    progress.waveIndex++;
    progress.status = 'countdown';
    progress.spawned = 0;
    progress.waveStartAtMs = state.timeMs + WAVE_COUNTDOWN_MS;
  }
};

/**
 * beforeTick hook for createBattleSession / runReplay. Starts the stage on
 * the first tick, then advances waves every tick.
 */
export const stageTickHook =
  (stage: StageDef, catalog: MonsterCatalog) =>
  (state: BattleState, events: BattleEvent[]): void => {
    if (!state.waves) startStage(state, stage);
    stepWaves(state, catalog, stage, events);
  };

/** A battle session that runs a stage's waves. Entry point for stage battles. */
export const createStageSession = (
  config: BattleConfig,
  catalog: MonsterCatalog,
  stage: StageDef,
): BattleSession => createBattleSession(config, catalog, stageTickHook(stage, catalog));
