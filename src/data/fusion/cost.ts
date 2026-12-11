/**
 * Fusion cost curve (Task 03). Owner: Codex.
 *
 * docs/lab.md §3 requires the hybrid's summon cost to "reflect its combined
 * strength, durability, movement and skill power", and docs/intro.md says the
 * validator checks that costs match strength and skill power. So the cost must
 * be *derived*, not authored. This is the single formula every hybrid uses.
 *
 * The weights are anchored so the three documented baselines reproduce from
 * their own stats: Dog 2, Tiger 5, Lion 6. scripts/fusion-check.ts asserts
 * that, so a stat tweak that breaks the anchor fails the build.
 */
import type { MonsterDef } from '../../core/types.ts';

/**
 * Strength index: durability, damage throughput and mobility combined.
 * Throughput is damage / interval, scaled up so the weights stay readable.
 */
export const strengthIndex = (m: MonsterDef): number => {
  const throughput = (m.attack.damage / m.attack.intervalMs) * 1000;
  return m.durability * 0.5 + throughput * 1.5 + m.speed * 100;
};

/** Extra value granted by carrying an active skill. */
export const skillWeight = (m: MonsterDef): number => (m.skill ? 15 : 0);

/** Raw, unrounded cost. */
export const rawCost = (m: MonsterDef): number => strengthIndex(m) * 0.1 + skillWeight(m) * 0.1;

/** Summon cost from stats alone. Always ≥ 2 so no card is free. */
export const costForStats = (m: MonsterDef): number => Math.max(2, Math.round(rawCost(m)));

/**
 * A hybrid's cost. It inherits its Body and Limbs strengths, so it is priced
 * from the resulting statline with a small premium for being a fusion result.
 */
export const hybridCost = (hybrid: MonsterDef, premium = 0.15): number =>
  Math.max(2, Math.round(rawCost(hybrid) * (1 + premium)));

export interface CostAnchor {
  readonly id: string;
  readonly expected: number;
}

/** The documented baselines that the curve must reproduce. */
export const COST_ANCHORS: readonly CostAnchor[] = [
  { id: 'dog', expected: 2 },
  { id: 'tiger', expected: 5 },
  { id: 'lion', expected: 6 },
];
