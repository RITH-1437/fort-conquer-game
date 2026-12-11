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
 * - Winning stages earns more beasts to keep fusing.
 */
import type { FusionRecipe, MonsterCatalog, MonsterDef, MonsterId, Movement } from '../../core/types.ts';
import { MAX_STAGE } from '../../core/waves/worlds.ts';
import { BASE_MONSTERS } from '../../data/monsters/base.ts';

export const PROFILE_VERSION = 1;
export const MAX_HYBRID_TIER = 5;
/** Battle deck size (keys Q W E R T Y). */
export const DECK_SIZE = 6;
/** Hybrids that join the battle deck, strongest tier first. */
export const MAX_HYBRIDS_IN_DECK = 2;

const STORAGE_KEY = 'fort-conquer.profile';
/** Each beast you start with this many of. */
const STARTING_COUNT = 3;

export interface PlayerProfile {
  readonly version: typeof PROFILE_VERSION;
  /** Owned base beasts available as Lab ingredients. */
  readonly beasts: Readonly<Record<MonsterId, number>>;
  /** Unlocked hybrids and their tier (1..MAX_HYBRID_TIER). */
  readonly hybrids: Readonly<Record<MonsterId, number>>;
  /** Highest stage won (0 = none). */
  readonly stagesCleared: number;
}

export const newProfile = (): PlayerProfile => ({
  version: PROFILE_VERSION,
  beasts: Object.fromEntries(BASE_MONSTERS.map((m) => [m.id, STARTING_COUNT])),
  hybrids: {},
  stagesCleared: 0,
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

/**
 * Beasts earned after a battle.
 * Victory: +1 of every base beast (+1 more on boss stages).
 * Defeat: +1 of the two cheapest beasts, so the player can still progress.
 */
export const battleReward = (stage: number, victory: boolean): Record<MonsterId, number> => {
  const byCost = [...BASE_MONSTERS].sort((a, b) => a.cost - b.cost);
  if (!victory) return Object.fromEntries(byCost.slice(0, 2).map((m) => [m.id, 1]));
  const boss = stage === 1 || stage % 5 === 0;
  return Object.fromEntries(BASE_MONSTERS.map((m) => [m.id, boss ? 2 : 1]));
};

/** Applies a finished battle to the profile. */
export const recordBattle = (p: PlayerProfile, stage: number, victory: boolean): PlayerProfile => {
  const rewarded = addBeasts(p, battleReward(stage, victory));
  return victory ? { ...rewarded, stagesCleared: Math.max(p.stagesCleared, stage) } : rewarded;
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

/** Battle deck: up to 2 unlocked hybrids (highest tier first), filled with the cheapest base beasts. */
export const battleDeck = (p: PlayerProfile, catalog: MonsterCatalog): MonsterId[] => {
  const hybrids = Object.entries(p.hybrids)
    .filter(([id, tier]) => tier > 0 && catalog[id])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_HYBRIDS_IN_DECK)
    .map(([id]) => id);
  const base = [...BASE_MONSTERS]
    .sort((a, b) => a.cost - b.cost)
    .slice(0, DECK_SIZE - hybrids.length)
    .map((m) => m.id);
  return [...base, ...hybrids];
};

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const isProfile = (v: unknown): v is PlayerProfile => {
  if (!v || typeof v !== 'object') return false;
  const p = v as Partial<PlayerProfile>;
  return (
    p.version === PROFILE_VERSION &&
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
    // Make sure newly added base beasts exist in older saves.
    return { ...parsed, beasts: { ...newProfile().beasts, ...parsed.beasts } };
  } catch {
    return newProfile();
  }
};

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
