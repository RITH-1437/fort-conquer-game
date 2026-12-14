import type Phaser from 'phaser';

/** Minimal Phaser transform + alpha surface shared by Containers, Shapes, Text and Sprites. */
export interface MotionTarget {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  active?: boolean;
  destroy?: () => void;
}

export interface PopUpOptions {
  readonly durationMs?: number;
  readonly delayMs?: number;
  readonly fromScale?: number;
  readonly toScale?: number;
  readonly fromAlpha?: number;
  readonly toAlpha?: number;
  /** Upward settle distance in pixels (starts at y + liftY, settles at y). */
  readonly liftY?: number;
  readonly ease?: string;
  readonly killExisting?: boolean;
  readonly onComplete?: () => void;
}

export interface DropOptions {
  readonly durationMs?: number;
  readonly delayMs?: number;
  /** Vertical height in pixels above final y where the drop begins. */
  readonly dropHeight?: number;
  readonly toScale?: number;
  readonly fromAlpha?: number;
  /** Apply a brief squash-and-stretch settle pulse after landing. */
  readonly squash?: boolean;
  readonly killExisting?: boolean;
  readonly onComplete?: () => void;
}

export interface RevealOptions {
  readonly durationMs?: number;
  readonly delayMs?: number;
  readonly fromScale?: number;
  readonly toScale?: number;
  /** Optional horizontal glide offset (starts at x + slideX, settles at x). */
  readonly slideX?: number;
  /** Optional vertical glide offset (starts at y + slideY, settles at y). */
  readonly slideY?: number;
  /** If set (> 0), automatically fades the target out after holding for this duration. */
  readonly holdMs?: number;
  readonly fadeOutMs?: number;
  readonly destroyOnComplete?: boolean;
  readonly ease?: string;
  readonly killExisting?: boolean;
  readonly onComplete?: () => void;
}

export interface ShakeOptions {
  readonly durationMs?: number;
  readonly intensity?: number;
  readonly repeats?: number;
  /** True resting x-coordinate so rapid consecutive shakes never drift off-center. */
  readonly originX?: number;
}

const isUsable = (scene: Phaser.Scene, target: MotionTarget): boolean =>
  target.active !== false && scene.sys?.isActive() !== false;

/**
 * popUp: springy scale-in + fade-in with an optional upward settle.
 * Used for summons, floating damage numbers, and status popups.
 */
export const popUp = (
  scene: Phaser.Scene,
  target: MotionTarget,
  options: PopUpOptions = {},
): Phaser.Tweens.Tween => {
  const duration = options.durationMs ?? 240;
  const delay = options.delayMs ?? 0;
  const fromScale = options.fromScale ?? 0.25;
  const toScale = options.toScale ?? 1;
  const fromAlpha = options.fromAlpha ?? 0;
  const toAlpha = options.toAlpha ?? 1;
  const liftY = options.liftY ?? 10;
  const ease = options.ease ?? 'Back.easeOut';

  if (options.killExisting) {
    scene.tweens.killTweensOf(target);
  }

  const finalY = target.y;
  target.scaleX = fromScale;
  target.scaleY = fromScale;
  target.alpha = fromAlpha;
  target.y = finalY + liftY;

  return scene.tweens.add({
    targets: target,
    scaleX: toScale,
    scaleY: toScale,
    alpha: toAlpha,
    y: finalY,
    duration,
    delay,
    ease,
    onComplete: () => {
      if (!isUsable(scene, target)) return;
      options.onComplete?.();
    },
  });
};

/**
 * drop: elevated drop-in onto a target position with a crisp landing bounce
 * and optional squash-and-stretch settle.
 * Used for ground unit summons, card drops, and wave entries into lanes 0..4.
 */
