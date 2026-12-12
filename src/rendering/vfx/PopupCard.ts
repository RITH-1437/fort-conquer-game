import Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { AudioCue } from '@audio/events.ts';
import { popUp, shake } from '@rendering/motion/index.ts';

export type PopupCardTone = 'error' | 'coins' | 'warning' | 'info' | 'success';

export interface PopupCardOptions {
  readonly audio?: AudioManager;
  /** Override the default audio cue for this tone (pass `null` to stay silent). */
  readonly cue?: AudioCue | null;
  /** Optional custom anchor position; defaults to canvas center. */
  readonly x?: number;
  readonly y?: number;
  /** Auto-dismiss delay (ms). Defaults to 1800 (set 0 to stay until clicked). */
  readonly holdMs?: number;
  /** Compact variant for in-battle HUD alerts without blocking battlefield clicks. */
  readonly compact?: boolean;
  /** Whether clicking the card dismisses it. Defaults to `!compact`. */
  readonly dismissOnClick?: boolean;
  /** Whether to show a subtle dim backdrop behind modal cards. Defaults to false. */
  readonly backdrop?: boolean;
  /** Replace any currently open popup card in this scene so alerts never overlap. Defaults to true. */
  readonly replaceActive?: boolean;
  readonly onComplete?: () => void;
}

export interface PopupCardConfig extends PopupCardOptions {
  readonly tone: PopupCardTone;
  /** Short uppercase badge / eyebrow line (e.g. "NOT ENOUGH COINS", "ACTION FAILED"). */
  readonly tag: string;
  /** Bold headline shown prominently on the card. */
  readonly title: string;
  /** Optional secondary explanation or hint line. */
  readonly detail?: string;
}

export interface PopupCardHandle {
  readonly dismiss: (immediate?: boolean) => void;
}

interface TonePalette {
  readonly bgHex: number;
  readonly borderHex: number;
  readonly glowHex: number;
  readonly badgeBgHex: number;
  readonly accentCss: string;
  readonly titleCss: string;
  readonly icon: string;
  readonly shake: boolean;
  readonly defaultCue: AudioCue | null;
}

const TONE_PALETTES: Readonly<Record<PopupCardTone, TonePalette>> = {
  error: {
    bgHex: 0x1a0b12,
    borderHex: 0xf43f5e,
    glowHex: 0xe11d48,
    badgeBgHex: 0x881337,
    accentCss: '#fda4af',
    titleCss: '#fff1f2',
    icon: '!',
    shake: true,
    defaultCue: 'actionRejected',
  },
  coins: {
    bgHex: 0x1c1408,
    borderHex: 0xf59e0b,
    glowHex: 0xd97706,
    badgeBgHex: 0x78350f,
    accentCss: '#fde68a',
    titleCss: '#fffbeb',
    icon: '$',
    shake: true,
    defaultCue: 'actionRejected',
  },
  warning: {
    bgHex: 0x1e100b,
    borderHex: 0xfb923c,
    glowHex: 0xea580c,
    badgeBgHex: 0x7c2d12,
    accentCss: '#fed7aa',
    titleCss: '#fff7ed',
    icon: '!',
    shake: true,
    defaultCue: 'actionRejected',
  },
  info: {
    bgHex: 0x0b1526,
    borderHex: 0x38bdf8,
    glowHex: 0x0284c7,
    badgeBgHex: 0x0c4a6e,
    accentCss: '#7dd3fc',
    titleCss: '#f0f9ff',
    icon: 'i',
    shake: false,
    defaultCue: null,
  },
  success: {
    bgHex: 0x091a14,
    borderHex: 0x22c55e,
    glowHex: 0x16a34a,
    badgeBgHex: 0x14532d,
    accentCss: '#86efac',
    titleCss: '#f0fdf4',
    icon: '+',
    shake: false,
    defaultCue: null,
  },
};

const activePopups = new WeakMap<Phaser.Scene, PopupCardHandle>();

/**
 * Displays a crisp, animated popup card for errors, insufficient coins,
 * storage-full blocks, or status feedback.
 *
 * Automatically replaces any prior active popup in the same scene so rapid
 * clicks never stack overlapping alerts.
 */
