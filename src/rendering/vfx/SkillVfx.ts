import Phaser from 'phaser';
import type { BattleSkillId, Element, Side } from '@core/types.ts';
import { elementHex } from '@rendering/constants.ts';
import { popUp } from '@rendering/motion/index.ts';

export interface SkillPoint {
  readonly x: number;
  readonly y: number;
}

export interface RoarShockwaveOptions {
  readonly x: number;
  readonly y: number;
  readonly side: Side;
  readonly element: Element;
  readonly laneHeight: number;
  readonly isBoss?: boolean;
}

export interface SlashRushOptions {
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  readonly side: Side;
  readonly element: Element;
  readonly heavy?: boolean;
}

export interface ElementalBurstOptions {
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  readonly element: Element;
  readonly side: Side;
  readonly beamLike?: boolean;
}

export interface DiveStrikeOptions {
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly laneFloorY: number;
  readonly side: Side;
  readonly element: Element;
}

export interface SupportPulseOptions {
  readonly x: number;
  readonly y: number;
  readonly element: Element;
  readonly allies?: readonly SkillPoint[];
}

export interface SkillSurgeBounds {
  readonly leftX: number;
  readonly rightX: number;
  readonly topY: number;
  readonly bottomY: number;
}

const ELEMENT_CORE: Readonly<Record<Element, number>> = {
  fire: 0xfef08a,
  radiant: 0xffffff,
  wind: 0xe0f2fe,
  physical: 0xf8fafc,
};

/**
 * Pooled/self-cleaning Phase 1 vector/geometric VFX controller for monster
 * skills and player special abilities across lanes 0..4.
 */
export class SkillVfx {
  private readonly scene: Phaser.Scene;
  private readonly pendingTimers = new Set<Phaser.Time.TimerEvent>();
  private destroyed = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private schedule(delayMs: number, fn: () => void): void {
    if (this.destroyed) return;
    const timer = this.scene.time.delayedCall(delayMs, () => {
      this.pendingTimers.delete(timer);
      if (this.destroyed || !this.scene.scene.isActive()) return;
      fn();
    });
    this.pendingTimers.add(timer);
  }

  /**
   * 1. Roar / Shockwave / Stun-Push:
   * Expanding radial sonic rings + lane tremor wave + roar glyph burst.
   */
  playRoarShockwave(options: RoarShockwaveOptions): void {
    if (this.destroyed) return;
    const { x, y, side, element, laneHeight, isBoss } = options;
    const dir = side === 'player' ? 1 : -1;
    const mainColor = element === 'fire' ? 0xf97316 : elementHex(element);
    const coreColor = ELEMENT_CORE[element];
    const ringCount = isBoss ? 3 : 2;

    for (let i = 0; i < ringCount; i++) {
      const ring = this.scene.add
        .ellipse(x, y, 22, 14, mainColor, i === 0 ? 0.24 : 0)
        .setStrokeStyle(3 - i * 0.6, i === 0 ? coreColor : mainColor, 0.92)
        .setDepth(234);
      this.scene.tweens.add({
        targets: ring,
        scaleX: (isBoss ? 4.8 : 3.6) + i * 0.9,
        scaleY: (isBoss ? 3.2 : 2.5) + i * 0.6,
        alpha: 0,
        delay: i * 65,
        duration: 340,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (ring.active) ring.destroy();
        },
      });
    }

    // Directional lane sonic push arc + tremor band.
    const sonic = this.scene.add.graphics().setPosition(x + dir * 12, y).setDepth(235);
    sonic.lineStyle(3.5, coreColor, 0.95);
    sonic.beginPath();
    sonic.arc(0, 0, Math.min(34, laneHeight * 0.34), -0.95, 0.95, false);
    sonic.strokePath();
    sonic.lineStyle(2, mainColor, 0.8);
    sonic.beginPath();
    sonic.arc(-6 * dir, 0, Math.min(26, laneHeight * 0.26), -0.8, 0.8, false);
    sonic.strokePath();
    sonic.setScale(dir, 1);

