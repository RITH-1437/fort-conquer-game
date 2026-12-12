import Phaser from 'phaser';
import { storageCapacity } from '@ui/profile/profile.ts';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const C = {
  bg: 0x0b1018,
  panel: 0x101a27,
  panelLine: 0x24344a,
  text: '#e8eef5',
  muted: '#8aa0b8',
  good: '#6ee7b7',
  gold: '#fcd34d',
  rowBg: 0x1a2430,
} as const;

export class StorageScene extends Phaser.Scene {
  private profile!: Phaser.GameObjects.Container;
  private static readonly PER_PAGE = 12;

  constructor() {
    super('storage');
  }

  preload(): void {
    // No assets to preload
  }

  create(): void {
    const { width, height } = this.scale;
    this.profile = this.add.container(0, 0);
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);

    this.add
      .text(width / 2, 36, 'MONSTER STORAGE', {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: C.text,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 70, 'Your collected monsters and hybrids', {
        fontFamily: FONT,
        fontSize: '18px',
        color: C.muted,
      })
      .setOrigin(0.5);

    this.backButton(width, height);

    this.add
      .text(width / 2, 600, 'BACK to return', {
        fontFamily: FONT,
        fontSize: '14px',
        color: C.muted,
      })
      .setOrigin(0.5);
  }

  private backButton(width: number, height: number): void {
    const btn = this.add
      .rectangle(30, height - 70, 100, 40, 0x1e293b)
      .setStrokeStyle(1, 0x475569);
    const txt = this.add
      .text(30, height - 70, 'BACK', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => (btn.alpha = 0.85));
    btn.on('pointerout', () => (btn.alpha = 1));
    btn.on('pointerdown', () => this.goHome());
    this.profile.add([btn, txt]);
  }

  private goHome(): void {
    this.scene.start('store');
  }
}