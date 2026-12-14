/**
 * Player profile: owned beasts, Lab hybrids and their upgrade tiers, and
 * stage progress. Saved in the browser (localStorage).
 *
 * The rules here are pure functions (no Phaser, no DOM) so they are easy to
 * check headless; only loadProfile / saveProfile touch storage.
 *
 * Monster Lab loop:
 * - A fusion uses 3 beasts of one type: all walk or all fly. The same
 *   beast may be used more than once if the recipe says so.
 * - Fusing a recipe's 3 ingredients consumes them.
 * - The first fusion unlocks the hybrid at tier 1; fusing the same recipe
 *   again upgrades it (+1 tier, up to MAX_HYBRID_TIER).
 * - Higher tiers make the hybrid stronger in battle (tieredCatalog).
 * - Winning stages earns coins and more beasts to keep fusing.
 *
 * Store loop:
 * - A new player owns only the Dog.
 * - Coins from battles buy new beasts (each unlocks at a stage, weak beasts
 *   first: see src/data/monsters/unlocks.ts), extra Lab copies, and
 *   generator upgrades. Battles start at the bought generator level.
 */
import type { DefenderHeroConfig, FusionRecipe, GeneratorLevel, GeneratorUpgradeLevel, MonsterCatalog, MonsterDef, MonsterId, Movement } from '../../core/types.ts';
import { GENERATOR_RATES, MAX_GENERATOR_LEVEL } from '../../core/types.ts';
import { MAX_STAGE } from '../../core/waves/worlds.ts';
import { BASE_MONSTERS } from '../../data/monsters/base.ts';
import { HYBRID_MONSTERS } from '../../data/fusion/hybrids.ts';
import { STARTER_BEASTS, storeUnlockStage } from '../../data/monsters/unlocks.ts';
import { storePriceFor } from '../../data/store/store.ts';

export const PROFILE_VERSION = 3;
/** Hybrids upgrade up to 10 tiers (★1–★5 via normal fusion; ★5→★6→★7→★8→★9→★10 MAX via 3× identical same-star copies only; ★10 cannot fuse again). */
export const MAX_HYBRID_TIER = 10;
/** Starting at ★5, only 3 identical same-star hybrids (A★5+A★5+A★5 → A★6, …, A★9+A★9+A★9 → A★10) can ascend further. */
export const SAME_STAR_MIN_TIER = 5;
/** Base beasts can star-evolve up to ★3 (A+A+A → A★2, A★2+A+A or A★2+A★2+A★2 → A★3). */
export const MAX_BEAST_STAR = 3;
export type BeastStar = 1 | 2 | 3;

const EVOLVED_KEY_RE = /^(.+)__s([23])$/;
const HYBRID_COPY_KEY_RE = /^(.+)__h([5-9]|10)$/;

/** Builds the canonical copy-bucket key for a high-star hybrid (`★5`..`★10`). */
export const hybridCopyKey = (hybridId: MonsterId, star: number): MonsterId => `${hybridId}__h${star}`;

/** Parses a high-star hybrid copy key (`apexChimera__h5`..`__h10`), or returns null. */
export const parseHybridCopyKey = (
  id: MonsterId,
): { readonly hybridId: MonsterId; readonly star: number } | null => {
  const match = HYBRID_COPY_KEY_RE.exec(id);
  if (!match) return null;
  return { hybridId: match[1]!, star: Number(match[2]) };
};

/** True when `id` is a high-star hybrid copy bucket key (`<hybridId>__h5`..`__h10`). */
export const isHybridCopyId = (id: MonsterId): boolean => HYBRID_COPY_KEY_RE.test(id);

/** Splits a beast key (`dog`, `dog__s2`, `dog__s3`) into its base monster id and star tier. */
export const parseBeastKey = (id: MonsterId): { readonly baseId: MonsterId; readonly star: BeastStar } => {
  const match = EVOLVED_KEY_RE.exec(id);
  if (!match) return { baseId: id, star: 1 };
  return { baseId: match[1]!, star: Number(match[2]) as 2 | 3 };
};

/** Builds the canonical key for a base beast at star tier 1, 2, or 3. */
export const beastKey = (baseId: MonsterId, star: BeastStar): MonsterId =>
  star === 1 ? baseId : `${baseId}__s${star}`;

/** True when the id refers to an evolved ★2 or ★3 base beast. */
export const isEvolvedBeastId = (id: MonsterId): boolean => parseBeastKey(id).star > 1;
/** Battle deck size (keys Q W E R T Y). */
export const DECK_SIZE = 6;

const STORAGE_KEY = 'fort-conquer.profile';
/** Copies of each starter beast a new player gets (1 Dog → Storage 1/3, leaving 2 free slots). */
const STARTING_COUNT = 1;
/** Coin price of each generator upgrade (levels 2..10) bought in the Store. */
export const GENERATOR_COIN_PRICES: Readonly<Record<GeneratorUpgradeLevel, number>> = {
  2: 12,
  3: 22,
  4: 35,
  5: 50,
  6: 70,
  7: 95,
  8: 125,
  9: 160,
  10: 200,
};

/** Player fort (Town Hall) HP at each fort level 1..10 (Lv 1 = 1,000 HP → Lv 10 = 10,000 HP). */
export const FORT_HP_BY_LEVEL: readonly number[] = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000];
export const MAX_FORT_LEVEL = FORT_HP_BY_LEVEL.length;
/** Coin price to reach fort level 2..10 (index 0 = level 2). */
export const FORT_COIN_PRICES: readonly number[] = [20, 35, 50, 70, 90, 120, 150, 190, 240];
/**
 * Storage level = fort level (user decision). Beasts each storage level holds
 * (user-specified): Lv1 3, Lv2 5, Lv3 7 … Lv10 25. Storage counts every beast
 * you own: each base beast copy and each hybrid takes 1 slot, so fusing 3
 * beasts into 1 hybrid frees 2 slots.
 */
export const STORAGE_BY_LEVEL: readonly number[] = [3, 5, 7, 10, 12, 15, 18, 20, 22, 25];

export type HeroRankId = 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'National' | 'Monarch';

export interface HeroRankSpec {
  readonly level: number;
  readonly id: HeroRankId;
  readonly label: string;
  readonly badge: string;
  readonly title: string;
  readonly damage: number;
  readonly intervalMs: number;
  readonly range: number;
  /** Coin cost to ascend to this rank (null for the starter E-Rank). */
  readonly upgradeCost: number | null;
  readonly color: string;
  readonly auraHex: number;
  readonly arrowHex: number;
  /** Public path under `public/assets/heroes/`. */
  readonly assetPath: string;
}

/**
 * Defender Hero Archer Hunter-Rank progression:
 * E → D → C → B → A → S → SS → National Level → Monarch Level.
 */
