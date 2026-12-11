import type Phaser from 'phaser';
import { WORLDS, worldOf, type WorldDef } from '@core/waves/worlds.ts';

/**
 * World backgrounds (added by CC at the user's request): each of the 10
 * worlds has a battlefield image in public/assets/backgrounds/<id>-wave.png.
 * Stages 1-10 use world 1, 11-20 world 2, and so on.
 */

export const worldBackgroundKey = (world: WorldDef): string => `bg-world-${world.id}`;

/** Queue every world background in a scene's preload(); already-loaded ones are skipped. */
export const preloadWorldBackgrounds = (scene: Phaser.Scene): void => {
  for (const world of WORLDS) {
    const key = worldBackgroundKey(world);
    if (!scene.textures.exists(key)) scene.load.image(key, `/assets/backgrounds/${world.id}-wave.png`);
  }
};

/**
 * Draws a world's background to cover the box (x, y, w, h) without stretching:
 * it scales to fill and crops the overflow evenly. Returns null when the image
 * is not loaded, so callers can keep their plain look.
 */
export const drawWorldBackground = (
  scene: Phaser.Scene,
  world: WorldDef,
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.Image | null => {
  const key = worldBackgroundKey(world);
  if (!scene.textures.exists(key)) return null;
  const img = scene.add.image(0, 0, key).setOrigin(0);
  const s = Math.max(w / img.width, h / img.height);
  const cw = w / s;
  const ch = h / s;
  const sx = (img.width - cw) / 2;
  const sy = (img.height - ch) / 2;
  img.setScale(s).setCrop(sx, sy, cw, ch).setPosition(x - sx * s, y - sy * s);
  return img;
};

/** The background for a stage number. */
export const drawStageBackground = (
  scene: Phaser.Scene,
  stage: number,
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.Image | null => drawWorldBackground(scene, worldOf(stage), x, y, w, h);
