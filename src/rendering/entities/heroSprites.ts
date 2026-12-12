import type Phaser from 'phaser';
import { HERO_RANKS, heroRankFor } from '@ui/profile/profile.ts';

/** Phaser texture key for a Hero Archer rank level (1..9). */
export const heroRankTextureKey = (level: number): string => {
  const rank = heroRankFor(level);
  return `hero-rank-${rank.id.toLowerCase()}`;
};

/** Preloads all 9 Hunter-Rank Hero Archer PNG sprites into Phaser's texture cache. */
export const preloadHeroSprites = (scene: Phaser.Scene): void => {
  for (const rank of HERO_RANKS) {
    const key = heroRankTextureKey(rank.level);
    if (!scene.textures.exists(key)) {
      scene.load.image(key, rank.assetPath);
    }
  }
};

/** True when the custom PNG sprite for this Hero rank is loaded and ready to render. */
export const hasHeroRankSprite = (scene: Phaser.Scene, level: number): boolean => {
  const key = heroRankTextureKey(level);
  return scene.textures.exists(key) && key !== '__MISSING';
};