    this.scene.tweens.add({
      targets: sonic,
      x: x + dir * 92,
      scaleX: dir * 1.45,
      scaleY: 1.35,
      alpha: 0,
      duration: 300,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (sonic.active) sonic.destroy();
      },
    });

    // Subtle horizontal lane tremor shimmer.
    const tremor = this.scene.add
      .rectangle(x + dir * 48, y + 10, 120, Math.max(14, laneHeight * 0.28), mainColor, 0.14)
      .setDepth(18);
    this.scene.tweens.add({
      targets: tremor,
      x: tremor.x + dir * 32,
      scaleX: 1.5,
      alpha: 0,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (tremor.active) tremor.destroy();
      },
    });
  }

  /**
   * 2. Claw / Pounce / Slash Rush:
   * Directional speed-streak dash + curved multi-arc slash trails + impact sparks.
   */
  playSlashRush(options: SlashRushOptions): void {
    if (this.destroyed) return;
    const { fromX, fromY, toX, toY, side, element, heavy } = options;
    const dir = side === 'player' ? 1 : -1;
    const mainColor = elementHex(element);
    const coreColor = ELEMENT_CORE[element];

    // Speed-streak dash lines from attacker to target.
    const dash = this.scene.add.graphics().setDepth(234);
    dash.lineStyle(heavy ? 2.5 : 1.8, mainColor, 0.85);
    for (let i = -1; i <= 1; i++) {
      dash.lineBetween(fromX + dir * 6, fromY + i * 7, toX - dir * 6, toY + i * 5);
    }
    this.scene.tweens.add({
      targets: dash,
      alpha: 0,
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (dash.active) dash.destroy();
      },
    });

    // Directional triple-arc slash trails across the impact point.
    const slash = this.scene.add.graphics().setPosition(toX, toY).setDepth(236);
    slash.lineStyle(heavy ? 4 : 3, coreColor, 0.96);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 7;
      slash.beginPath();
      slash.arc(-6 * dir, off, heavy ? 22 : 16, -0.75, 0.75, false);
      slash.strokePath();
    }
    slash.lineStyle(2, mainColor, 0.9);
    slash.lineBetween(-16 * dir, -14, 14 * dir, 14);
    slash.setScale(dir, 1);

    this.scene.tweens.add({
      targets: slash,
      x: toX + dir * 14,
      scaleX: dir * 1.28,
      scaleY: 1.22,
      alpha: 0,
      duration: 210,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (slash.active) slash.destroy();
      },
    });

    // Radial claw impact sparks.
    for (let i = 0; i < 4; i++) {
      const angle = -0.9 + i * 0.6;
      const spark = this.scene.add
        .rectangle(toX, toY, 7, 2.5, i % 2 === 0 ? coreColor : mainColor, 0.95)
        .setRotation(angle)
        .setDepth(237);
      this.scene.tweens.add({
        targets: spark,
        x: toX + Math.cos(angle) * 22 * dir,
        y: toY + Math.sin(angle) * 20,
        alpha: 0,
        scaleX: 0.3,
        duration: 200,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (spark.active) spark.destroy();
        },
      });
    }
  }

  /**
   * 3. Fire Breath / Beam / Elemental AoE:
   * Lane-aligned cone/beam burst + plasma core + particle dissipation.
   */
  playElementalBurst(options: ElementalBurstOptions): void {
    if (this.destroyed) return;
    const { fromX, fromY, toX, toY, element, side, beamLike } = options;
    const dir = side === 'player' ? 1 : -1;
    const mainColor = element === 'fire' ? 0xf97316 : elementHex(element);
    const coreColor = ELEMENT_CORE[element];
    const dx = toX - fromX;
    const dy = toY - fromY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const spread = beamLike ? 8 : 15;

    const cone = this.scene.add.graphics().setDepth(234);
    cone.fillStyle(mainColor, 0.48);
    cone.fillTriangle(
      fromX + dir * 8,
      fromY,
      toX + nx * spread,
      toY + ny * spread,
      toX - nx * spread,
      toY - ny * spread,
    );
    cone.fillStyle(coreColor, 0.85);
    cone.fillTriangle(
      fromX + dir * 10,
      fromY,
      toX + nx * (spread * 0.45),
      toY + ny * (spread * 0.45),
      toX - nx * (spread * 0.45),
      toY - ny * (spread * 0.45),
    );
    cone.fillCircle(toX, toY, beamLike ? 9 : 11);

    this.scene.tweens.add({
      targets: cone,
      alpha: 0,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (cone.active) cone.destroy();
      },
    });

    // Dissipating elemental embers / motes drifting past impact.
    for (let i = 0; i < 6; i++) {
      const t = 0.35 + i * 0.11;
      const px = fromX + dx * t;
      const py = fromY + dy * t;
      const mote = this.scene.add
        .polygon(
          px,
          py,
          [0, -4, 4, 0, 0, 4, -4, 0],
          i % 2 === 0 ? mainColor : coreColor,
          0.95,
        )
        .setDepth(235);
      this.scene.tweens.add({
        targets: mote,
        x: px + dx * 0.18 + dir * 8,
        y: py + (i - 2.5) * 6 - (element === 'fire' ? 8 : 0),
        alpha: 0,
        scale: 0.25,
        duration: 260 + i * 24,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (mote.active) mote.destroy();
        },
      });
    }
  }

  /**
   * 4. Dive Strike / Talon Swoop:
   * Aerial shadow telegraph on lane floor + downward dive streak + ground impact ring.
   */
  playDiveStrike(options: DiveStrikeOptions): void {
    if (this.destroyed) return;
    const { fromX, fromY, toX, laneFloorY, side, element } = options;
    const dir = side === 'player' ? 1 : -1;
    const mainColor = elementHex(element);
    const coreColor = ELEMENT_CORE[element];

    // Floor shadow telegraph under the target impact point.
    const telegraph = this.scene.add
      .ellipse(toX, laneFloorY, 26, 9, 0x020617, 0.45)
      .setStrokeStyle(1.8, mainColor, 0.85)
      .setDepth(19);
    this.scene.tweens.add({
      targets: telegraph,
      scaleX: 1.65,
      scaleY: 1.4,
      alpha: 0,
      duration: 240,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (tremorSafeActive(telegraph)) telegraph.destroy();
      },
    });

    // Steep aerial talon streak plunging from flyer altitude down to target.
    const streak = this.scene.add.graphics().setDepth(235);
    streak.lineStyle(3.5, mainColor, 0.9);
    streak.lineBetween(fromX, fromY, toX, laneFloorY - 12);
    streak.lineStyle(1.5, coreColor, 0.95);
    streak.lineBetween(fromX + dir * 4, fromY - 3, toX, laneFloorY - 12);
    this.scene.tweens.add({
      targets: streak,
      alpha: 0,
      duration: 200,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (streak.active) streak.destroy();
      },
    });

    // Ground talon impact burst + cross-slash.
    const impactRing = this.scene.add
      .ellipse(toX, laneFloorY - 6, 20, 8, mainColor, 0.22)
      .setStrokeStyle(2, coreColor, 0.95)
      .setDepth(236);
    this.scene.tweens.add({
      targets: impactRing,
      scaleX: 2.3,
      scaleY: 1.8,
      alpha: 0,
      duration: 250,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (impactRing.active) impactRing.destroy();
      },
    });
  }

  /**
   * 5. Radiant Support / Heal / Shield Pulse:
   * Upward soft aura rings + floating status glyphs on caster and nearby lane allies.
   */
  playSupportPulse(options: SupportPulseOptions): void {
    if (this.destroyed) return;
    const { x, y, element, allies } = options;
    const mainColor = element === 'radiant' ? 0xfef08a : elementHex(element);
    const ringColor = element === 'radiant' ? 0x34d399 : 0x7dd3fc;

    const pulseTargets: readonly SkillPoint[] = allies && allies.length > 0 ? allies.slice(0, 4) : [{ x, y }];

    // Broad soft wave from caster.
    const wave = this.scene.add
      .circle(x, y, 18, mainColor, 0.14)
      .setStrokeStyle(2.5, mainColor, 0.85)
      .setDepth(233);
    this.scene.tweens.add({
      targets: wave,
      scale: 3.4,
      alpha: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (wave.active) wave.destroy();
      },
    });

    pulseTargets.forEach((pt, idx) => {
      // Upward rising soft aura ring.
      const auraRing = this.scene.add
        .ellipse(pt.x, pt.y + 8, 28, 10, ringColor, 0.12)
        .setStrokeStyle(2, mainColor, 0.88)
        .setDepth(234);
      this.scene.tweens.add({
        targets: auraRing,
        y: pt.y - 22,
        scaleX: 1.35,
        scaleY: 1.25,
        alpha: 0,
        delay: idx * 35,
        duration: 420,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (auraRing.active) auraRing.destroy();
        },
      });

      // Floating status glyph (`+` or shield diamond) using `popUp`.
      const glyph = this.scene.add
        .text(pt.x + (idx % 2 === 0 ? -8 : 8), pt.y - 16, idx === 0 ? '✦' : '+', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: idx === 0 ? '#fef08a' : '#86efac',
          stroke: '#090d14',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(258);

      popUp(this.scene, glyph, {
        durationMs: 200,
        delayMs: idx * 35,
        fromScale: 0.4,
        toScale: 1,
        liftY: 8,
        onComplete: () => {
          if (!glyph.active) return;
          this.scene.tweens.add({
            targets: glyph,
            y: glyph.y - 18,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeOut',
            onComplete: () => {
              if (glyph.active) glyph.destroy();
            },
          });
        },
      });
    });
  }

  /**
   * 6a. Player Bottom-Right Special Skill Activation Surge:
   * Telegraphed power surge from the bottom-right skill button into the battlefield.
   */
  playSkillActivationSurge(
    originX: number,
    originY: number,
    skill: BattleSkillId,
    bounds: SkillSurgeBounds,
  ): void {
    if (this.destroyed) return;
    const color = skill === 'lightning' ? 0xfacc15 : skill === 'fireball' ? 0xf97316 : 0xfb7185;
    const label = skill === 'lightning' ? '⚡ LIGHTNING SURGE' : skill === 'fireball' ? '🔥 METEOR CALL' : '🐾 BEAST CLAW RUSH';

    // Button-origin power ring.
    const burst = this.scene.add
      .circle(originX, originY, 16, color, 0.35)
      .setStrokeStyle(3, 0xffffff, 0.95)
      .setDepth(260);
    this.scene.tweens.add({
      targets: burst,
      scale: 3.1,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (burst.active) burst.destroy();
      },
    });

    // Energy beam arcing up into the center sky of the battlefield.
    const skyX = (bounds.leftX + bounds.rightX) / 2;
    const skyY = bounds.topY + 42;
    const arc = this.scene.add.graphics().setDepth(255);
    arc.lineStyle(3.5, color, 0.9);
    arc.lineBetween(originX, originY - 12, skyX, skyY);
    arc.lineStyle(1.5, 0xffffff, 0.95);
    arc.lineBetween(originX, originY - 12, skyX, skyY);
    this.scene.tweens.add({
      targets: arc,
      alpha: 0,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (arc.active) arc.destroy();
      },
    });

    // Crisp `popUp` skill callout tag above the skill dock.
    const tag = this.scene.add
      .text(originX - 18, originY - 48, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: skill === 'lightning' ? '#fef08a' : skill === 'fireball' ? '#fed7aa' : '#fecdd3',
        stroke: '#020617',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(262);
    popUp(this.scene, tag, {
      durationMs: 180,
      fromScale: 0.5,
      toScale: 1,
      liftY: 10,
      onComplete: () => {
        if (!tag.active) return;
        this.scene.tweens.add({
          targets: tag,
          y: tag.y - 16,
          alpha: 0,
          duration: 420,
          delay: 180,
          ease: 'Quad.easeIn',
          onComplete: () => {
            if (tag.active) tag.destroy();
          },
        });
      },
    });
  }

  /**
   * 6b. Player Special Skill Cooldown-Ready Feedback:
   * Non-blocking shimmer ring at the bottom-right skill button when cooldown finishes.
   */
  playSkillReadyPulse(x: number, y: number, color: number): void {
    if (this.destroyed) return;
    const ring = this.scene.add
      .rectangle(x, y, 56, 64, color, 0.14)
      .setStrokeStyle(2.5, color, 0.95)
      .setDepth(218);
    this.scene.tweens.add({
      targets: ring,
      scaleX: 1.28,
      scaleY: 1.24,
      alpha: 0,
      duration: 360,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (ring.active) ring.destroy();
      },
    });
  }

  /** ⚡ Lightning skill: sky bolts spear down onto each hit point with electric shock rings. */
  playLightningStrike(points: readonly SkillPoint[]): void {
    if (this.destroyed) return;
    points.forEach((point, idx) => {
      this.schedule(idx * 55, () => {
        const bolt = this.scene.add.graphics().setDepth(236);
        bolt.lineStyle(4.5, 0xfef08a, 1);
        bolt.beginPath();
        bolt.moveTo(point.x - 8, point.y - 165);
        let x = point.x - 8;
        for (let seg = 1; seg <= 5; seg++) {
          x += seg % 2 === 0 ? -10 : 14;
          bolt.lineTo(x, point.y - 165 + seg * 33);
        }
        bolt.lineTo(point.x, point.y);
        bolt.strokePath();
        bolt.lineStyle(1.8, 0xffffff, 0.98);
        bolt.lineBetween(point.x - 3, point.y - 165, point.x + 2, point.y);

        // Electric ground shockwave ring.
        const shockRing = this.scene.add
          .ellipse(point.x, point.y + 8, 28, 11, 0x38bdf8, 0.2)
          .setStrokeStyle(2.5, 0xfef08a, 0.95)
          .setDepth(235);
        this.scene.tweens.add({
          targets: shockRing,
          scaleX: 2.6,
          scaleY: 2.0,
          alpha: 0,
          duration: 280,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            if (shockRing.active) shockRing.destroy();
          },
        });

        const flash = this.scene.add
          .circle(point.x, point.y, 11, 0xfef9c3, 0.85)
          .setStrokeStyle(2, 0xffffff, 0.95)
          .setDepth(237);
        this.scene.tweens.add({
          targets: flash,
          scale: 2.5,
          alpha: 0,
          duration: 230,
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (flash.active) flash.destroy();
          },
        });
        this.scene.tweens.add({
          targets: bolt,
          alpha: 0,
          duration: 240,
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (bolt.active) bolt.destroy();
          },
        });
      });
    });
  }

  /** 🐾 Beast Claws skill: sweeping triple-rake marks with shock ring & sparks. */
  playBeastClawStrike(points: readonly SkillPoint[]): void {
    if (this.destroyed) return;
    points.forEach((point, idx) => {
      this.schedule(idx * 45, () => {
        const claw = this.scene.add.graphics().setDepth(236);
        claw.lineStyle(5, 0xfef3c7, 0.95);
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * 9;
          claw.beginPath();
          claw.moveTo(point.x - 36, point.y - 18 + off);
          claw.lineTo(point.x - 4, point.y + off);
          claw.lineTo(point.x + 28, point.y + 14 + off);
          claw.strokePath();
        }
        claw.lineStyle(2.5, 0xfb7185, 0.92);
        claw.strokeCircle(point.x, point.y, 15);

        const flash = this.scene.add
          .circle(point.x, point.y, 9, 0xfef3c7, 0.72)
          .setDepth(237);
        this.scene.tweens.add({
          targets: [claw, flash],
          alpha: 0,
          scale: 1.15,
          duration: 270,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            if (claw.active) claw.destroy();
            if (flash.active) flash.destroy();
          },
        });
      });
    });
  }

  /** 🔥 Fireball skill: descending meteor + lane blast cone + ember shower. */
  playFireballStrike(points: readonly SkillPoint[]): void {
    if (this.destroyed) return;
    points.forEach((point, idx) => {
      this.schedule(idx * 70, () => {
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
            if (meteor.active) meteor.destroy();
            if (trail.active) trail.destroy();
            if (this.destroyed || !this.scene.scene.isActive()) return;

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
              onComplete: () => {
                if (breath.active) breath.destroy();
              },
            });

            const blast = this.scene.add
              .circle(point.x, point.y, 14, 0xf97316, 0.7)
              .setStrokeStyle(2, 0xfef08a, 0.95)
              .setDepth(237);
            this.scene.tweens.add({
              targets: blast,
              scale: 2.3,
              alpha: 0,
              duration: 260,
              ease: 'Quad.easeOut',
              onComplete: () => {
                if (blast.active) blast.destroy();
              },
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
                onComplete: () => {
                  if (spark.active) spark.destroy();
                },
              });
            }
          },
        });
      });
    });
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const timer of this.pendingTimers) {
      timer.remove(false);
    }
    this.pendingTimers.clear();
  }
}

const tremorSafeActive = (obj: { active?: boolean }): boolean => obj.active !== false;
