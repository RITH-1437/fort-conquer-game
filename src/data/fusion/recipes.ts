/**
 * Fusion recipes (Task 03). Owner: Codex.
 *
 * Rules (user decisions): every recipe uses 3 beasts of ONE movement type
 * (all walk or all fly); the same beast may appear more than once.
 *
 * Matching is ordered by anatomy slot: Slot 1 contributes Head, Slot 2
 * contributes Body, and Slot 3 contributes Limbs. Reversing or reordering
 * ingredients changes the recipe and hybrid result.
 *
 * Each recipe also names which ingredient supplies Head, Body and Limbs. The
 * naming is not decoration — scripts/fusion-check.ts resolves those ids against
 * the base roster and proves the hybrid in ./hybrids.ts really inherited the
 * Body frame, the Limbs cadence and the Head element/skill.
 */
import type { FusionRecipe } from '../../core/types.ts';

export const apexChimeraRecipe: FusionRecipe = {
  id: 'apexChimera',
  ingredients: ['tiger', 'lion', 'dog'],
  result: 'apexChimera',
  anatomy: { head: 'lion', body: 'tiger', limbs: 'dog' },
};

export const seraphicDragonRecipe: FusionRecipe = {
  id: 'seraphicDragon',
  ingredients: ['dragon', 'falcon', 'angel'],
  result: 'seraphicDragon',
  anatomy: { head: 'dragon', body: 'dragon', limbs: 'falcon' },
};

export const galeWardenRecipe: FusionRecipe = {
  id: 'galeWarden',
  ingredients: ['falcon', 'falcon', 'angel'],
  result: 'galeWarden',
  anatomy: { head: 'angel', body: 'angel', limbs: 'falcon' },
};

export const ironGaleRecipe: FusionRecipe = {
  id: 'ironGale',
  ingredients: ['tiger', 'tiger', 'dog'],
  result: 'ironGale',
  anatomy: { head: 'tiger', body: 'tiger', limbs: 'dog' },
};

export const titanBruteRecipe: FusionRecipe = {
  id: 'titanBrute',
  ingredients: ['gorilla', 'boar', 'tiger'],
  result: 'titanBrute',
  anatomy: { head: 'gorilla', body: 'gorilla', limbs: 'boar' },
};

export const stormPhoenixRecipe: FusionRecipe = {
  id: 'stormPhoenix',
  ingredients: ['phoenix', 'bat', 'falcon'],
  result: 'stormPhoenix',
  anatomy: { head: 'phoenix', body: 'phoenix', limbs: 'bat' },
};

export const mammothTitanRecipe: FusionRecipe = {
  id: 'mammothTitan',
  ingredients: ['elephant', 'hippo', 'horse'],
  result: 'mammothTitan',
  anatomy: { head: 'elephant', body: 'elephant', limbs: 'horse' },
};

export const hiveQueenRecipe: FusionRecipe = {
  id: 'hiveQueen',
  ingredients: ['wasp', 'wasp', 'mantis'],
  result: 'hiveQueen',
  anatomy: { head: 'mantis', body: 'mantis', limbs: 'wasp' },
};

export const skyTyrantRecipe: FusionRecipe = {
  id: 'skyTyrant',
  ingredients: ['wyvern', 'griffin', 'phoenix'],
  result: 'skyTyrant',
  anatomy: { head: 'wyvern', body: 'wyvern', limbs: 'phoenix' },
};

export const moonfangAlphaRecipe: FusionRecipe = {
  id: 'moonfangAlpha',
  ingredients: ['wolf', 'wolf', 'fox'],
  result: 'moonfangAlpha',
  anatomy: { head: 'wolf', body: 'wolf', limbs: 'fox' },
};

export const starlightStallionRecipe: FusionRecipe = {
  id: 'starlightStallion',
  ingredients: ['unicorn', 'horse', 'horse'],
  result: 'starlightStallion',
  anatomy: { head: 'unicorn', body: 'unicorn', limbs: 'horse' },
};

export const blazeWarlordRecipe: FusionRecipe = {
  id: 'blazeWarlord',
  ingredients: ['lion', 'fox', 'boar'],
  result: 'blazeWarlord',
  anatomy: { head: 'lion', body: 'lion', limbs: 'boar' },
};

export const riverBehemothRecipe: FusionRecipe = {
  id: 'riverBehemoth',
  ingredients: ['hippo', 'hippo', 'boar'],
  result: 'riverBehemoth',
  anatomy: { head: 'hippo', body: 'hippo', limbs: 'boar' },
};

export const ironshellGriffinRecipe: FusionRecipe = {
  id: 'ironshellGriffin',
  ingredients: ['beetle', 'beetle', 'griffin'],
  result: 'ironshellGriffin',
  anatomy: { head: 'beetle', body: 'griffin', limbs: 'beetle' },
};

export const nightSeerRecipe: FusionRecipe = {
  id: 'nightSeer',
  ingredients: ['owl', 'owl', 'bat'],
  result: 'nightSeer',
  anatomy: { head: 'owl', body: 'owl', limbs: 'bat' },
};

