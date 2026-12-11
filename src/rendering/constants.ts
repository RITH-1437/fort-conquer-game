import type { Element } from '@core/types.ts';
import { elementColor } from '@data/monsters/elements.ts';

/** Vertical elevation for aerial (`fly`) units above the lane floor. */
export const FLY_ELEVATION_PX = 42;

/** Resting vertical offset for ground (`walk`) units above the lane floor shadow. */
export const WALK_BASE_Y = -16;

/** CSS hex color string for an Element, sourced from `@data/monsters/elements.ts`. */
export const elementCss = (element: Element): string => elementColor(element);

/** Numeric Phaser hex tint (0xRRGGBB) for an Element, sourced from `@data/monsters/elements.ts`. */
export const elementHex = (element: Element): number =>
  Number.parseInt(elementColor(element).slice(1), 16);

export {
  addTierCardBorder,
  categorizeMonsterStrength,
  groupMonstersByStrengthLevel,
  MAX_MONSTER_UPGRADE_TIER,
  MONSTER_STRENGTH_LEVELS,
  monsterStrengthLevelOf,
  strengthTierFromLevel,
  strengthTierOf,
  TIER_LIGHTS,
  type MonsterStrengthCategory,
  type MonsterStrengthLevel,
  type MonsterStrengthTier,
  type TierCardBorder,
  type TierLightStyle,
} from './cardTier.ts';