export const showPopupCard = (
  scene: Phaser.Scene,
  config: PopupCardConfig,
): PopupCardHandle => {
  const palette = TONE_PALETTES[config.tone];
  const compact = config.compact ?? false;
  const dismissOnClick = config.dismissOnClick ?? !compact;
  const replaceActive = config.replaceActive ?? true;
  const cx = config.x ?? scene.scale.width / 2;
  const cy = config.y ?? scene.scale.height / 2;
  const holdMs = config.holdMs ?? (compact ? 1450 : 2100);

  if (replaceActive) {
    activePopups.get(scene)?.dismiss(true);
  }

  const cue = config.cue !== undefined ? config.cue : palette.defaultCue;
  if (cue) {
    config.audio?.play(cue);
  }

  const cardW = compact ? 344 : 420;
  const hasDetail = Boolean(config.detail);
  const baseCardH = compact ? (hasDetail ? 74 : 58) : hasDetail ? 128 : 104;

  const root = scene.add.container(cx, cy).setDepth(compact ? 310 : 420);
  let backdropObj: Phaser.GameObjects.Rectangle | null = null;
  let dismissed = false;
  let timer: Phaser.Time.TimerEvent | null = null;

  const onShutdown = (): void => dismiss(true);

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    scene.events.off('shutdown', onShutdown);
    timer?.remove(false);
    timer = null;
    if (activePopups.get(scene) === handle) {
      activePopups.delete(scene);
    }

    if (immediate) {
      if (backdropObj?.active) backdropObj.destroy();
      if (root.active) root.destroy(true);
      config.onComplete?.();
      return;
    }

    const targets: Phaser.GameObjects.GameObject[] = backdropObj ? [root, backdropObj] : [root];
    scene.tweens.add({
      targets,
      alpha: 0,
      duration: 180,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (backdropObj?.active) backdropObj.destroy();
        if (root.active) root.destroy(true);
        config.onComplete?.();
      },
    });
  };

  scene.events.once('shutdown', onShutdown);

  const handle: PopupCardHandle = { dismiss };
  if (replaceActive) {
    activePopups.set(scene, handle);
  }

  if (config.backdrop) {
    backdropObj = scene.add
      .rectangle(scene.scale.width / 2, scene.scale.height / 2, scene.scale.width, scene.scale.height, 0x04070e, 0.5)
      .setDepth(419);
    if (dismissOnClick) {
      backdropObj.setInteractive({ useHandCursor: true });
      backdropObj.on('pointerdown', () => dismiss(false));
    }
  }

  // Left circular icon emblem.
  const iconRadius = compact ? 15 : 21;
  const iconX = -cardW / 2 + (compact ? 28 : 38);
  const textLeft = iconX + iconRadius + (compact ? 12 : 16);
  const textMaxW = cardW - (textLeft + cardW / 2) - 18;

  const tagObj = scene.add
    .text(textLeft, 0, config.tag.toUpperCase(), {
      fontFamily: 'system-ui, sans-serif',
      fontSize: compact ? '10px' : '11px',
      fontStyle: 'bold',
      color: palette.accentCss,
      letterSpacing: 1.2,
    })
    .setOrigin(0, 0);

  const titleObj = scene.add
    .text(textLeft, 0, config.title, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: compact ? '14px' : '18px',
      fontStyle: 'bold',
      color: palette.titleCss,
      wordWrap: { width: textMaxW },
    })
    .setOrigin(0, 0);

  const detailObj = config.detail
    ? scene.add
        .text(textLeft, 0, config.detail, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: compact ? '11px' : '12px',
          color: '#cbd5e1',
          wordWrap: { width: textMaxW },
        })
        .setOrigin(0, 0)
    : null;

  // Measure wrapped text height so multi-line errors never overflow the card frame.
  const gap1 = compact ? 3 : 5;
  const gap2 = compact ? 4 : 6;
  const padY = compact ? 12 : 18;
  const contentH =
    tagObj.height + gap1 + titleObj.height + (detailObj ? gap2 + detailObj.height : 0);
  const cardH = Math.max(baseCardH, Math.ceil(contentH + padY * 2));

  const topY = -contentH / 2;
  tagObj.setY(topY);
  titleObj.setY(topY + tagObj.height + gap1);
  if (detailObj) {
    detailObj.setY(topY + tagObj.height + gap1 + titleObj.height + gap2);
  }

  // Outer glow + card body + top accent strip.
  const outerGlow = scene.add
    .rectangle(0, 0, cardW + 8, cardH + 8, palette.glowHex, 0.22)
    .setStrokeStyle(2.5, palette.glowHex, 0.52);

  const cardBg = scene.add
    .rectangle(0, 0, cardW, cardH, palette.bgHex, 0.97)
    .setStrokeStyle(2, palette.borderHex, 0.98);

  const accentBar = scene.add.rectangle(0, -cardH / 2 + 2.5, cardW - 4, 5, palette.borderHex, 0.96);

  if (dismissOnClick) {
    cardBg.setInteractive({ useHandCursor: true });
    cardBg.on('pointerdown', () => dismiss(false));
  }

  const iconCircle = scene.add
    .circle(iconX, 0, iconRadius, palette.badgeBgHex, 1)
    .setStrokeStyle(2, palette.borderHex, 0.95);
  const iconText = scene.add
    .text(iconX, 0, palette.icon, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: compact ? '15px' : '21px',
      fontStyle: 'bold',
      color: palette.accentCss,
    })
    .setOrigin(0.5);

  const items: Phaser.GameObjects.GameObject[] = [
    outerGlow,
    cardBg,
    accentBar,
    iconCircle,
    iconText,
    tagObj,
    titleObj,
  ];

  if (detailObj) {
    items.push(detailObj);
  }

  if (dismissOnClick && !compact) {
    const dismissHint = scene.add
      .text(cardW / 2 - 12, -cardH / 2 + 15, '✕', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5);
    items.push(dismissHint);
  }

  root.add(items);

  // CC fix: shake() calls killTweensOf(root), which cancelled this pop-in and
  // left error / coin popups invisible (alpha 0). Shake only after it finishes.
  popUp(scene, root, {
    durationMs: compact ? 160 : 210,
    fromScale: compact ? 0.82 : 0.72,
    toScale: 1,
    liftY: compact ? 8 : 12,
    onComplete: () => {
      if (palette.shake && !dismissed && root.active) {
        shake(scene, root, {
          intensity: compact ? 4 : 6,
          durationMs: compact ? 180 : 220,
          originX: cx,
        });
      }
    },
  });

  if (holdMs > 0) {
    timer = scene.time.delayedCall(holdMs, () => dismiss(false));
  }

  return handle;
};

