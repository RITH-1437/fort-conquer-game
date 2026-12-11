import Phaser from 'phaser';
import type { MonsterDef } from '@core/types.ts';
import { addTierCardBorder, elementHex, strengthTierOf, type TierCardBorder } from '@rendering/constants.ts';
import { addPortrait } from '@ui/common/portrait.ts';
import { monsterStats } from '@ui/lab/monsterStats.ts';

/**
 * One monster card design for the battle deck, the Store and the Lab.
 *
 * Layout: strength-tier border (AGY's Blue / Purple / Red), element accent bar,
 * picture on the left, name, WALK / FLY badge, gold cost coin, and an
 * HP · damage · speed line. Cards under 80 px tall use a compact layout (the
 * battle deck). All parts live in one container centred on (x, y).
 */

const FONT = 'system-ui, "Segoe UI", sans-serif';
const MOVE_STYLE = {
  walk: { label: 'WALK', fill: 0x14532d, text: '#86efac', bg: 0x16262f },
  fly: { label: 'FLY', fill: 0x0c4a6e, text: '#7dd3fc', bg: 0x17233d },
} as const;

export interface MonsterCardOptions {
  /** Hotkey shown before the name, e.g. "Q". */
  readonly hotkey?: string;
  /** Extra line under the stats (full layout only), e.g. "OWNED · 3 in Lab". */
  readonly footer?: string;
  readonly footerColor?: string;
  /** Hybrid ★ tier for the border colour (otherwise read from the def). */
  readonly tierLevel?: number;
  /** Hide the cost coin. */
  readonly hideCost?: boolean;
}

export interface MonsterCard {
  readonly container: Phaser.GameObjects.Container;
  /** The card body; make it interactive for clicks and drags. */
  readonly bg: Phaser.GameObjects.Rectangle;
  readonly tierFrame: TierCardBorder;
  /** Everything except the border, so it can be dimmed on its own. */
  readonly content: Phaser.GameObjects.Container;
  readonly width: number;
  readonly height: number;
  /** Bright when usable, dimmed when not (cooldown, too expensive, locked). */
  readonly setReady: (ready: boolean) => void;
}

/** Short display name: long names keep their last word; a " ★n" tier suffix stays attached. */
export const shortMonsterName = (def: MonsterDef, maxLen = 13): string => {
  const tier = / ★\d+$/.exec(def.name);
  const base = tier ? def.name.slice(0, tier.index) : def.name;
  const short = base.length > maxLen ? (base.split(' ').pop() ?? base) : base;
  return tier ? `${short}${tier[0]}` : short;
};

export const addMonsterCard = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  def: MonsterDef,
  options: MonsterCardOptions = {},
): MonsterCard => {
  const compact = height < 80;
  // Narrow full cards (the Lab grid) drop the role and use a shorter stat line.
  const narrow = !compact && width < 260;
  const move = MOVE_STYLE[def.movement];
  const st = monsterStats(def);
  const container = scene.add.container(x, y);
  const content = scene.add.container(0, 0);

  const tierFrame = addTierCardBorder(scene, 0, 0, width, height, strengthTierOf(def, options.tierLevel));
  const bg = scene.add.rectangle(0, 0, width, height, move.bg, 0.98);
  const left = -width / 2;
  const top = -height / 2;

  // Element accent bar.
  content.add(scene.add.rectangle(0, top + 3, width - 2, compact ? 4 : 5, elementHex(def.element), 0.92));

  // Picture.
  const picW = compact ? 42 : Math.min(height - 16, width * 0.3);
  const picH = compact ? 40 : height - 30;
  content.add(addPortrait(scene, left + 6 + picW / 2, compact ? 3 : 4, def.id, def, picW, picH));

  const tx = left + picW + (compact ? 10 : 14);
  const text = (px: number, py: number, value: string, size: number, color: string, bold = false): Phaser.GameObjects.Text => {
    const t = scene.add.text(px, py, value, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: bold ? 'bold' : 'normal',
      color,
    });
    content.add(t);
    return t;
  };

  // Compact cards show the hotkey beside the WALK / FLY badge, so the name stays short.
  const name = compact ? shortMonsterName(def, 10) : `${options.hotkey ? `[${options.hotkey}] ` : ''}${narrow ? shortMonsterName(def, 0) : def.name}`;
  const stats = compact
    ? `♥${st.durability}  ⚔${st.damage}`
    : narrow
      ? `♥${st.durability} ⚔${st.damage} ➤${st.speed}`
      : `♥ ${st.durability}   ⚔ ${st.damage}   ➤ ${st.speed}   ${st.attackSpeed}/s`;

  if (compact) {
    text(tx, top + 8, name, name.length > 8 ? 10 : 11, '#f8fafc', true);
    text(tx, top + 25, stats, 11, '#e2e8f0');
    const chip = scene.add.rectangle(tx + 16, top + 50, 34, 14, move.fill, 1).setStrokeStyle(1, 0x000000, 0.2);
    content.add(chip);
    text(tx + 16, top + 50, move.label, 9, move.text, true).setOrigin(0.5);
    if (options.hotkey) {
      content.add(scene.add.rectangle(tx + 48, top + 50, 18, 14, 0x334155, 1));
      text(tx + 48, top + 50, options.hotkey, 10, '#f8fafc', true).setOrigin(0.5);
    }
    // Strength tier label (AGY's LV 1 / LV 2 / LV 3 MAX), under the picture.
    text(left + 6 + picW / 2, top + 54, tierFrame.style.label, 8, tierFrame.style.css, true)
      .setOrigin(0.5)
      .setStroke('#020617', 3);
  } else {
    text(tx, top + 11, name, narrow ? 13 : 15, '#f8fafc', true);
    const chip = scene.add.rectangle(tx + 20, top + 41, 42, 17, move.fill, 1);
    content.add(chip);
    text(tx + 20, top + 41, move.label, 11, move.text, true).setOrigin(0.5);
    if (!narrow) text(tx + 48, top + 33, def.role, 12, '#94a3b8');
    text(tx, top + 55, stats, 12, '#e2e8f0');
    if (options.footer) text(tx, top + 75, options.footer, 12, options.footerColor ?? '#94a3b8', true);
  }

  // Gold cost coin, top-right.
  if (!options.hideCost) {
    const r = compact ? 10 : 13;
    const cx = width / 2 - r - 5;
    const cy = top + r + (compact ? 6 : 8);
    content.add(scene.add.circle(cx, cy, r, 0xfcd34d).setStrokeStyle(2, 0xb45309));
    text(cx, cy, `${def.cost}`, compact ? 11 : 13, '#422006', true).setOrigin(0.5);
  }

  container.add([tierFrame.outerGlow, bg, content, tierFrame.border]);

  const setReady = (ready: boolean): void => {
    bg.setAlpha(ready ? 0.98 : 0.6);
    content.setAlpha(ready ? 1 : 0.45);
    tierFrame.setReady(ready);
  };

  return { container, bg, tierFrame, content, width, height, setReady };
};
