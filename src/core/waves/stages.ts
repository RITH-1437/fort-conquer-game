/**
 * Stage builder (Task 02): turns a stage number and an enemy pool into a
 * StageDef with 3 escalating waves across all 5 lanes.
 *
 * Pure and deterministic: the same (stage, pool) always gives the same
 * StageDef, so stages need no stored data and replays stay exact.
 */
import {
  LANES,
  WAVE_ORDER,
  isBossStage,
  type EnemyPool,
  type LaneIndex,
  type MonsterId,
  type StageDef,
  type UnitScale,
  type WaveDef,
  type WaveKind,
  type WaveSpawn,
} from '../types.ts';

/** Lane order used to spread spawns: centre first, then alternating outward. */
const LANE_SPREAD: readonly LaneIndex[] = [2, 0, 4, 1, 3];

/**
 * Final Boss lane for a stage: varies stage to stage instead of always the
 * centre. Derived from the stage number by an integer hash (no Math.random),
 * so a stage always gets the same lane and replays stay exact.
 */
export const bossLaneOf = (stage: number): LaneIndex => {
  let h = Math.imul(stage ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return LANES[h % LANES.length]!;
};

/** Escort lanes: nearest to the boss lane first, so escorts flank the boss. */
const escortLanesFor = (bossLane: LaneIndex): readonly LaneIndex[] =>
  [...LANES].sort((a, b) => Math.abs(a - bossLane) - Math.abs(b - bossLane) || a - b).filter((l) => l !== bossLane).concat(bossLane);

/** The boss spawns at least this long after its wave starts, after a warning banner. */
export const BOSS_WARNING_MS = 3000;

/** Milestone tier: stage / 5 for stages 5, 10, 15…; 0 otherwise (incl. Stage 1). */
export const bossTierOf = (stage: number): number => (stage % 5 === 0 ? stage / 5 : 0);

/** Stage-wide multiplier for regular enemies; Wave 1 starts slow, Wave 2 ramps up, Wave 3 presses hard. */
export const stageScale = (stage: number, wave: WaveKind): UnitScale => {
  const waveBoost = wave === 'normal' ? 1 : wave === 'mid' ? 1.12 : 1.25;
  const speed = wave === 'normal' ? 0.78 : wave === 'mid' ? 1 : 1.05;
  return {
    hp: round2((1 + 0.08 * (stage - 1)) * waveBoost),
    power: round2((1 + 0.05 * (stage - 1)) * waveBoost),
    speed,
  };
};

/**
 * Hard-to-break Final Boss stats for every stage: strictly 5× to 10× stronger
 * than a normal Wave 3 beast on that stage (steady speed = 1).
 */
export const bossScale = (stage: number): UnitScale => {
  const normal = stageScale(stage, 'final');
  const tier = bossTierOf(stage);
  const stageFactor = Math.min(1, (stage - 1) / 20);
  const milestoneBonus = tier > 0 ? Math.min(2.5, 0.75 + 0.35 * tier) : 0;
  const bossMul = Math.min(10, round2(5 + 3.5 * stageFactor + milestoneBonus));
  const powerMul = Math.min(5, round2(2.5 + 1.5 * stageFactor + (tier > 0 ? 0.5 : 0)));
  return {
    hp: round2((normal.hp ?? 1) * bossMul),
    power: round2((normal.power ?? 1) * powerMul),
    haste: round2(1 + Math.min(0.35, 0.05 * tier)),
    speed: 1,
  };
};

/** Escorts that march with the Final Boss in Wave 3. */
export const escortCount = (stage: number): number => 3 + Math.floor(stage / 5);

const round2 = (n: number): number => Math.round(n * 100) / 100;

const pick = (list: readonly MonsterId[], i: number): MonsterId | undefined => list[i % list.length];

interface PlannedSpawn {
  readonly monsterId: MonsterId;
  readonly lane: LaneIndex;
  readonly scale: UnitScale;
  readonly isBoss?: boolean;
}

/** Builds one wave's unit list, before timing is assigned. */
const planWave = (stage: number, kind: WaveKind, pool: EnemyPool): PlannedSpawn[] => {
  const perLane = 1 + Math.floor((stage - 1) / 4) + (kind === 'final' ? 1 : 0);
  const scale = stageScale(stage, kind);
  const planned: PlannedSpawn[] = [];
  let n = 0;

  for (let round = 0; round < perLane; round++) {
    for (const lane of LANE_SPREAD) {
      const id = pick(pool.walkers, n++);
      if (id) planned.push({ monsterId: id, lane, scale });
    }
  }

  if (kind !== 'normal') {
    // Mixed walk + fly pressure from the mid wave on.
    LANE_SPREAD.forEach((lane, i) => {
      const id = pick(pool.fliers, stage + i);
      if (id) planned.push({ monsterId: id, lane, scale });
    });
  }

  if ((kind === 'mid' && stage >= 3) || kind === 'final') {
    const lanes = kind === 'mid' ? LANE_SPREAD.filter((_, i) => i % 2 === 0) : LANE_SPREAD;
    lanes.forEach((lane, i) => {
      const id = pick(pool.elites, stage + i);
      if (id) planned.push({ monsterId: id, lane, scale });
    });
  }

  if (kind === 'final') {
    const escortScale = { ...scale, hp: round2((scale.hp ?? 1) * 1.25), speed: 1 };
    const bossLane = bossLaneOf(stage);
    const escortLanes = escortLanesFor(bossLane);
    for (let i = 0; i < escortCount(stage); i++) {
      const id = pick(pool.elites, i) ?? pick(pool.walkers, i);
      const lane = escortLanes[i % escortLanes.length] ?? bossLane;
      if (id) planned.push({ monsterId: id, lane, scale: escortScale });
    }
    planned.push({
      monsterId: stage === 1 ? pool.warden : pool.boss,
      lane: bossLane,
      scale: bossScale(stage),
      isBoss: true,
    });
  }

  return planned;
};

/** Gap between consecutive spawns; tighter on later stages. */
export const spawnGapMs = (stage: number): number => Math.max(600, 1500 - 50 * (stage - 1));

const timeWave = (stage: number, kind: WaveKind, planned: PlannedSpawn[]): WaveDef => {
  const gap = spawnGapMs(stage);
  const spawns: WaveSpawn[] = planned.map((p, i) => ({
    monsterId: p.monsterId,
    lane: p.lane,
    atMs: p.isBoss ? Math.max(BOSS_WARNING_MS, i * gap) : i * gap,
    scale: p.scale,
    ...(p.isBoss ? { isBoss: true } : {}),
  }));
  spawns.sort((a, b) => a.atMs - b.atMs);
  return { kind, spawns };
};

export const buildStageDef = (stage: number, pool: EnemyPool): StageDef => {
  if (!Number.isInteger(stage) || stage < 1) throw new Error(`Invalid stage: ${stage}`);
  if (pool.walkers.length === 0) throw new Error('EnemyPool.walkers must not be empty');

  return {
    stage,
    isBoss: isBossStage(stage),
    bossTier: bossTierOf(stage),
    waves: WAVE_ORDER.map((kind) => timeWave(stage, kind, planWave(stage, kind, pool))),
    endlessPool: pool,
  };
};

/** Lanes that receive at least one spawn in a wave (should be all 5). */
export const lanesCovered = (wave: WaveDef): LaneIndex[] =>
  LANES.filter((lane) => wave.spawns.some((s) => s.lane === lane));
