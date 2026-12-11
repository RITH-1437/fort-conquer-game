import Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { MonsterDef } from '@core/types.ts';
import {
  addTierCardBorder,
  categorizeMonsterStrength,
  elementCss,
  elementHex,
} from '@rendering/constants.ts';
import { popUp, shake } from '@rendering/motion/index.ts';

export interface StorePurchaseVfxOptions {
  readonly audio?: AudioManager;
  /** Optional custom anchor position; defaults to canvas center. */
  readonly x?: number;
  readonly y?: number;
  /** Auto-dismiss delay after popUp settles (ms). Defaults to 1500. */
  readonly holdMs?: number;
  readonly onComplete?: () => void;
}

export interface StorePurchaseVfxHandle {
  readonly dismiss: (immediate?: boolean) => void;
}

/**
 * Lightweight, upbeat unlock burst for Monster Store purchases.
 * Deliberately quick and crisp (`popUp` + element halo + `storePurchase` cue)
 * so Store purchases feel distinct from the 3-ingredient Lab fusion reveal.
 */
export const playStorePurchaseVfx = (
  scene: Phaser.Scene,
  monster: MonsterDef,
  options: StorePurchaseVfxOptions = {},
): StorePurchaseVfxHandle => {
  const cx = options.x ?? scene.scale.width / 2;
  const cy = options.y ?? scene.scale.height / 2;
  const holdMs = options.holdMs ?? 1500;
  const strength = categorizeMonsterStrength(monster);
  const accentHex = elementHex(monster.element);
  const accentCss = elementCss(monster.element);

  options.audio?.play('storePurchase', {
    element: monster.element,
    movement: monster.movement,
  });

  const root = scene.add.container(cx, cy).setDepth(380);
  let dismissed = false;
  let timer: Phaser.Time.TimerEvent | null = null;

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    timer?.remove(false);
    timer = null;
    if (immediate) {
      if (root.active) root.destroy(true);
      options.onComplete?.();
      return;
    }
    scene.tweens.add({
      targets: root,
      alpha: 0,
      y: cy - 16,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (root.active) root.destroy(true);
        options.onComplete?.();
      },
    });
  };

  // Expanding element unlock ring.
  const ring = scene.add
    .circle(cx, cy, 24, accentHex, 0.16)
    .setStrokeStyle(3, accentHex, 0.92)
    .setDepth(379);
  scene.tweens.add({
    targets: ring,
    scale: 4.2,
    alpha: 0,
    duration: 420,
    ease: 'Cubic.easeOut',
    onComplete: () => ring.destroy(),
  });

  const card = scene.add
    .rectangle(0, 0, 332, 122, 0x0b1220, 0.96)
    .setInteractive({ useHandCursor: true });
  card.on('pointerdown', () => dismiss(false));
  const tierFrame = addTierCardBorder(scene, 0, 0, 332, 122, strength.tier);

  const tag = scene.add
    .text(
      0,
      -36,
      `${strength.style.label} (${strength.categoryName.toUpperCase()}) • ${monster.type.toUpperCase()}`,
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: strength.style.css,
        letterSpacing: 1.3,
      },
    )
    .setOrigin(0.5);

  const title = scene.add
    .text(0, -4, monster.name.toUpperCase(), {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '21px',
      fontStyle: 'bold',
      color: '#f8fafc',
    })
    .setOrigin(0.5);

  const meta = scene.add
    .text(
      0,
      26,
      `${monster.role} • ${monster.movement.toUpperCase()} • Cost ${monster.cost} • HP ${monster.durability}`,
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        color: accentCss,
      },
    )
    .setOrigin(0.5);

  root.add([tierFrame.outerGlow, card, tag, title, meta, tierFrame.border]);

  popUp(scene, root, {
    durationMs: 240,
    fromScale: 0.45,
    toScale: 1,
    liftY: 14,
  });

  if (holdMs > 0) {
    timer = scene.time.delayedCall(holdMs, () => dismiss(false));
  }

  return { dismiss };
};

/**
 * Celebratory expansion burst when the player upgrades Monster Store storage
 * capacity (e.g. Level 1 [3 beasts] -> Level 2 [6 beasts]).
 */
