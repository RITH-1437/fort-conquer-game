import type Phaser from 'phaser';
import type { MonsterDef } from '@core/types.ts';

/**
 * 7-level monster strength & upgrade categorization:
 * - Level 1 / `weak`      (Blue):      Weakest / starter tier
 * - Level 2 / `medium`    (Purple):    Medium strength tier
 * - Level 3 / `strong`    (Red):       Strong tier
 * - Level 4 / `elite`     (Gold):      Elite tier
 * - Level 5 / `mythic`    (Cyan):      Mythic tier
 * - Level 6 / `legendary` (Rose):      Legendary tier
 * - Level 7 / `monarch`   (Prismatic): Strongest tier (upgraded 7 times — MAX, cannot fuse again)
 */
export type MonsterStrengthLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type MonsterStrengthTier = 'weak' | 'medium' | 'strong' | 'elite' | 'mythic' | 'legendary' | 'monarch';

export const MONSTER_STRENGTH_LEVELS: readonly MonsterStrengthLevel[] = [1, 2, 3, 4, 5, 6, 7];

/** Maximum number of upgrades before a monster reaches Level 7 Prismatic (MAX) and stops upgrading. */
export const MAX_MONSTER_UPGRADE_TIER: MonsterStrengthLevel = 7;

export interface TierLightStyle {
  readonly level: MonsterStrengthLevel;
  readonly tier: MonsterStrengthTier;
  readonly categoryName: 'Weak' | 'Medium' | 'Strong' | 'Elite' | 'Mythic' | 'Legendary' | 'Monarch';
  readonly colorName: 'Blue' | 'Purple' | 'Red' | 'Gold' | 'Cyan' | 'Rose' | 'Prismatic';
  /** Primary crisp border color (0xRRGGBB). */
  readonly borderHex: number;
  /** Soft outer light glow color (0xRRGGBB). */
  readonly glowHex: number;
  /** CSS hex string for labels and badges. */
  readonly css: string;
  /** Short badge text for UI chips. */
  readonly label: string;
}

export const TIER_LIGHTS: Readonly<Record<MonsterStrengthTier, TierLightStyle>> = {
  weak: {
    level: 1,
    tier: 'weak',
    categoryName: 'Weak',
    colorName: 'Blue',
    borderHex: 0x38bdf8,
    glowHex: 0x0284c7,
    css: '#7dd3fc',
    label: 'LV 1',
  },
  medium: {
    level: 2,
    tier: 'medium',
    categoryName: 'Medium',
    colorName: 'Purple',
    borderHex: 0xa855f7,
    glowHex: 0x9333ea,
    css: '#d8b4fe',
    label: 'LV 2',
  },
  strong: {
    level: 3,
    tier: 'strong',
    categoryName: 'Strong',
    colorName: 'Red',
    borderHex: 0xef4444,
    glowHex: 0xdc2626,
    css: '#fca5a5',
    label: 'LV 3',
  },
  elite: {
    level: 4,
    tier: 'elite',
    categoryName: 'Elite',
    colorName: 'Gold',
    borderHex: 0xfacc15,
    glowHex: 0xeab308,
    css: '#fde047',
    label: 'LV 4',
  },
  mythic: {
    level: 5,
    tier: 'mythic',
    categoryName: 'Mythic',
    colorName: 'Cyan',
    borderHex: 0x22d3ee,
    glowHex: 0x06b6d4,
    css: '#67e8f9',
    label: 'LV 5',
  },
  legendary: {
    level: 6,
    tier: 'legendary',
    categoryName: 'Legendary',
    colorName: 'Rose',
    borderHex: 0xfb7185,
    glowHex: 0xf43f5e,
    css: '#fda4af',
    label: 'LV 6',
  },
  monarch: {
    level: 7,
    tier: 'monarch',
    categoryName: 'Monarch',
    colorName: 'Prismatic',
    borderHex: 0xe879f9,
    glowHex: 0xd946ef,
    css: '#f5d0fe',
    label: 'LV 7 MAX',
  },
};

export interface MonsterStrengthCategory {
  readonly level: MonsterStrengthLevel;
  readonly tier: MonsterStrengthTier;
  readonly categoryName: 'Weak' | 'Medium' | 'Strong' | 'Elite' | 'Mythic' | 'Legendary' | 'Monarch';
  readonly colorName: 'Blue' | 'Purple' | 'Red' | 'Gold' | 'Cyan' | 'Rose' | 'Prismatic';
  readonly isMaxLevel: boolean;
  readonly style: TierLightStyle;
}

