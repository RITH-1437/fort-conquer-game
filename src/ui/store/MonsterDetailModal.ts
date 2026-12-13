import Phaser from 'phaser';
import type { MonsterDef } from '@core/types.ts';
import { elementCss, elementHex, strengthTierOf, TIER_LIGHTS } from '@rendering/constants.ts';
import { popUp } from '@rendering/motion/index.ts';
import { showMonsterIntro } from '@rendering/vfx/index.ts';
import { addPortrait } from '@ui/common/portrait.ts';
import { monsterStats } from '@ui/lab/monsterStats.ts';

/**
 * Click-a-card monster sheet for the Monster Store.
 *
 * The Store cards are small (390 × 100), so every stat a player needs to judge a
 * beast is folded into a single modal: large portrait, full stat grid, strength
 * tier, element, what it can hit, price and how many copies are in storage.
 * Clicking the dim backdrop, the ✕ or pressing ESC closes it (the scene owns the
 * ESC routing so the Store doesn't also exit home).
 */

const FONT = 'system-ui, "Segoe UI", sans-serif';
const C = {
  panel: 0x101a27,
  slot: 0x132033,
  line: 0x24344a,
  text: '#e8eef5',
  muted: '#8aa0b8',
  good: '#6ee7b7',
  gold: '#fcd34d',
  bad: '#fca5a5',
} as const;

export interface MonsterDetailAction {
  readonly label: string;
  /** Colours the button; a blocked action still runs so it can explain why (coins / storage). */
  readonly enabled: boolean;
  /** Optional fill for the button (e.g. orange for SELL). Defaults to the green BUY fill. */
  readonly tint?: number;
  readonly onAction: () => void;
}

export interface MonsterDetailInfo {
  /** Copies currently in storage. */
  readonly owned: number;
  /** Next purchase price, or null when there is nothing left to buy. */
  readonly price: number | null;
  /** True while the beast's unlock stage hasn't been reached. */
  readonly locked: boolean;
  /** e.g. "Unlocks at Stage 1-2" — shown on locked cards. */
  readonly unlockLabel?: string;
  /** e.g. "Storage 3 / 6". */
  readonly storageLabel?: string;
  /** Optional primary button (usually BUY). */
  readonly action?: MonsterDetailAction;
  /** Optional second button (usually SELL), drawn to the left of the primary action. */
  readonly secondaryAction?: MonsterDetailAction;
  /** Called once when the modal closes, after any action has run. */
  readonly onClose?: () => void;
}

export interface MonsterDetailHandle {
  readonly dismiss: (immediate?: boolean) => void;
}