export const HERO_RANKS: readonly HeroRankSpec[] = [
  { level: 1, id: 'E', label: 'E-Rank', badge: 'E-RANK', title: 'Novice Archer', damage: 8, intervalMs: 900, range: 0.26, upgradeCost: null, color: '#94a3b8', auraHex: 0x94a3b8, arrowHex: 0xe2e8f0, assetPath: '/assets/heroes/hero-e.png' },
  { level: 2, id: 'D', label: 'D-Rank', badge: 'D-RANK', title: 'Scout Archer', damage: 12, intervalMs: 840, range: 0.28, upgradeCost: 25, color: '#4ade80', auraHex: 0x22c55e, arrowHex: 0x86efac, assetPath: '/assets/heroes/hero-d.png' },
  { level: 3, id: 'C', label: 'C-Rank', badge: 'C-RANK', title: 'Veteran Ranger', damage: 18, intervalMs: 780, range: 0.30, upgradeCost: 45, color: '#38bdf8', auraHex: 0x0ea5e9, arrowHex: 0x7dd3fc, assetPath: '/assets/heroes/hero-c.png' },
  { level: 4, id: 'B', label: 'B-Rank', badge: 'B-RANK', title: 'Battle Archer', damage: 26, intervalMs: 720, range: 0.32, upgradeCost: 75, color: '#818cf8', auraHex: 0x6366f1, arrowHex: 0xa5b4fc, assetPath: '/assets/heroes/hero-b.png' },
  { level: 5, id: 'A', label: 'A-Rank', badge: 'A-RANK', title: 'Arcane War-Archer', damage: 38, intervalMs: 660, range: 0.35, upgradeCost: 115, color: '#c084fc', auraHex: 0xa855f7, arrowHex: 0xd8b4fe, assetPath: '/assets/heroes/hero-a.png' },
  { level: 6, id: 'S', label: 'S-Rank', badge: 'S-RANK', title: 'Solar Champion', damage: 54, intervalMs: 600, range: 0.38, upgradeCost: 170, color: '#fbbf24', auraHex: 0xf59e0b, arrowHex: 0xfde047, assetPath: '/assets/heroes/hero-s.png' },
  { level: 7, id: 'SS', label: 'SS-Rank', badge: 'SS-RANK', title: 'Volcanic Warlord', damage: 76, intervalMs: 540, range: 0.41, upgradeCost: 240, color: '#fb923c', auraHex: 0xf97316, arrowHex: 0xfdba74, assetPath: '/assets/heroes/hero-ss.png' },
  { level: 8, id: 'National', label: 'National Level', badge: 'NATIONAL', title: 'Sovereign Bowmaster', damage: 108, intervalMs: 480, range: 0.45, upgradeCost: 330, color: '#fb7185', auraHex: 0xf43f5e, arrowHex: 0xfda4af, assetPath: '/assets/heroes/hero-national.png' },
  { level: 9, id: 'Monarch', label: 'Monarch Level', badge: 'MONARCH', title: 'Shadow Monarch', damage: 150, intervalMs: 420, range: 0.50, upgradeCost: 450, color: '#c084fc', auraHex: 0x7c3aed, arrowHex: 0x38bdf8, assetPath: '/assets/heroes/hero-monarch.png' },
];
export const MAX_HERO_LEVEL = HERO_RANKS.length;

export type DefenderHeroKind = 'archer' | 'wizard';

/** Coin cost to unlock the Wizard Defender Hero in the Store (starts at E-Rank Lv 1). */
export const WIZARD_UNLOCK_COST = 60;

/**
 * Defender Hero Wizard Hunter-Rank progression (heavier arcane burst damage & longer range):
 * E → D → C → B → A → S → SS → National Level → Monarch Level.
 */
export const WIZARD_RANKS: readonly HeroRankSpec[] = [
  { level: 1, id: 'E', label: 'E-Rank', badge: 'E-MAGE', title: 'Apprentice Mage', damage: 14, intervalMs: 1150, range: 0.29, upgradeCost: WIZARD_UNLOCK_COST, color: '#38bdf8', auraHex: 0x0ea5e9, arrowHex: 0x38bdf8, assetPath: '/assets/heroes/wizard-e.png' },
  { level: 2, id: 'D', label: 'D-Rank', badge: 'D-MAGE', title: 'Rune Weaver', damage: 20, intervalMs: 1080, range: 0.31, upgradeCost: 35, color: '#34d399', auraHex: 0x10b981, arrowHex: 0x6ee7b7, assetPath: '/assets/heroes/wizard-e.png' },
  { level: 3, id: 'C', label: 'C-Rank', badge: 'C-MAGE', title: 'Storm Conjurer', damage: 29, intervalMs: 1010, range: 0.34, upgradeCost: 60, color: '#60a5fa', auraHex: 0x3b82f6, arrowHex: 0x93c5fd, assetPath: '/assets/heroes/wizard-e.png' },
  { level: 4, id: 'B', label: 'B-Rank', badge: 'B-MAGE', title: 'Battle Archmage', damage: 42, intervalMs: 940, range: 0.37, upgradeCost: 95, color: '#818cf8', auraHex: 0x6366f1, arrowHex: 0xa5b4fc, assetPath: '/assets/heroes/wizard-e.png' },
  { level: 5, id: 'A', label: 'A-Rank', badge: 'A-MAGE', title: 'Void Sorcerer', damage: 60, intervalMs: 870, range: 0.40, upgradeCost: 140, color: '#c084fc', auraHex: 0xa855f7, arrowHex: 0xd8b4fe, assetPath: '/assets/heroes/wizard-s.png' },
  { level: 6, id: 'S', label: 'S-Rank', badge: 'S-MAGE', title: 'Astral Sage', damage: 85, intervalMs: 800, range: 0.44, upgradeCost: 200, color: '#fbbf24', auraHex: 0xf59e0b, arrowHex: 0xfde047, assetPath: '/assets/heroes/wizard-s.png' },
  { level: 7, id: 'SS', label: 'SS-Rank', badge: 'SS-MAGE', title: 'Cataclysm Magus', damage: 118, intervalMs: 730, range: 0.48, upgradeCost: 280, color: '#fb923c', auraHex: 0xf97316, arrowHex: 0xfdba74, assetPath: '/assets/heroes/wizard-s.png' },
  { level: 8, id: 'National', label: 'National Level', badge: 'NAT-MAGE', title: 'Sovereign Archmage', damage: 164, intervalMs: 660, range: 0.52, upgradeCost: 380, color: '#fb7185', auraHex: 0xf43f5e, arrowHex: 0xfda4af, assetPath: '/assets/heroes/wizard-monarch.png' },
  { level: 9, id: 'Monarch', label: 'Monarch Level', badge: 'ARCANE MONARCH', title: 'Arcane Monarch', damage: 225, intervalMs: 590, range: 0.56, upgradeCost: 500, color: '#e879f9', auraHex: 0x7c3aed, arrowHex: 0x38bdf8, assetPath: '/assets/heroes/wizard-monarch.png' },
];
export const MAX_WIZARD_LEVEL = WIZARD_RANKS.length;

export interface PlayerProfile {
  readonly version: typeof PROFILE_VERSION;
  /** Owned ★1 base beasts available as Lab ingredients. */
  readonly beasts: Readonly<Record<MonsterId, number>>;
  /** Owned evolved ★2/★3 base beasts (`<baseId>__s2`, `<baseId>__s3`), usable in battle and Lab fusion. */
  readonly evolvedBeasts: Readonly<Record<MonsterId, number>>;
  /** Unlocked hybrids and their highest tier (1..MAX_HYBRID_TIER). */
  readonly hybrids: Readonly<Record<MonsterId, number>>;
  /** Owned copies of high-star hybrids (`<hybridId>__h5`..`__h10`) used for 3× same-star ascension (A★5+A★5+A★5 → A★6 … ★10). */
  readonly hybridCopies?: Readonly<Record<MonsterId, number>>;
  /** Highest stage won (0 = none). */
  readonly stagesCleared: number;
  /** Base beasts the player owns (bought in the Store); only these join the battle deck. */
  readonly unlocked: readonly MonsterId[];
  /** Store currency, earned from battles. */
  readonly coins: number;
  /** Generator level every battle starts at (Store upgrade). */
  readonly generatorLevel: GeneratorLevel;
  /** Player fort level 1..MAX_FORT_LEVEL (Store upgrade); sets the fort's HP. */
  readonly fortLevel: number;
  /** Defender Hero Archer rank level 1..MAX_HERO_LEVEL (E → Monarch). */
  readonly heroLevel: number;
  /** Defender Hero Wizard rank level (0 = locked; 1..MAX_WIZARD_LEVEL = E → Monarch). */
  readonly wizardLevel: number;
  /** Which Defender Hero stands guard on the Player Fort during battle. */
  readonly activeHero: DefenderHeroKind;
}

