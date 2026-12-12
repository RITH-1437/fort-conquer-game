import Phaser from 'phaser';

const FONT = 'system-ui, "Segoe UI", sans-serif';

/** Number of pages for `count` items shown `perPage` at a time (at least 1). */
export const pageCount = (count: number, perPage: number): number => Math.max(1, Math.ceil(count / perPage));

/**
 * "◀ 1/3 ▶" page arrows, centred on (x, y). Calls onChange with the new page
 * index. Hidden when there is only one page.
 */
export const addPager = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  page: number,
  pages: number,
  onChange: (page: number) => void,
  into?: Phaser.GameObjects.Container,
): void => {
  if (pages <= 1) return;
  const parts: Phaser.GameObjects.GameObject[] = [];
  const arrow = (dx: number, label: string, target: number, enabled: boolean): void => {
    const bg = scene.add.rectangle(x + dx, y, 30, 24, enabled ? 0x1e3a8a : 0x1e293b).setStrokeStyle(1, 0x475569);
    const t = scene.add
      .text(x + dx, y, label, { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: enabled ? '#ffffff' : '#475569' })
      .setOrigin(0.5);
    if (enabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => onChange(target));
    }
    parts.push(bg, t);
  };
  arrow(-44, '◀', page - 1, page > 0);
  arrow(44, '▶', page + 1, page < pages - 1);
  parts.push(
    scene.add
      .text(x, y, `${page + 1} / ${pages}`, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#e8eef5' })
      .setOrigin(0.5),
  );
  into?.add(parts);
};
