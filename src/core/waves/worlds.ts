/**
 * Worlds: the 100-stage campaign is 10 worlds of 10 stages each. Every world
 * has its own battlefield background; its 5th and 10th stages are boss stages
 * (see isBossStage), so each world ends on a boss.
 *
 * Plain data, headless: rendering maps `WorldDef.id` to a background image.
 */
export const STAGES_PER_WORLD = 10;
export const WORLD_COUNT = 10;
export const MAX_STAGE = STAGES_PER_WORLD * WORLD_COUNT;

export interface WorldDef {
  /** 1..WORLD_COUNT */
  readonly index: number;
  /** Stable id, also the background name (`<id>-wave.png`). */
  readonly id: string;
  readonly name: string;
  readonly firstStage: number;
  readonly lastStage: number;
}

/** Ordered from gentle to harsh. Ids match the files in public/assets/backgrounds/. */
const WORLD_IDS: readonly (readonly [string, string])[] = [
  ['grass', 'Grassland'],
  ['normal', 'Highway'],
  ['sand', 'Desert'],
  ['smooth', 'Cloud Silk'],
  ['glass', 'Glass Sea'],
  ['ice', 'Frost Field'],
  ['crirm', 'Stone Waste'],
  ['moon', 'Moon'],
  ['lava', 'Lava Rift'],
  ['sun', 'Sun Core'],
];

export const WORLDS: readonly WorldDef[] = WORLD_IDS.map(([id, name], i) => ({
  index: i + 1,
  id,
  name,
  firstStage: i * STAGES_PER_WORLD + 1,
  lastStage: (i + 1) * STAGES_PER_WORLD,
}));

/** Keeps a stage number inside 1..MAX_STAGE. */
export const clampStage = (stage: number): number => Math.min(MAX_STAGE, Math.max(1, Math.floor(stage)));

/** The world a stage belongs to (stages past MAX_STAGE stay in the last world). */
export const worldOf = (stage: number): WorldDef => WORLDS[Math.floor((clampStage(stage) - 1) / STAGES_PER_WORLD)]!;

/** Position inside its world, 1..STAGES_PER_WORLD. */
export const stageInWorld = (stage: number): number => ((clampStage(stage) - 1) % STAGES_PER_WORLD) + 1;

/** Short label such as "3-4" (world 3, stage 4). */
export const stageLabel = (stage: number): string => `${worldOf(stage).index}-${stageInWorld(stage)}`;