export const newProfile = (): PlayerProfile => ({
  version: PROFILE_VERSION,
  beasts: Object.fromEntries(STARTER_BEASTS.map((id) => [id, STARTING_COUNT])),
  evolvedBeasts: {},
  hybrids: {},
  hybridCopies: {},
  stagesCleared: 0,
  unlocked: [...STARTER_BEASTS],
  coins: 0,
  generatorLevel: 1,
  fortLevel: 1,
  heroLevel: 1,
  wizardLevel: 0,
  activeHero: 'archer',
});

/** Next stage to play (after all MAX_STAGE stages, the last one stays replayable). */
export const nextStage = (p: PlayerProfile): number => Math.min(MAX_STAGE, p.stagesCleared + 1);

/** Owned copy count for a specific high-star hybrid tier (`★5`..`★10`). */
export const hybridCopyCount = (p: PlayerProfile, hybridId: MonsterId, star: number): number => {
  if (star < SAME_STAR_MIN_TIER || star > MAX_HYBRID_TIER) return 0;
  const key = hybridCopyKey(hybridId, star);
  const explicit = p.hybridCopies?.[key];
  if (explicit !== undefined) return Math.max(0, explicit);
  // Backward compatibility: legacy saves with `hybrids[id] >= 5` and no `hybridCopies` own 1 copy at their current tier.
  const hasAnyBucket = Object.keys(p.hybridCopies ?? {}).some((k) => k.startsWith(`${hybridId}__h`));
  return !hasAnyBucket && hybridTier(p, hybridId) === star ? 1 : 0;
};

export const ownedCount = (p: PlayerProfile, id: MonsterId): number => {
  const copy = parseHybridCopyKey(id);
  if (copy) return hybridCopyCount(p, copy.hybridId, copy.star);
  if (isHybridId(id)) {
    const t = hybridTier(p, id);
    if (t >= SAME_STAR_MIN_TIER) return hybridCopyCount(p, id, t);
    return t > 0 ? 1 : 0;
  }
  return isEvolvedBeastId(id) ? (p.evolvedBeasts[id] ?? 0) : (p.beasts[id] ?? 0);
};

export const hybridTier = (p: PlayerProfile, id: MonsterId): number => p.hybrids[id] ?? 0;

export type FuseBlock = 'mixed-movement' | 'missing-ingredients' | 'max-tier' | 'same-star-only';

const HYBRID_BY_ID: Readonly<Record<MonsterId, MonsterDef>> = Object.fromEntries(HYBRID_MONSTERS.map((m) => [m.id, m]));

/** True when the id refers to a fused Hybrid monster. */
export const isHybridId = (id: MonsterId): boolean => HYBRID_BY_ID[id] !== undefined;

const MOVEMENT_OF: Readonly<Record<MonsterId, Movement>> = Object.fromEntries([
  ...BASE_MONSTERS.map((m) => [m.id, m.movement] as const),
  ...HYBRID_MONSTERS.map((m) => [m.id, m.movement] as const),
]);

/** Movement of a base, evolved, hybrid, or high-star hybrid copy beast (undefined for unknown ids). */
export const movementOf = (id: MonsterId): Movement | undefined => {
  const copy = parseHybridCopyKey(id);
  return MOVEMENT_OF[copy ? copy.hybridId : parseBeastKey(id).baseId];
};

/** Ground beasts that walk upright on two legs (apes, birds-of-prey on foot, etc.). */
const TWO_FOOT_IDS: ReadonlySet<MonsterId> = new Set(['gorilla']);

export type Locomotion = 'two_foot' | 'four_foot' | 'fly';

/**
 * Display locomotion: fliers are `fly`; walkers are `two_foot` (upright) or
 * `four_foot` (quadruped). Two-foot and four-foot are both ground walkers, so
 * they fuse together freely; neither may fuse with a flier.
 */
export const locomotionOf = (id: MonsterId): Locomotion | undefined => {
  const baseId = parseBeastKey(id).baseId;
  const m = movementOf(baseId);
  if (m === undefined) return undefined;
  if (m === 'fly') return 'fly';
  return TWO_FOOT_IDS.has(baseId) ? 'two_foot' : 'four_foot';
};

/** True when the beasts are not all the same type (walk + fly mixed). */
export const mixesMovement = (ids: readonly MonsterId[]): boolean =>
  new Set(ids.map((id) => movementOf(id))).size > 1;

/** Why a recipe can't be fused right now, or null when it can. */
export const fuseBlock = (p: PlayerProfile, recipe: FusionRecipe): FuseBlock | null => {
  if (mixesMovement(recipe.ingredients)) return 'mixed-movement';
  if (hybridTier(p, recipe.result) >= MAX_HYBRID_TIER) return 'max-tier';
  const need = new Map<MonsterId, number>();
  for (const id of recipe.ingredients) need.set(id, (need.get(id) ?? 0) + 1);
  for (const [id, n] of need) if (ownedCount(p, id) < n) return 'missing-ingredients';
  return null;
};

/**
 * Consumes the 3 ingredients and unlocks (★1) or upgrades (+1 tier up to ★5).
 * Once a hybrid has reached ★5..★9, forging its recipe again mints +1 extra ★5
 * copy so the player can collect 3× ★5 to ascend A★5+A★5+A★5 → A★6 (… → ★10 MAX).
 */
export const fuse = (p: PlayerProfile, recipe: FusionRecipe): PlayerProfile => {
  if (fuseBlock(p, recipe)) return p;
  const beasts = { ...p.beasts };
  for (const id of recipe.ingredients) beasts[id] = (beasts[id] ?? 0) - 1;
  const cur = hybridTier(p, recipe.result);
  const copies = { ...(p.hybridCopies ?? {}) };
  if (cur < SAME_STAR_MIN_TIER) {
    const next = cur + 1;
    if (next === SAME_STAR_MIN_TIER) {
      const k5 = hybridCopyKey(recipe.result, SAME_STAR_MIN_TIER);
      copies[k5] = hybridCopyCount(p, recipe.result, SAME_STAR_MIN_TIER) + 1;
    }
    return {
      ...p,
      beasts,
      hybrids: { ...p.hybrids, [recipe.result]: next },
      hybridCopies: copies,
    };
  }
  // Already ★5..★9: normal recipe cannot jump past ★5 — mint +1 extra ★5 copy for same-star ascension.
  const k5 = hybridCopyKey(recipe.result, SAME_STAR_MIN_TIER);
  copies[k5] = hybridCopyCount(p, recipe.result, SAME_STAR_MIN_TIER) + 1;
  return {
    ...p,
    beasts,
    hybridCopies: copies,
  };
};

export type LabFusionBlock = FuseBlock | 'no-recipe';

export type LabFusionResolution =
  | { readonly ok: false; readonly reason: LabFusionBlock }
  | {
      readonly ok: true;
      readonly kind: 'evolve';
      readonly baseId: MonsterId;
      readonly resultId: MonsterId;
      readonly resultStar: 2 | 3;
      readonly picks: readonly [MonsterId, MonsterId, MonsterId];
    }
  | {
      readonly ok: true;
      readonly kind: 'hybrid';
      readonly recipe: FusionRecipe;
      readonly resultId: MonsterId;
      readonly tierGain: number;
      readonly nextTier: number;
      readonly picks: readonly [MonsterId, MonsterId, MonsterId];
      /** True when 3× identical same-star hybrids (★5..★9) ascended to the next star (★6..★10). */
      readonly sameStarAscend?: boolean;
      /** Source star tier consumed when `sameStarAscend` is true (5..9). */
      readonly fromStar?: number;
      /** Set to 5 when a normal recipe minted an extra ★5 copy for same-star ascension. */
      readonly forgedCopyStar?: number;
    };

const canonicalTriple = (ids: readonly [MonsterId, MonsterId, MonsterId]): string => [...ids].sort().join('+');

const BASE_BY_ID: Readonly<Record<MonsterId, MonsterDef>> = Object.fromEntries(BASE_MONSTERS.map((m) => [m.id, m]));

