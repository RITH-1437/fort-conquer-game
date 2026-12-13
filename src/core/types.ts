/**
 * Shared contracts for Fort Conquer Rebuild.
 *
 * Owner: CC. Every agent imports from here; change it only through CC
 * (open an [OPEN] note in docs/cc/ if you need a new field).
 *
 * Rules for this file:
 * - Types and plain constants only. No Phaser, no DOM, no runtime logic.
 * - Erasable syntax only (no enums, namespaces or parameter properties),
 *   so src/core runs headless in Node with native type stripping.
 */

// ---------------------------------------------------------------------------
// Battlefield
// ---------------------------------------------------------------------------

export const LANE_COUNT = 5;
export type LaneIndex = 0 | 1 | 2 | 3 | 4;
export const LANES: readonly LaneIndex[] = [0, 1, 2, 3, 4];

/** Which side a unit or fort belongs to. */
export type Side = 'player' | 'enemy';

/**
 * Lane position runs from 0 (player fort line) to 1 (enemy fort line).
 * Player units move toward 1, enemy units toward 0.
 */
export type LanePosition = number;

// ---------------------------------------------------------------------------
// Monsters
// ---------------------------------------------------------------------------

export type MonsterId = string;

/** walk units are ground units; fly units travel on the elevated air layer. */
export type Movement = 'walk' | 'fly';

/** The layer a unit occupies: walk → ground, fly → air. */
export type Layer = 'ground' | 'air';
export const LAYER_OF: Readonly<Record<Movement, Layer>> = { walk: 'ground', fly: 'air' };

/** Store grouping. Hybrid is used for Monster Lab results. */
export type MonsterType = 'Beast' | 'Avian' | 'Celestial' | 'Drake' | 'Hybrid';

export type Element = 'physical' | 'fire' | 'radiant' | 'wind';

/**
 * Player-cast battle skills bought with profile coins in the battle HUD.
 * Coins are meta currency, so the UI checks/deducts them; the simulation only
 * enforces the in-battle cooldown and applies the damage.
 */
export type BattleSkillId = 'lightning' | 'fireball' | 'beastClaws';

export interface AttackProfile {
  /** Damage per hit against units. */
  readonly damage: number;
  /** Reach in lane-position units (0..1). Melee ≈ 0.03, ranged ≈ 0.1+. */
  readonly range: number;
  /** Milliseconds between hits. */
  readonly intervalMs: number;
  /** Layers this unit can hit. A walk melee unit is usually ['ground']. */
  readonly targets: readonly Layer[];
}

export interface SkillDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly element: Element;
}

export interface MonsterDef {
  readonly id: MonsterId;
  readonly name: string;
  readonly type: MonsterType;
  /** Free-text battlefield role, e.g. "Skirmisher", "Vanguard". */
  readonly role: string;
  readonly movement: Movement;
  /** Max HP. */
  readonly durability: number;
  /** Lane-position units per second. */
  readonly speed: number;
  readonly attack: AttackProfile;
  /**
   * Damage dealt to the shared Fort HP when this unit first reaches a fort
   * line (the breach hit). It then stays and keeps attacking the fort with
   * its normal attack until it is killed.
   */
  readonly breachDamage: number;
  /** Battle points needed to summon. Baseline: Dog 2, Tiger 5, Lion 6. */
  readonly cost: number;
  /** Per-card cooldown after a summon, scaled to strength/cost. */
  readonly summonCooldownMs: number;
  readonly element: Element;
  readonly skill?: SkillDef;
}

/** Lookup table the simulation receives; built by src/data (Codex). */
export type MonsterCatalog = Readonly<Record<MonsterId, MonsterDef>>;

// ---------------------------------------------------------------------------
// Monster Lab fusion (data owned by Codex, Task 03)
// ---------------------------------------------------------------------------

/** Head = skill/magic, Body = durability & walk/fly frame, Limbs = combat style & cadence. */
export type AnatomyPart = 'head' | 'body' | 'limbs';

export interface FusionRecipe {
  readonly id: string;
  /** Order-independent: matched as a multiset. */
  readonly ingredients: readonly [MonsterId, MonsterId, MonsterId];
  readonly result: MonsterId;
  /** Which ingredient contributes each anatomy part. */
  readonly anatomy: Readonly<Record<AnatomyPart, MonsterId>>;
}

// ---------------------------------------------------------------------------
// Economy
// ---------------------------------------------------------------------------

export type GeneratorLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export const MAX_GENERATOR_LEVEL: GeneratorLevel = 10;
export type GeneratorUpgradeLevel = Exclude<GeneratorLevel, 1>;

/** Battle points per second for each generator level (1 → 10 pts/s across 10 levels). */
export const GENERATOR_RATES: Readonly<Record<GeneratorLevel, number>> = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
  7: 7,
  8: 8,
  9: 9,
  10: 10,
};

/** Cost to upgrade *to* the given level. */
export type GeneratorUpgradeCosts = Readonly<Record<GeneratorUpgradeLevel, number>>;

