import Phaser from 'phaser';
import { markFirstBattleGuideSeen } from './firstBattleGuideEligibility.ts';

const FONT = 'system-ui, "Segoe UI", sans-serif';

const PAGES = [
  {
    title: 'SUMMON YOUR FIRST BEAST',
    body: 'Tap a card, then choose one of the five lanes. Battle points refill over time, so spend them to keep your army moving.',
  },
  {
    title: 'CONTROL THE FRONT LINE',
    body: 'Walkers fight on the ground and block one another. Fliers pass over ground blockers. Your monsters attack when an enemy is within their range.',
  },
  {
    title: 'GROW STRONGER',
    body: 'Upgrade your Point Generator with U. Lightning and Fireball spend coins. Pause anytime with P or the Pause button.',
  },
] as const;

export const showFirstBattleGuide = (scene: Phaser.Scene, onComplete: () => void): void => {
  const { width, height } = scene.scale;
  const root = scene.add.container(0, 0).setDepth(700);
  const backdrop = scene.add.rectangle(width / 2, height / 2, width, height, 0x04070e, 0.82).setInteractive();
  const panelWidth = Math.min(640, width - 36);
  const panelHeight = Math.min(420, height - 36);
  const panel = scene.add
    .rectangle(width / 2, height / 2, panelWidth, panelHeight, 0x0b1220, 0.99)
    .setStrokeStyle(2, 0x38bdf8, 0.95);
  const strip = scene.add.rectangle(width / 2, height / 2 - panelHeight / 2 + 3, panelWidth - 4, 6, 0x38bdf8, 0.95);
  const title = scene.add
    .text(width / 2, height / 2 - 118, '', {
      fontFamily: FONT,
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#fcd34d',
      align: 'center',
      wordWrap: { width: panelWidth - 64 },
    })
    .setOrigin(0.5);
  const body = scene.add
    .text(width / 2, height / 2 - 12, '', {
      fontFamily: FONT,
      fontSize: '18px',
      color: '#e2e8f0',
      align: 'center',
      lineSpacing: 10,
      wordWrap: { width: panelWidth - 88 },
    })
    .setOrigin(0.5);
  const page = scene.add
    .text(width / 2, height / 2 + 92, '', { fontFamily: FONT, fontSize: '13px', color: '#8aa0b8' })
    .setOrigin(0.5);
  const nextBg = scene.add
    .rectangle(width / 2, height / 2 + 144, 190, 42, 0x1d4ed8)
    .setStrokeStyle(1, 0x60a5fa)
    .setInteractive({ useHandCursor: true });
  const nextText = scene.add
    .text(width / 2, height / 2 + 144, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' })
    .setOrigin(0.5);
  const skipText = scene.add
    .text(width / 2, height / 2 + panelHeight / 2 - 20, 'SKIP GUIDE', {
      fontFamily: FONT,
      fontSize: '12px',
      color: '#94a3b8',
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });
  root.add([backdrop, panel, strip, title, body, page, nextBg, nextText, skipText]);

  let pageIndex = 0;
  let finished = false;
  const finish = (): void => {
    if (finished) return;
    finished = true;
    markFirstBattleGuideSeen();
    scene.input.keyboard?.off('keydown-ESC', finish);
    if (root.active) root.destroy(true);
    onComplete();
  };
  const updatePage = (): void => {
    const current = PAGES[pageIndex]!;
    title.setText(current.title);
    body.setText(current.body);
    page.setText(`FIRST BATTLE GUIDE  ·  ${pageIndex + 1} / ${PAGES.length}`);
    nextText.setText(pageIndex === PAGES.length - 1 ? 'START BATTLE' : 'NEXT');
  };

  nextBg.on('pointerdown', () => {
    if (pageIndex === PAGES.length - 1) {
      finish();
      return;
    }
    pageIndex += 1;
    updatePage();
  });
  skipText.on('pointerdown', finish);
  scene.input.keyboard?.on('keydown-ESC', finish);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.input.keyboard?.off('keydown-ESC', finish);
    if (root.active) root.destroy(true);
  });
  updatePage();
};