export const drop = (
  scene: Phaser.Scene,
  target: MotionTarget,
  options: DropOptions = {},
): Phaser.Tweens.Tween => {
  const duration = options.durationMs ?? 300;
  const delay = options.delayMs ?? 0;
  const dropHeight = options.dropHeight ?? 52;
  const toScale = options.toScale ?? 1;
  const fromAlpha = options.fromAlpha ?? 0;
  const squash = options.squash ?? true;

  if (options.killExisting) {
    scene.tweens.killTweensOf(target);
  }

  const finalY = target.y;
  target.y = finalY - dropHeight;
  target.alpha = fromAlpha;
  target.scaleX = toScale * 0.86;
  target.scaleY = toScale * 1.14;

  return scene.tweens.add({
    targets: target,
    y: finalY,
    alpha: 1,
    scaleX: squash ? toScale * 1.16 : toScale,
    scaleY: squash ? toScale * 0.84 : toScale,
    duration,
    delay,
    ease: 'Bounce.easeOut',
    onComplete: () => {
      if (!isUsable(scene, target)) return;
      if (!squash) {
        target.scaleX = toScale;
        target.scaleY = toScale;
        options.onComplete?.();
        return;
      }
      scene.tweens.add({
        targets: target,
        scaleX: toScale,
        scaleY: toScale,
        duration: 130,
        ease: 'Back.easeOut',
        onComplete: () => {
          if (!isUsable(scene, target)) return;
          options.onComplete?.();
        },
      });
    },
  });
};

/**
 * reveal: dramatic scale + glide reveal with optional hold and fade-out.
 * Used for wave start banners, boss entrances, aerial reveals, and Lab fusions.
 */
export const reveal = (
  scene: Phaser.Scene,
  target: MotionTarget,
  options: RevealOptions = {},
): Phaser.Tweens.Tween => {
  const duration = options.durationMs ?? 360;
  const delay = options.delayMs ?? 0;
  const fromScale = options.fromScale ?? 0.65;
  const toScale = options.toScale ?? 1;
  const slideX = options.slideX ?? 0;
  const slideY = options.slideY ?? -14;
  const holdMs = options.holdMs ?? 0;
  const fadeOutMs = options.fadeOutMs ?? 280;
  const destroyOnComplete = options.destroyOnComplete ?? false;
  const ease = options.ease ?? 'Cubic.easeOut';

  if (options.killExisting) {
    scene.tweens.killTweensOf(target);
  }

  const finalX = target.x;
  const finalY = target.y;

  target.x = finalX + slideX;
  target.y = finalY + slideY;
  target.scaleX = fromScale;
  target.scaleY = fromScale;
  target.alpha = 0;

  return scene.tweens.add({
    targets: target,
    x: finalX,
    y: finalY,
    scaleX: toScale,
    scaleY: toScale,
    alpha: 1,
    duration,
    delay,
    ease,
    onComplete: () => {
      if (!isUsable(scene, target)) return;
      if (holdMs <= 0) {
        options.onComplete?.();
        return;
      }
      scene.tweens.add({
        targets: target,
        alpha: 0,
        y: finalY - 8,
        duration: fadeOutMs,
        delay: holdMs,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (destroyOnComplete && target.active !== false) {
            target.destroy?.();
          }
          if (scene.sys?.isActive() !== false) {
            options.onComplete?.();
          }
        },
      });
    },
  });
};

/**
 * shake: brief horizontal recoil used for fort impacts and boss arrivals.
 */
export const shake = (
  scene: Phaser.Scene,
  target: MotionTarget,
  options: ShakeOptions = {},
): Phaser.Tweens.Tween => {
  const duration = options.durationMs ?? 45;
  const intensity = options.intensity ?? 7;
  const repeats = options.repeats ?? 3;
  const originX = options.originX ?? target.x;

  scene.tweens.killTweensOf(target);
  target.x = originX;

  return scene.tweens.add({
    targets: target,
    x: originX + intensity,
    duration,
    yoyo: true,
    repeat: repeats,
    ease: 'Sine.easeInOut',
    onComplete: () => {
      if (target.active !== false) {
        target.x = originX;
      }
    },
  });
};