const activeModals = new WeakMap<Phaser.Scene, MonsterDetailHandle>();
const pct = (n: number): string => `${n}%`;
const rate = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Opens (or replaces) the monster detail modal in the current scene. */
export const showMonsterDetailModal = (
  scene: Phaser.Scene,
  def: MonsterDef,
  info: MonsterDetailInfo,
): MonsterDetailHandle => {
  activeModals.get(scene)?.dismiss(true);

  const cx = scene.scale.width / 2;
  const cy = scene.scale.height / 2;
  const W = 680;
  const H = 560;
  const tier = strengthTierOf(def);
  const tierStyle = TIER_LIGHTS[tier];
  const accentHex = elementHex(def.element);
  const accentCss = elementCss(def.element);
  const st = monsterStats(def);

  let dismissed = false;
  const backdrop = scene.add
    .rectangle(cx, cy, scene.scale.width, scene.scale.height, 0x04070e, 0.62)
    .setDepth(450)
    .setInteractive({ useHandCursor: true });
  const root = scene.add.container(cx, cy).setDepth(451);

  const onEsc = (): void => dismiss();
  const onShutdown = (): void => dismiss(true);

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    scene.input.keyboard?.off('keydown-ESC', onEsc);
    scene.events.off('shutdown', onShutdown);
    if (activeModals.get(scene) === handle) activeModals.delete(scene);
    const finish = (): void => {
      root.destroy();
      backdrop.destroy();
      info.onClose?.();
    };
    if (immediate) {
      finish();
      return;
    }
    scene.tweens.add({
      targets: [root, backdrop],
      alpha: 0,
      duration: 150,
      ease: 'Quad.easeIn',
      onComplete: finish,
    });
  };

  const handle: MonsterDetailHandle = { dismiss };
  activeModals.set(scene, handle);
  backdrop.on('pointerdown', () => dismiss());
  scene.input.keyboard?.on('keydown-ESC', onEsc);
  scene.events.once('shutdown', onShutdown);

  // ---- Card frame -----------------------------------------------------------
  const outerGlow = scene.add
    .rectangle(0, 0, W + 10, H + 10, tierStyle.glowHex, 0.22)
    .setStrokeStyle(3, tierStyle.glowHex, 0.55);
  const cardBg = scene.add
    .rectangle(0, 0, W, H, C.panel, 0.99)
    .setStrokeStyle(2, tierStyle.borderHex, 1);
  const accentBar = scene.add.rectangle(0, -H / 2 + 2.5, W - 4, 5, accentHex, 0.95);
  root.add([outerGlow, cardBg, accentBar]);

  const text = (
    x: number,
    y: number,
    value: string,
    size: number,
    color: string,
    bold = false,
  ): Phaser.GameObjects.Text => {
    const t = scene.add.text(x, y, value, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: bold ? 'bold' : 'normal',
      color,
    });
    root.add(t);
    return t;
  };

  const chip = (
    x: number,
    y: number,
    label: string,
    fill: number,
    color: string,
  ): void => {
    const w = Math.max(38, label.length * 7 + 16);
    const bg = scene.add.rectangle(x + w / 2, y, w, 20, fill, 1).setStrokeStyle(1, 0x000000, 0.25);
    const t = scene.add.text(x + w / 2, y, label, {
      fontFamily: FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color,
    }).setOrigin(0.5);
    root.add([bg, t]);
  };

  const closeX = scene.add
    .text(W / 2 - 18, -H / 2 + 18, '✕', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#94a3b8' })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });
  closeX.on('pointerover', () => closeX.setColor('#f8fafc'));
  closeX.on('pointerout', () => closeX.setColor('#94a3b8'));
  closeX.on('pointerdown', () => dismiss());
  root.add(closeX);

  // ---- Header ---------------------------------------------------------------
  const left = -W / 2 + 26;
  const rightEdge = W / 2 - 26;
  text(left, -H / 2 + 22, def.name, 24, C.text, true);
  text(left, -H / 2 + 54, def.role, 13, C.muted);

  // ▶ INTRO button in the header so every monster's animated intro can be played anytime.
  const introBtnX = rightEdge - 72;
  const introBtnY = -H / 2 + 34;
  const introBg = scene.add
    .rectangle(introBtnX, introBtnY, 92, 28, 0x0c4a6e)
    .setStrokeStyle(1, 0x38bdf8)
    .setInteractive({ useHandCursor: true });
  const introTxt = scene.add
    .text(introBtnX, introBtnY, '▶ INTRO', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#e0f2fe' })
    .setOrigin(0.5);
  introBg.on('pointerover', () => introBg.setFillStyle(0x0284c7));
  introBg.on('pointerout', () => introBg.setFillStyle(0x0c4a6e));
  introBg.on('pointerdown', () => {
    dismiss(true);
    showMonsterIntro(scene, def);
  });
  root.add([introBg, introTxt]);

  const chipsY = -H / 2 + 84;
  chip(left, chipsY, tierStyle.label, 0x0b1526, tierStyle.css);
  const moveLabel = def.movement === 'fly' ? 'FLY' : 'WALK';
  chip(left + 78, chipsY, moveLabel, def.movement === 'fly' ? 0x0c4a6e : 0x14532d, def.movement === 'fly' ? '#7dd3fc' : '#86efac');
  chip(left + 142, chipsY, def.element.toUpperCase(), 0x0b1526, accentCss);

  // ---- Portrait panel -------------------------------------------------------
  const panelX = left + 105;
  const panelY = 10;
  const panelW = 210;
  const panelH = 236;
  const portraitBg = scene.add
    .rectangle(panelX, panelY, panelW, panelH, C.slot)
    .setStrokeStyle(1.5, tierStyle.borderHex, 0.85);
  const halo = scene.add.circle(panelX, panelY - 8, 86, accentHex, 0.16);
  root.add([portraitBg, halo]);
  const portrait = addPortrait(scene, panelX, panelY - 6, def.id, def, 170, 190);
  root.add(portrait);

  text(panelX, panelY + panelH / 2 - 24, `${st.hits} · ${st.melee ? 'Melee' : 'Ranged'}`, 12, C.muted).setOrigin(0.5);
  text(
    panelX,
    panelY + panelH / 2 + 14,
    `In storage × ${info.owned}`,
    14,
    info.owned > 0 ? C.good : C.muted,
    true,
  ).setOrigin(0.5);

  // ---- Stat grid (two columns × five rows) ----------------------------------
  const gridX = left + 238;
  const gridW = rightEdge - gridX;
  const colW = gridW / 2;
  const rows: readonly (readonly [string, string])[] = [
    ['HP', `${st.durability}`],
    ['Damage / hit', `${st.damage}`],
    ['Attack speed', `${rate(st.attackSpeed)}/s`],
    ['DPS', `${st.dps}`],
    ['Move speed', `${pct(st.speed)}/s`],
    ['Range', st.melee ? 'Melee' : `${pct(st.range)} of lane`],
    ['Fort damage', `${st.fortDamage}`],
    ['Can hit', st.hits],
    ['Summon cost', `${st.cost}`],
    ['Cooldown', `${rate(st.cooldown)}s`],
  ];
  const rowH = 46;
  rows.forEach(([label, value], i) => {
    const col = i < 5 ? 0 : 1;
    const row = i % 5;
    const rx = gridX + col * colW;
    const ry = -150 + row * rowH;
    root.add(
      scene.add.rectangle(rx + colW / 2 - 6, ry + 14, colW - 12, rowH - 8, C.slot).setStrokeStyle(1, 0x1e324a),
    );
    text(rx + 6, ry + 3, label, 10, C.muted);
    text(rx + colW - 12, ry + 1, value, 13, C.text, true).setOrigin(1, 0);
  });

  // ---- Footer: price / unlock state + optional action -----------------------
  const footerY = 200;
  root.add(scene.add.rectangle(0, footerY, W - 40, 84, 0x0b1526).setStrokeStyle(1, C.line));

  const infoLines: string[] = [];
  if (info.locked) {
    infoLines.push(info.unlockLabel ?? 'Locked — reach a later stage to recruit it.');
  } else if (info.price !== null) {
    infoLines.push(`Price ${info.price} coins`);
  } else {
    infoLines.push('Nothing left to buy');
  }
  if (info.storageLabel) infoLines.push(info.storageLabel);
  text(left + 10, footerY - 28, infoLines[0] ?? '', 15, info.locked ? C.bad : C.gold, true);
  if (infoLines[1]) text(left + 10, footerY + 2, infoLines[1], 12, C.muted);

  const actions = [info.action, info.secondaryAction].filter(
    (a): a is MonsterDetailAction => a !== undefined,
  );
  actions.forEach((action, i) => {
    const btnW = actions.length > 1 ? 150 : 190;
    const btnH = 48;
    const bx = rightEdge - btnW / 2 - 10 - i * (btnW + 10);
    const by = footerY + 4;
    const btn = scene.add
      .rectangle(bx, by, btnW, btnH, action.enabled ? (action.tint ?? 0x15803d) : 0x334155)
      .setStrokeStyle(1.5, 0x475569)
      .setInteractive({ useHandCursor: true });
    const btnLabel = scene.add
      .text(bx, by, action.label, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    btn.on('pointerover', () => btn.setAlpha(0.85));
    btn.on('pointerout', () => btn.setAlpha(1));
    btn.on('pointerdown', () => {
      // Close first so the buy/sell popup or VFX is not hidden by the backdrop.
      dismiss(true);
      action.onAction();
    });
    root.add([btn, btnLabel]);
  });

  text(rightEdge - 10, H / 2 - 22, 'Click outside or press ESC to close', 11, '#64748b').setOrigin(1, 0.5);

  cardBg.setInteractive({ useHandCursor: false });
  cardBg.on('pointerdown', () => dismiss());

  popUp(scene, root, {
    durationMs: 200,
    fromScale: 0.86,
    toScale: 1,
    liftY: 10,
  });

  return handle;
};