const stableHash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const monsterDefOf = (id: MonsterId): MonsterDef | undefined =>
  BASE_BY_ID[parseBeastKey(id).baseId] ?? HYBRID_BY_ID[id];

/**
 * Picks a deterministic same-movement hybrid recipe for any 3 WALK or any 3 FLY
 * beasts/hybrids that don't match an exact Recipe Book triple:
 * - Prefers recipes sharing ingredients with the 3 picks
 * - When a Hybrid is used as an ingredient, ascends to a stronger/higher-tier same-type Hybrid
 * - Matches combined ingredient cost so early beasts forge early hybrids and late/hybrid mixes forge apex hybrids
 * - Prefers unmaxed hybrids so players can keep discovering & upgrading fusions
 */
const matchUniversalSameTypeRecipe = (
  p: PlayerProfile,
  baseTriple: readonly [MonsterId, MonsterId, MonsterId],
  recipes: readonly FusionRecipe[],
): FusionRecipe | null => {
  const targetMovement = movementOf(baseTriple[0]);
  if (!targetMovement) return null;

  const sameTypeRecipes = recipes.filter((r) => movementOf(r.ingredients[0]) === targetMovement);
  if (sameTypeRecipes.length === 0) return null;

  const inputCostSum = baseTriple.reduce((sum, id) => sum + (monsterDefOf(id)?.cost ?? 4), 0);
  const pickedHybrids = baseTriple.filter((id) => isHybridId(id));
  const maxHybridCost = pickedHybrids.reduce((m, id) => Math.max(m, HYBRID_BY_ID[id]?.cost ?? 0), 0);

  const pickCounts = new Map<MonsterId, number>();
  for (const id of baseTriple) pickCounts.set(id, (pickCounts.get(id) ?? 0) + 1);

  const strongestPick = [...baseTriple].sort((a, b) => (monsterDefOf(b)?.cost ?? 0) - (monsterDefOf(a)?.cost ?? 0))[0]!;
  const dominantElement = monsterDefOf(strongestPick)?.element;
  const comboSeed = stableHash(canonicalTriple(baseTriple));

  const scoreRecipe = (r: FusionRecipe): number => {
    const recCounts = new Map<MonsterId, number>();
    for (const id of r.ingredients) recCounts.set(id, (recCounts.get(id) ?? 0) + 1);
    let overlap = 0;
    for (const [id, n] of pickCounts) {
      overlap += Math.min(n, recCounts.get(id) ?? 0);
    }
    const resultDef = HYBRID_BY_ID[r.result];
    const resultCost = resultDef?.cost ?? 10;
    const recCostSum = r.ingredients.reduce((sum, id) => sum + (BASE_BY_ID[id]?.cost ?? 4), 0);
    const costDiff = Math.abs(recCostSum - inputCostSum);
    const elemMatch = dominantElement && BASE_BY_ID[r.anatomy.head]?.element === dominantElement ? 1 : 0;
    const unmaxed = hybridTier(p, r.result) < MAX_HYBRID_TIER ? 1 : 0;
    // When fusing a Hybrid, strongly favor ascending to a stronger (or same-tier upgrade) Hybrid, never downgrading.
    const upgradeBonus =
      pickedHybrids.length > 0
        ? resultCost > maxHybridCost
          ? 160
          : pickedHybrids.includes(r.result) && unmaxed
            ? 120
            : resultCost === maxHybridCost
              ? 80
              : -200
        : 0;
    const tie = ((stableHash(r.id) ^ comboSeed) & 0xff) / 1000;
    return unmaxed * 1000 + upgradeBonus + overlap * 40 + elemMatch * 12 - costDiff * 3 + tie;
  };

  let best: FusionRecipe | null = null;
  let bestScore = -Infinity;
  for (const r of sameTypeRecipes) {
    const s = scoreRecipe(r);
    if (s > bestScore) {
      bestScore = s;
      best = r;
    }
  }
  return best;
};

const hybridPickInfo = (
  p: PlayerProfile,
  id: MonsterId,
): { readonly hybridId: MonsterId; readonly star: number } | null => {
  const copy = parseHybridCopyKey(id);
  if (copy) return copy;
  if (isHybridId(id)) return { hybridId: id, star: hybridTier(p, id) };
  return null;
};

/**
 * Resolves any 3-beast Lab fusion:
 * 1. High-star same-star ascension (★5..★9): ONLY 3 identical same-star hybrids
 *    can fuse together (`A★5+A★5+A★5 → A★6`, …, `A★9+A★9+A★9 → A★10 MAX`).
 *    `★10` MAX hybrids are permanently locked and cannot fuse again.
 * 2. Same base species (`A+A+A → A★2`; `A★2+A+A → A★3`) across all types.
 * 3. Exact cross-species recipe (`A+B+C → signature Hybrid`, upgrading up to ★5,
 *    or forging +1 extra ★5 copy once already ★5..★9).
 * 4. Universal same-type fusion: ANY 3 WALK or ANY 3 FLY base/★1..★4 beasts
 *    combine into a same-type Hybrid (up to ★5).
 */
