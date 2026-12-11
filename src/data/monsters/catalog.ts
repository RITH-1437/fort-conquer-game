/**
 * Full monster catalog (Task 03). Owner: Codex.
 *
 * Base roster + Lab hybrids, keyed by MonsterId. This is the `MonsterCatalog`
 * that src/core/battle accepts, and the `EnemyPool` that src/core/waves uses.
 */
import type { EnemyPool, MonsterCatalog, MonsterDef } from '../../core/types.ts';
import { BASE_CATALOG, BASE_MONSTERS } from './base.ts';
import { HYBRID_MONSTERS } from '../fusion/hybrids.ts';
import { enemyPoolForStage } from './unlocks.ts';

export const ALL_MONSTERS: readonly MonsterDef[] = [...BASE_MONSTERS, ...HYBRID_MONSTERS];

export const MONSTER_CATALOG: MonsterCatalog = {
  ...BASE_CATALOG,
  ...Object.fromEntries(HYBRID_MONSTERS.map((m) => [m.id, m])),
};

/** Store / Lab lookup that fails loudly on a bad id instead of returning undefined. */
export const requireMonster = (id: string, catalog: MonsterCatalog = MONSTER_CATALOG): MonsterDef => {
  const def = catalog[id];
  if (!def) throw new Error(`Unknown monster id: ${id}`);
  return def;
};

/**
 * Enemy roster for stage battles (consumed by src/core/waves/stages.ts).
 * Hybrids stay off the enemy pool in Phase 1 so Player-only fusion remains a
 * distinct advantage; the bosses are the heaviest base units.
 */
/**
 * Full enemy roster once every beast is unlocked. Stage battles should use
 * enemyPoolForStage(stage) from ./unlocks.ts, which keeps early stages weak.
 */
export const ENEMY_POOL: EnemyPool = enemyPoolForStage(Number.MAX_SAFE_INTEGER);

export { BASE_MONSTERS, BASE_CATALOG, HYBRID_MONSTERS };
