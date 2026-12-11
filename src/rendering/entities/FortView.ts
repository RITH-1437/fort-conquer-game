import Phaser from 'phaser';
import type { FortState, Side } from '@core/types.ts';
import { popUp, shake } from '@rendering/motion/index.ts';

export interface FortLayout {
  readonly x: number;
  readonly topY: number;
  readonly bottomY: number;
  readonly width: number;
  readonly laneCenters: readonly number[];
  /** Render the top Fort HP header bar above the bastion (set false when BattleHud owns it). */
  readonly showHeaderBar?: boolean;
}

/**
 * Shared Fort renderer spanning all 5 lanes.
 * Displays remaining Fort HP and reacts to `fortDamaged` events with flash,
 * recoil shake, and lane-aligned breach feedback.
 */
export class FortView {
  private readonly scene: Phaser.Scene;
  private readonly side: Side;
  private readonly layout: FortLayout;
  private readonly container: Phaser.GameObjects.Container;
  private readonly hitFlash: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle | null;
  private readonly energyConduit: Phaser.GameObjects.Rectangle;
  private readonly hpLabel: Phaser.GameObjects.Text | null;
  private readonly hpBarWidth: number;
  private readonly conduitMaxHeight: number;
  private maxHp: number;
  private lastHp: number;

  constructor(scene: Phaser.Scene, side: Side, layout: FortLayout, initial: FortState) {
    this.scene = scene;
    this.side = side;
    this.layout = layout;
    this.maxHp = initial.maxHp;
    this.lastHp = -1;

    const spanHeight = layout.bottomY - layout.topY;
    const centerY = (layout.topY + layout.bottomY) / 2;
    const isPlayer = side === 'player';

    const wallColor = isPlayer ? 0x1e3a5f : 0x5c1d2e;
    const trimColor = isPlayer ? 0x38bdf8 : 0xf43f5e;
    const coreColor = isPlayer ? 0x22c55e : 0xfb7185;
    const frontSign = isPlayer ? 1 : -1;

    this.container = scene.add.container(layout.x, centerY).setDepth(60);

    // Main bastion silhouette spanning all 5 lanes.
    const g = scene.add.graphics();
    g.fillStyle(wallColor, 1);
    g.lineStyle(2, trimColor, 0.9);
    g.fillRoundedRect(-layout.width / 2, -spanHeight / 2, layout.width, spanHeight, 6);
    g.strokeRoundedRect(-layout.width / 2, -spanHeight / 2, layout.width, spanHeight, 6);

    // Crenellations / battlements along the battlefield-facing wall.
    const toothX = frontSign * (layout.width / 2 - 4);
    g.fillStyle(trimColor, 0.65);
    for (let y = -spanHeight / 2 + 12; y < spanHeight / 2 - 16; y += 26) {
      g.fillRect(toothX - 4, y, 8, 12);
    }

    // 5 lane gate notches emphasizing that all 5 lanes feed this shared Fort.
    g.fillStyle(0x0b1220, 0.75);
    for (const laneY of layout.laneCenters) {
      const localY = laneY - centerY;
      g.fillRoundedRect(frontSign * (layout.width / 2 - 14) - 6, localY - 14, 12, 28, 3);
    }

    // Top and bottom corner turrets.
    g.fillStyle(trimColor, 0.25);
    g.fillCircle(0, -spanHeight / 2 + 22, 16);
    g.fillCircle(0, spanHeight / 2 - 22, 16);
    this.container.add(g);

    // Vertical shared-HP energy conduit inside the fortress wall.
    this.conduitMaxHeight = spanHeight - 84;
    const conduitX = -frontSign * 14;
    const conduitBg = scene.add
      .rectangle(conduitX, 0, 10, this.conduitMaxHeight + 4, 0x090d14, 0.9)
      .setOrigin(0.5);
    this.energyConduit = scene.add
      .rectangle(conduitX, this.conduitMaxHeight / 2, 6, this.conduitMaxHeight, coreColor, 0.95)
      .setOrigin(0.5, 1);
    this.container.add(conduitBg);
    this.container.add(this.energyConduit);

    // White damage flash overlay.
    this.hitFlash = scene.add
      .rectangle(0, 0, layout.width + 4, spanHeight + 4, 0xffffff, 0)
      .setOrigin(0.5);
    this.container.add(this.hitFlash);

    // Optional top Fort HP bar + numeric readout (disabled when BattleHud owns the top bar).
    this.hpBarWidth = 176;
    if (layout.showHeaderBar ?? true) {
      const headerY = layout.topY - 26;
      const headerX = isPlayer ? layout.x + 52 : layout.x - 52;

      scene.add
        .text(headerX, headerY - 14, isPlayer ? 'PLAYER FORT' : 'ENEMY FORT', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: isPlayer ? '#7dd3fc' : '#fda4af',
          letterSpacing: 1,
        })
        .setOrigin(0.5)
        .setDepth(220);

      scene.add
        .rectangle(headerX, headerY + 4, this.hpBarWidth + 4, 16, 0x090d14, 0.92)
        .setStrokeStyle(1.5, trimColor, 0.85)
        .setOrigin(0.5)
        .setDepth(220);

      this.hpFill = scene.add
        .rectangle(
          headerX - this.hpBarWidth / 2,
          headerY + 4,
          this.hpBarWidth,
          12,
          coreColor,
          1,
        )
        .setOrigin(0, 0.5)
        .setDepth(221);

      this.hpLabel = scene.add
        .text(headerX, headerY + 4, `${initial.hp} / ${initial.maxHp}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#f8fafc',
          stroke: '#090d14',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setDepth(222);
    } else {
      this.hpFill = null;
      this.hpLabel = null;
    }

    this.sync(initial);
  }

  /** Keep HP bar and vertical energy conduit aligned with read-only FortState. */
  sync(fort: FortState): void {
    if (fort.hp === this.lastHp && fort.maxHp === this.maxHp) return;
    this.lastHp = fort.hp;
    this.maxHp = fort.maxHp;

    const ratio = fort.maxHp > 0 ? Phaser.Math.Clamp(fort.hp / fort.maxHp, 0, 1) : 0;
    this.energyConduit.height = Math.max(0, this.conduitMaxHeight * ratio);
    if (this.hpFill) {
      this.hpFill.width = Math.max(0, this.hpBarWidth * ratio);
    }
    if (this.hpLabel) {
      this.hpLabel.setText(`${Math.max(0, Math.round(fort.hp))} / ${fort.maxHp}`);
    }

    if (this.side === 'player') {
      const color = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444;
      if (this.hpFill) this.hpFill.fillColor = color;
      this.energyConduit.fillColor = color;
    }
  }

  /**
   * React to a `fortDamaged` event:
   * - `'breach'`: full wall flash, recoil shake, large breach ring and bold damage pop.
   * - `'siege'`: light wall flash, small spark and compact damage pop (no shake).
   */
  onDamaged(laneY: number, damage: number, hpLeft: number, hit: 'breach' | 'siege' = 'breach'): void {
    this.sync({ hp: hpLeft, maxHp: this.maxHp });

    const isBreach = hit === 'breach';

    if (isBreach) {
      // Recoil shake on the bastion (anchored to layout.x so rapid hits never drift).
      const pushDir = this.side === 'player' ? -1 : 1;
      shake(this.scene, this.container, {
        durationMs: 42,
        intensity: 6 * pushDir,
        repeats: 3,
        originX: this.layout.x,
      });
    }

    // Hit flash across the fort (strong on breach, light pulse on siege).
    this.hitFlash.setAlpha(isBreach ? 0.55 : 0.22);
    this.scene.tweens.killTweensOf(this.hitFlash);
    this.scene.tweens.add({
      targets: this.hitFlash,
      alpha: 0,
      duration: isBreach ? 210 : 120,
      ease: 'Quad.easeOut',
    });

    const edgeX = this.side === 'player'
      ? this.layout.x + this.layout.width / 2
      : this.layout.x - this.layout.width / 2;
    const sparkColor = this.side === 'player' ? 0xf43f5e : 0x38bdf8;

    if (isBreach) {
      const ring = this.scene.add
        .circle(edgeX, laneY, 10, sparkColor, 0.35)
        .setStrokeStyle(3, 0xffffff, 0.9)
        .setDepth(240);
      this.scene.tweens.add({
        targets: ring,
        scaleX: 3.4,
        scaleY: 3.4,
        alpha: 0,
        duration: 340,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    } else {
      const spark = this.scene.add
        .circle(edgeX, laneY, 5, sparkColor, 0.45)
        .setStrokeStyle(1.5, 0xffffff, 0.75)
        .setDepth(240);
      this.scene.tweens.add({
        targets: spark,
        scale: 1.7,
        alpha: 0,
        duration: 160,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }

    // Floating damage pop using the `popUp` preset (larger on breach, compact on siege).
    const dmgText = this.scene.add
      .text(edgeX + (this.side === 'player' ? 24 : -24), laneY - 12, `-${damage}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: isBreach ? '18px' : '13px',
        fontStyle: 'bold',
        color: this.side === 'player' ? '#fecdd3' : '#bae6fd',
        stroke: '#090d14',
        strokeThickness: isBreach ? 4 : 3,
      })
      .setOrigin(0.5)
      .setDepth(265);

    popUp(this.scene, dmgText, {
      durationMs: isBreach ? 220 : 160,
      fromScale: 0.4,
      toScale: isBreach ? 1.05 : 0.95,
      liftY: isBreach ? 12 : 8,
      onComplete: () => {
        if (!dmgText.active) return;
        this.scene.tweens.add({
          targets: dmgText,
          y: dmgText.y - (isBreach ? 26 : 16),
          alpha: 0,
          duration: isBreach ? 420 : 280,
          ease: 'Quad.easeOut',
          onComplete: () => dmgText.destroy(),
        });
      },
    });
  }
}