export const resolveLabFusion = (
  p: PlayerProfile,
  picks: readonly [MonsterId, MonsterId, MonsterId],
  recipes: readonly FusionRecipe[],
  checkOwnership = true,
): LabFusionResolution => {
  if (mixesMovement(picks)) return { ok: false, reason: 'mixed-movement' };

  const hybridInfos = picks.map((id) => hybridPickInfo(p, id));

  // ★10 (MAX) hybrids are permanently locked and cannot be fused again.
  if (hybridInfos.some((info) => info !== null && info.star >= MAX_HYBRID_TIER)) {
    return { ok: false, reason: 'max-tier' };
  }

  // From ★5 onward, ONLY 3 identical same-star hybrids (A★5+A★5+A★5 → A★6, …, A★9+A★9+A★9 → A★10) can fuse!
  if (hybridInfos.some((info) => info !== null && info.star >= SAME_STAR_MIN_TIER)) {
    const [h0, h1, h2] = hybridInfos;
    if (
      !h0 ||
      !h1 ||
      !h2 ||
      h0.hybridId !== h1.hybridId ||
      h1.hybridId !== h2.hybridId ||
      h0.star !== h1.star ||
      h1.star !== h2.star
    ) {
      return { ok: false, reason: 'same-star-only' };
    }
    if (checkOwnership && hybridCopyCount(p, h0.hybridId, h0.star) < 3) {
      return { ok: false, reason: 'missing-ingredients' };
    }
    const baseRecipe = recipes.find((r) => r.result === h0.hybridId);
    const ascendRecipe: FusionRecipe = baseRecipe ?? {
      id: `${h0.hybridId}__ascend_${h0.star + 1}`,
      ingredients: [h0.hybridId, h0.hybridId, h0.hybridId],
      result: h0.hybridId,
      anatomy: { head: h0.hybridId, body: h0.hybridId, limbs: h0.hybridId },
    };
    return {
      ok: true,
      kind: 'hybrid',
      recipe: ascendRecipe,
      resultId: h0.hybridId,
      tierGain: 1,
      nextTier: h0.star + 1,
      picks,
      sameStarAscend: true,
      fromStar: h0.star,
    };
  }

  const parsed = picks.map(parseBeastKey);
  const baseTriple: readonly [MonsterId, MonsterId, MonsterId] = [parsed[0]!.baseId, parsed[1]!.baseId, parsed[2]!.baseId];

  if (checkOwnership) {
    const need = new Map<MonsterId, number>();
    for (const id of picks) need.set(id, (need.get(id) ?? 0) + 1);
    for (const [id, n] of need) {
      if (ownedCount(p, id) < n) return { ok: false, reason: 'missing-ingredients' };
    }
  }

  // Case 1: Same base species (non-hybrid) → Star Evolution (★1 → ★2 → ★3)
  if (!isHybridId(baseTriple[0]) && baseTriple[0] === baseTriple[1] && baseTriple[1] === baseTriple[2]) {
    if (movementOf(baseTriple[0]) === undefined) return { ok: false, reason: 'no-recipe' };
    const maxStar = Math.max(parsed[0]!.star, parsed[1]!.star, parsed[2]!.star);
    if (maxStar >= MAX_BEAST_STAR) return { ok: false, reason: 'max-tier' };
    const resultStar = Math.min(MAX_BEAST_STAR, maxStar + 1) as 2 | 3;
    return {
      ok: true,
      kind: 'evolve',
      baseId: baseTriple[0],
      resultId: beastKey(baseTriple[0], resultStar),
      resultStar,
      picks,
    };
  }

  // Case 2: Exact ordered cross-species recipe match (evolved ★2/★3 beasts count as their base species).
  // Slots are Head / Body / Limbs, so the ingredients are never sorted.
  const key = baseTriple.join('+');
  const exact = recipes.find((r) => r.ingredients.join('+') === key) ?? null;
  // A ★10 MAX signature hybrid must not lock its triple: fall through to the
  // universal matcher so the same 3 cards can still forge another same-type hybrid.
  const exactMaxed = exact !== null && hybridTier(p, exact.result) >= MAX_HYBRID_TIER;

  // Case 3: Universal same-type fusion — ANY 3 walk or ANY 3 fly base/★1..★4 beasts can combine!
  const recipe = exact !== null && !exactMaxed ? exact : matchUniversalSameTypeRecipe(p, baseTriple, recipes);
  if (!recipe) return { ok: false, reason: exactMaxed ? 'max-tier' : 'no-recipe' };

  const currentTier = hybridTier(p, recipe.result);
  if (currentTier >= MAX_HYBRID_TIER) return { ok: false, reason: 'max-tier' };

  // Once a hybrid is ★5..★9, normal base-beast fusion mints +1 extra ★5 copy
  // (it cannot jump directly to ★6+; ★6..★10 require 3× same-star hybrids).
  if (currentTier >= SAME_STAR_MIN_TIER) {
    return {
      ok: true,
      kind: 'hybrid',
      recipe,
      resultId: recipe.result,
      tierGain: 0,
      nextTier: SAME_STAR_MIN_TIER,
      picks,
      forgedCopyStar: SAME_STAR_MIN_TIER,
    };
  }

  const starBonus =
    parsed.reduce((sum, entry) => sum + (entry.star - 1), 0) +
    picks.reduce((sum, id) => sum + (isHybridId(id) ? Math.max(0, hybridTier(p, id) - 1) : 0), 0);
  const rawGain = 1 + (starBonus > 0 ? Math.min(2, starBonus) : 0);
  const nextTier = Math.min(SAME_STAR_MIN_TIER, currentTier + rawGain);
  return {
    ok: true,
    kind: 'hybrid',
    recipe,
    resultId: recipe.result,
    tierGain: nextTier - currentTier,
    nextTier,
    picks,
  };
};

/** Applies a resolved 3-beast Lab fusion (star evolution, cross-species hybrid, ★5 copy forge, or ★5→★10 same-star ascension). */
export const applyLabFusion = (
  p: PlayerProfile,
  picks: readonly [MonsterId, MonsterId, MonsterId],
  recipes: readonly FusionRecipe[],
): PlayerProfile => {
  const res = resolveLabFusion(p, picks, recipes, true);
  if (!res.ok) return p;

  const beasts = { ...p.beasts };
  const evolvedBeasts = { ...p.evolvedBeasts };
  const hybrids = { ...p.hybrids };
  const hybridCopies: Record<MonsterId, number> = { ...(p.hybridCopies ?? {}) };

  if (res.kind === 'hybrid' && res.sameStarAscend && res.fromStar !== undefined) {
    const srcKey = hybridCopyKey(res.resultId, res.fromStar);
    const dstKey = hybridCopyKey(res.resultId, res.nextTier);
    const left = hybridCopyCount(p, res.resultId, res.fromStar) - 3;
    if (left > 0) hybridCopies[srcKey] = left;
    else delete hybridCopies[srcKey];
    hybridCopies[dstKey] = hybridCopyCount(p, res.resultId, res.nextTier) + 1;
    hybrids[res.resultId] = Math.max(hybrids[res.resultId] ?? 0, res.nextTier);
    return { ...p, beasts, evolvedBeasts, hybrids, hybridCopies };
  }

  for (const id of picks) {
    if (isHybridId(id)) {
      delete hybrids[id];
    } else if (isEvolvedBeastId(id)) {
      const left = (evolvedBeasts[id] ?? 0) - 1;
      if (left > 0) evolvedBeasts[id] = left;
      else delete evolvedBeasts[id];
    } else {
      beasts[id] = Math.max(0, (beasts[id] ?? 0) - 1);
    }
  }

  if (res.kind === 'evolve') {
    evolvedBeasts[res.resultId] = (evolvedBeasts[res.resultId] ?? 0) + 1;
    return { ...p, beasts, evolvedBeasts, hybrids, hybridCopies };
  }

  if (res.forgedCopyStar === SAME_STAR_MIN_TIER) {
    const k5 = hybridCopyKey(res.recipe.result, SAME_STAR_MIN_TIER);
    hybridCopies[k5] = hybridCopyCount(p, res.recipe.result, SAME_STAR_MIN_TIER) + 1;
    hybrids[res.recipe.result] = Math.max(hybrids[res.recipe.result] ?? 0, SAME_STAR_MIN_TIER);
    return { ...p, beasts, evolvedBeasts, hybrids, hybridCopies };
  }

  hybrids[res.recipe.result] = res.nextTier;
  if (res.nextTier === SAME_STAR_MIN_TIER) {
    const k5 = hybridCopyKey(res.recipe.result, SAME_STAR_MIN_TIER);
    hybridCopies[k5] = hybridCopyCount(p, res.recipe.result, SAME_STAR_MIN_TIER) + 1;
  }
  return {
    ...p,
    beasts,
    evolvedBeasts,
    hybrids,
    hybridCopies,
  };
};

export const addBeasts = (p: PlayerProfile, gains: Readonly<Record<MonsterId, number>>): PlayerProfile => {
  const beasts = { ...p.beasts };
  for (const [id, n] of Object.entries(gains)) beasts[id] = (beasts[id] ?? 0) + n;
  return { ...p, beasts };
};

export const isUnlocked = (p: PlayerProfile, id: MonsterId): boolean => p.unlocked.includes(id);

/** Owned base beasts, cheapest first. */
export const unlockedBeasts = (p: PlayerProfile): MonsterDef[] =>
  BASE_MONSTERS.filter((m) => isUnlocked(p, m.id)).sort((a, b) => a.cost - b.cost);

/** Storage level, which always equals the fort level. */
export const storageLevelOf = (p: PlayerProfile): number => p.fortLevel;

/** How many beast copies the player's storage can hold. */
export const storageCapacity = (p: PlayerProfile): number => storageFor(storageLevelOf(p));

/** Storage capacity at a storage (= fort) level. */
export const storageFor = (level: number): number => STORAGE_BY_LEVEL[clampFortLevel(level) - 1]!;

/** Beasts currently held: ★1 base copies, ★2/★3 evolved copies, plus one slot per hybrid. */
export const totalOwnedBeasts = (p: PlayerProfile): number =>
  Object.values(p.beasts).reduce((n, c) => n + Math.max(0, c), 0) +
  Object.values(p.evolvedBeasts).reduce((n, c) => n + Math.max(0, c), 0) +
  Object.values(p.hybrids).filter((t) => t > 0).length;

/** Free storage slots (0 when full or over the cap). */
export const storageRoom = (p: PlayerProfile): number => Math.max(0, storageCapacity(p) - totalOwnedBeasts(p));

