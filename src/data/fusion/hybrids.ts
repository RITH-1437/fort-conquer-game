/**
 * Hybrid monster definitions (Task 03). Owner: Codex.
 *
 * Lab results. A hybrid is not free-authored: its Body frame comes from the
 * Body ingredient, its cadence from the Limbs ingredient and its element and
 * skill from the Head ingredient. scripts/fusion-check.ts re-derives every
 * claim below from the base roster and fails the build on a mismatch.
 *
 * Costs come from hybridCost() in ./cost.ts, never from a hand-written number.
 * Cooldowns scale with derived cost (>= cost * 400) per combat.md §1.
 */
import type { MonsterDef } from '../../core/types.ts';
import { hybridCost } from './cost.ts';

/** Builds a hybrid: computes cost from statline, then sets cooldown >= cost * 400. */
const makeHybrid = (
  statline: Omit<MonsterDef, 'cost' | 'summonCooldownMs'> & { summonCooldownMs?: number },
): MonsterDef => {
  const tmp = { ...statline, cost: 0, summonCooldownMs: 0 } as MonsterDef;
  const cost = hybridCost(tmp);
  const cooldown = Math.max(cost * 400, statline.summonCooldownMs ?? 0);
  return { ...statline, cost, summonCooldownMs: cooldown };
};

/** Apex Chimera: Tiger + Lion + Dog. Head = Lion, Body = Tiger, Limbs = Dog. */
export const apexChimera = makeHybrid({
  id: 'apexChimera',
  name: 'Apex Chimera',
  type: 'Hybrid',
  role: 'Apex Predator',
  movement: 'walk',
  durability: 110,
  speed: 0.14,
  attack: { damage: 16, range: 0.03, intervalMs: 600, targets: ['ground'] },
  breachDamage: 90,
  element: 'fire',
  skill: {
    id: 'apexRoar',
    name: 'Apex Roar',
    description: 'Inherited from the Sunmane Lion: a fire-charged roar that rallies the line.',
    element: 'fire',
  },
});

/** Seraphic Dragon: Dragon + Falcon + Angel. Head = Dragon, Body = Dragon, Limbs = Falcon. */
export const seraphicDragon = makeHybrid({
  id: 'seraphicDragon',
  name: 'Seraphic Dragon',
  type: 'Hybrid',
  role: 'Sky Sovereign',
  movement: 'fly',
  durability: 220,
  speed: 0.2,
  attack: { damage: 22, range: 0.1, intervalMs: 550, targets: ['air', 'ground'] },
  breachDamage: 120,
  element: 'fire',
  skill: {
    id: 'seraphicBreath',
    name: 'Seraphic Breath',
    description: 'Inherited from the Cinder Dragon: a radiant-edged fire breath.',
    element: 'fire',
  },
});

/** Gale Warden: Falcon + Angel + Dog. Head = Angel, Body = Angel, Limbs = Falcon. */
export const galeWarden = makeHybrid({
  id: 'galeWarden',
  name: 'Gale Warden',
  type: 'Hybrid',
  role: 'Sky Guardian',
  movement: 'fly',
  durability: 120,
  speed: 0.2,
  attack: { damage: 14, range: 0.08, intervalMs: 550, targets: ['air', 'ground'] },
  breachDamage: 85,
  element: 'radiant',
  skill: {
    id: 'galeAegis',
    name: 'Gale Aegis',
    description: 'Inherited from the Dawn Angel: a wind-carried radiant ward.',
    element: 'radiant',
  },
});

/** Iron Gale: Tiger + Falcon + Dog. Head = Falcon, Body = Tiger, Limbs = Falcon. */
export const ironGale = makeHybrid({
  id: 'ironGale',
  name: 'Iron Gale',
  type: 'Hybrid',
  role: 'Storm Prowler',
  movement: 'walk',
  durability: 90,
  speed: 0.2,
  attack: { damage: 12, range: 0.08, intervalMs: 550, targets: ['air', 'ground'] },
  breachDamage: 70,
  element: 'wind',
});

export const HYBRID_MONSTERS: readonly MonsterDef[] = [
  apexChimera,
  seraphicDragon,
  galeWarden,
  ironGale,
];