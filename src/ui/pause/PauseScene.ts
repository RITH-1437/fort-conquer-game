import Phaser from 'phaser';

/**
 * Pause menu, drawn on top of a paused battle.
 *
 * The battle scene itself is paused with Phaser's `scene.pause()`, which
 * stops its update loop (so `session.advance` is not called), its timers,
 * tweens and input. A paused scene ignores input, so the menu lives in this
 * separate scene. Nothing here touches `BattleState`.
 */

export interface PauseSceneData {
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onQuit: () => void;
  readonly stage: number;
}

const FONT = 'system-ui, "Segoe UI", sans-serif';

export class PauseScene extends Phaser.Scene {
  private data_!: PauseSceneData;
  private closing = false;

  constructor() {
    super('pause');
  }

  create(data: PauseSceneData): void {
    this.data_ = data;
    this.closing = false;
    const { width, height } = this.scale;

    const shade = this.add.rectangle(width / 2, height / 2, width, height, 0x05080d, 0).setInteractive();
    this.tweens.add({ targets: shade, fillAlpha: 0.72, duration: 160 });

    const panel = this.add.container(width / 2, height / 2);
    panel.add(this.add.rectangle(0, 0, 400, 360, 0x101a27, 0.98).setStrokeStyle(2, 0xfcd34d, 0.9));
    panel.add(
      this.add
        .text(0, -132, 'PAUSED', { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#fcd34d' })
        .setOrigin(0.5),
    );
    panel.add(
      this.add
        .text(0, -88, `Stage ${data.stage} · the battle is frozen`, { fontFamily: FONT, fontSize: '15px', color: '#8aa0b8' })
        .setOrigin(0.5),
    );

    this.button(panel, 0, -28, 'RESUME', 'P / Esc', 0x15803d, () => this.close(this.data_.onResume));
    this.button(panel, 0, 44, 'RESTART STAGE', '', 0x1d4ed8, () => this.close(this.data_.onRestart));
    this.button(panel, 0, 116, 'QUIT TO HOME', 'no reward', 0x7f1d1d, () => this.close(this.data_.onQuit));

    panel.setScale(0.9).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 160, ease: 'Back.Out' });

    const resume = (): void => this.close(this.data_.onResume);
    this.input.keyboard?.on('keydown-P', resume);
    this.input.keyboard?.on('keydown-ESC', resume);
  }

  private button(
    panel: Phaser.GameObjects.Container,
    x: number,
    y: number,
    label: string,
    hint: string,
    fill: number,
    onClick: () => void,
  ): void {
    const bg = this.add.rectangle(x, y, 300, 56, fill).setStrokeStyle(2, 0xffffff, 0.25);
    const text = this.add
      .text(x, hint ? y - 8 : y, label, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    panel.add([bg, text]);
    if (hint) {
      panel.add(
        this.add.text(x, y + 14, hint, { fontFamily: FONT, fontSize: '12px', color: '#dbeafe' }).setOrigin(0.5),
      );
    }
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setAlpha(0.85));
    bg.on('pointerout', () => bg.setAlpha(1));
    bg.on('pointerdown', onClick);
  }

  private close(action: () => void): void {
    if (this.closing) return;
    this.closing = true;
    action();
  }
}