/** Standard crimson error popup card for any failed action, lock, or validation block. */
export const showErrorPopupCard = (
  scene: Phaser.Scene,
  title: string,
  detail?: string,
  options: PopupCardOptions & { readonly tag?: string } = {},
): PopupCardHandle =>
  showPopupCard(scene, {
    ...options,
    tone: 'error',
    tag: options.tag ?? 'ACTION FAILED',
    title,
    detail,
  });

/** Dedicated gold/amber popup card when the player doesn't have enough coins. */
export const showNotEnoughCoinsPopup = (
  scene: Phaser.Scene,
  itemName: string,
  neededCoins: number,
  currentCoins?: number,
  options: PopupCardOptions = {},
): PopupCardHandle => {
  const shortBy =
    currentCoins !== undefined ? Math.max(0, neededCoins - currentCoins) : undefined;
  const detail =
    shortBy !== undefined && shortBy > 0
      ? `${itemName} costs ${neededCoins} coins (need ${shortBy} more). Win battles to earn coins.`
      : `${itemName} costs ${neededCoins} coins. Win battles to earn more coins.`;

  return showPopupCard(scene, {
    ...options,
    tone: 'coins',
    tag: 'NOT ENOUGH COINS',
    title: `Need ${neededCoins} Coins`,
    detail,
  });
};

/** Dedicated warning popup card when Monster Store / Lab beast storage is full. */
export const showStorageFullPopup = (
  scene: Phaser.Scene,
  currentCount: number,
  maxCapacity: number,
  options: PopupCardOptions = {},
): PopupCardHandle =>
  showPopupCard(scene, {
    ...options,
    tone: 'warning',
    tag: `STORAGE FULL • ${currentCount} / ${maxCapacity} BEASTS`,
    title: 'Upgrade Fort Storage First',
    detail: 'Upgrade your fort in the Store or fuse / sell beasts to free space.',
  });

/** Crisp emerald confirmation popup card for upgrades and successful actions. */
export const showSuccessPopupCard = (
  scene: Phaser.Scene,
  tag: string,
  title: string,
  detail?: string,
  options: PopupCardOptions = {},
): PopupCardHandle =>
  showPopupCard(scene, {
    ...options,
    tone: 'success',
    tag,
    title,
    detail,
  });
