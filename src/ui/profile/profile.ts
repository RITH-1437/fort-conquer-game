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
import type { FusionRecipe, GeneratorLevel, MonsterCatalog, MonsterDef, MonsterId, Movement } from '../../core/types.ts';
import { GENERATOR_RATES, MAX_GENERATOR_LEVEL } from '../../core/types.ts';
import { MAX_STAGE } from '../../core/waves/worlds.ts';
import { BASE_MONSTERS } from '../../data/monsters/base.ts';
import { STARTER_BEASTS, storeUnlockStage } from '../../data/monsters/unlocks.ts';
import { storePriceFor } from '../../data/store/store.ts';

export const PROFILE_VERSION = 2;
export const MAX_HYBRID_TIER = 5;
/** Battle deck size (keys Q W E R T Y). */
export const DECK_SIZE = 6;

const STORAGE_KEY = 'fort-conquer.profile';
/** Copies of each starter beast a new player gets for the Lab. */
const STARTING_COUNT = 3;
/** Coin price of each generator upgrade bought in the Store. */
export const GENERATOR_COIN_PRICES: Readonly<Record<2 | 3, number>> = { 2: 30, 3: 80 };

/** Player fort (base) HP at each fort level 1..10 (user-specified). */
export const FORT_HP_BY_LEVEL: readonly number[] = [2000, 2500, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000];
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

export interface PlayerProfile {
  readonly version: typeof PROFILE_VERSION;
  /** Owned base beasts available as Lab ingredients. */
  readonly beasts: Readonly<Record<MonsterId, number>>;
  /** Unlocked hybrids and their tier (1..MAX_HYBRID_TIER). */
  readonly hybrids: Readonly<Record<MonsterId, number>>;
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
}

export const newProfile = (): PlayerProfile => ({
  version: PROFILE_VERSION,
  beasts: Object.fromEntries(STARTER_BEASTS.map((id) => [id, STARTING_COUNT])),
  hybrids: {},
  stagesCleared: 0,
  unlocked: [...STARTER_BEASTS],
  coins: 0,
  generatorLevel: 1,
  fortLevel: 1,
});

/** Next stage to play (after all MAX_STAGE stages, the last one stays replayable). */
export const nextStage = (p: PlayerProfile): number => Math.min(MAX_STAGE, p.stagesCleared + 1);

export const ownedCount = (p: PlayerProfile, id: MonsterId): number => p.beasts[id] ?? 0;

export const hybridTier = (p: PlayerProfile, id: MonsterId): number => p.hybrids[id] ?? 0;

export type FuseBlock = 'mixed-movement' | 'missing-ingredients' | 'max-tier';

const MOVEMENT_OF: Readonly<Record<MonsterId, Movement>> = Object.fromEntries(BASE_MONSTERS.map((m) => [m.id, m.movement]));

/** Movement of a base beast (undefined for unknown ids). */
export const movementOf = (id: MonsterId): Movement | undefined => MOVEMENT_OF[id];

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

/** Consumes the 3 ingredients and unlocks (tier 1) or upgrades (+1 tier) the hybrid. */
export const fuse = (p: PlayerProfile, recipe: FusionRecipe): PlayerProfile => {
  if (fuseBlock(p, recipe)) return p;
  const beasts = { ...p.beasts };
  for (const id of recipe.ingredients) beasts[id] = (beasts[id] ?? 0) - 1;
  return {
    ...p,
    beasts,
    hybrids: { ...p.hybrids, [recipe.result]: hybridTier(p, recipe.result) + 1 },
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

/** Beasts currently held: base beast copies plus one slot per hybrid. */
export const totalOwnedBeasts = (p: PlayerProfile): number =>
  Object.values(p.beasts).reduce((n, c) => n + Math.max(0, c), 0) +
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
  p.generatorLevel >= MAX_GENERATOR_LEVEL ? null : GENERATOR_COIN_PRICES[(p.generatorLevel + 1) as 2 | 3];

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

/** The battle catalog with every unlocked hybrid scaled to its tier. */
export const tieredCatalog = (p: PlayerProfile, catalog: MonsterCatalog): MonsterCatalog => {
  const out: Record<MonsterId, MonsterDef> = { ...catalog };
  for (const [id, tier] of Object.entries(p.hybrids)) {
    const def = catalog[id];
    if (def && tier > 0) out[id] = scaleForTier(def, tier);
  }
  return out;
};

/**
 * Battle deck (user rule): only what is in storage right now. Each hybrid you
 * own and each base beast with at least 1 copy is one card. Fusing 3 beasts
 * into 1 hybrid therefore leaves 1 card. Hybrids come first (highest tier
 * first); if more base beasts than slots remain, the cheapest stays and the
 * rest are the strongest.
 */
export const battleDeck = (p: PlayerProfile, catalog: MonsterCatalog): MonsterId[] => {
  const hybrids = Object.entries(p.hybrids)
    .filter(([id, tier]) => tier > 0 && catalog[id])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, DECK_SIZE)
    .map(([id]) => id);
  const owned = BASE_MONSTERS.filter((m) => ownedCount(p, m.id) > 0)
    .sort((a, b) => a.cost - b.cost)
    .map((m) => m.id);
  const slots = DECK_SIZE - hybrids.length;
  const base = slots <= 0 ? [] : owned.length <= slots ? owned : [owned[0]!, ...owned.slice(owned.length - (slots - 1))];
  return [...base, ...hybrids];
};

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const isProfile = (v: unknown): v is PlayerProfile => {
  if (!v || typeof v !== 'object') return false;
  const p = v as Partial<PlayerProfile>;
  return (
    (p.version === PROFILE_VERSION || p.version === (1 as number)) &&
    typeof p.stagesCleared === 'number' &&
    typeof p.beasts === 'object' &&
    p.beasts !== null &&
    typeof p.hybrids === 'object' &&
    p.hybrids !== null
  );
};

/** Loads the saved profile, or a fresh one if none exists or it is unreadable. */
export const loadProfile = (): PlayerProfile => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return newProfile();
    const parsed: unknown = JSON.parse(raw);
    if (!isProfile(parsed)) return newProfile();
    if ((parsed.version as number) === 1) return migrateV1(parsed);
    return {
      ...parsed,
      unlocked: Array.isArray(parsed.unlocked) && parsed.unlocked.length > 0 ? parsed.unlocked : [...STARTER_BEASTS],
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      generatorLevel: [1, 2, 3].includes(parsed.generatorLevel) ? parsed.generatorLevel : 1,
      fortLevel: clampFortLevel(parsed.fortLevel),
    };
  } catch {
    return newProfile();
  }
};

/** Version 1 saves (before the Store) owned all six original beasts: keep them, start with no coins. */
const migrateV1 = (old: PlayerProfile): PlayerProfile => ({
  version: PROFILE_VERSION,
  beasts: old.beasts,
  hybrids: old.hybrids,
  stagesCleared: old.stagesCleared,
  unlocked: ['dog', 'tiger', 'lion', 'falcon', 'angel', 'dragon'],
  coins: 0,
  generatorLevel: 1,
  fortLevel: 1,
});

export const saveProfile = (p: PlayerProfile): void => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked (private mode): progress just won't persist.
  }
};

export const resetProfile = (): PlayerProfile => {
  const fresh = newProfile();
  saveProfile(fresh);
  return fresh;
};
