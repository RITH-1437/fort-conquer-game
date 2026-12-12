import type { BattleConfig } from '../types.ts';

/**
 * Starting balance values. Tuning lives here until Codex's store/economy
 * data (Task 04) takes over the upgrade costs.
 */
export const DEFAULT_BATTLE_CONFIG: BattleConfig = {
  seed: 1,
  tickMs: 50,
  playerFortHp: 1000,
  enemyFortHp: 2000,
  startingPoints: 4,
  pointCap: 99,
  generatorUpgradeCosts: { 2: 6, 3: 10, 4: 15, 5: 22, 6: 30, 7: 40, 8: 52, 9: 66, 10: 82 },
  unitCapPerLane: 6,
  unitCapTotal: 20,
  damageVariance: 0.1,
  defenderHero: {
    range: 0.26,
    damage: 8,
    intervalMs: 900,
    targets: ['ground', 'air'],
  },
};

/** Distance at which an enemy ground unit physically blocks a walk unit. */
export const BLOCK_DISTANCE = 0.025;
