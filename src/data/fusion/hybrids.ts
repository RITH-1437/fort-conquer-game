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

/** Gale Warden: Falcon + Falcon + Angel (all fly). Head = Angel, Body = Angel, Limbs = Falcon. */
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

/**
 * Iron Gale: Tiger + Tiger + Dog (all walk). Head = Tiger, Body = Tiger, Limbs = Dog.
 * A walker, so it hits ground only (walk units can never attack fly units).
 */
export const ironGale = makeHybrid({
  id: 'ironGale',
  name: 'Iron Gale',
  type: 'Hybrid',
  role: 'Storm Prowler',
  movement: 'walk',
  durability: 90,
  speed: 0.2,
  attack: { damage: 12, range: 0.08, intervalMs: 550, targets: ['ground'] },
  breachDamage: 70,
  element: 'physical',
});

/** Titan Brute: Gorilla + Boar + Tiger (all walk). Head = Gorilla, Body = Gorilla, Limbs = Boar. (Added by CC.) */
export const titanBrute = makeHybrid({
  id: 'titanBrute',
  name: 'Titan Brute',
  type: 'Hybrid',
  role: 'Juggernaut',
  movement: 'walk',
  durability: 150,
  speed: 0.11,
  attack: { damage: 18, range: 0.03, intervalMs: 650, targets: ['ground'] },
  breachDamage: 80,
  element: 'physical',
});

/** Storm Phoenix: Phoenix + Bat + Falcon (all fly). Head = Phoenix, Body = Phoenix, Limbs = Bat. (Added by CC.) */
export const stormPhoenix = makeHybrid({
  id: 'stormPhoenix',
  name: 'Storm Phoenix',
  type: 'Hybrid',
  role: 'Firestorm',
  movement: 'fly',
  durability: 120,
  speed: 0.18,
  attack: { damage: 15, range: 0.09, intervalMs: 480, targets: ['air', 'ground'] },
  breachDamage: 90,
  element: 'fire',
  skill: {
    id: 'rebirthFlame',
    name: 'Rebirth Flame',
    description: 'Inherited from the Ember Phoenix: a diving burst of fire.',
    element: 'fire',
  },
});

/** Mammoth Titan: Elephant + Hippo + Horse (all walk). Head = Elephant, Body = Elephant, Limbs = Horse. (Added by CC.) */
export const mammothTitan = makeHybrid({
  id: 'mammothTitan',
  name: 'Mammoth Titan',
  type: 'Hybrid',
  role: 'Living Siege Engine',
  movement: 'walk',
  durability: 260,
  speed: 0.1,
  attack: { damage: 22, range: 0.03, intervalMs: 700, targets: ['ground'] },
  breachDamage: 160,
  element: 'physical',
});

/** Hive Queen: Wasp + Wasp + Mantis (all fly, A + A + B). Head = Mantis, Body = Mantis, Limbs = Wasp. (Added by CC.) */
export const hiveQueen = makeHybrid({
  id: 'hiveQueen',
  name: 'Hive Queen',
  type: 'Hybrid',
  role: 'Swarm Monarch',
  movement: 'fly',
  durability: 90,
  speed: 0.17,
  attack: { damage: 9, range: 0.06, intervalMs: 400, targets: ['air', 'ground'] },
  breachDamage: 60,
  element: 'wind',
});

/** Sky Tyrant: Wyvern + Griffin + Phoenix (all fly). Head = Wyvern, Body = Wyvern, Limbs = Phoenix. (Added by CC.) */
export const skyTyrant = makeHybrid({
  id: 'skyTyrant',
  name: 'Sky Tyrant',
  type: 'Hybrid',
  role: 'Storm Sovereign',
  movement: 'fly',
  durability: 240,
  speed: 0.16,
  attack: { damage: 24, range: 0.1, intervalMs: 600, targets: ['air', 'ground'] },
  breachDamage: 150,
  element: 'fire',
  skill: {
    id: 'thunderBreath',
    name: 'Thunder Breath',
    description: 'Inherited from the Thunder Wyvern: a breath of fire and storm.',
    element: 'fire',
  },
});

export const HYBRID_MONSTERS: readonly MonsterDef[] = [
  apexChimera,
  seraphicDragon,
  galeWarden,
  ironGale,
  titanBrute,
  stormPhoenix,
  mammothTitan,
  hiveQueen,
  skyTyrant,
];