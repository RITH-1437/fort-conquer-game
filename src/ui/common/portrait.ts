import type Phaser from 'phaser';
import type { MonsterDef, MonsterId } from '@core/types.ts';
import { elementColor } from '@data/monsters/elements.ts';
import { monsterTextureKey, resolveMonsterSprite } from '@rendering/entities/index.ts';

/**
 * Draws a monster's picture (AGY's sprite in `public/assets/monsters/`),
 * scaled to fit inside maxW × maxH and centred on (x, y). Monsters without a
 * loaded picture fall back to the Phase 1 shape: a circle for walkers, a
 * triangle for fliers. Call `preloadMonsterSprites(this)` in the scene's
 * preload() first.
 */
export const addPortrait = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  id: MonsterId,
  def: MonsterDef | undefined,
  maxW: number,
  maxH: number,
): Phaser.GameObjects.Image | Phaser.GameObjects.Shape => {
  const resolved = resolveMonsterSprite(id);
  const key = monsterTextureKey(resolved?.spriteId ?? id);
  if (scene.textures.exists(key)) {
    const img = scene.add.image(x, y, key);
    img.setScale(Math.min(maxW / Math.max(1, img.width), maxH / Math.max(1, img.height)));
    return img;
  }
  const color = def ? Number.parseInt(elementColor(def.element).slice(1), 16) : 0x94a3b8;
  const r = Math.min(maxW, maxH) / 2.4;
  return def?.movement === 'fly'
    ? scene.add.triangle(x, y, 0, r * 1.6, r, 0, r * 2, r * 1.6, color)
    : scene.add.circle(x, y, r, color);
};
