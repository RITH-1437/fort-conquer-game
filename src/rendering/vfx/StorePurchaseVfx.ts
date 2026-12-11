import Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { MonsterDef } from '@core/types.ts';
import { elementCss, elementHex } from '@rendering/constants.ts';
import { popUp } from '@rendering/motion/index.ts';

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
    .rectangle(0, 0, 320, 118, 0x0b1220, 0.96)
    .setStrokeStyle(2, accentHex, 0.95)
    .setInteractive({ useHandCursor: true });
  card.on('pointerdown', () => dismiss(false));

  const tag = scene.add
    .text(0, -34, `ADDED TO DECK • ${monster.type.toUpperCase()}`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: accentCss,
      letterSpacing: 1.5,
    })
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
        color: '#cbd5e1',
      },
    )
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