export interface StoreItem {
  readonly monsterId: MonsterId;
  readonly type: MonsterType;
  /** Price in store currency (separate from battle points). */
  readonly price: number;
}

// ---------------------------------------------------------------------------
// Waves & stages (rules owned by CC, Task 02)
// ---------------------------------------------------------------------------

export type WaveKind = 'normal' | 'mid' | 'final';
export type WaveDifficulty = 'Easy' | 'Medium' | 'Hard to Break';
export const WAVE_ORDER: readonly WaveKind[] = ['normal', 'mid', 'final'];
export const WAVE_DIFFICULTY: Readonly<Record<WaveKind, WaveDifficulty>> = {
  normal: 'Easy',
  mid: 'Medium',
  final: 'Hard to Break',
};

/** Critical / Final Boss stage: Stage 1 and every multiple of 5. */
export const isBossStage = (stage: number): boolean => stage === 1 || stage % 5 === 0;

/** Per-unit stat multipliers used by stage and boss scaling. All default to 1. */
export interface UnitScale {
  /** Multiplies durability (max HP). */
  readonly hp?: number;
  /** Multiplies attack damage and breach damage. */
  readonly power?: number;
  /** Divides the attack interval (higher = faster strikes). */
  readonly haste?: number;
  /** Multiplies movement speed along the lane (default 1). */
  readonly speed?: number;
}

export interface WaveSpawn {
  readonly monsterId: MonsterId;
  readonly lane: LaneIndex;
  /** Offset from the start of the wave. */
  readonly atMs: number;
  readonly isBoss?: boolean;
  readonly scale?: UnitScale;
}

export interface WaveDef {
  readonly kind: WaveKind;
  readonly spawns: readonly WaveSpawn[];
}

export interface StageDef {
  readonly stage: number;
  readonly isBoss: boolean;
  /** stage / 5 for milestone stages, 0 otherwise (Stage 1 uses its own intro tuning). */
  readonly bossTier: number;
  readonly waves: readonly WaveDef[];
  /** Enemy pool used for endless reinforcements while Enemy Fort HP > 0. */
  readonly endlessPool?: EnemyPool;
}

/**
 * Enemy monsters a stage may use. Supplied by src/data (Codex) so the core
 * never hard-codes roster ids.
 */
export interface EnemyPool {
  /** Basic walk units for every wave. */
  readonly walkers: readonly MonsterId[];
  /** fly units, introduced from the mid wave. */
  readonly fliers: readonly MonsterId[];
  /** Tougher escorts for mid/final waves. */
  readonly elites: readonly MonsterId[];
  /** Stage 1 introductory mini-boss. */
  readonly warden: MonsterId;
  /** Milestone boss for stage % 5 === 0. */
  readonly boss: MonsterId;
}

export type WaveStatus = 'countdown' | 'spawning' | 'clearing' | 'cleared';

/** Wave progress, stored on BattleState so it is replayed and hashed. */
export interface WaveProgress {
  readonly stage: number;
  readonly isBoss: boolean;
  readonly bossTier: number;
  /** Index into StageDef.waves (0 = normal, 1 = mid, 2 = final). */
  waveIndex: number;
  status: WaveStatus;
  /** Simulation time the current wave started (or will start, during countdown). */
  waveStartAtMs: number;
  /** How many of the current wave's spawns have been placed. */
  spawned: number;
  /** Time the last spawn of the current wave was placed. */
  lastSpawnAtMs: number;
  /** Count of endless reinforcement spawns placed after Wave 3 finishes while Enemy Fort stands. */
  endlessSpawned?: number;
}

// ---------------------------------------------------------------------------
// Battle configuration
// ---------------------------------------------------------------------------

export interface DefenderHeroConfig {
  /** Short attack range from the player fort line (`position <= range`, e.g. 0.26). */
  readonly range: number;
  /** Base arrow damage per shot. */
  readonly damage: number;
  /** Milliseconds between shots. */
  readonly intervalMs: number;
  /** Unit layers the hero's arrows can hit (ground & air). */
  readonly targets: readonly Layer[];
}

export interface DefenderHeroState {
  nextAttackAtMs: number;
  targetUid: UnitUid | null;
  shotsFired: number;
}

export interface BattleConfig {
  readonly seed: number;
  /** Fixed simulation step. */
  readonly tickMs: number;
  readonly playerFortHp: number;
  readonly enemyFortHp: number;
  readonly startingPoints: number;
  /** Points stop accumulating at this cap. */
  readonly pointCap: number;
  readonly generatorUpgradeCosts: GeneratorUpgradeCosts;
  /**
   * Generator level the battle starts at (default 1). Set from the player's
   * Store upgrades; the in-battle upgrade can still raise it further.
   */
  readonly startingGeneratorLevel?: GeneratorLevel;
  /** Max active units per side per lane. */
  readonly unitCapPerLane: number;
  /** Max active units per side across all lanes. */
  readonly unitCapTotal: number;
  /** Damage varies by ±this fraction, rolled from the seeded RNG. */
  readonly damageVariance: number;
  /** Optional short-range Archer Defender Hero stationed at the Player Tower. */
  readonly defenderHero?: DefenderHeroConfig;
}