/** Maps an explicit upgrade/star tier (1..7+) directly to Blue / Purple / Red / Gold / Cyan / Rose / Prismatic. */
export const strengthTierFromLevel = (tierLevel: number): MonsterStrengthTier => {
  if (tierLevel >= 7) return 'monarch';
  if (tierLevel === 6) return 'legendary';
  if (tierLevel === 5) return 'mythic';
  if (tierLevel === 4) return 'elite';
  if (tierLevel === 3) return 'strong';
  if (tierLevel === 2) return 'medium';
  return 'weak';
};

/**
 * Detects a monster's 3-level strength tier (`weak` = Lv 1 Blue, `medium` = Lv 2 Purple,
 * `strong` = Lv 3 Red MAX) from an explicit upgrade level, a `★N` suffix in `def.name`,
 * or its base cost/strength band.
 */
export const strengthTierOf = (
  def: MonsterDef,
  explicitLevel?: number,
): MonsterStrengthTier => {
  if (explicitLevel !== undefined) {
    return strengthTierFromLevel(explicitLevel);
  }
  const starMatch = /★(\d+)/.exec(def.name);
  if (starMatch) {
    return strengthTierFromLevel(Number.parseInt(starMatch[1]!, 10));
  }
  // Base 3-level strength bands: Lv 1 Weak (cost <= 4), Lv 2 Medium (cost 5..7), Lv 3 Strong (cost >= 8).
  if (def.cost >= 8) return 'strong';
  if (def.cost >= 5) return 'medium';
  return 'weak';
};

/** Returns the numeric 3-level strength category (1 = Weak, 2 = Medium, 3 = Strong/MAX). */
export const monsterStrengthLevelOf = (
  def: MonsterDef,
  explicitLevel?: number,
): MonsterStrengthLevel => TIER_LIGHTS[strengthTierOf(def, explicitLevel)].level;

/** Full 3-level strength categorization record for cards, Store filters, and Lab badges. */
export const categorizeMonsterStrength = (
  def: MonsterDef,
  explicitLevel?: number,
): MonsterStrengthCategory => {
  const tier = strengthTierOf(def, explicitLevel);
  const style = TIER_LIGHTS[tier];
  return {
    level: style.level,
    tier,
    categoryName: style.categoryName,
    colorName: style.colorName,
    isMaxLevel: style.level >= MAX_MONSTER_UPGRADE_TIER,
    style,
  };
};

/** Groups any list of monsters into the 7 strength levels (`1` Weak … `7` Monarch MAX). */
export const groupMonstersByStrengthLevel = (
  defs: readonly MonsterDef[],
  levelOf?: (def: MonsterDef) => number | undefined,
): Readonly<Record<MonsterStrengthLevel, readonly MonsterDef[]>> => {
  const buckets: Record<MonsterStrengthLevel, MonsterDef[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
  for (const def of defs) {
    const level = monsterStrengthLevelOf(def, levelOf?.(def));
    buckets[level].push(def);
  }
  return buckets;
};

export interface TierCardBorder {
  readonly style: TierLightStyle;
  readonly outerGlow: Phaser.GameObjects.Rectangle;
  readonly border: Phaser.GameObjects.Rectangle;
  readonly setReady: (ready: boolean) => void;
}

/**
 * Adds a glowing Blue / Purple / Red card border frame (outer light halo +
 * crisp inner border) around a monster card centered at `(x, y)`.
 * Red (`strong` / MAX) cards pulse softly to signal max strength.
 */
export const addTierCardBorder = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  tier: MonsterStrengthTier,
): TierCardBorder => {
  const style = TIER_LIGHTS[tier];

  const outerGlow = scene.add
    .rectangle(x, y, width + 6, height + 6, style.glowHex, 0.22)
    .setStrokeStyle(3, style.glowHex, 0.55);

  const border = scene.add
    .rectangle(x, y, width, height, 0x000000, 0)
    .setStrokeStyle(2, style.borderHex, 1);

  if (style.level >= 3) {
    scene.tweens.add({
      targets: outerGlow,
      alpha: 0.42,
      duration: 780,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  const setReady = (ready: boolean): void => {
    border.setStrokeStyle(ready ? 2 : 1.5, style.borderHex, ready ? 1 : 0.45);
    if (style.level < 3) {
      outerGlow.setAlpha(ready ? 0.26 : 0.08);
    }
    outerGlow.setStrokeStyle(ready ? 3 : 1.5, style.glowHex, ready ? 0.6 : 0.22);
  };

  return { style, outerGlow, border, setReady };
};
