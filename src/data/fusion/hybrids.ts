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

/** Moonfang Alpha: Wolf + Wolf + Fox (all walk). Head = Wolf, Body = Wolf, Limbs = Fox. (Added by CC.) */
export const moonfangAlpha = makeHybrid({
  id: 'moonfangAlpha',
  name: 'Moonfang Alpha',
  type: 'Hybrid',
  role: 'Pack Leader',
  movement: 'walk',
  durability: 80,
  speed: 0.16,
  attack: { damage: 11, range: 0.03, intervalMs: 550, targets: ['ground'] },
  breachDamage: 60,
  element: 'wind',
});

/** Starlight Stallion: Unicorn + Horse + Horse (all walk). Head = Unicorn, Body = Unicorn, Limbs = Horse. (Added by CC.) */
export const starlightStallion = makeHybrid({
  id: 'starlightStallion',
  name: 'Starlight Stallion',
  type: 'Hybrid',
  role: 'Radiant Lancer',
  movement: 'walk',
  durability: 120,
  speed: 0.18,
  attack: { damage: 14, range: 0.04, intervalMs: 600, targets: ['ground'] },
  breachDamage: 85,
  element: 'radiant',
  skill: {
    id: 'starlightGallop',
    name: 'Starlight Gallop',
    description: 'Inherited from the Astral Unicorn: a radiant charge at full gallop.',
    element: 'radiant',
  },
});

/** Blaze Warlord: Lion + Fox + Boar (all walk). Head = Lion, Body = Lion, Limbs = Boar. (Added by CC.) */
export const blazeWarlord = makeHybrid({
  id: 'blazeWarlord',
  name: 'Blaze Warlord',
  type: 'Hybrid',
  role: 'Inferno Vanguard',
  movement: 'walk',
  durability: 100,
  speed: 0.15,
  attack: { damage: 15, range: 0.03, intervalMs: 550, targets: ['ground'] },
  breachDamage: 80,
  element: 'fire',
  skill: {
    id: 'blazeRoar',
    name: 'Blaze Roar',
    description: 'Inherited from the Sunmane Lion: a roar that sets the lane alight.',
    element: 'fire',
  },
});

/** River Behemoth: Hippo + Hippo + Boar (all walk). Head = Hippo, Body = Hippo, Limbs = Boar. (Added by CC.) */
export const riverBehemoth = makeHybrid({
  id: 'riverBehemoth',
  name: 'River Behemoth',
  type: 'Hybrid',
  role: 'Tidal Crusher',
  movement: 'walk',
  durability: 190,
  speed: 0.1,
  attack: { damage: 18, range: 0.03, intervalMs: 600, targets: ['ground'] },
  breachDamage: 110,
  element: 'physical',
});

/** Ironshell Griffin: Beetle + Beetle + Griffin (all fly). Head = Beetle, Body = Griffin, Limbs = Beetle. (Added by CC.) */
export const ironshellGriffin = makeHybrid({
  id: 'ironshellGriffin',
  name: 'Ironshell Griffin',
  type: 'Hybrid',
  role: 'Armored Skyguard',
  movement: 'fly',
  durability: 160,
  speed: 0.12,
  attack: { damage: 14, range: 0.06, intervalMs: 700, targets: ['air', 'ground'] },
  breachDamage: 95,
  element: 'physical',
});

/** Night Seer: Owl + Owl + Bat (all fly). Head = Owl, Body = Owl, Limbs = Bat. (Added by CC.) */
export const nightSeer = makeHybrid({
  id: 'nightSeer',
  name: 'Night Seer',
  type: 'Hybrid',
  role: 'Long-Range Hunter',
  movement: 'fly',
  durability: 80,
  speed: 0.17,
  attack: { damage: 10, range: 0.12, intervalMs: 420, targets: ['air', 'ground'] },
  breachDamage: 55,
  element: 'wind',
});

