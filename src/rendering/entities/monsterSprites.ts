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

const EVOLVED_SUFFIX_RE = /^(.+)__s([23])$/;
const HYBRID_COPY_SUFFIX_RE = /^(.+)__h([5-9]|10)$/;

/**
 * Resolves the best registered sprite id and spec for any base, hybrid,
 * high-star hybrid copy (`apexChimera__h5`..`__h10`), or evolved ★2/★3 beast
 * (`dog__s2` → custom `dog-s2.png`; `dog__s3` → `dog-s2.png`;
 * other evolved beasts without custom ★2 art fall back to their base sprite).
 */
export const resolveMonsterSprite = (
  id: MonsterId,
  registry: MonsterSpriteRegistry = MONSTER_SPRITES,
): { readonly spriteId: MonsterId; readonly spec: MonsterSpriteSpec } | null => {
  const direct = registry[id];
  if (direct) return { spriteId: id, spec: direct };
  const hybridCopy = HYBRID_COPY_SUFFIX_RE.exec(id);
  if (hybridCopy) {
    const baseHybrid = hybridCopy[1]!;
    const spec = registry[baseHybrid];
    return spec ? { spriteId: baseHybrid, spec } : null;
  }
  const match = EVOLVED_SUFFIX_RE.exec(id);
  if (!match) return null;
  const baseId = match[1]!;
  const star = Number(match[2]);
  if (star === 3) {
    const s2Id = `${baseId}__s2`;
    const s2 = registry[s2Id];
    if (s2) return { spriteId: s2Id, spec: s2 };
  }
  const base = registry[baseId];
  return base ? { spriteId: baseId, spec: base } : null;
};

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
  // Base roster
  dog: {
    kind: 'image',
    path: '/assets/monsters/dog.png',
    displayHeight: 40,
    offsetY: -2,
  },
  fox: {
    kind: 'image',
    path: '/assets/monsters/fox.png',
    displayHeight: 44,
    offsetY: -4,
  },
  boar: {
    kind: 'image',
    path: '/assets/monsters/boar.png',
    displayHeight: 46,
    offsetY: -4,
  },
  tiger: {
    kind: 'image',
    path: '/assets/monsters/tiger.png',
    displayHeight: 52,
    offsetY: -7,
  },
  horse: {
    kind: 'image',
    path: '/assets/monsters/horse.png',
    displayHeight: 56,
    offsetY: -9,
  },
  wolf: {
    kind: 'image',
    path: '/assets/monsters/wolf.png',
    displayHeight: 50,
    offsetY: -6,
  },
  lion: {
    kind: 'image',
    path: '/assets/monsters/lion.png',
    displayHeight: 62,
    offsetY: -12,
  },
  gorilla: {
    kind: 'image',
    path: '/assets/monsters/gorilla.png',
    displayHeight: 66,
    offsetY: -14,
  },
  unicorn: {
    kind: 'image',
    path: '/assets/monsters/unicorn.png',
    displayHeight: 62,
    offsetY: -12,
  },
  hippo: {
    kind: 'image',
    path: '/assets/monsters/hippo.png',
    displayHeight: 60,
    offsetY: -10,
  },
  elephant: {
    kind: 'image',
    path: '/assets/monsters/elephant.png',
    displayHeight: 68,
    offsetY: -14,
  },
  bat: {
    kind: 'image',
    path: '/assets/monsters/bat.png',
    displayHeight: 46,
    offsetY: -2,
  },
  wasp: {
    kind: 'image',
    path: '/assets/monsters/wasp.png',
    displayHeight: 44,
    offsetY: -2,
  },
  beetle: {
    kind: 'image',
    path: '/assets/monsters/beetle.png',
    displayHeight: 50,
    offsetY: -2,
  },
  owl: {
    kind: 'image',
    path: '/assets/monsters/owl.png',
    displayHeight: 52,
    offsetY: -2,
  },
  mantis: {
    kind: 'image',
    path: '/assets/monsters/mantis.png',
    displayHeight: 54,
    offsetY: -3,
  },
  falcon: {
    kind: 'image',
    path: '/assets/monsters/falcon.png',
    displayHeight: 54,
    offsetY: -2,
  },
  angel: {
    kind: 'image',
    path: '/assets/monsters/angel.png',
    displayHeight: 64,
    offsetY: -4,
  },
  griffin: {
    kind: 'image',
    path: '/assets/monsters/griffin.png',
    displayHeight: 64,
    offsetY: -4,
  },
  phoenix: {
    kind: 'image',
    path: '/assets/monsters/phoenix.png',
    displayHeight: 66,
    offsetY: -4,
  },
  dragon: {
    kind: 'image',
    path: '/assets/monsters/dragon.png',
    displayHeight: 74,
    offsetY: -4,
  },
  wyvern: {
    kind: 'image',
    path: '/assets/monsters/wyvern.png',
    displayHeight: 74,
    offsetY: -5,
  },
  // Monster Lab hybrids
  apexChimera: {
    kind: 'image',
    path: '/assets/monsters/apexChimera.png',
    displayHeight: 66,
    offsetY: -14,
  },
  seraphicDragon: {
    kind: 'image',
    path: '/assets/monsters/seraphicDragon.png',
    displayHeight: 82,
    offsetY: -6,
  },
  galeWarden: {
    kind: 'image',
    path: '/assets/monsters/galeWarden.png',
    displayHeight: 68,
    offsetY: -4,
  },
  ironGale: {
    kind: 'image',
    path: '/assets/monsters/ironGale.png',
    displayHeight: 58,
    offsetY: -10,
  },
  titanBrute: {
    kind: 'image',
    path: '/assets/monsters/titanBrute.png',
    displayHeight: 74,
    offsetY: -16,
  },
  stormPhoenix: {
    kind: 'image',
    path: '/assets/monsters/stormPhoenix.png',
    displayHeight: 74,
    offsetY: -5,
  },
  mammothTitan: {
    kind: 'image',
    path: '/assets/monsters/mammothTitan.png',
    displayHeight: 78,
    offsetY: -18,
  },
  hiveQueen: {
    kind: 'image',
    path: '/assets/monsters/hiveQueen.png',
    displayHeight: 68,
    offsetY: -4,
  },
  skyTyrant: {
    kind: 'image',
    path: '/assets/monsters/skyTyrant.png',
    displayHeight: 82,
    offsetY: -6,
  },
  // Monster Lab hybrids added with the 20-recipe expansion (flat cartoon style)
  fangBoar: {
    kind: 'image',
    path: '/assets/monsters/fangBoar.png',
    displayHeight: 60,
    offsetY: -12,
  },
  emberHound: {
    kind: 'image',
    path: '/assets/monsters/emberHound.png',
    displayHeight: 58,
    offsetY: -12,
  },
  savageHound: {
    kind: 'image',
    path: '/assets/monsters/savageHound.png',
    displayHeight: 60,
    offsetY: -12,
  },
  moonfangAlpha: {
    kind: 'image',
    path: '/assets/monsters/moonfangAlpha.png',
    displayHeight: 60,
    offsetY: -12,
  },
  starlightStallion: {
    kind: 'image',
    path: '/assets/monsters/starlightStallion.png',
    displayHeight: 66,
    offsetY: -14,
  },
  blazeWarlord: {
    kind: 'image',
    path: '/assets/monsters/blazeWarlord.png',
    displayHeight: 62,
    offsetY: -12,
  },
  riverBehemoth: {
    kind: 'image',
    path: '/assets/monsters/riverBehemoth.png',
    displayHeight: 68,
    offsetY: -16,
  },
  nightStinger: {
    kind: 'image',
    path: '/assets/monsters/nightStinger.png',
    displayHeight: 68,
    offsetY: -4,
  },
  ironshellGriffin: {
    kind: 'image',
    path: '/assets/monsters/ironshellGriffin.png',
    displayHeight: 72,
    offsetY: -6,
  },
  nightSeer: {
    kind: 'image',
    path: '/assets/monsters/nightSeer.png',
    displayHeight: 70,
    offsetY: -4,
  },
  dawnSentinel: {
    kind: 'image',
    path: '/assets/monsters/dawnSentinel.png',
    displayHeight: 74,
    offsetY: -6,
  },
  // Evolved ★2 beasts (A + A + A → A ★2; also reused for A ★3)
  dog__s2: {
    kind: 'image',
    path: '/assets/monsters/dog-s2.png',
    displayHeight: 46,
    offsetY: -4,
  },
  boar__s2: {
    kind: 'image',
    path: '/assets/monsters/boar-s2.png',
    displayHeight: 52,
    offsetY: -6,
  },
  tiger__s2: {
    kind: 'image',
    path: '/assets/monsters/tiger-s2.png',
    displayHeight: 58,
    offsetY: -9,
  },
  lion__s2: {
    kind: 'image',
    path: '/assets/monsters/lion-s2.png',
    displayHeight: 68,
    offsetY: -14,
  },
  falcon__s2: {
    kind: 'image',
    path: '/assets/monsters/falcon-s2.png',
    displayHeight: 58,
    offsetY: -6,
  },
  // Ordered walk & fly permutation hybrids (Codex 52-monster roster)
  sunhoundPact: {
    kind: 'image',
    path: '/assets/monsters/sunhound-pact.png',
    displayHeight: 60,
    offsetY: -10,
  },
  lionHoundCharger: {
    kind: 'image',
    path: '/assets/monsters/lion-hound-charger.png',
    displayHeight: 62,
    offsetY: -11,
  },
  stripedSunmaw: {
    kind: 'image',
    path: '/assets/monsters/striped-sunmaw.png',
    displayHeight: 60,
    offsetY: -10,
  },
  dawnProwler: {
    kind: 'image',
    path: '/assets/monsters/dawn-prowler.png',
    displayHeight: 62,
    offsetY: -11,
  },
  bloodmaneWalker: {
    kind: 'image',
    path: '/assets/monsters/bloodmane-walker.png',
    displayHeight: 68,
    offsetY: -14,
  },
  falconDragonAngel: {
    kind: 'image',
    path: '/assets/monsters/falcon-dragon-angel.png',
    displayHeight: 72,
    offsetY: -6,
  },
  angelDragonFalcon: {
    kind: 'image',
    path: '/assets/monsters/angel-dragon-falcon.png',
    displayHeight: 72,
    offsetY: -6,
  },
  dragonAngelFalcon: {
    kind: 'image',
    path: '/assets/monsters/dragon-angel-falcon.png',
    displayHeight: 74,
    offsetY: -6,
  },
  falconAngelDragon: {
    kind: 'image',
    path: '/assets/monsters/falcon-angel-dragon.png',
    displayHeight: 72,
    offsetY: -6,
  },
  angelFalconDragon: {
    kind: 'image',
    path: '/assets/monsters/angel-falcon-dragon.png',
    displayHeight: 74,
    offsetY: -6,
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
