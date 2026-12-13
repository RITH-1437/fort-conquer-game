import Phaser from 'phaser';
import { popUp } from '@rendering/motion/index.ts';
import { CHANGELOG_ENTRIES, type ChangelogEntry } from '@core/changelog.ts';
import { APP_VERSION_LABEL } from '@core/version.ts';

export { CHANGELOG_ENTRIES, type ChangelogEntry };

export interface ChangelogCardHandle {
  readonly dismiss: (immediate?: boolean) => void;
}

const TAG_STYLE: Readonly<Record<ChangelogEntry['tag'], { readonly bg: number; readonly fg: string }>> = {
  NEW: { bg: 0x065f46, fg: '#6ee7b7' },
  FIX: { bg: 0x7c2d12, fg: '#fdba74' },
  ART: { bg: 0x5b21b6, fg: '#ddd6fe' },
  PERF: { bg: 0x0c4a6e, fg: '#7dd3fc' },
};

const FONT = 'system-ui, "Segoe UI", sans-serif';
const PER_PAGE = 3;

/**
 * In-game paginated Changelog / Update Timeline modal so players can browse
 * recent versions and open the full web timeline (`/changelog.html`).
 */
export const showChangelogCard = (
  scene: Phaser.Scene,
  onClose?: () => void,
): ChangelogCardHandle => {
  const { width, height } = scene.scale;
  const cx = width / 2;
  const cy = height / 2;
  const cardW = 720;
  const cardH = 540;
  const totalPages = Math.max(1, Math.ceil(CHANGELOG_ENTRIES.length / PER_PAGE));

  let page = 0;
  let dismissed = false;

  const root = scene.add.container(0, 0).setDepth(420);
  const backdrop = scene.add
    .rectangle(cx, cy, width, height, 0x04070e, 0.72)
    .setInteractive();
  const modal = scene.add.container(cx, cy);
  const content = scene.add.container(0, 0);

  const panelBg = scene.add
    .rectangle(0, 0, cardW, cardH, 0x0b1220, 0.98)
    .setStrokeStyle(2, 0x38bdf8, 0.9);
  const topStrip = scene.add.rectangle(0, -cardH / 2 + 3, cardW - 4, 6, 0x38bdf8, 0.95);

  const heading = scene.add
    .text(-cardW / 2 + 24, -cardH / 2 + 28, 'CHANGELOG & UPDATE TIMELINE', {
      fontFamily: FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#f8fafc',
    })
    .setOrigin(0, 0.5);

  const sub = scene.add
    .text(-cardW / 2 + 24, -cardH / 2 + 52, `Fort Conquer Rebuild ${APP_VERSION_LABEL} · Latest updates & milestones`, {
      fontFamily: FONT,
      fontSize: '12px',
      color: '#94a3b8',
    })
    .setOrigin(0, 0.5);

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    scene.input.keyboard?.off('keydown-ESC', onEsc);
    if (immediate) {
      if (root.active) root.destroy(true);
      onClose?.();
      return;
    }
    scene.tweens.add({
      targets: root,
      alpha: 0,
      duration: 180,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (root.active) root.destroy(true);
        onClose?.();
      },
    });
  };

  const onEsc = (): void => dismiss(false);
  scene.input.keyboard?.on('keydown-ESC', onEsc);
  backdrop.on('pointerdown', () => dismiss(false));
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => dismiss(true));

  const closeBg = scene.add
    .rectangle(cardW / 2 - 52, -cardH / 2 + 34, 72, 28, 0x1e293b)
    .setStrokeStyle(1, 0x475569)
    .setInteractive({ useHandCursor: true });
  const closeTxt = scene.add
    .text(cardW / 2 - 52, -cardH / 2 + 34, 'CLOSE', {
      fontFamily: FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#e2e8f0',
    })
    .setOrigin(0.5);
  closeBg.on('pointerover', () => closeBg.setFillStyle(0x334155));
  closeBg.on('pointerout', () => closeBg.setFillStyle(0x1e293b));
  closeBg.on('pointerdown', () => dismiss(false));

  // Footer controls: Prev / Page indicator / Next + Full web timeline link.
  const footerY = cardH / 2 - 30;
  const prevBg = scene.add
    .rectangle(-cardW / 2 + 74, footerY, 96, 30, 0x1e293b)
    .setStrokeStyle(1, 0x475569)
    .setInteractive({ useHandCursor: true });
  const prevTxt = scene.add
    .text(-cardW / 2 + 74, footerY, '◀ NEWER', {
      fontFamily: FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#e2e8f0',
    })
    .setOrigin(0.5);

  const pageTxt = scene.add
    .text(-cardW / 2 + 162, footerY, '', {
      fontFamily: FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#94a3b8',
    })
    .setOrigin(0.5);

  const nextBg = scene.add
    .rectangle(-cardW / 2 + 250, footerY, 96, 30, 0x1e293b)
    .setStrokeStyle(1, 0x475569)
    .setInteractive({ useHandCursor: true });
  const nextTxt = scene.add
    .text(-cardW / 2 + 250, footerY, 'OLDER ▶', {
      fontFamily: FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#e2e8f0',
    })
    .setOrigin(0.5);

  const webBg = scene.add
    .rectangle(cardW / 2 - 102, footerY, 168, 30, 0x0c4a6e)
    .setStrokeStyle(1, 0x38bdf8)
    .setInteractive({ useHandCursor: true });
  const webTxt = scene.add
    .text(cardW / 2 - 102, footerY, 'FULL TIMELINE ↗', {
      fontFamily: FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#e0f2fe',
    })
    .setOrigin(0.5);
  webBg.on('pointerover', () => webBg.setFillStyle(0x0369a1));
  webBg.on('pointerout', () => webBg.setFillStyle(0x0c4a6e));
  webBg.on('pointerdown', () => {
    if (typeof window !== 'undefined') {
      window.open('/changelog.html', '_blank', 'noopener,noreferrer');
    }
  });

  const renderPage = (): void => {
    content.removeAll(true);
    const slice = CHANGELOG_ENTRIES.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
    const startY = -cardH / 2 + 86;
    const rowH = 128;

    slice.forEach((entry, idx) => {
      const y = startY + idx * (rowH + 10);
      const box = scene.add
        .rectangle(0, y + rowH / 2, cardW - 48, rowH, 0x131e30, 0.96)
        .setStrokeStyle(1, 0x24344a);

      const style = TAG_STYLE[entry.tag];
      const tagBg = scene.add.rectangle(-cardW / 2 + 54, y + 20, 44, 18, style.bg, 0.95);
      const tagTxt = scene.add
        .text(-cardW / 2 + 54, y + 20, entry.tag, {
          fontFamily: FONT,
          fontSize: '10px',
          fontStyle: 'bold',
          color: style.fg,
        })
        .setOrigin(0.5);

      const verTxt = scene.add
        .text(-cardW / 2 + 86, y + 20, `${entry.version} — ${entry.title}`, {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#fcd34d',
        })
        .setOrigin(0, 0.5);

      const dateTxt = scene.add
        .text(cardW / 2 - 36, y + 20, entry.date, {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#94a3b8',
        })
        .setOrigin(1, 0.5);

      content.add([box, tagBg, tagTxt, verTxt, dateTxt]);

      entry.highlights.forEach((line, li) => {
        const bullet = scene.add.text(-cardW / 2 + 40, y + 40 + li * 26, `•  ${line}`, {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#e2e8f0',
          wordWrap: { width: cardW - 84 },
        });
        content.add(bullet);
      });
    });

    pageTxt.setText(`${page + 1} / ${totalPages}`);
    prevBg.setAlpha(page > 0 ? 1 : 0.4);
    nextBg.setAlpha(page < totalPages - 1 ? 1 : 0.4);
  };

  prevBg.on('pointerdown', () => {
    if (page > 0) {
      page--;
      renderPage();
    }
  });
  nextBg.on('pointerdown', () => {
    if (page < totalPages - 1) {
      page++;
      renderPage();
    }
  });

  modal.add([panelBg, topStrip, heading, sub, closeBg, closeTxt, content, prevBg, prevTxt, pageTxt, nextBg, nextTxt, webBg, webTxt]);
  root.add([backdrop, modal]);
  renderPage();

  popUp(scene, modal, { durationMs: 200, fromScale: 0.9, toScale: 1, liftY: 10 });

  return { dismiss };
};
