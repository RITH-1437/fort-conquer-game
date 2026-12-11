import type Phaser from 'phaser';
import type { MonsterDef } from '@core/types.ts';

/**
 * 3-level monster strength/upgrade light indicator:
 * - `weak`   (Blue):   Base / Lv 1 — weakest tier
 * - `medium` (Purple): Mid / Lv 2  — medium strength
 * - `strong` (Red):    Max / Lv 3  — strongest tier (upgraded 3 times, max cap reached)
 */
export type MonsterStrengthTier = 'weak' | 'medium' | 'strong';

/** Maximum number of upgrades before a monster reaches Red (MAX) and stops upgrading. */
export const MAX_MONSTER_UPGRADE_TIER = 3;

export interface TierLightStyle {
  readonly tier: MonsterStrengthTier;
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
    tier: 'weak',
    borderHex: 0x38bdf8,
    glowHex: 0x0284c7,
    css: '#7dd3fc',
    label: 'LV 1',
  },
  medium: {
    tier: 'medium',
    borderHex: 0xa855f7,
    glowHex: 0x9333ea,
    css: '#d8b4fe',
    label: 'LV 2',
  },
  strong: {
    tier: 'strong',
    borderHex: 0xef4444,
    glowHex: 0xdc2626,
    css: '#fca5a5',
    label: 'MAX',
  },
};

/** Maps an explicit upgrade/star tier (1..3+) directly to Blue / Purple / Red. */
export const strengthTierFromLevel = (tierLevel: number): MonsterStrengthTier => {
  if (tierLevel >= MAX_MONSTER_UPGRADE_TIER) return 'strong';
  if (tierLevel === 2) return 'medium';
  return 'weak';
};

/**
 * Detects a monster's Blue / Purple / Red light tier from an explicit upgrade
 * level, a `★N` suffix in `def.name` (from `scaleForTier`), or its base power band.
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
  // Base / un-tiered strength readout: cheap units = Blue, mid = Purple, boss-class/high hybrids = Red.
  if (def.cost >= 12) return 'strong';
  if (def.cost >= 5 || def.type === 'Hybrid') return 'medium';
  return 'weak';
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

  if (tier === 'strong') {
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
    if (tier !== 'strong') {
      outerGlow.setAlpha(ready ? 0.26 : 0.08);
    }
    outerGlow.setStrokeStyle(ready ? 3 : 1.5, style.glowHex, ready ? 0.6 : 0.22);
  };

  return { style, outerGlow, border, setReady };
};
