/**
 * Store economy (Task 04). Owner: Codex.
 *
 * The Monster Store groups purchasable monsters by type, and the point
 * generator upgrade path is priced here rather than in src/core.
 *
 * Battle points and store currency are deliberately separate:
 *   - Battle points accrue in-battle at 2/s → 3/s → 5/s and buy summons.
 *   - Store prices are the meta-currency cost of adding a monster to the deck.
 * docs/combat.md and docs/intro.md define the in-battle economy; the store
 * layer wraps it without changing it.
 */
import type {
  FusionRecipe,
  GeneratorUpgradeCosts,
  MonsterId,
  MonsterType,
  StoreItem,
} from '../../core/types.ts';
import { BASE_MONSTERS } from '../monsters/base.ts';

/**
 * Point generator upgrade path across levels 2..10 (1/s → 5/s in `GENERATOR_RATES`).
 */
export const GENERATOR_UPGRADE_COSTS: GeneratorUpgradeCosts = {
  2: 6,
  3: 10,
  4: 15,
  5: 22,
  6: 30,
  7: 40,
  8: 52,
  9: 66,
  10: 82,
};

/**
 * Store price for a monster, scaled from its battle cost. A base monster costs
 * twice its summon cost, so the deck-growth curve tracks combat power without a
 * second hand-tuned table. Hybrids are Lab-only and never listed for sale.
 */
export const storePriceFor = (id: MonsterId): number => {
  const def = BASE_MONSTERS.find((m) => m.id === id);
  if (!def) throw new Error(`Monster is not purchasable: ${id}`);
  return def.cost * 2;
};

/** Sell-back value of one base or duplicate base beast. */
export const sellPriceForBase = (id: MonsterId): number =>
  Math.max(1, Math.round(storePriceFor(id) * 0.6));

/** Sell-back value of one upgraded base beast. */
export const sellPriceForUpgraded = (id: MonsterId): number =>
  Math.max(1, Math.round(storePriceFor(id) * 1.2));

/** Sell-back value of a hybrid: 120% of the three consumed beast prices. */
export const sellPriceForHybrid = (recipe: FusionRecipe): number =>
  Math.round(
    recipe.ingredients.reduce((sum, id) => sum + storePriceFor(id), 0) * 1.2,
  );

/** Maximum owned-beast storage level. */
export const MAX_STORAGE_LEVEL = 10;

/** Base-beast storage capacity at each fort/storage level. */
export const STORAGE_CAPACITY_BY_LEVEL: Readonly<Record<number, number>> = {
  1: 3,
  2: 5,
  3: 7,
  4: 10,
  5: 12,
  6: 15,
  7: 18,
  8: 20,
  9: 22,
  10: 25,
};

export const storageCapacityFor = (level: number): number => {
  const capacity = STORAGE_CAPACITY_BY_LEVEL[level];
  if (!Number.isInteger(level) || level < 1 || level > MAX_STORAGE_LEVEL || capacity === undefined) {
    throw new Error(`Invalid storage level: ${level}`);
  }
  return capacity;
};

/** Coin cost to upgrade storage from Level 2 through Level 10. */
export const STORAGE_UPGRADE_COSTS: Readonly<Record<number, number>> = {
  2: 20,
  3: 35,
  4: 50,
  5: 70,
  6: 90,
  7: 120,
  8: 150,
  9: 190,
  10: 240,
};

/** Display order for the store's type tabs. Hybrids have no tab — the Lab makes them. */
export const STORE_TYPE_ORDER: readonly MonsterType[] = [
  'Beast',
  'Avian',
  'Celestial',
  'Drake',
];

/** Every purchasable (base) monster, priced. */
export const STORE_ITEMS: readonly StoreItem[] = BASE_MONSTERS.map((m) => ({
  monsterId: m.id,
  type: m.type,
  price: storePriceFor(m.id),
}));

/** Store items grouped by type, in tab order, for the Store UI (OC, Task 06). */
export const STORE_BY_TYPE: Readonly<Record<MonsterType, readonly StoreItem[]>> = {
  Beast: STORE_ITEMS.filter((i) => i.type === 'Beast'),
  Avian: STORE_ITEMS.filter((i) => i.type === 'Avian'),
  Celestial: STORE_ITEMS.filter((i) => i.type === 'Celestial'),
  Drake: STORE_ITEMS.filter((i) => i.type === 'Drake'),
  // Lab results are awarded by fusion, so the Hybrid tab is always empty by design.
  Hybrid: [],
};

/** Tabs the Store UI should render, in order. Excludes Hybrid. */
export const STORE_TABS: readonly MonsterType[] = STORE_TYPE_ORDER.filter(
  (t) => STORE_BY_TYPE[t].length > 0,
);