/** Dawn Sentinel: Angel + Owl + Falcon (all fly). Head = Angel, Body = Owl, Limbs = Falcon. (Added by CC.) */
export const dawnSentinel = makeHybrid({
  id: 'dawnSentinel',
  name: 'Dawn Sentinel',
  type: 'Hybrid',
  role: 'Radiant Watcher',
  movement: 'fly',
  durability: 90,
  speed: 0.16,
  attack: { damage: 12, range: 0.12, intervalMs: 550, targets: ['air', 'ground'] },
  breachDamage: 70,
  element: 'radiant',
  skill: {
    id: 'dawnVigil',
    name: 'Dawn Vigil',
    description: 'Inherited from the Dawn Angel: a radiant ward cast from afar.',
    element: 'radiant',
  },
});

/** Fang Boar: Dog + Dog + Boar (all walk, early game). Head = Dog, Body = Boar, Limbs = Boar. (Added by CC.) */
export const fangBoar = makeHybrid({
  id: 'fangBoar',
  name: 'Fang Boar',
  type: 'Hybrid',
  role: 'Tusked Rusher',
  movement: 'walk',
  durability: 60,
  speed: 0.12,
  attack: { damage: 7, range: 0.03, intervalMs: 650, targets: ['ground'] },
  breachDamage: 25,
  element: 'physical',
});

/** Ember Hound: Dog + Dog + Fox (all walk, early game). Head = Fox, Body = Dog, Limbs = Fox. (Added by CC.) */
export const emberHound = makeHybrid({
  id: 'emberHound',
  name: 'Ember Hound',
  type: 'Hybrid',
  role: 'Fire Skirmisher',
  movement: 'walk',
  durability: 45,
  speed: 0.13,
  attack: { damage: 6, range: 0.03, intervalMs: 650, targets: ['ground'] },
  breachDamage: 20,
  element: 'fire',
});

/** Savage Hound: Dog + Dog + Tiger (all walk, early game). Head = Tiger, Body = Tiger, Limbs = Dog. (Added by CC.) */
export const savageHound = makeHybrid({
  id: 'savageHound',
  name: 'Savage Hound',
  type: 'Hybrid',
  role: 'Frontline Mauler',
  movement: 'walk',
  durability: 70,
  speed: 0.11,
  attack: { damage: 10, range: 0.03, intervalMs: 750, targets: ['ground'] },
  breachDamage: 35,
  element: 'physical',
});

/** Night Stinger: Bat + Bat + Wasp (all fly, early game). Head = Wasp, Body = Bat, Limbs = Wasp. (Added by CC.) */
export const nightStinger = makeHybrid({
  id: 'nightStinger',
  name: 'Night Stinger',
  type: 'Hybrid',
  role: 'Swift Raider',
  movement: 'fly',
  durability: 40,
  speed: 0.17,
  attack: { damage: 5, range: 0.05, intervalMs: 420, targets: ['air', 'ground'] },
  breachDamage: 18,
  element: 'wind',
});

export const sunhoundPact = makeHybrid({
  id: 'sunhoundPact',
  name: 'Sunhound Pact',
  type: 'Hybrid',
  role: 'Pack Guardian',
  movement: 'walk',
  durability: 45,
  speed: 0.1,
  attack: { damage: 8, range: 0.03, intervalMs: 800, targets: ['ground'] },
  breachDamage: 28,
  element: 'physical',
});

export const lionHoundCharger = makeHybrid({
  id: 'lionHoundCharger',
  name: 'Lion Hound Charger',
  type: 'Hybrid',
  role: 'Fire Vanguard',
  movement: 'walk',
  durability: 20,
  speed: 0.1,
  attack: { damage: 8, range: 0.03, intervalMs: 800, targets: ['ground'] },
  breachDamage: 30,
  element: 'fire',
  skill: { id: 'apexRoar', name: 'Apex Roar', description: 'Inherited from the Sunmane Lion.', element: 'fire' },
});

export const stripedSunmaw = makeHybrid({
  id: 'stripedSunmaw',
  name: 'Striped Sunmaw',
  type: 'Hybrid',
  role: 'Flame Duelist',
  movement: 'walk',
  durability: 20,
  speed: 0.1,
  attack: { damage: 8, range: 0.03, intervalMs: 800, targets: ['ground'] },
  breachDamage: 30,
  element: 'physical',
});

