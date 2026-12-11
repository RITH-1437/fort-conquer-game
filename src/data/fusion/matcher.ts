/**
 * Order-independent fusion matching (Task 03). Owner: Codex.
 *
 * Pure functions over the recipe list, so both the Lab UI (OC, Task 06) and
 * the validator script use the same matching rule. No DOM, no Phaser.
 */
import type { AnatomyPart, FusionRecipe, MonsterId } from '../../core/types.ts';

export type IngredientTriple = readonly [MonsterId, MonsterId, MonsterId];

/** Canonical key for a multiset of three monster ids. */
export const recipeKey = (ids: IngredientTriple): string => [...ids].sort().join('+');

/** Every recipe indexed by its canonical key. */
export const indexRecipes = (
  recipes: readonly FusionRecipe[],
): ReadonlyMap<string, FusionRecipe> =>
  new Map(recipes.map((r) => [recipeKey(r.ingredients), r]));

/**
 * Finds the recipe for three ingredients in any order.
 * Returns null for unknown combinations or recipes with duplicated inputs.
 */
export const matchRecipe = (
  recipes: readonly FusionRecipe[],
  ids: IngredientTriple,
): FusionRecipe | null => indexRecipes(recipes).get(recipeKey(ids)) ?? null;

/** True when the three picks are a valid, distinct-ish combination (repeat picks allowed only if the recipe says so). */
export const hasDuplicatePicks = (ids: IngredientTriple): boolean =>
  new Set(ids).size !== ids.length;

/** Which ingredient contributes a given anatomy part. */
export const contributorOf = (recipe: FusionRecipe, part: AnatomyPart): MonsterId =>
  recipe.anatomy[part];

/**
 * Lab preview: for the three chosen monsters, report the recipe (if any) and
 * the Head / Body / Limbs assignment the UI should show before confirming.
 */
export interface FusionPreview {
  readonly recipe: FusionRecipe | null;
  readonly anatomy: Readonly<Record<AnatomyPart, MonsterId>> | null;
  /** Ingredient ids that will be consumed on a successful fusion. */
  readonly consumed: readonly MonsterId[];
  /** Why the preview is null, for UI messaging. */
  readonly reason?: 'no-recipe' | 'duplicate-picks';
}

export const previewFusion = (
  recipes: readonly FusionRecipe[],
  ids: IngredientTriple,
): FusionPreview => {
  if (hasDuplicatePicks(ids)) {
    return { recipe: null, anatomy: null, consumed: [], reason: 'duplicate-picks' };
  }
  const recipe = matchRecipe(recipes, ids);
  if (!recipe) return { recipe: null, anatomy: null, consumed: [], reason: 'no-recipe' };

  // All three inputs are consumed on fusion.
  return { recipe, anatomy: recipe.anatomy, consumed: [...recipe.ingredients] };
};

/** Recipes discoverable from a given starting monster, for store/Lab hints. */
export const recipesUsing = (
  recipes: readonly FusionRecipe[],
  id: MonsterId,
): readonly FusionRecipe[] => recipes.filter((r) => r.ingredients.includes(id));