/** Adds beasts in order until storage is full; the rest are not kept. */
export const addBeastsCapped = (p: PlayerProfile, gains: Readonly<Record<MonsterId, number>>): PlayerProfile => {
  let room = storageRoom(p);
  const kept: Record<MonsterId, number> = {};
  for (const [id, n] of Object.entries(gains)) {
    const take = Math.min(room, n);
    if (take > 0) kept[id] = take;
    room -= take;
  }
  return addBeasts(p, kept);
};

/** Coins earned for a battle: wins pay more on later and boss stages. */
export const coinReward = (stage: number, victory: boolean): number => {
  if (!victory) return 4;
  const boss = stage === 1 || stage % 5 === 0;
  return (10 + 2 * stage) * (boss ? 2 : 1) - (stage === 1 ? 12 : 0);
};

/**
 * Beasts earned after a battle (Lab copies of beasts you own).
 * Victory: +1 of every owned beast (+1 more on boss stages).
 * Defeat: +1 of your cheapest beast, so the player can still progress.
 */
export const battleReward = (p: PlayerProfile, stage: number, victory: boolean): Record<MonsterId, number> => {
  const owned = unlockedBeasts(p);
  if (!victory) return owned.length > 0 ? { [owned[0]!.id]: 1 } : {};
  const boss = stage === 1 || stage % 5 === 0;
  return Object.fromEntries(owned.map((m) => [m.id, boss ? 2 : 1]));
};

/** Applies a finished battle to the profile: coins, beasts and (on a win) progress. */
export const recordBattle = (p: PlayerProfile, stage: number, victory: boolean): PlayerProfile => {
  const rewarded = { ...addBeastsCapped(p, battleReward(p, stage, victory)), coins: p.coins + coinReward(stage, victory) };
  return victory ? { ...rewarded, stagesCleared: Math.max(p.stagesCleared, stage) } : rewarded;
};

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export type StoreBlock = 'locked' | 'coins' | 'max' | 'storage-full';

/** Price of a new beast, or of one more Lab copy of a beast you already own (half price). */
export const beastPrice = (p: PlayerProfile, id: MonsterId): number =>
  isUnlocked(p, id) ? Math.ceil(storePriceFor(id) / 2) : storePriceFor(id);

/**
 * Why a beast can't be bought now, or null. Beasts appear in the Store at their
 * unlock stage, and every purchase needs a free storage slot.
 */
export const beastBlock = (p: PlayerProfile, id: MonsterId): StoreBlock | null => {
  if (storeUnlockStage(id) > nextStage(p)) return 'locked';
  if (storageRoom(p) === 0) return 'storage-full';
  if (p.coins < beastPrice(p, id)) return 'coins';
  return null;
};

/** Buys one beast into storage (it joins the battle deck while you own it). */
export const buyBeast = (p: PlayerProfile, id: MonsterId): PlayerProfile => {
  if (beastBlock(p, id)) return p;
  return {
    ...addBeastsCapped(p, { [id]: 1 }),
    coins: p.coins - beastPrice(p, id),
    unlocked: isUnlocked(p, id) ? p.unlocked : [...p.unlocked, id],
  };
};

/** Coin price of the next generator level, or null at max. */
export const generatorPrice = (p: PlayerProfile): number | null =>
  p.generatorLevel >= MAX_GENERATOR_LEVEL
    ? null
    : GENERATOR_COIN_PRICES[(p.generatorLevel + 1) as GeneratorUpgradeLevel];

/** Sell-back value of a base beast (60% of buy price). */
export const sellBeastPrice = (id: MonsterId): number => Math.max(1, Math.round(storePriceFor(id) * 0.6));

/** True when the player can sell 1 copy of `id` without leaving their army empty. */
export const canSellBeast = (p: PlayerProfile, id: MonsterId): boolean =>
  ownedCount(p, id) > 0 && totalOwnedBeasts(p) > 1;

/** Sells 1 copy of a base beast for coins (60% of buy price), freeing 1 storage slot. */
export const sellBeast = (p: PlayerProfile, id: MonsterId): PlayerProfile => {
  if (!canSellBeast(p, id)) return p;
  const beasts = { ...p.beasts, [id]: ownedCount(p, id) - 1 };
  return { ...p, beasts, coins: p.coins + sellBeastPrice(id) };
};

/**
 * Sell-back value of a fused hybrid: 120% (+20% profit) of its 3 consumed
 * ingredients' combined buy price, rising +20% per upgrade tier above ★1.
 */
export const sellHybridPrice = (p: PlayerProfile, recipe: FusionRecipe): number => {
  const tier = Math.max(1, hybridTier(p, recipe.result));
  const ingredientSum = recipe.ingredients.reduce((sum, id) => sum + storePriceFor(id), 0);
  return Math.round(ingredientSum * (1.2 + (tier - 1) * 0.2));
};

export const canSellHybrid = (p: PlayerProfile, recipe: FusionRecipe): boolean =>
  hybridTier(p, recipe.result) > 0 && totalOwnedBeasts(p) > 1;

/** Sells an owned hybrid for coins (+20% profit over its 3 ingredients) and removes it. */
export const sellHybrid = (p: PlayerProfile, recipe: FusionRecipe): PlayerProfile => {
  if (!canSellHybrid(p, recipe)) return p;
  const hybrids = { ...p.hybrids };
  delete hybrids[recipe.result];
  const hybridCopies: Record<MonsterId, number> = { ...(p.hybridCopies ?? {}) };
  for (const key of Object.keys(hybridCopies)) {
    if (key.startsWith(`${recipe.result}__h`)) delete hybridCopies[key];
  }
  return { ...p, hybrids, hybridCopies, coins: p.coins + sellHybridPrice(p, recipe) };
};

export const generatorBlock = (p: PlayerProfile): StoreBlock | null => {
  const price = generatorPrice(p);
  if (price === null) return 'max';
  return p.coins < price ? 'coins' : null;
};

/** Points per second at the profile's generator level. */
export const generatorRateOf = (p: PlayerProfile): number => GENERATOR_RATES[p.generatorLevel];

const clampFortLevel = (v: unknown): number =>
  typeof v === 'number' && Number.isInteger(v) ? Math.max(1, Math.min(MAX_FORT_LEVEL, v)) : 1;

/** Player fort HP at a fort level. */
export const fortHpFor = (level: number): number => FORT_HP_BY_LEVEL[clampFortLevel(level) - 1]!;

/**
 * Enemy Base Tower HP by stage:
 * Stage 1 = 2,000 HP; Stage N (N >= 2) = 2,000 + N * 1,000 HP (+1,000 per stage).
 * Examples: Stage 1 = 2,000, Stage 6 = 8,000, Stage 20 = 22,000.
 */
export const enemyFortHpForStage = (stage: number): number => {
  const s = Math.max(1, Math.floor(stage));
  return s <= 1 ? 2000 : 2000 + s * 1000;
};

/** The player's fort HP for battles. */
export const fortHpOf = (p: PlayerProfile): number => fortHpFor(p.fortLevel);

/** Coin price of the next fort level, or null at max. */
export const fortPrice = (p: PlayerProfile): number | null =>
  p.fortLevel >= MAX_FORT_LEVEL ? null : FORT_COIN_PRICES[p.fortLevel - 1]!;

export const fortBlock = (p: PlayerProfile): StoreBlock | null => {
  const price = fortPrice(p);
  if (price === null) return 'max';
  return p.coins < price ? 'coins' : null;
};

export const buyFort = (p: PlayerProfile): PlayerProfile => {
  const price = fortPrice(p);
  if (price === null || fortBlock(p)) return p;
  return { ...p, coins: p.coins - price, fortLevel: p.fortLevel + 1 };
};

export const buyGenerator = (p: PlayerProfile): PlayerProfile => {
  const price = generatorPrice(p);
  if (price === null || generatorBlock(p)) return p;
  return { ...p, coins: p.coins - price, generatorLevel: (p.generatorLevel + 1) as GeneratorLevel };
};

