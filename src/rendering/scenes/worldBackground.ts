import type Phaser from 'phaser';
import { WORLDS, worldOf, type WorldDef } from '@core/waves/worlds.ts';
import { loadProfile, nextStage } from '@ui/profile/profile.ts';

/**
 * World backgrounds: each of the 10 worlds has a battlefield image in
 * `public/assets/backgrounds/<id>-wave.png` (stages 1-10 = world 1, etc.).
 *
 * Performance: to avoid downloading all 10 world images (~4.3 MB) on a new
 * player's first visit, `preloadWorldBackgrounds` loads only unlocked worlds
 * by default, `preloadStageBackground` loads only the active battle's world,
 * and `loadWorldBackgroundAsync` lazily fetches a world on demand.
 */

export const worldBackgroundKey = (world: WorldDef): string => `bg-world-${world.id}`;

const worldBackgroundUrl = (world: WorldDef): string => `/assets/backgrounds/${world.id}-wave.png`;

/** Queue one world's background in a scene's `preload()`. */
export const preloadWorldBackground = (scene: Phaser.Scene, world: WorldDef): void => {
  const key = worldBackgroundKey(world);
  if (!scene.textures.exists(key)) {
    scene.load.image(key, worldBackgroundUrl(world));
  }
};

/** Queue only the active stage's world background in `BattleScene.preload()`. */
export const preloadStageBackground = (scene: Phaser.Scene, stage: number): void => {
  preloadWorldBackground(scene, worldOf(stage));
};

/**
 * Queue unlocked world backgrounds in a scene's `preload()`.
 * Defaults to the player's current unlocked progress (1 image on first visit
 * instead of all 10). Pass `loadAll = true` only when all 10 thumbnails are needed.
 */
export const preloadWorldBackgrounds = (scene: Phaser.Scene, loadAll = false): void => {
  if (loadAll) {
    for (const world of WORLDS) preloadWorldBackground(scene, world);
    return;
  }
  const maxUnlocked = nextStage(loadProfile());
  for (const world of WORLDS) {
    if (world.firstStage <= maxUnlocked) {
      preloadWorldBackground(scene, world);
    }
  }
};

/**
 * Lazily loads a world background at runtime (outside `preload()`) and invokes
 * `onLoaded` once ready so scenes like Stage Select can fetch higher worlds on demand.
 */
export const loadWorldBackgroundAsync = (
  scene: Phaser.Scene,
  world: WorldDef,
  onLoaded: () => void,
): void => {
  const key = worldBackgroundKey(world);
  if (scene.textures.exists(key)) return;
  scene.load.image(key, worldBackgroundUrl(world));
  scene.load.once(`filecomplete-image-${key}`, () => {
    if (scene.sys.isActive()) onLoaded();
  });
  if (!scene.load.isLoading()) {
    scene.load.start();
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
