import Phaser from 'phaser';
import { MAX_GENERATOR_LEVEL, type Element, type GeneratorLevel, type Movement, type Side, type WaveKind } from '@core/types.ts';
import { elementHex, FLY_ELEVATION_PX } from '@rendering/constants.ts';

export interface BattlefieldBounds {
  readonly leftX: number;
  readonly rightX: number;
  readonly topY: number;
  readonly bottomY: number;
}

/**
 * Phase 1 vector/geometric Battle VFX controller (Task 08).
 *
 * Drives summon dust/dive effects, elemental hit sparks, wave escalation
 * sweeps (Easy -> Medium -> Hard to Break), generator upgrade surges, and
 * Stage 1 / milestone boss entrance VFX.
 */
export class BattleVfx {
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Summon drop dust (`walk`), aerial dive streaks (`fly`), or boss arrival pillar (`isBoss`). */
  playSummon(
    x: number,
    laneFloorY: number,
    side: Side,
    movement: Movement,
    element: Element,
    isBoss: boolean,
  ): void {
    const color = isBoss ? 0xfbbf24 : elementHex(element);
    const dir = side === 'player' ? 1 : -1;

    if (isBoss) {
      this.playBossArrival(x, laneFloorY);
      return;
    }

    if (movement === 'fly') {
      const airY = laneFloorY - FLY_ELEVATION_PX;
      // Sweeping aerial dive chevron into the air layer.
      const streak = this.scene.add.graphics().setPosition(x - dir * 24, airY - 12).setDepth(170);
      streak.lineStyle(2.5, color, 0.9);
      streak.lineBetween(-14 * dir, -8, 12 * dir, 0);
      streak.lineBetween(-14 * dir, 8, 12 * dir, 0);
      this.scene.tweens.add({
        targets: streak,
        x: x + dir * 8,
        y: airY,
        alpha: 0,
        duration: 280,
        ease: 'Cubic.easeOut',
        onComplete: () => streak.destroy(),
      });

      // Soft floor downdraft ripple below the aerial unit.
      const ripple = this.scene.add
        .ellipse(x, laneFloorY, 24, 8, color, 0)
        .setStrokeStyle(1.5, color, 0.55)
        .setDepth(18);
      this.scene.tweens.add({
        targets: ripple,
        scaleX: 2.2,
        scaleY: 1.7,
        alpha: 0,
        duration: 320,
        ease: 'Quad.easeOut',
        onComplete: () => ripple.destroy(),
      });
      return;
    }

    // Ground `walk` summon: landing dust ring + 6 radial geometric dust shards.
    const dustRing = this.scene.add
      .ellipse(x, laneFloorY, 22, 8, color, 0.16)
      .setStrokeStyle(2, color, 0.8)
      .setDepth(19);
    this.scene.tweens.add({
      targets: dustRing,
      scaleX: 2.3,
      scaleY: 1.6,
      alpha: 0,
      delay: 90,
      duration: 290,
      ease: 'Cubic.easeOut',
      onComplete: () => dustRing.destroy(),
    });

    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * i) / 5;
      const dx = Math.cos(angle) * 20;
      const dy = -Math.sin(angle) * 12 - 3;
      const shard = this.scene.add.rectangle(x, laneFloorY, 5, 3, color, 0.85).setDepth(25);
      this.scene.tweens.add({
        targets: shard,
        x: x + dx,
        y: laneFloorY + dy,
        alpha: 0,
        scaleX: 0.2,
        scaleY: 0.2,
        delay: 90,
        duration: 260,
        ease: 'Quad.easeOut',
        onComplete: () => shard.destroy(),
      });
    }
  }

  /**
   * Glowing feathered arrow shot by the Player Tower Defender Hero to a nearby threat.
   */
  playHeroArrow(fromX: number, fromY: number, toX: number, toY: number, arrowColor = 0x38bdf8): void {
    const angle = Math.atan2(toY - fromY, toX - fromX);

    // Crisp trajectory streak fading behind the arrow.
    const streak = this.scene.add.graphics().setDepth(231);
    streak.lineStyle(2.5, arrowColor, 0.65);
    streak.lineBetween(fromX, fromY, toX, toY);
    this.scene.tweens.add({
      targets: streak,
      alpha: 0,
      duration: 190,
      ease: 'Quad.easeOut',
      onComplete: () => streak.destroy(),
    });

    // Detailed feathered glowing arrow flying from bow tip to enemy.
    const arrow = this.scene.add.graphics().setPosition(fromX, fromY).setRotation(angle).setDepth(236);
    // Shaft
    arrow.lineStyle(2.5, 0xf8fafc, 1);
    arrow.lineBetween(-14, 0, 10, 0);
    // Rank-tinted fletching feathers
    arrow.fillStyle(arrowColor, 0.95);
    arrow.fillTriangle(-14, 0, -20, -4, -10, 0);
    arrow.fillTriangle(-14, 0, -20, 4, -10, 0);
    // Golden glowing arrowhead
    arrow.fillStyle(0xfacc15, 1);
    arrow.fillTriangle(15, 0, 6, -4.5, 6, 4.5);

    this.scene.tweens.add({
      targets: arrow,
      x: toX,
      y: toY,
      duration: 135,
      ease: 'Linear',
      onComplete: () => {
        arrow.destroy();
        // Crisp rank-tinted arrow impact burst.
        const pop = this.scene.add
          .circle(toX, toY, 6, arrowColor, 0.55)
          .setStrokeStyle(2, 0xfef08a, 0.95)
          .setDepth(237);
        this.scene.tweens.add({
          targets: pop,
          scale: 2.2,
          alpha: 0,
          duration: 170,
          ease: 'Quad.easeOut',
          onComplete: () => pop.destroy(),
        });
      },
    });
  }

  /**
   * Arcane magic bolt cast by the Player Tower Defender Wizard to a nearby threat.
   */
  playWizardBolt(fromX: number, fromY: number, toX: number, toY: number, boltColor = 0xa855f7): void {
    // Glowing arcane beam streak
    const streak = this.scene.add.graphics().setDepth(231);
    streak.lineStyle(4, boltColor, 0.55);
    streak.lineBetween(fromX, fromY, toX, toY);
    streak.lineStyle(1.5, 0xffffff, 0.85);
    streak.lineBetween(fromX, fromY, toX, toY);
    this.scene.tweens.add({
      targets: streak,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => streak.destroy(),
    });

    // Arcane orb projectile
    const orb = this.scene.add
      .circle(fromX, fromY, 7, boltColor, 0.95)
      .setStrokeStyle(2, 0xffffff, 0.95)
      .setDepth(236);

    this.scene.tweens.add({
      targets: orb,
      x: toX,
      y: toY,
      scale: 1.25,
      duration: 165,
      ease: 'Quad.easeIn',
      onComplete: () => {
        orb.destroy();
        // Arcane shockwave ring on impact
        const ring = this.scene.add
          .circle(toX, toY, 8, boltColor, 0.42)
          .setStrokeStyle(2.5, 0xe0f2fe, 0.95)
          .setDepth(237);
        this.scene.tweens.add({
          targets: ring,
          scale: 2.9,
          alpha: 0,
          duration: 220,
          ease: 'Quad.easeOut',
          onComplete: () => ring.destroy(),
        });
      },
    });
  }

  /**
   * Elemental ranged projectile fired from attacker to target when the
   * attack spans ranged distance (`|toX - fromX| > 36`).
   */
  playAttackProjectile(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    element: Element,
    side: Side,
  ): void {
    const dx = toX - fromX;
    const dy = toY - fromY;
    if (Math.abs(dx) <= 36) return;

    const angle = Math.atan2(dy, dx);
    const dir = side === 'player' ? 1 : -1;
    const startX = fromX + dir * 16;
    const color = elementHex(element);

    // Brief directional energy trail fading behind the shot.
    const trail = this.scene.add.graphics().setDepth(228);
    trail.lineStyle(element === 'radiant' ? 3 : 2, color, 0.55);
    trail.lineBetween(startX, fromY, toX, toY);
    this.scene.tweens.add({
      targets: trail,
      alpha: 0,
      duration: 165,
      ease: 'Quad.easeOut',
      onComplete: () => trail.destroy(),
    });

    // Element-styled projectile head flying to target.
    const bolt = this.scene.add.graphics().setPosition(startX, fromY).setRotation(angle).setDepth(234);
    switch (element) {
      case 'fire':
        bolt.fillStyle(0xf97316, 0.95);
        bolt.fillCircle(0, 0, 6);
        bolt.fillStyle(0xfef08a, 1);
        bolt.fillCircle(2, 0, 3);
        break;
      case 'wind':
        bolt.lineStyle(2.5, 0x67e8f9, 0.98);
        bolt.lineBetween(-7, -6, 7, 0);
        bolt.lineBetween(-7, 6, 7, 0);
        break;
      case 'radiant':
        bolt.fillStyle(0xfde047, 0.92);
        bolt.fillEllipse(0, 0, 16, 6);
        bolt.fillStyle(0xffffff, 1);
        bolt.fillEllipse(2, 0, 9, 3);
        break;
      case 'physical':
      default:
        bolt.fillStyle(0xe2e8f0, 0.95);
        bolt.fillTriangle(8, 0, -6, -4, -6, 4);
        break;
    }

    this.scene.tweens.add({
      targets: bolt,
      x: toX,
      y: toY,
      duration: 125,
      ease: 'Linear',
      onComplete: () => bolt.destroy(),
    });
  }

  /** Elemental combat hit sparks triggered on `attack` events. */
  playElementalImpact(x: number, y: number, element: Element, side: Side): void {
    const color = elementHex(element);
    const dir = side === 'player' ? 1 : -1;

    switch (element) {
      case 'fire': {
        for (let i = 0; i < 4; i++) {
          const angle = -0.8 + i * 0.55;
          const ember = this.scene.add
            .polygon(x, y, [0, -5, 4, 0, 0, 5, -4, 0], i % 2 === 0 ? 0xf97316 : 0xfde047, 0.95)
            .setDepth(235);
          this.scene.tweens.add({
            targets: ember,
            x: x + Math.cos(angle) * 20 * dir,
            y: y + Math.sin(angle) * 18 - 6,
            alpha: 0,
            scale: 0.3,
            duration: 240,
            ease: 'Quad.easeOut',
            onComplete: () => ember.destroy(),
          });
        }
        break;
      }
      case 'radiant': {
        const star = this.scene.add.graphics().setPosition(x, y).setDepth(235);
        star.lineStyle(2.5, 0xfef08a, 0.95);
        star.lineBetween(-11, 0, 11, 0);
        star.lineBetween(0, -11, 0, 11);
        star.strokeCircle(0, 0, 6);
        this.scene.tweens.add({
          targets: star,
          scale: 1.9,
          alpha: 0,
          duration: 220,
          ease: 'Cubic.easeOut',
          onComplete: () => star.destroy(),
        });
        break;
      }
      case 'wind': {
        const arc = this.scene.add.graphics().setPosition(x, y).setDepth(235);
        arc.lineStyle(2, 0x67e8f9, 0.95);
        arc.lineBetween(-10 * dir, -9, 10 * dir, 9);
        arc.lineBetween(-6 * dir, -12, 12 * dir, 4);
        this.scene.tweens.add({
          targets: arc,
          x: x + 10 * dir,
          alpha: 0,
          scale: 1.35,
          duration: 190,
          ease: 'Quad.easeOut',
          onComplete: () => arc.destroy(),
        });
        break;
      }
      case 'physical':
      default: {
        const spark = this.scene.add
          .circle(x, y, 5, color, 0.6)
          .setStrokeStyle(2, 0xffffff, 0.9)
          .setDepth(235);
        this.scene.tweens.add({
          targets: spark,
          scale: 2.1,
          alpha: 0,
          duration: 160,
          ease: 'Quad.easeOut',
          onComplete: () => spark.destroy(),
        });
        break;
      }
    }
  }

  /**
   * Dragon breath: a fire cone for Fire drakes, an ice-shard cone otherwise.
   */
  playDragonBreath(fromX: number, fromY: number, toX: number, toY: number, element: Element): void {
    const fire = element === 'fire';
    const main = fire ? 0xf97316 : 0x7dd3fc;
    const core = fire ? 0xfef08a : 0xe0f2fe;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const len = Math.hypot(dx, dy) || 1;
    const spread = 12;

    const cone = this.scene.add.graphics().setDepth(233);
    cone.fillStyle(main, 0.55);
    cone.fillTriangle(fromX, fromY, toX - (dy / len) * spread, toY + (dx / len) * spread, toX + (dy / len) * spread, toY - (dx / len) * spread);
    cone.fillStyle(core, 0.9);
    cone.fillCircle(toX, toY, 7);
    this.scene.tweens.add({
      targets: cone,
      alpha: 0,
      duration: fire ? 240 : 300,
      ease: 'Quad.easeOut',
      onComplete: () => cone.destroy(),
    });

    // Embers (fire) or ice shards (freeze) spraying past the impact point.
    for (let i = 0; i < 6; i++) {
      const t = 0.35 + i * 0.1;
      const px = fromX + dx * t;
      const py = fromY + dy * t;
      const shard = this.scene.add
        .rectangle(px, py, fire ? 5 : 3, fire ? 5 : 9, i % 2 === 0 ? main : core, 0.95)
        .setAngle(i * 37)
        .setDepth(234);
      this.scene.tweens.add({
        targets: shard,
        x: px + dx * 0.16 + (i - 3) * 4,
        y: py + dy * 0.16 - (fire ? 10 : 4),
        alpha: 0,
        scale: 0.2,
        duration: 260 + i * 24,
        ease: 'Quad.easeOut',
        onComplete: () => shard.destroy(),
      });
    }
  }

  /** Tiger maul: a tiger-head burst plus three claw rakes on the target. */
  playTigerMaul(fromX: number, fromY: number, toX: number, toY: number, side: Side): void {
    const dir = side === 'player' ? 1 : -1;
    const head = this.scene.add
      .graphics()
      .setPosition(toX, toY - 4)
      .setDepth(236)
      .setScale(0.45)
      .setAlpha(0.95);
    head.fillStyle(0xf59e0b, 0.95);
    head.fillCircle(0, 0, 12);
    head.fillTriangle(-12, -10, -4, -17, -2, -5);
    head.fillTriangle(12, -10, 4, -17, 2, -5);
    head.fillStyle(0x7c2d12, 0.9);
    head.fillRect(-6, -9, 3, 11);
    head.fillRect(3, -9, 3, 11);
    head.fillRect(-9, 1, 18, 2);
    head.fillStyle(0x111827, 1);
    head.fillCircle(-4, -1, 2);
    head.fillCircle(4, -1, 2);
    head.fillStyle(0xfde68a, 1);
    head.fillEllipse(0, 6, 11, 6);
    this.scene.tweens.add({
      targets: head,
      scale: 1.35,
      alpha: 0,
      duration: 280,
      ease: 'Back.easeOut',
      onComplete: () => head.destroy(),
    });

    const rake = this.scene.add.graphics().setDepth(235);
    rake.lineStyle(3, 0xfbbf24, 0.95);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 7;
      rake.lineBetween(toX - 16 * dir, toY - 12 + off, toX + 4 * dir, toY + 4 + off);
    }
    rake.lineStyle(1.5, 0xfff7ed, 0.9);
    rake.lineBetween(fromX + dir * 10, fromY, toX - dir * 6, toY - 2);
    this.scene.tweens.add({
      targets: rake,
      alpha: 0,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => rake.destroy(),
    });
  }

  /** Two-foot melee claw swipe: three fast parallel talon arcs. */
  playClawSwipe(fromX: number, fromY: number, toX: number, toY: number, side: Side): void {
    const dir = side === 'player' ? 1 : -1;
    const claw = this.scene.add.graphics().setDepth(235);
    claw.lineStyle(3, 0xe2e8f0, 0.95);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 6;
      claw.beginPath();
      claw.moveTo(toX - 18 * dir, toY - 10 + off);
      claw.lineTo(toX, toY + off);
      claw.lineTo(toX + 8 * dir, toY + 10 + off);
      claw.strokePath();
    }
    claw.lineStyle(1.5, 0x7dd3fc, 0.8);
    claw.lineBetween(fromX + dir * 8, fromY - 2, toX - dir * 10, toY);
    this.scene.tweens.add({
      targets: claw,
      x: 6 * dir,
      alpha: 0,
      duration: 200,
      ease: 'Quad.easeOut',
      onComplete: () => claw.destroy(),
    });
  }

  /** ⚡ Lightning skill: sky bolts spear down onto each hit point. */
  playLightningStrike(points: readonly { readonly x: number; readonly y: number }[]): void {
    points.forEach((point, idx) => {
      this.scene.time.delayedCall(idx * 55, () => {
        if (!this.scene.scene.isActive()) return;
        const bolt = this.scene.add.graphics().setDepth(236);
        bolt.lineStyle(4, 0xfef08a, 1);
        bolt.beginPath();
        bolt.moveTo(point.x - 8, point.y - 150);
        let x = point.x - 8;
        for (let seg = 1; seg <= 5; seg++) {
          x += seg % 2 === 0 ? -9 : 13;
          bolt.lineTo(x, point.y - 150 + seg * 30);
        }
        bolt.lineTo(point.x, point.y);
        bolt.strokePath();
        bolt.lineStyle(1.5, 0xffffff, 0.95);
        bolt.lineBetween(point.x - 3, point.y - 150, point.x + 2, point.y);

        const flash = this.scene.add
          .circle(point.x, point.y, 10, 0xfef9c3, 0.8)
          .setStrokeStyle(2, 0xffffff, 0.95)
          .setDepth(237);
        this.scene.tweens.add({
          targets: flash,
          scale: 2.4,
          alpha: 0,
          duration: 230,
          ease: 'Quad.easeOut',
          onComplete: () => flash.destroy(),
        });
        this.scene.tweens.add({
          targets: bolt,
          alpha: 0,
          duration: 220,
          ease: 'Quad.easeOut',
          onComplete: () => bolt.destroy(),
        });
      });
    });
  }

  /** Beast Claws skill: sweeping triple-rake marks with a short impact pulse. */
  playBeastClawStrike(points: readonly { readonly x: number; readonly y: number }[]): void {
    points.forEach((point, idx) => {
      this.scene.time.delayedCall(idx * 45, () => {
        if (!this.scene.scene.isActive()) return;
        const claw = this.scene.add.graphics().setDepth(236);
        claw.lineStyle(5, 0xfef3c7, 0.95);
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * 9;
          claw.beginPath();
          claw.moveTo(point.x - 34, point.y - 18 + off);
          claw.lineTo(point.x - 4, point.y + off);
          claw.lineTo(point.x + 28, point.y + 14 + off);
          claw.strokePath();
        }
        claw.lineStyle(2, 0xfb7185, 0.9);
        claw.strokeCircle(point.x, point.y, 14);

        const flash = this.scene.add
          .circle(point.x, point.y, 8, 0xfef3c7, 0.7)
          .setDepth(237);
        this.scene.tweens.add({
          targets: [claw, flash],
          alpha: 0,
          scale: 1.12,
          duration: 270,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            claw.destroy();
            flash.destroy();
          },
        });
      });
    });
  }

  /** 🔥 Fireball skill: a meteor falls onto each hit point and detonates. */
  playFireballStrike(points: readonly { readonly x: number; readonly y: number }[]): void {
    points.forEach((point, idx) => {
      this.scene.time.delayedCall(idx * 70, () => {
        if (!this.scene.scene.isActive()) return;
        const meteor = this.scene.add
          .circle(point.x - 24, point.y - 150, 9, 0xf97316, 1)
          .setStrokeStyle(2, 0xfef08a, 0.95)
          .setDepth(236);
        const trail = this.scene.add
          .rectangle(point.x - 40, point.y - 168, 30, 5, 0xfbbf24, 0.6)
          .setAngle(45)
          .setDepth(235);
        this.scene.tweens.add({
          targets: [meteor, trail],
          x: point.x,
          y: point.y,
          duration: 240,
          ease: 'Quad.easeIn',
          onComplete: () => {
            meteor.destroy();
            trail.destroy();
            const breath = this.scene.add.graphics().setDepth(236);
            breath.fillStyle(0xf97316, 0.42);
            breath.fillTriangle(
              point.x - 18,
              point.y - 130,
              point.x - 52,
              point.y - 18,
              point.x + 52,
              point.y - 18,
            );
            breath.fillStyle(0xfef08a, 0.72);
            breath.fillTriangle(
              point.x - 8,
              point.y - 96,
              point.x - 26,
              point.y - 12,
              point.x + 26,
              point.y - 12,
            );
            this.scene.tweens.add({
              targets: breath,
              alpha: 0,
              duration: 180,
              ease: 'Quad.easeOut',
              onComplete: () => breath.destroy(),
            });
            const blast = this.scene.add
              .circle(point.x, point.y, 14, 0xf97316, 0.7)
              .setStrokeStyle(2, 0xfef08a, 0.95)
              .setDepth(237);
            this.scene.tweens.add({
              targets: blast,
              scale: 2.2,
              alpha: 0,
              duration: 260,
              ease: 'Quad.easeOut',
              onComplete: () => blast.destroy(),
            });
            for (let i = 0; i < 5; i++) {
              const angle = (Math.PI * 2 * i) / 5;
              const spark = this.scene.add
                .circle(point.x, point.y, 4, i % 2 === 0 ? 0xfde047 : 0xf97316, 0.95)
                .setDepth(237);
              this.scene.tweens.add({
                targets: spark,
                x: point.x + Math.cos(angle) * 28,
                y: point.y + Math.sin(angle) * 20,
                alpha: 0,
                scale: 0.3,
                duration: 300,
                ease: 'Quad.easeOut',
                onComplete: () => spark.destroy(),
              });
            }
          },
        });
      });
    });
  }

  /** Wave escalation sweep across all 5 lanes (Easy -> Medium -> Hard to Break). */
  playWaveEscalation(kind: WaveKind, bounds: BattlefieldBounds): void {
    const spanH = bounds.bottomY - bounds.topY;
    const centerY = (bounds.topY + bounds.bottomY) / 2;
    const spanW = bounds.rightX - bounds.leftX;

    const palette =
      kind === 'normal'
        ? { color: 0x34d399, alpha: 0.22, sweeps: 1, duration: 540 }
        : kind === 'mid'
          ? { color: 0xfbbf24, alpha: 0.3, sweeps: 2, duration: 480 }
          : { color: 0xf43f5e, alpha: 0.38, sweeps: 2, duration: 460 };

    for (let i = 0; i < palette.sweeps; i++) {
      const bar = this.scene.add
        .rectangle(bounds.rightX, centerY, kind === 'final' ? 36 : 22, spanH, palette.color, palette.alpha)
        .setDepth(180);

      this.scene.tweens.add({
        targets: bar,
        x: bounds.leftX,
        alpha: 0,
        delay: i * 170,
        duration: palette.duration,
        ease: 'Cubic.easeInOut',
        onComplete: () => bar.destroy(),
      });
    }

    if (kind === 'final') {
      // Intense Hard-to-Break crimson border pulse across the battlefield.
      const frame = this.scene.add
        .rectangle((bounds.leftX + bounds.rightX) / 2, centerY, spanW, spanH, 0xf43f5e, 0.08)
        .setStrokeStyle(4, 0xf43f5e, 0.85)
        .setDepth(181);

      this.scene.tweens.add({
        targets: frame,
        alpha: 0,
        duration: 750,
        ease: 'Quad.easeOut',
        onComplete: () => frame.destroy(),
      });
    }
  }

  /** Boss incoming telegraph beam & hazard chevrons for Stage 1 and `stage % 5 === 0`. */
  playBossIncoming(
    laneCenterY: number,
    laneHeight: number,
    bounds: BattlefieldBounds,
    stage: number,
    tier: number,
    bossName = 'Final Boss',
  ): void {
    const centerX = (bounds.leftX + bounds.rightX) / 2;
    const spanW = bounds.rightX - bounds.leftX;
    const isMilestone = stage % 5 === 0 && tier > 0;
    const beamColor = isMilestone ? 0xf43f5e : 0xf59e0b;
    const strokeColor = isMilestone ? 0xfde047 : 0xfca5a5;

    // Full-screen 2-second boss-intro alert: warning scanlines, a pulsing crown,
    // and a named boss panel centered over the battlefield.
    const alertBackdrop = this.scene.add
      .rectangle(centerX, laneCenterY, spanW, laneHeight + 220, 0x18050b, 0.28)
      .setStrokeStyle(3, beamColor, 0.72)
      .setDepth(301);
    this.scene.tweens.add({
      targets: alertBackdrop,
      alpha: 0,
      duration: 2000,
      ease: 'Cubic.easeIn',
      onComplete: () => alertBackdrop.destroy(),
    });

    const alertRing = this.scene.add
      .circle(centerX, laneCenterY, 58, beamColor, 0.12)
      .setStrokeStyle(5, strokeColor, 0.95)
      .setDepth(302);
    const ringCore = this.scene.add
      .circle(centerX, laneCenterY, 34, 0x020617, 0.82)
      .setStrokeStyle(2, 0xfef3c7, 0.9)
      .setDepth(303);
    const crown = this.scene.add
      .text(centerX, laneCenterY - 16, '☠', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#020617',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(304);
    const nameLabel = this.scene.add
      .text(centerX, laneCenterY + 46, bossName.toUpperCase(), {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fef3c7',
        stroke: '#450a0a',
        strokeThickness: 5,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(304);

    this.scene.tweens.add({
      targets: [alertRing, ringCore],
      scale: 1.24,
      alpha: 0.38,
      duration: 420,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        alertRing.destroy();
        ringCore.destroy();
        crown.destroy();
        nameLabel.destroy();
      },
    });
    this.scene.tweens.add({
      targets: [crown, nameLabel],
      alpha: 0,
      delay: 1550,
      duration: 350,
      ease: 'Quad.easeOut',
    });

    const beam = this.scene.add
      .rectangle(centerX, laneCenterY, spanW, laneHeight - 6, beamColor, isMilestone ? 0.28 : 0.2)
      .setStrokeStyle(isMilestone ? 2.5 : 2, strokeColor, 0.92)
      .setDepth(15);

    this.scene.tweens.add({
      targets: beam,
      alpha: 0.04,
      duration: 280,
      yoyo: true,
      repeat: isMilestone ? 5 : 4,
      ease: 'Sine.easeInOut',
      onComplete: () => beam.destroy(),
    });

    // Sweeping warning chevrons marching from enemy fort toward player fort in the boss lane.
    const chevronCount = isMilestone ? 5 : 3;
    for (let i = 0; i < chevronCount; i++) {
      const ch = this.scene.add.graphics().setPosition(bounds.rightX - i * 44, laneCenterY).setDepth(16);
      ch.lineStyle(3, strokeColor, 0.9);
      ch.lineBetween(10, -14, -8, 0);
      ch.lineBetween(10, 14, -8, 0);
      this.scene.tweens.add({
        targets: ch,
        x: bounds.leftX + 20,
        alpha: 0,
        delay: i * 110,
        duration: 950,
        ease: 'Quad.easeOut',
        onComplete: () => ch.destroy(),
      });
    }

    const shakeIntensity = Math.min(0.01, 0.0045 + tier * 0.0015);
    this.scene.cameras.main.shake(isMilestone ? 340 : 220, shakeIntensity);
  }

  /** Dramatic boss arrival pillar, triple shockwaves, and ember burst on boss spawn. */
  playBossArrival(x: number, laneFloorY: number): void {
    const outerBeam = this.scene.add
      .rectangle(x, laneFloorY - 120, 74, 280, 0xf43f5e, 0.32)
      .setDepth(184);
    this.scene.tweens.add({
      targets: outerBeam,
      scaleX: 0.1,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => outerBeam.destroy(),
    });

    const pillar = this.scene.add
      .rectangle(x, laneFloorY - 110, 42, 260, 0xfbbf24, 0.58)
      .setDepth(185);
    this.scene.tweens.add({
      targets: pillar,
      scaleX: 0.1,
      alpha: 0,
      duration: 540,
      ease: 'Cubic.easeOut',
      onComplete: () => pillar.destroy(),
    });

    for (let i = 0; i < 3; i++) {
      const ring = this.scene.add
        .ellipse(x, laneFloorY, 30, 13, 0xf43f5e, 0)
        .setStrokeStyle(3.5, i === 1 ? 0xf43f5e : 0xfde047, 0.96)
        .setDepth(186);
      this.scene.tweens.add({
        targets: ring,
        scaleX: 5.4 + i * 1.6,
        scaleY: 2.9 + i * 0.9,
        alpha: 0,
        delay: i * 95,
        duration: 580,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    // Radial ember burst announcing a heavy Final Boss arrival.
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      const shard = this.scene.add
        .polygon(x, laneFloorY - 20, [0, -6, 4, 0, 0, 6, -4, 0], i % 2 === 0 ? 0xfbbf24 : 0xf43f5e, 0.95)
        .setDepth(187);
      this.scene.tweens.add({
        targets: shard,
        x: x + Math.cos(a) * 64,
        y: laneFloorY - 20 + Math.sin(a) * 38,
        alpha: 0,
        scale: 0.25,
        duration: 460,
        ease: 'Quad.easeOut',
        onComplete: () => shard.destroy(),
      });
    }

    this.scene.cameras.main.shake(380, 0.0085);
  }

  /** Rising energy surge along the Player Fort when upgrading the point generator. */
  playGeneratorUpgrade(fortX: number, topY: number, bottomY: number, level: GeneratorLevel): void {
    const color = level >= MAX_GENERATOR_LEVEL ? 0xfacc15 : level >= Math.ceil(MAX_GENERATOR_LEVEL / 2) ? 0x34d399 : 0x38bdf8;
    const spanH = bottomY - topY;
    const surge = this.scene.add
      .rectangle(fortX, bottomY - 24, 72, 22, color, 0.55)
      .setDepth(190);

    this.scene.tweens.add({
      targets: surge,
      y: topY + 24,
      scaleY: 2.2,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeOut',
      onComplete: () => surge.destroy(),
    });

    const glow = this.scene.add
      .rectangle(fortX, (topY + bottomY) / 2, 86, spanH, color, 0.2)
      .setDepth(189);
    this.scene.tweens.add({
      targets: glow,
      alpha: 0,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => glow.destroy(),
    });
  }
}
