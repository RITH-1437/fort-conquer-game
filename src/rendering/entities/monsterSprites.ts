import type Phaser from 'phaser';
import type { MonsterId, UnitState } from '@core/types.ts';

export type UnitActivity = UnitState['activity'];

export interface SpriteAnimClip {
  readonly start: number;
  readonly end: number;
  readonly frameRate: number;
  /** -1 loops forever (default); 0 plays once. */
  readonly repeat?: number;
}

export interface ImageMonsterSpriteSpec {
  readonly kind: 'image';
  /** Public URL served from `public/` (e.g. `/assets/monsters/dragon.png`). */
  readonly path: string;
  /** Target height in pixels on screen (width scales preserving aspect ratio). */
  readonly displayHeight: number;
  /** Optional vertical nudge in pixels relative to the unit body anchor. */
  readonly offsetY?: number;
}

export interface SheetMonsterSpriteSpec {
  readonly kind: 'spritesheet';
  /** Public URL served from `public/` (e.g. `/assets/monsters/dragon-sheet.png`). */
  readonly path: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  /** Target height in pixels on screen (width scales preserving aspect ratio). */
  readonly displayHeight: number;
  readonly offsetY?: number;
  /** Frame ranges keyed by `UnitState.activity` (`advancing`, `attacking`, `blocked`). */
  readonly anims: Readonly<Record<UnitActivity, SpriteAnimClip>>;
}

export type MonsterSpriteSpec = ImageMonsterSpriteSpec | SheetMonsterSpriteSpec;
export type MonsterSpriteRegistry = Readonly<Partial<Record<MonsterId, MonsterSpriteSpec>>>;

const ACTIVITIES: readonly UnitActivity[] = ['advancing', 'attacking', 'blocked'];

export const monsterTextureKey = (id: MonsterId): string => `monster-${id}`;
export const monsterAnimKey = (id: MonsterId, activity: UnitActivity): string =>
  `monster-${id}-${activity}`;

/**
 * Custom character sprite & animation registry.
 *
 * Drop PNGs or sprite sheets into `public/assets/monsters/` (drawn facing RIGHT)
 * and register their `MonsterId` here. Any monster omitted from this map
 * automatically keeps its Phase 1 geometric silhouette as a fallback.
 *
 * Example spritesheet entry:
 *   dragon: {
 *     kind: 'spritesheet',
 *     path: '/assets/monsters/dragon-sheet.png',
 *     frameWidth: 128,
 *     frameHeight: 128,
 *     displayHeight: 76,
 *     anims: {
 *       advancing: { start: 0, end: 5, frameRate: 10, repeat: -1 },
 *       attacking: { start: 6, end: 11, frameRate: 14, repeat: -1 },
 *       blocked: { start: 0, end: 3, frameRate: 6, repeat: -1 },
 *     },
 *   }
 */
export const MONSTER_SPRITES: MonsterSpriteRegistry = {
  dragon: {
    kind: 'image',
    path: '/assets/monsters/dragon.png',
    displayHeight: 74,
    offsetY: -4,
  },
};

/** Preloads every configured custom monster image/spritesheet in `scene.preload()`. */
export const preloadMonsterSprites = (
  scene: Phaser.Scene,
  registry: MonsterSpriteRegistry = MONSTER_SPRITES,
): void => {
  for (const [id, spec] of Object.entries(registry)) {
    if (!spec) continue;
    const key = monsterTextureKey(id);
    if (scene.textures.exists(key)) continue;

    if (spec.kind === 'spritesheet') {
      scene.load.spritesheet(key, spec.path, {
        frameWidth: spec.frameWidth,
        frameHeight: spec.frameHeight,
      });
    } else {
      scene.load.image(key, spec.path);
    }
  }
};

/** Registers Phaser frame animations for every loaded spritesheet entry in `scene.create()`. */
export const registerMonsterSpriteAnims = (
  scene: Phaser.Scene,
  registry: MonsterSpriteRegistry = MONSTER_SPRITES,
): void => {
  for (const [id, spec] of Object.entries(registry)) {
    if (!spec || spec.kind !== 'spritesheet') continue;
    const texKey = monsterTextureKey(id);
    if (!scene.textures.exists(texKey)) continue;

    for (const activity of ACTIVITIES) {
      const animKey = monsterAnimKey(id, activity);
      if (scene.anims.exists(animKey)) continue;
      const clip = spec.anims[activity];
      scene.anims.create({
        key: animKey,
        frames: scene.anims.generateFrameNumbers(texKey, {
          start: clip.start,
          end: clip.end,
        }),
        frameRate: clip.frameRate,
        repeat: clip.repeat ?? -1,
      });
    }
  }
};
