import type Phaser from 'phaser';
import {
  HERO_RANKS,
  WIZARD_RANKS,
  heroRankFor,
  wizardRankFor,
  type DefenderHeroKind,
} from '@ui/profile/profile.ts';

const wizardTierAssetKey = (assetPath: string): string => {
  const file = assetPath.split('/').pop()?.replace(/\.png$/i, '') ?? 'wizard-e';
  return `hero-${file}`;
};

/** Phaser texture key for a Defender Hero rank level (1..9) and kind (`archer` | `wizard`). */
export const heroRankTextureKey = (level: number, kind: DefenderHeroKind = 'archer'): string => {
  if (kind === 'wizard') {
    return wizardTierAssetKey(wizardRankFor(level).assetPath);
  }
  const rank = heroRankFor(level);
  return `hero-rank-${rank.id.toLowerCase()}`;
};

/** Preloads only a single Hero sprite (used by HomeScene to keep first-load payload tiny). */
export const preloadHeroSprite = (
  scene: Phaser.Scene,
  level: number,
  kind: DefenderHeroKind = 'archer',
): void => {
  const rank = kind === 'wizard' ? wizardRankFor(level) : heroRankFor(level);
  const key = heroRankTextureKey(rank.level, kind);
  if (!scene.textures.exists(key)) {
    scene.load.image(key, rank.assetPath);
  }
};

/** Preloads all Archer & Wizard Hero PNG sprites into Phaser's texture cache. */
export const preloadHeroSprites = (scene: Phaser.Scene): void => {
  for (const rank of HERO_RANKS) {
    const key = heroRankTextureKey(rank.level, 'archer');
    if (!scene.textures.exists(key)) {
      scene.load.image(key, rank.assetPath);
    }
  }
  const seenWizardKeys = new Set<string>();
  for (const rank of WIZARD_RANKS) {
    const key = heroRankTextureKey(rank.level, 'wizard');
    if (!seenWizardKeys.has(key) && !scene.textures.exists(key)) {
      seenWizardKeys.add(key);
      scene.load.image(key, rank.assetPath);
    }
  }
};

/** True when the custom PNG sprite for this Hero kind & rank is loaded and ready to render. */
export const hasHeroRankSprite = (
  scene: Phaser.Scene,
  level: number,
  kind: DefenderHeroKind = 'archer',
): boolean => {
  const key = heroRankTextureKey(level, kind);
  return scene.textures.exists(key) && key !== '__MISSING';
};