const clampHeroLevel = (v: unknown): number =>
  typeof v === 'number' && Number.isInteger(v) ? Math.max(1, Math.min(MAX_HERO_LEVEL, v)) : 1;

/** Hero Archer rank spec for level 1..MAX_HERO_LEVEL (E → Monarch). */
export const heroRankFor = (level: number): HeroRankSpec => HERO_RANKS[clampHeroLevel(level) - 1]!;

/** Current Hero Archer rank spec for the player's profile. */
export const heroRankOf = (p: PlayerProfile): HeroRankSpec => heroRankFor(p.heroLevel);

/** BattleConfig `defenderHero` stats for a given Hero Archer rank level. */
export const heroConfigFor = (level: number): DefenderHeroConfig => {
  const rank = heroRankFor(level);
  return {
    range: rank.range,
    damage: rank.damage,
    intervalMs: rank.intervalMs,
    targets: ['ground', 'air'],
  };
};

/** BattleConfig `defenderHero` stats for the player's currently equipped Defender Hero. */
export const heroConfigOf = (p: PlayerProfile): DefenderHeroConfig =>
  p.activeHero === 'wizard' && p.wizardLevel > 0 ? wizardConfigFor(p.wizardLevel) : heroConfigFor(p.heroLevel);

/** Coin price of the next Hero Archer rank, or null at Monarch Level. */
export const heroPrice = (p: PlayerProfile): number | null =>
  p.heroLevel >= MAX_HERO_LEVEL ? null : heroRankFor(p.heroLevel + 1).upgradeCost;

export const heroBlock = (p: PlayerProfile): StoreBlock | null => {
  const price = heroPrice(p);
  if (price === null) return 'max';
  return p.coins < price ? 'coins' : null;
};

/** Upgrades the Defender Hero Archer to the next rank (E → D → ... → Monarch). */
export const buyHeroUpgrade = (p: PlayerProfile): PlayerProfile => {
  const price = heroPrice(p);
  if (price === null || heroBlock(p)) return p;
  return { ...p, coins: p.coins - price, heroLevel: p.heroLevel + 1 };
};

const clampWizardLevel = (v: unknown): number =>
  typeof v === 'number' && Number.isInteger(v) ? Math.max(0, Math.min(MAX_WIZARD_LEVEL, v)) : 0;

/** True when the player has purchased the Wizard Hero in the Store. */
export const isWizardUnlocked = (p: PlayerProfile): boolean => p.wizardLevel > 0;

/** Wizard Hero rank spec for level 1..MAX_WIZARD_LEVEL (E → Monarch). */
export const wizardRankFor = (level: number): HeroRankSpec =>
  WIZARD_RANKS[Math.max(1, Math.min(MAX_WIZARD_LEVEL, Math.floor(level))) - 1]!;

/** Current Wizard Hero rank spec, or null if not yet purchased. */
export const wizardRankOf = (p: PlayerProfile): HeroRankSpec | null =>
  p.wizardLevel > 0 ? wizardRankFor(p.wizardLevel) : null;

/** BattleConfig `defenderHero` stats for a given Wizard Hero rank level. */
export const wizardConfigFor = (level: number): DefenderHeroConfig => {
  const rank = wizardRankFor(level);
  return {
    range: rank.range,
    damage: rank.damage,
    intervalMs: rank.intervalMs,
    targets: ['ground', 'air'],
  };
};

/** Coin price to buy (if locked) or upgrade the Wizard Hero, or null at Monarch Level. */
export const wizardPrice = (p: PlayerProfile): number | null => {
  if (p.wizardLevel <= 0) return WIZARD_UNLOCK_COST;
  if (p.wizardLevel >= MAX_WIZARD_LEVEL) return null;
  return wizardRankFor(p.wizardLevel + 1).upgradeCost;
};

export const wizardBlock = (p: PlayerProfile): StoreBlock | null => {
  const price = wizardPrice(p);
  if (price === null) return 'max';
  return p.coins < price ? 'coins' : null;
};

/** Buys the Wizard Hero (unlocking E-Rank and equipping it) or upgrades it to the next rank. */
export const buyWizard = (p: PlayerProfile): PlayerProfile => {
  const price = wizardPrice(p);
  if (price === null || wizardBlock(p)) return p;
  const nextLevel = p.wizardLevel <= 0 ? 1 : p.wizardLevel + 1;
  return {
    ...p,
    coins: p.coins - price,
    wizardLevel: nextLevel,
    activeHero: p.wizardLevel <= 0 ? 'wizard' : p.activeHero,
  };
};

/** Equips either `'archer'` or `'wizard'` (wizard must be unlocked first). */
export const equipHero = (p: PlayerProfile, kind: DefenderHeroKind): PlayerProfile => {
  if (kind === 'wizard' && p.wizardLevel <= 0) return p;
  return p.activeHero === kind ? p : { ...p, activeHero: kind };
};

/** Active defender hero kind (`'wizard'` only if unlocked, otherwise `'archer'`). */
export const activeHeroKindOf = (p: PlayerProfile): DefenderHeroKind =>
  p.activeHero === 'wizard' && p.wizardLevel > 0 ? 'wizard' : 'archer';

/** Rank level of whichever Defender Hero is currently equipped. */
export const activeHeroLevelOf = (p: PlayerProfile): number =>
  activeHeroKindOf(p) === 'wizard' ? p.wizardLevel : p.heroLevel;

/** Rank spec of whichever Defender Hero is currently equipped. */
export const activeHeroRankOf = (p: PlayerProfile): HeroRankSpec =>
  activeHeroKindOf(p) === 'wizard' ? wizardRankFor(p.wizardLevel) : heroRankFor(p.heroLevel);

/** Stat multiplier for a hybrid tier: +20% HP and +15% damage per tier above 1. */
export const tierScale = (tier: number): { hp: number; damage: number } => {
  const t = Math.max(1, Math.min(MAX_HYBRID_TIER, tier)) - 1;
  return { hp: 1 + 0.2 * t, damage: 1 + 0.15 * t };
};

/** A monster's def with a hybrid ★ tier applied, as battle uses it. */
export const scaleForTier = (def: MonsterDef, tier: number): MonsterDef => {
  const s = tierScale(tier);
  return {
    ...def,
    name: tier > 1 ? `${def.name} ★${tier}` : def.name,
    durability: Math.round(def.durability * s.hp),
    breachDamage: Math.round(def.breachDamage * s.damage),
    attack: { ...def.attack, damage: Math.round(def.attack.damage * s.damage) },
  };
};

/** Resolves a MonsterDef for any base, hybrid, high-star hybrid copy (`__h5`..`__h10`), or evolved ★2/★3 beast id. */
export const resolveMonsterDef = (id: MonsterId, catalog: MonsterCatalog): MonsterDef | undefined => {
  const direct = catalog[id];
  if (direct) return direct;
  const copy = parseHybridCopyKey(id);
  if (copy) {
    const baseHybrid = catalog[copy.hybridId];
    if (!baseHybrid) return undefined;
    return { ...scaleForTier(baseHybrid, copy.star), id };
  }
  const { baseId, star } = parseBeastKey(id);
  if (star <= 1) return undefined;
  const baseDef = catalog[baseId];
  if (!baseDef) return undefined;
  return { ...scaleForTier(baseDef, star), id };
};

/** The battle catalog with every unlocked hybrid and owned evolved ★2/★3 beast scaled to its tier. */
export const tieredCatalog = (p: PlayerProfile, catalog: MonsterCatalog): MonsterCatalog => {
  const out: Record<MonsterId, MonsterDef> = { ...catalog };
  for (const [id, tier] of Object.entries(p.hybrids)) {
    const def = catalog[id];
    if (def && tier > 0) out[id] = scaleForTier(def, tier);
  }
  for (const [id, count] of Object.entries(p.evolvedBeasts)) {
    if (count > 0) {
      const evolved = resolveMonsterDef(id, catalog);
      if (evolved) out[id] = evolved;
    }
  }
  return out;
};

