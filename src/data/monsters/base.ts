/**
 * Base monster roster (Task 03). Owner: Codex.
 *
 * Ten base monsters: walkers Dog (2), Boar (4), Tiger (5), Lion (6),
 * Gorilla (6); fliers Bat (3), Falcon, Angel, Phoenix and Dragon.
 * Boar, Gorilla, Bat and Phoenix were added by CC at the user's request. All costs are derived from the statline
 * via src/data/fusion/cost.ts; the anchors in that file must reproduce.
 */
import type { MonsterCatalog, MonsterDef } from '../../core/types.ts';

const base: readonly MonsterDef[] = [
  // Dog — cheap, fast-response ground unit. Cost 2.
  {
    id: 'dog',
    name: 'Scout Hound',
    type: 'Beast',
    role: 'Skirmisher',
    movement: 'walk',
    durability: 20,
    speed: 0.08,
    attack: { damage: 3, range: 0.03, intervalMs: 1000, targets: ['ground'] },
    breachDamage: 10,
    cost: 2,
    summonCooldownMs: 900,
    element: 'physical',
  },
  // Tiger — mid-cost front-line ground unit. Cost 5.
  {
    id: 'tiger',
    name: 'Iron Fang Tiger',
    type: 'Beast',
    role: 'Vanguard',
    movement: 'walk',
    durability: 50,
    speed: 0.1,
    attack: { damage: 8, range: 0.03, intervalMs: 800, targets: ['ground'] },
    breachDamage: 25,
    cost: 5,
    summonCooldownMs: 2200,
    element: 'physical',
  },
  // Lion — premium ground unit with a skill. Cost 6.
  {
    id: 'lion',
    name: 'Sunmane Lion',
    type: 'Beast',
    role: 'Apex Predator',
    movement: 'walk',
    durability: 45,
    speed: 0.1,
    attack: { damage: 8, range: 0.03, intervalMs: 800, targets: ['ground'] },
    breachDamage: 30,
    cost: 6,
    summonCooldownMs: 2800,
    element: 'fire',
    skill: {
      id: 'apexRoar',
      name: 'Apex Roar',
      description: 'A fire-charged roar that rallies the line.',
      element: 'fire',
    },
  },
  // Falcon — basic aerial unit. Wind element. Cost 4.
  {
    id: 'falcon',
    name: 'Gale Falcon',
    type: 'Avian',
    role: 'Interceptor',
    movement: 'fly',
    durability: 30,
    speed: 0.12,
    attack: { damage: 5, range: 0.08, intervalMs: 700, targets: ['air', 'ground'] },
    breachDamage: 15,
    cost: 4,
    summonCooldownMs: 1800,
    element: 'wind',
  },
  // Angel — aerial support with a radiant ward skill. Cost 5.
  {
    id: 'angel',
    name: 'Dawn Angel',
    type: 'Celestial',
    role: 'Warden',
    movement: 'fly',
    durability: 35,
    speed: 0.1,
    attack: { damage: 5, range: 0.07, intervalMs: 800, targets: ['air', 'ground'] },
    breachDamage: 20,
    cost: 5,
    summonCooldownMs: 2200,
    element: 'radiant',
    skill: {
      id: 'galeAegis',
      name: 'Gale Aegis',
      description: 'A wind-carried radiant ward that shields allies.',
      element: 'radiant',
    },
  },
  // Dragon — heavy aerial boss-class unit with a fire breath skill. Cost 8.
  {
    id: 'dragon',
    name: 'Cinder Dragon',
    type: 'Drake',
    role: 'Sky Sovereign',
    movement: 'fly',
    durability: 60,
    speed: 0.12,
    attack: { damage: 10, range: 0.1, intervalMs: 700, targets: ['air', 'ground'] },
    breachDamage: 40,
    cost: 8,
    summonCooldownMs: 3500,
    element: 'fire',
    skill: {
      id: 'seraphicBreath',
      name: 'Seraphic Breath',
      description: 'A radiant-edged fire breath that sears the lane.',
      element: 'fire',
    },
  },
  // Boar — fast, cheap ground charger. Cost 4. (Added by CC.)
  {
    id: 'boar',
    name: 'Tusk Boar',
    type: 'Beast',
    role: 'Charger',
    movement: 'walk',
    durability: 40,
    speed: 0.11,
    attack: { damage: 5, range: 0.03, intervalMs: 700, targets: ['ground'] },
    breachDamage: 15,
    cost: 4,
    summonCooldownMs: 1700,
    element: 'physical',
  },
  // Gorilla — heavy ground brawler. Cost 6. (Added by CC.)
  {
    id: 'gorilla',
    name: 'Stonefist Gorilla',
    type: 'Beast',
    role: 'Brawler',
    movement: 'walk',
    durability: 70,
    speed: 0.09,
    attack: { damage: 12, range: 0.03, intervalMs: 900, targets: ['ground'] },
    breachDamage: 30,
    cost: 6,
    summonCooldownMs: 2600,
    element: 'physical',
  },
  // Bat — cheapest flier, quick harrier. Cost 3. (Added by CC.)
  {
    id: 'bat',
    name: 'Dusk Bat',
    type: 'Avian',
    role: 'Harrier',
    movement: 'fly',
    durability: 18,
    speed: 0.16,
    attack: { damage: 3, range: 0.05, intervalMs: 500, targets: ['air', 'ground'] },
    breachDamage: 12,
    cost: 3,
    summonCooldownMs: 1300,
    element: 'wind',
  },
  // Phoenix — fire flier with a skill. Cost 7. (Added by CC.)
  {
    id: 'phoenix',
    name: 'Ember Phoenix',
    type: 'Avian',
    role: 'Firebird',
    movement: 'fly',
    durability: 45,
    speed: 0.13,
    attack: { damage: 9, range: 0.09, intervalMs: 750, targets: ['air', 'ground'] },
    breachDamage: 35,
    cost: 7,
    summonCooldownMs: 2800,
    element: 'fire',
    skill: {
      id: 'rebirthFlame',
      name: 'Rebirth Flame',
      description: 'A burst of fire that flares as the phoenix dives.',
      element: 'fire',
    },
  },
];

export const BASE_MONSTERS = base;

export const BASE_CATALOG: MonsterCatalog = Object.fromEntries(
  base.map((m) => [m.id, m]),
);