export const dawnProwler = makeHybrid({
  id: 'dawnProwler',
  name: 'Dawn Prowler',
  type: 'Hybrid',
  role: 'Dawn Vanguard',
  movement: 'walk',
  durability: 50,
  speed: 0.1,
  attack: { damage: 8, range: 0.03, intervalMs: 800, targets: ['ground'] },
  breachDamage: 25,
  element: 'physical',
});

export const bloodmaneWalker = makeHybrid({
  id: 'bloodmaneWalker',
  name: 'Bloodmane Walker',
  type: 'Hybrid',
  role: 'Apex Guardian',
  movement: 'walk',
  durability: 50,
  speed: 0.08,
  attack: { damage: 3, range: 0.03, intervalMs: 1000, targets: ['ground'] },
  breachDamage: 30,
  element: 'fire',
  skill: { id: 'apexRoar', name: 'Apex Roar', description: 'Inherited from the Sunmane Lion.', element: 'fire' },
});

export const falconDragonAngel = makeHybrid({
  id: 'falconDragonAngel',
  name: 'Falcon Dragon Angel',
  type: 'Hybrid',
  role: 'Gale Skydrake',
  movement: 'fly',
  durability: 60,
  speed: 0.1,
  attack: { damage: 5, range: 0.07, intervalMs: 800, targets: ['air', 'ground'] },
  breachDamage: 40,
  element: 'wind',
});

export const angelDragonFalcon = makeHybrid({
  id: 'angelDragonFalcon',
  name: 'Angel Dragon Falcon',
  type: 'Hybrid',
  role: 'Radiant Sovereign',
  movement: 'fly',
  durability: 60,
  speed: 0.12,
  attack: { damage: 5, range: 0.08, intervalMs: 700, targets: ['air', 'ground'] },
  breachDamage: 40,
  element: 'radiant',
  skill: { id: 'galeAegis', name: 'Gale Aegis', description: 'Inherited from the Dawn Angel.', element: 'radiant' },
});

export const dragonAngelFalcon = makeHybrid({
  id: 'dragonAngelFalcon',
  name: 'Dragon Angel Falcon',
  type: 'Hybrid',
  role: 'Cinder Warden',
  movement: 'fly',
  durability: 35,
  speed: 0.12,
  attack: { damage: 5, range: 0.08, intervalMs: 700, targets: ['air', 'ground'] },
  breachDamage: 20,
  element: 'fire',
  skill: { id: 'seraphicBreath', name: 'Seraphic Breath', description: 'Inherited from the Cinder Dragon.', element: 'fire' },
});

export const falconAngelDragon = makeHybrid({
  id: 'falconAngelDragon',
  name: 'Falcon Angel Dragon',
  type: 'Hybrid',
  role: 'Dawn Interceptor',
  movement: 'fly',
  durability: 35,
  speed: 0.12,
  attack: { damage: 10, range: 0.1, intervalMs: 700, targets: ['air', 'ground'] },
  breachDamage: 40,
  element: 'wind',
});

export const angelFalconDragon = makeHybrid({
  id: 'angelFalconDragon',
  name: 'Angel Falcon Dragon',
  type: 'Hybrid',
  role: 'Radiant Interceptor',
  movement: 'fly',
  durability: 30,
  speed: 0.12,
  attack: { damage: 10, range: 0.1, intervalMs: 700, targets: ['air', 'ground'] },
  breachDamage: 40,
  element: 'radiant',
  skill: { id: 'galeAegis', name: 'Gale Aegis', description: 'Inherited from the Dawn Angel.', element: 'radiant' },
});

export const HYBRID_MONSTERS: readonly MonsterDef[] = [
  fangBoar,
  emberHound,
  savageHound,
  nightStinger,
  apexChimera,
  seraphicDragon,
  galeWarden,
  ironGale,
  titanBrute,
  stormPhoenix,
  mammothTitan,
  hiveQueen,
  skyTyrant,
  moonfangAlpha,
  starlightStallion,
  blazeWarlord,
  riverBehemoth,
  ironshellGriffin,
  nightSeer,
  dawnSentinel,
  sunhoundPact,
  lionHoundCharger,
  stripedSunmaw,
  dawnProwler,
  bloodmaneWalker,
  falconDragonAngel,
  angelDragonFalcon,
  dragonAngelFalcon,
  falconAngelDragon,
  angelFalconDragon,
];