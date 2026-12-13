import Phaser from 'phaser';
import {
  heroRankFor,
  wizardRankFor,
  type DefenderHeroKind,
  type HeroRankSpec,
} from '@ui/profile/profile.ts';
import { ensureHeroTextures, HERO_IDLE_KEY, HERO_SHOOT_KEY } from './heroArt.ts';
import { hasHeroRankSprite, heroRankTextureKey } from './heroSprites.ts';

/**
 * Player Tower Defender Hero renderer: perches either the Archer or Wizard
 * Guardian atop the Player Fort battlements, scaling visually across all 9
 * Hunter Ranks (E → D → C → B → A → S → SS → National Level → Monarch Level).
 */
export class DefenderHeroView {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Arc;
  private readonly baseX: number;
  private readonly baseY: number;
  private readonly kind: DefenderHeroKind;
  private readonly rank: HeroRankSpec;
  private readonly usingRankSprite: boolean;
  private readonly idleTextureKey: string;
  private readonly baseScale: number;
  private shootResetTimer: Phaser.Time.TimerEvent | null = null;
  private animTime = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    heroLevel = 1,
    kind: DefenderHeroKind = 'archer',
  ) {
    this.scene = scene;
    this.baseX = x;
    this.baseY = y;
    this.kind = kind;
    this.rank = kind === 'wizard' ? wizardRankFor(heroLevel) : heroRankFor(heroLevel);

    ensureHeroTextures(scene);
    this.usingRankSprite = hasHeroRankSprite(scene, this.rank.level, this.kind);
    this.idleTextureKey = this.usingRankSprite ? heroRankTextureKey(this.rank.level, this.kind) : HERO_IDLE_KEY;

    this.root = scene.add.container(x, y).setDepth(78);

    // Watch turret platform supporting the Hero atop the Player Fort wall.
    const platform = scene.add
      .ellipse(0, 34, 66, 17, 0x0a1322, 0.94)
      .setStrokeStyle(2, this.rank.auraHex, 0.95);

    const auraRadius = this.rank.level >= 8 ? 42 : this.rank.level >= 6 ? 38 : 34;
    const auraAlpha = this.rank.level >= 8 ? 0.24 : this.rank.level >= 6 ? 0.19 : 0.14;
    this.aura = scene.add
      .circle(0, 2, auraRadius, this.rank.auraHex, auraAlpha)
      .setStrokeStyle(this.rank.level >= 6 ? 2 : 1.5, this.rank.auraHex, this.rank.level >= 6 ? 0.72 : 0.5);

    this.sprite = scene.add.image(4, -4, this.idleTextureKey);
    if (this.usingRankSprite) {
      // Scale higher ranks slightly larger and more imposing (92px at E-Rank → 112px at Monarch).
      const targetHeight = 92 + (this.rank.level - 1) * 2.5;
      this.baseScale = targetHeight / Math.max(1, this.sprite.height);
    } else {
      this.baseScale = 0.56;
    }
    this.sprite.setScale(this.baseScale);

    // Rank badge beneath the watch platform.
    const badgeWidth = Math.max(58, this.rank.badge.length * 7 + 14);
    const badgeBg = scene.add
      .rectangle(0, 48, badgeWidth, 16, 0x090d14, 0.96)
      .setStrokeStyle(1.2, this.rank.auraHex, 0.95);
    const badgeTxt = scene.add
      .text(0, 48, this.rank.badge, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: this.rank.color,
        letterSpacing: 0.8,
      })
      .setOrigin(0.5);

    this.root.add([this.aura, platform, this.sprite, badgeBg, badgeTxt]);
  }

  /** Defender Hero kind (`'archer'` or `'wizard'`). */
  getKind(): DefenderHeroKind {
    return this.kind;
  }

  /** Rank spec currently rendered on the tower. */
  getRank(): HeroRankSpec {
    return this.rank;
  }

  /** World position of the Hero's bow tip / staff crystal where projectiles spawn. */
  getBowOrigin(): { readonly x: number; readonly y: number } {
    return { x: this.baseX + 28, y: this.kind === 'wizard' ? this.baseY - 12 : this.baseY - 4 };
  }

  /** Gentle idle breathing motion (plus pulsing power aura for Wizards and S-Rank+). */
  update(deltaMs: number): void {
    this.animTime += deltaMs / 1000;
    const bob = Math.sin(this.animTime * 3.1) * 2.2;
    this.sprite.y = -4 + bob;
    if (this.rank.level >= 6 || this.kind === 'wizard') {
      const pulse = 1 + Math.sin(this.animTime * 4.2) * 0.08;
      this.aura.setScale(pulse);
    }
  }

  /** Plays bow-draw/staff-cast animation, aim tilt, and recoil kick toward the target. */
  playShoot(targetX: number, targetY: number): void {
    const bow = this.getBowOrigin();
    const angle = Phaser.Math.Clamp(Math.atan2(targetY - bow.y, Math.max(40, targetX - bow.x)), -0.35, 0.35);

    if (!this.usingRankSprite) {
      this.sprite.setTexture(HERO_SHOOT_KEY);
    }
    this.sprite.setRotation(angle * 0.4);

    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.x = 0;
    this.sprite.setScale(this.baseScale * 1.08, this.baseScale * 0.94);
    this.scene.tweens.add({
      targets: this.sprite,
      x: 4,
      scaleX: this.baseScale,
      scaleY: this.baseScale,
      duration: 180,
      ease: 'Back.Out',
    });

    this.shootResetTimer?.remove(false);
    this.shootResetTimer = this.scene.time.delayedCall(210, () => {
      if (this.sprite.active) {
        if (!this.usingRankSprite) {
          this.sprite.setTexture(this.idleTextureKey);
        }
        this.sprite.setRotation(0);
      }
      this.shootResetTimer = null;
    });
  }

  destroy(): void {
    this.shootResetTimer?.remove(false);
    this.shootResetTimer = null;
    this.root.destroy(true);
  }
}
