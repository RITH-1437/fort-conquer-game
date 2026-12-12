import type Phaser from 'phaser';
import type { Side } from '@core/types.ts';
import { drawFortIllustration, FORT_CANVAS_H, FORT_CANVAS_W } from './fortArt.ts';

export const MAX_FORT_ART_LEVEL = 10;

export const clampFortArtLevel = (level: number): number =>
  Math.max(1, Math.min(MAX_FORT_ART_LEVEL, Math.round(level)));

export const playerFortTextureKey = (level: number): string =>
  `fort-player-lv${clampFortArtLevel(level)}`;

export const enemyFortTextureKey = (level = 1): string =>
  `fort-enemy-lv${clampFortArtLevel(level)}`;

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
 * Synchronously generates and caches a crisp 2× procedural 2.5D Town Hall /
 * Citadel texture in Phaser's TextureManager. Never issues external HTTP
 * requests, eliminating 404 loading failures on Vercel and slow-network pop-in.
 */
export const ensureFortTexture = (
  scene: Phaser.Scene,
  side: Side,
  level: number,
): string | null => {
  const lv = clampFortArtLevel(level);
  const key = side === 'player' ? playerFortTextureKey(lv) : enemyFortTextureKey(lv);
  if (scene.textures.exists(key)) return key;

  const canvasTex = scene.textures.createCanvas(key, FORT_CANVAS_W, FORT_CANVAS_H);
  if (!canvasTex) return null;
  const ctx = canvasTex.getContext();
  if (!ctx) return null;

  drawFortIllustration(ctx, side, lv);
  canvasTex.refresh();
  return key;
};

/**
 * Prepares Player and Enemy Town Hall textures for the active battle levels
 * (0 ms synchronous generation — zero 404s).
 */
export const preloadFortSprites = (
  scene: Phaser.Scene,
  playerLevel: number,
  enemyLevel = 1,
): void => {
  ensureFortTexture(scene, 'player', playerLevel);
  ensureFortTexture(scene, 'enemy', enemyLevel);
};

/** Returns a guaranteed ready-to-render texture key for the fort level. */
export const resolveFortTextureKey = (
  scene: Phaser.Scene,
  side: Side,
  level: number,
): string | null => ensureFortTexture(scene, side, level);
