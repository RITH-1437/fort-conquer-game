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
import type { GeneratorUpgradeCosts, MonsterId, MonsterType, StoreItem } from '../../core/types.ts';
import { BASE_MONSTERS } from '../monsters/base.ts';

/**
 * Point generator upgrade path. Tier rates (2/s, 3/s, 5/s) are fixed by
 * `GENERATOR_RATES` in src/core/types.ts; this map owns only what the
 * upgrades cost. Kept in data so balance changes never touch src/core.
 */
export const GENERATOR_UPGRADE_COSTS: GeneratorUpgradeCosts = { 2: 8, 3: 16 };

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
