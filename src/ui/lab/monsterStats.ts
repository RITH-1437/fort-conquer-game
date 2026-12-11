/**
 * Player-facing monster stats for the Lab. Turns the raw MonsterDef numbers
 * (lane fractions, milliseconds) into whole numbers people can compare.
 * Pure: no Phaser, no DOM.
 */
import { effectiveTargets } from '../../core/battle/simulation.ts';
import type { MonsterDef } from '../../core/types.ts';

export interface MonsterStats {
  /** Hit points. */
  readonly durability: number;
  /** Damage per hit. */
  readonly damage: number;
  /** Hits per second, one decimal. */
  readonly attackSpeed: number;
  /** Damage per second, rounded. */
  readonly dps: number;
  /** Move speed: % of the lane crossed per second. */
  readonly speed: number;
  /** Attack reach in % of the lane. Melee is about 3. */
  readonly range: number;
  readonly melee: boolean;
  /** Damage dealt to the enemy fort on reaching it. */
  readonly fortDamage: number;
  /** What it can hit: "Ground", "Air" or "Ground + Air". */
  readonly hits: string;
  readonly cost: number;
  /** Summon cooldown in seconds, one decimal. */
  readonly cooldown: number;
}

const oneDecimal = (n: number): number => Math.round(n * 10) / 10;

export const monsterStats = (def: MonsterDef): MonsterStats => {
  const attackSpeed = 1000 / def.attack.intervalMs;
  // The battle rule, not the raw data: walk hits only walk; fly hits both.
  const targets = effectiveTargets(def);
  const ground = targets.includes('ground');
  const air = targets.includes('air');
  return {
    durability: def.durability,
    damage: def.attack.damage,
    attackSpeed: oneDecimal(attackSpeed),
    dps: Math.round(def.attack.damage * attackSpeed),
    speed: Math.round(def.speed * 100),
    range: Math.round(def.attack.range * 100),
    melee: def.attack.range <= 0.05,
    fortDamage: def.breachDamage,
    hits: ground && air ? 'Ground + Air' : air ? 'Air' : 'Ground',
    cost: def.cost,
    cooldown: oneDecimal(def.summonCooldownMs / 1000),
  };
};
