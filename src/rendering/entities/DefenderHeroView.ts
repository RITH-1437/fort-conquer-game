import Phaser from 'phaser';
import { ensureHeroTextures, HERO_IDLE_KEY, HERO_SHOOT_KEY } from './heroArt.ts';

/**
 * Player Tower Defender Hero renderer: perches an illustrated Archer Guardian
 * atop the Player Fort battlements, gently breathing while idle and drawing/
 * firing short-range glowing arrows whenever core emits `heroAttack`.
 */
export class DefenderHeroView {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly baseX: number;
  private readonly baseY: number;
  private readonly baseScale = 0.56;
  private shootResetTimer: Phaser.Time.TimerEvent | null = null;
  private animTime = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.baseX = x;
    this.baseY = y;

    ensureHeroTextures(scene);

    this.root = scene.add.container(x, y).setDepth(78);

    // Watch turret platform supporting the Hero atop the Player Fort wall.
    const platform = scene.add
      .ellipse(0, 34, 62, 16, 0x0a1322, 0.92)
      .setStrokeStyle(2, 0xfacc15, 0.9);
    const aura = scene.add
      .circle(0, 4, 34, 0x38bdf8, 0.14)
      .setStrokeStyle(1.5, 0x38bdf8, 0.5);

    this.sprite = scene.add.image(4, -2, HERO_IDLE_KEY).setScale(this.baseScale);

    // Compact gold HERO badge beneath the watch platform.
    const badgeBg = scene.add
      .rectangle(0, 48, 56, 16, 0x090d14, 0.95)
      .setStrokeStyle(1, 0xfacc15, 0.9);
    const badgeTxt = scene.add
      .text(0, 48, 'HERO', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fef08a',
        letterSpacing: 1,
      })
      .setOrigin(0.5);

    this.root.add([aura, platform, this.sprite, badgeBg, badgeTxt]);
  }

  /** World position of the Hero's bow tip where arrow projectiles spawn. */
  getBowOrigin(): { readonly x: number; readonly y: number } {
    return { x: this.baseX + 28, y: this.baseY - 4 };
  }

  /** Gentle idle breathing motion every frame. */
  update(deltaMs: number): void {
    this.animTime += deltaMs / 1000;
    const bob = Math.sin(this.animTime * 3.1) * 2.2;
    this.sprite.y = -2 + bob;
  }

  /** Plays bow-draw/release frame, subtle aim tilt, and recoil kick toward the target. */
  playShoot(targetX: number, targetY: number): void {
    const bow = this.getBowOrigin();
    const angle = Phaser.Math.Clamp(Math.atan2(targetY - bow.y, Math.max(40, targetX - bow.x)), -0.35, 0.35);

    this.sprite.setTexture(HERO_SHOOT_KEY);
    this.sprite.setRotation(angle * 0.55);

    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.x = 0;
    this.scene.tweens.add({
      targets: this.sprite,
      x: 4,
      duration: 180,
      ease: 'Back.Out',
    });

    this.shootResetTimer?.remove(false);
    this.shootResetTimer = this.scene.time.delayedCall(210, () => {
      if (this.sprite.active) {
        this.sprite.setTexture(HERO_IDLE_KEY);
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