export const playStorageUpgradeVfx = (
  scene: Phaser.Scene,
  newLevel: number,
  newCapacity: number,
  options: StorePurchaseVfxOptions = {},
): StorePurchaseVfxHandle => {
  const cx = options.x ?? scene.scale.width / 2;
  const cy = options.y ?? scene.scale.height / 2;
  const holdMs = options.holdMs ?? 1500;
  const accentHex = 0x38bdf8;
  const goldHex = 0xfacc15;

  options.audio?.play('storageUpgraded', {
    storageLevel: newLevel,
    capacity: newCapacity,
  });

  const root = scene.add.container(cx, cy).setDepth(380);
  let dismissed = false;
  let timer: Phaser.Time.TimerEvent | null = null;

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    timer?.remove(false);
    timer = null;
    if (immediate) {
      if (root.active) root.destroy(true);
      options.onComplete?.();
      return;
    }
    scene.tweens.add({
      targets: root,
      alpha: 0,
      y: cy - 16,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (root.active) root.destroy(true);
        options.onComplete?.();
      },
    });
  };

  const ring = scene.add
    .circle(cx, cy, 26, accentHex, 0.16)
    .setStrokeStyle(3, goldHex, 0.92)
    .setDepth(379);
  scene.tweens.add({
    targets: ring,
    scale: 4.4,
    alpha: 0,
    duration: 440,
    ease: 'Cubic.easeOut',
    onComplete: () => ring.destroy(),
  });

  const card = scene.add
    .rectangle(0, 0, 340, 114, 0x0b1220, 0.96)
    .setStrokeStyle(2, goldHex, 0.95)
    .setInteractive({ useHandCursor: true });
  card.on('pointerdown', () => dismiss(false));

  const tag = scene.add
    .text(0, -32, 'STORAGE UPGRADED', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#fde047',
      letterSpacing: 1.5,
    })
    .setOrigin(0.5);

  const title = scene.add
    .text(0, -2, `STORAGE LV ${newLevel}`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '21px',
      fontStyle: 'bold',
      color: '#f8fafc',
    })
    .setOrigin(0.5);

  const meta = scene.add
    .text(0, 27, `CAPACITY EXPANDED TO ${newCapacity} BEASTS`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      color: '#7dd3fc',
    })
    .setOrigin(0.5);

  root.add([card, tag, title, meta]);

  popUp(scene, root, {
    durationMs: 240,
    fromScale: 0.45,
    toScale: 1,
    liftY: 14,
  });

  if (holdMs > 0) {
    timer = scene.time.delayedCall(holdMs, () => dismiss(false));
  }

  return { dismiss };
};

/**
 * Crisp rejection warning when the player attempts to buy a beast while store
 * storage is at capacity (e.g. 3/3 at Level 1).
 */
export const playStorageFullFeedback = (
  scene: Phaser.Scene,
  currentCount: number,
  maxCapacity: number,
  options: StorePurchaseVfxOptions = {},
): StorePurchaseVfxHandle => {
  const cx = options.x ?? scene.scale.width / 2;
  const cy = options.y ?? scene.scale.height / 2;
  const holdMs = options.holdMs ?? 1500;
  const warnHex = 0xf43f5e;

  options.audio?.play('actionRejected', {
    capacity: maxCapacity,
  });

  const root = scene.add.container(cx, cy).setDepth(382);
  let dismissed = false;
  let timer: Phaser.Time.TimerEvent | null = null;

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    timer?.remove(false);
    timer = null;
    if (immediate) {
      if (root.active) root.destroy(true);
      options.onComplete?.();
      return;
    }
    scene.tweens.add({
      targets: root,
      alpha: 0,
      y: cy - 12,
      duration: 200,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (root.active) root.destroy(true);
        options.onComplete?.();
      },
    });
  };

  const card = scene.add
    .rectangle(0, 0, 356, 108, 0x1c0b13, 0.96)
    .setStrokeStyle(2, warnHex, 0.95)
    .setInteractive({ useHandCursor: true });
  card.on('pointerdown', () => dismiss(false));

  const tag = scene.add
    .text(0, -28, `STORAGE FULL • ${currentCount} / ${maxCapacity} BEASTS`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#fda4af',
      letterSpacing: 1.2,
    })
    .setOrigin(0.5);

  const title = scene.add
    .text(0, 2, 'UPGRADE STORAGE TO BUY MORE', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#f8fafc',
    })
    .setOrigin(0.5);

  const hint = scene.add
    .text(0, 26, 'Expand storage level or sell / fuse beasts first', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '11px',
      color: '#cbd5e1',
    })
    .setOrigin(0.5);

  root.add([card, tag, title, hint]);

  popUp(scene, root, {
    durationMs: 180,
    fromScale: 0.75,
    toScale: 1,
    liftY: 8,
  });
  shake(scene, root, { intensity: 6, durationMs: 220, originX: cx });

  if (holdMs > 0) {
    timer = scene.time.delayedCall(holdMs, () => dismiss(false));
  }

  return { dismiss };
};