export const dawnSentinelRecipe: FusionRecipe = {
  id: 'dawnSentinel',
  ingredients: ['angel', 'owl', 'falcon'],
  result: 'dawnSentinel',
  anatomy: { head: 'angel', body: 'owl', limbs: 'falcon' },
};

export const fangBoarRecipe: FusionRecipe = {
  id: 'fangBoar',
  ingredients: ['dog', 'dog', 'boar'],
  result: 'fangBoar',
  anatomy: { head: 'dog', body: 'boar', limbs: 'boar' },
};

export const emberHoundRecipe: FusionRecipe = {
  id: 'emberHound',
  ingredients: ['dog', 'dog', 'fox'],
  result: 'emberHound',
  anatomy: { head: 'fox', body: 'dog', limbs: 'fox' },
};

export const savageHoundRecipe: FusionRecipe = {
  id: 'savageHound',
  ingredients: ['dog', 'dog', 'tiger'],
  result: 'savageHound',
  anatomy: { head: 'tiger', body: 'tiger', limbs: 'dog' },
};

export const nightStingerRecipe: FusionRecipe = {
  id: 'nightStinger',
  ingredients: ['bat', 'bat', 'wasp'],
  result: 'nightStinger',
  anatomy: { head: 'wasp', body: 'bat', limbs: 'wasp' },
};

export const sunhoundPactRecipe: FusionRecipe = {
  id: 'sunhoundPact',
  ingredients: ['dog', 'lion', 'tiger'],
  result: 'sunhoundPact',
  anatomy: { head: 'dog', body: 'lion', limbs: 'tiger' },
};

export const lionHoundChargerRecipe: FusionRecipe = {
  id: 'lionHoundCharger',
  ingredients: ['lion', 'dog', 'tiger'],
  result: 'lionHoundCharger',
  anatomy: { head: 'lion', body: 'dog', limbs: 'tiger' },
};

export const stripedSunmawRecipe: FusionRecipe = {
  id: 'stripedSunmaw',
  ingredients: ['tiger', 'dog', 'lion'],
  result: 'stripedSunmaw',
  anatomy: { head: 'tiger', body: 'dog', limbs: 'lion' },
};

export const dawnProwlerRecipe: FusionRecipe = {
  id: 'dawnProwler',
  ingredients: ['dog', 'tiger', 'lion'],
  result: 'dawnProwler',
  anatomy: { head: 'dog', body: 'tiger', limbs: 'lion' },
};

export const bloodmaneWalkerRecipe: FusionRecipe = {
  id: 'bloodmaneWalker',
  ingredients: ['lion', 'tiger', 'dog'],
  result: 'bloodmaneWalker',
  anatomy: { head: 'lion', body: 'tiger', limbs: 'dog' },
};

export const falconDragonAngelRecipe: FusionRecipe = {
  id: 'falconDragonAngel',
  ingredients: ['falcon', 'dragon', 'angel'],
  result: 'falconDragonAngel',
  anatomy: { head: 'falcon', body: 'dragon', limbs: 'angel' },
};

export const angelDragonFalconRecipe: FusionRecipe = {
  id: 'angelDragonFalcon',
  ingredients: ['angel', 'dragon', 'falcon'],
  result: 'angelDragonFalcon',
  anatomy: { head: 'angel', body: 'dragon', limbs: 'falcon' },
};

export const dragonAngelFalconRecipe: FusionRecipe = {
  id: 'dragonAngelFalcon',
  ingredients: ['dragon', 'angel', 'falcon'],
  result: 'dragonAngelFalcon',
  anatomy: { head: 'dragon', body: 'angel', limbs: 'falcon' },
};

export const falconAngelDragonRecipe: FusionRecipe = {
  id: 'falconAngelDragon',
  ingredients: ['falcon', 'angel', 'dragon'],
  result: 'falconAngelDragon',
  anatomy: { head: 'falcon', body: 'angel', limbs: 'dragon' },
};

export const angelFalconDragonRecipe: FusionRecipe = {
  id: 'angelFalconDragon',
  ingredients: ['angel', 'falcon', 'dragon'],
  result: 'angelFalconDragon',
  anatomy: { head: 'angel', body: 'falcon', limbs: 'dragon' },
};

export const FUSION_RECIPES: readonly FusionRecipe[] = [
  fangBoarRecipe,
  emberHoundRecipe,
  savageHoundRecipe,
  nightStingerRecipe,
  sunhoundPactRecipe,
  lionHoundChargerRecipe,
  stripedSunmawRecipe,
  dawnProwlerRecipe,
  bloodmaneWalkerRecipe,
  falconDragonAngelRecipe,
  angelDragonFalconRecipe,
  dragonAngelFalconRecipe,
  falconAngelDragonRecipe,
  angelFalconDragonRecipe,
  apexChimeraRecipe,
  seraphicDragonRecipe,
  galeWardenRecipe,
  ironGaleRecipe,
  titanBruteRecipe,
  stormPhoenixRecipe,
  mammothTitanRecipe,
  hiveQueenRecipe,
  skyTyrantRecipe,
  moonfangAlphaRecipe,
  starlightStallionRecipe,
  blazeWarlordRecipe,
  riverBehemothRecipe,
  ironshellGriffinRecipe,
  nightSeerRecipe,
  dawnSentinelRecipe,
];