// ---------------------------------------------------------------------------
// Battle state (headless simulation output; read-only for UI/rendering)
// ---------------------------------------------------------------------------

export type UnitUid = number;

export interface UnitState {
  readonly uid: UnitUid;
  readonly defId: MonsterId;
  readonly side: Side;
  readonly lane: LaneIndex;
  readonly layer: Layer;
  position: LanePosition;
  hp: number;
  readonly maxHp: number;
  /** Multiplies attack and breach damage (stage/boss scaling). */
  readonly power: number;
  /** Divides the attack interval. */
  readonly haste: number;
  /** Multiplies lane movement speed (wave pacing). */
  readonly speedMul: number;
  readonly isBoss: boolean;
  /** Simulation time when the unit may attack again. */
  nextAttackAtMs: number;
  /** What the unit did on the last tick, for rendering. Sieging a fort counts as 'attacking'. */
  activity: 'advancing' | 'attacking' | 'blocked';
  /**
   * True once the unit has reached the enemy fort line. It stays there and
   * keeps attacking the fort until it dies (enemy units still come first).
   */
  atFort: boolean;
  targetUid: UnitUid | null;
}

export interface FortState {
  hp: number;
  readonly maxHp: number;
}

export interface EconomyState {
  points: number;
  generatorLevel: GeneratorLevel;
}

export type BattleOutcome = 'ongoing' | 'victory' | 'defeat';

export interface BattleState {
  readonly config: BattleConfig;
  tick: number;
  timeMs: number;
  /** Internal RNG state; advance only through src/core/replay/rng.ts. */
  rngState: number;
  nextUid: UnitUid;
  units: UnitState[];
  forts: Record<Side, FortState>;
  economy: EconomyState;
  /** Simulation time when each card can be summoned again. */
  cardReadyAtMs: Record<MonsterId, number>;
  /** Simulation time when each coin skill can be cast again. */
  skillReadyAtMs: Record<BattleSkillId, number>;
  /** Null in free battles; set by the wave system for stage battles. */
  waves: WaveProgress | null;
  /** Short-range Archer Defender Hero stationed at the Player Tower. */
  defenderHero: DefenderHeroState;
  outcome: BattleOutcome;
}

// ---------------------------------------------------------------------------
// Player actions (input) and battle events (output)
// ---------------------------------------------------------------------------

export type BattleAction =
  | { readonly type: 'summon'; readonly monsterId: MonsterId; readonly lane: LaneIndex }
  | { readonly type: 'upgradeGenerator' }
  | { readonly type: 'castSkill'; readonly skill: BattleSkillId };

export type RejectReason =
  | 'battle-over'
  | 'unknown-monster'
  | 'not-enough-points'
  | 'card-cooldown'
  | 'lane-cap'
  | 'total-cap'
  | 'generator-max'
  | 'skill-cooldown';

export type BattleEvent =
  | { readonly type: 'unitSpawned'; readonly uid: UnitUid; readonly side: Side; readonly defId: MonsterId; readonly lane: LaneIndex }
  | { readonly type: 'actionRejected'; readonly action: BattleAction; readonly reason: RejectReason }
  | { readonly type: 'attack'; readonly attacker: UnitUid; readonly target: UnitUid; readonly damage: number }
  | { readonly type: 'heroAttack'; readonly target: UnitUid; readonly lane: LaneIndex; readonly damage: number }
  | { readonly type: 'unitDied'; readonly uid: UnitUid; readonly side: Side; readonly lane: LaneIndex }
  | {
      readonly type: 'fortDamaged';
      readonly side: Side;
      readonly lane: LaneIndex;
      readonly damage: number;
      readonly hpLeft: number;
      readonly by: UnitUid;
      /** 'breach': the first hit on arrival (breachDamage). 'siege': each later attack on the fort. */
      readonly hit: 'breach' | 'siege';
    }
  | { readonly type: 'generatorUpgraded'; readonly level: GeneratorLevel; readonly rate: number }
  | {
      readonly type: 'skillCast';
      readonly skill: BattleSkillId;
      /** Enemy units damaged by the cast, in hit order. */
      readonly hits: readonly { readonly uid: UnitUid; readonly damage: number }[];
    }
  | { readonly type: 'waveStarted'; readonly waveIndex: number; readonly kind: WaveKind; readonly difficulty: WaveDifficulty }
  | { readonly type: 'bossIncoming'; readonly stage: number; readonly tier: number; readonly lane: LaneIndex; readonly monsterId: MonsterId }
  | { readonly type: 'wavesCleared'; readonly stage: number }
  | { readonly type: 'outcome'; readonly outcome: Exclude<BattleOutcome, 'ongoing'> };

// ---------------------------------------------------------------------------
// Replay
// ---------------------------------------------------------------------------

export interface ReplayEntry {
  /** Tick on which the action is applied (before movement/combat). */
  readonly tick: number;
  readonly action: BattleAction;
}

export interface ReplayLog {
  readonly version: 1;
  readonly config: BattleConfig;
  readonly entries: readonly ReplayEntry[];
}