/**
 * Battle deck (user rule): only what is in storage right now. Each hybrid you
 * own and each base beast species (using its highest owned star ★3 → ★2 → ★1)
 * is one card. Hybrids come first (highest tier first); if more beasts than
 * slots remain, the cheapest stays and the rest are the strongest.
 */
export const battleDeck = (p: PlayerProfile, catalog: MonsterCatalog): MonsterId[] => {
  const hybrids = Object.entries(p.hybrids)
    .filter(([id, tier]) => tier > 0 && catalog[id])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, DECK_SIZE)
    .map(([id]) => id);
  const owned: MonsterId[] = [];
  for (const m of [...BASE_MONSTERS].sort((a, b) => a.cost - b.cost)) {
    const s3 = beastKey(m.id, 3);
    const s2 = beastKey(m.id, 2);
    if (ownedCount(p, s3) > 0 && catalog[s3]) owned.push(s3);
    else if (ownedCount(p, s2) > 0 && catalog[s2]) owned.push(s2);
    else if (ownedCount(p, m.id) > 0) owned.push(m.id);
  }
  const slots = DECK_SIZE - hybrids.length;
  const base = slots <= 0 ? [] : owned.length <= slots ? owned : [owned[0]!, ...owned.slice(owned.length - (slots - 1))];
  return [...base, ...hybrids];
};

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const clampGeneratorLevel = (v: unknown): GeneratorLevel =>
  typeof v === 'number' && Number.isInteger(v)
    ? (Math.max(1, Math.min(MAX_GENERATOR_LEVEL, v)) as GeneratorLevel)
    : 1;

const isProfile = (v: unknown): v is PlayerProfile => {
  if (!v || typeof v !== 'object') return false;
  const p = v as Partial<PlayerProfile>;
  return (
    (p.version === PROFILE_VERSION || p.version === (2 as number)) &&
    typeof p.stagesCleared === 'number' &&
    typeof p.beasts === 'object' &&
    p.beasts !== null &&
    typeof p.hybrids === 'object' &&
    p.hybrids !== null
  );
};

export type ProfileSyncListener = (profile: PlayerProfile) => void;
let profileSyncListener: ProfileSyncListener | null = null;

/** Registers a cloud-sync callback fired whenever `saveProfile` persists local changes. */
export const setProfileSyncListener = (listener: ProfileSyncListener | null): void => {
  profileSyncListener = listener;
};

/** Validates and normalizes a raw JSON payload (localStorage or cloud) into a PlayerProfile. */
export const normalizeProfile = (parsed: unknown): PlayerProfile | null => {
  if (!isProfile(parsed)) return null;
  // Reset stale v2 saves that inherited pre-Store medium beasts on Stage 1 (stagesCleared === 0).
  if ((parsed.version as number) === 2 && parsed.stagesCleared === 0 && Array.isArray(parsed.unlocked) && parsed.unlocked.length > 1) {
    return null;
  }
  const clampedBeasts: Record<MonsterId, number> = {};
  for (const [id, count] of Object.entries(parsed.beasts)) {
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
      clampedBeasts[id] = Math.floor(count);
    }
  }
  const clampedEvolved: Record<MonsterId, number> = {};
  if (parsed.evolvedBeasts && typeof parsed.evolvedBeasts === 'object') {
    for (const [id, count] of Object.entries(parsed.evolvedBeasts)) {
      if (isEvolvedBeastId(id) && typeof count === 'number' && Number.isFinite(count) && count > 0) {
        clampedEvolved[id] = Math.floor(count);
      }
    }
  }
  const clampedHybrids: Record<MonsterId, number> = {};
  for (const [id, tier] of Object.entries(parsed.hybrids)) {
    if (typeof tier === 'number' && Number.isFinite(tier) && tier > 0) {
      clampedHybrids[id] = Math.min(MAX_HYBRID_TIER, Math.floor(tier));
    }
  }
  const clampedHybridCopies: Record<MonsterId, number> = {};
  if (parsed.hybridCopies && typeof parsed.hybridCopies === 'object') {
    for (const [id, count] of Object.entries(parsed.hybridCopies)) {
      if (isHybridCopyId(id) && typeof count === 'number' && Number.isFinite(count) && count > 0) {
        clampedHybridCopies[id] = Math.floor(count);
      }
    }
  }
  // Seed legacy saves that have a ★5..★10 hybrid without explicit `hybridCopies`.
  for (const [id, tier] of Object.entries(clampedHybrids)) {
    if (tier >= SAME_STAR_MIN_TIER) {
      const hasAny = Object.keys(clampedHybridCopies).some((k) => k.startsWith(`${id}__h`));
      if (!hasAny) clampedHybridCopies[hybridCopyKey(id, tier)] = 1;
    }
  }
  const stagesCleared = Number.isFinite(parsed.stagesCleared)
    ? Math.max(0, Math.min(MAX_STAGE, Math.floor(parsed.stagesCleared)))
    : 0;
  return {
    version: PROFILE_VERSION,
    beasts: clampedBeasts,
    evolvedBeasts: clampedEvolved,
    hybrids: clampedHybrids,
    hybridCopies: clampedHybridCopies,
    stagesCleared,
    unlocked: Array.isArray(parsed.unlocked) && parsed.unlocked.length > 0 ? [...parsed.unlocked] : [...STARTER_BEASTS],
    coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : 0,
    generatorLevel: clampGeneratorLevel(parsed.generatorLevel),
    fortLevel: clampFortLevel(parsed.fortLevel),
    heroLevel: clampHeroLevel(parsed.heroLevel),
    wizardLevel: clampWizardLevel(parsed.wizardLevel),
    activeHero: parsed.activeHero === 'wizard' && clampWizardLevel(parsed.wizardLevel) > 0 ? 'wizard' : 'archer',
  };
};

const positiveEntriesKey = (record: Readonly<Record<string, number>>): string =>
  Object.entries(record)
    .filter(([, value]) => value > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join(',');

/** True when two profiles represent the exact same game progress. */
export const profilesEqual = (a: PlayerProfile, b: PlayerProfile): boolean =>
  a.stagesCleared === b.stagesCleared &&
  a.coins === b.coins &&
  a.generatorLevel === b.generatorLevel &&
  a.fortLevel === b.fortLevel &&
  a.heroLevel === b.heroLevel &&
  a.wizardLevel === b.wizardLevel &&
  a.activeHero === b.activeHero &&
  [...a.unlocked].sort().join(',') === [...b.unlocked].sort().join(',') &&
  positiveEntriesKey(a.beasts) === positiveEntriesKey(b.beasts) &&
  positiveEntriesKey(a.evolvedBeasts) === positiveEntriesKey(b.evolvedBeasts) &&
  positiveEntriesKey(a.hybrids) === positiveEntriesKey(b.hybrids) &&
  positiveEntriesKey(a.hybridCopies ?? {}) === positiveEntriesKey(b.hybridCopies ?? {});

/** True when the profile has no progress beyond a brand-new Stage 1 starter state. */
export const isDefaultProfile = (p: PlayerProfile): boolean => profilesEqual(p, newProfile());

/** Loads the saved profile, or a fresh Stage-1 Dog-only profile if none exists or stale v1. */
export const loadProfile = (): PlayerProfile => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return newProfile();
    const parsed: unknown = JSON.parse(raw);
    return normalizeProfile(parsed) ?? newProfile();
  } catch {
    return newProfile();
  }
};

export interface SaveProfileOptions {
  readonly skipSync?: boolean;
}

export const saveProfile = (p: PlayerProfile, options?: SaveProfileOptions): void => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked (private mode): progress just won't persist.
  }
  if (!options?.skipSync) {
    profileSyncListener?.(p);
  }
};

export const resetProfile = (): PlayerProfile => {
  const fresh = newProfile();
  saveProfile(fresh);
  return fresh;
};
