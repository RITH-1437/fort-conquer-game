import type Phaser from 'phaser';
import type { Side } from '@core/types.ts';

export const MAX_FORT_ART_LEVEL = 10;

export const clampFortArtLevel = (level: number): number =>
  Math.max(1, Math.min(MAX_FORT_ART_LEVEL, Math.round(level)));

export const playerFortTextureKey = (level: number): string =>
  `fort-player-lv${clampFortArtLevel(level)}`;

export const enemyFortTextureKey = (): string => 'fort-enemy-base';

/**
 * Infers fort level 1..10 from maxHp against `FORT_HP_BY_LEVEL` (fallback 1).
 * Keeps BattleScene & BattleHud synced even when a caller only supplies `playerFortHp`.
 */
export const inferFortLevelFromHp = (maxHp: number, hpTable: readonly number[]): number => {
  const exact = hpTable.indexOf(maxHp);
  if (exact >= 0) return exact + 1;
  let best = 1;
  for (let i = 0; i < hpTable.length; i++) {
    if (maxHp >= hpTable[i]!) best = i + 1;
  }
  return clampFortArtLevel(best);
};

/**
 * Optionally preloads local base tower sprites if present under `public/assets/bases/`:
 * - Player fort: `/assets/bases/base<level>.png` (levels 1..10)
 * - Enemy fort:  `/assets/bases/enemy-base.png`
 *
 * Missing files fail silently in Phaser's loader; `resolveFortTextureKey()`
 * returns `null` so `FortView` falls back seamlessly to its 10-level evolving
 * original Fort Conquer vector citadel.
 */
export const preloadFortSprites = (
  scene: Phaser.Scene,
  playerLevel: number,
  _enemyLevel?: number,
): void => {
  const lv = clampFortArtLevel(playerLevel);
  const pKey = playerFortTextureKey(lv);
  if (!scene.textures.exists(pKey)) {
    scene.load.image(pKey, `/assets/bases/base${lv}.png`);
  }

  const eKey = enemyFortTextureKey();
  if (!scene.textures.exists(eKey)) {
    scene.load.image(eKey, '/assets/bases/enemy-base.png');
  }
};

/** Returns a usable loaded texture key for the fort, or `null` if no image is loaded. */
export const resolveFortTextureKey = (
  scene: Phaser.Scene,
  side: Side,
  level: number,
): string | null => {
  const key = side === 'player' ? playerFortTextureKey(level) : enemyFortTextureKey();
  if (!scene.textures.exists(key)) return null;
  const tex = scene.textures.get(key);
  // Guard against Phaser's internal __MISSING placeholder texture on 404.
  if (!tex || tex.key === '__MISSING') return null;
  const src = tex.getSourceImage() as { readonly width?: number; readonly height?: number } | null;
  if (!src || !src.width || !src.height) return null;
  return key;
};
