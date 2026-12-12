import Phaser from 'phaser';
import { popUp } from '@rendering/motion/index.ts';

export interface ChangelogEntry {
  readonly version: string;
  readonly date: string;
  readonly title: string;
  readonly tag: 'NEW' | 'FIX' | 'ART' | 'PERF';
  readonly highlights: readonly string[];
}

export interface ChangelogCardHandle {
  readonly dismiss: (immediate?: boolean) => void;
}

/**
 * Curated player-facing timeline shown inside the in-game Changelog modal.
 * Kept in sync with `docs/agy/CHANGELOG.md` and `/changelog.html`.
 */
export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = [
  {
    version: 'v1.0.0',
    date: 'Dec 12, 2026',
    title: 'Mobile Play, 10-Lv Generator, Endless Siege & Sell-Back',
    tag: 'NEW',
    highlights: [
      'Responsive Phaser FIT scaling (playable on phones & tablets) + Stage Select unlocked on Home.',
      '10-level Point Generator (1 → 1.2 → 1.5 → 2 → 2.5 → 3 → 3.5 → 4 → 4.5 → 5/s) & Town Hall Lv1 1000 vs Enemy 2000 HP (×1.5/world).',
      'Tough Final Boss on every stage, infinite enemy beasts while Enemy Fort stands, Tier-3 cap, Dog-only Stage 1, and beast sell-back.',
    ],
  },
  {
    version: 'v0.9.0',
    date: 'Dec 12, 2026',
    title: 'QA Polish, Army Caps & Lazy Backgrounds',
    tag: 'PERF',
    highlights: [
      'Added live Army X/20 cap indicator in Battle HUD and per-lane 0/6..FULL counts.',
      'Spread stacked units visually at forts and extended warning popups to 2.6s.',
      'Lazy-loaded world backgrounds (cuts ~3.6 MB on first visit) & added Changelog timeline.',
    ],
  },
  {
    version: 'v0.8.0',
    date: 'Dec 12, 2026',
    title: 'Colossal Final Bosses & 10-Level Town Halls',
    tag: 'ART',
    highlights: [
      'Upgraded Final Bosses to 1.78× scale with dread halo, enraged <50% HP state, and Boss HP Bar.',
      'Replaced 404 base PNG fetches with instant 2.5D illustrated Town Halls (Player & Enemy Lv 1–10).',
      'Added live evolving Town Hall preview inside the Monster Store.',
    ],
  },
  {
    version: 'v0.7.0',
    date: 'Dec 12, 2026',
    title: 'Stage Select, Lab Fixes & Ranged Projectiles',
    tag: 'NEW',
    highlights: [
      'Built 100-stage Stage Select screen across all 10 Worlds with Intro & Tier Boss badges.',
      'Fixed Monster Lab negative counts, duplicate anatomy tags on repeat recipes, and blocked FUSE popups.',
      'Added elemental ranged attack projectiles and victory coin reward pills.',
    ],
  },
  {
    version: 'v0.6.0',
    date: 'Dec 12, 2026',
    title: '31 Custom Monster Sprites & Animated GIFs',
    tag: 'ART',
    highlights: [
      'Completed custom 2D transparent PNG sprites and animated GIF previews for all 31 monsters.',
      'Added glowing 3-level strength card borders (Blue Weak → Purple Medium → Red Strong).',
      'Polished Battle HUD gauges, 3-wave progress pills, and drag-to-lane summoning.',
    ],
  },
  {
    version: 'v0.5.0',
    date: 'Dec 11, 2026',
    title: '100-Stage Campaign, Store, Fort & Storage',
    tag: 'NEW',
    highlights: [
      'Expanded campaign to 10 Worlds × 10 Stages (100 stages) with unique world backgrounds.',
      'Added Monster Store, Coins, Fort Lv 1–10 upgrades, and tied Storage capacity (3 → 25 beasts).',
      'Added 12 new Walk/Fly beasts, 3 hybrids, PopupCard notifications, and Pause menu.',
    ],
  },
  {
    version: 'v0.1.0 – v0.4.0',
    date: 'Dec 11, 2026',
    title: 'Core Engine, 5-Lane Arena & Monster Lab',
    tag: 'NEW',
    highlights: [
      'Built deterministic 5-lane headless battle simulation, Walk/Fly combat rules, and fort sieging.',
      'Built Phaser 5-lane renderer, Battle VFX, procedural Web Audio SFX, and 3-slot Monster Lab.',
      'Added 3-wave escalating stage runner, replay verification, and Home menu.',
    ],
  },
];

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
    .text(-cardW / 2 + 24, -cardH / 2 + 52, 'Fort Conquer Rebuild · Latest updates & milestones', {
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
