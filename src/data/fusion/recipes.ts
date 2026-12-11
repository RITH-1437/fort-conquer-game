/**
 * Fusion recipes (Task 03). Owner: Codex.
 *
 * Rules (user decisions): every recipe uses 3 beasts of ONE movement type
 * (all walk or all fly); the same beast may appear more than once.
 *
 * Matching is multiset-based, so slot order never matters: Tiger + Lion + Dog
 * and Dog + Tiger + Lion are the same recipe (docs/lab.md §3).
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

export const FUSION_RECIPES: readonly FusionRecipe[] = [
  apexChimeraRecipe,
  seraphicDragonRecipe,
  galeWardenRecipe,
  ironGaleRecipe,
  titanBruteRecipe,
  stormPhoenixRecipe,
];
