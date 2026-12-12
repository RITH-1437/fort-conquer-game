import Phaser from 'phaser';
import type { CloudSyncState } from './cloudSync.ts';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const GOOGLE_ICON_KEY = '__fc_google_g_icon__';

/** Generates a crisp 2x 4-color Google "G" icon texture once per Phaser TextureManager. */
const ensureGoogleIconTexture = (scene: Phaser.Scene): string => {
  if (scene.textures.exists(GOOGLE_ICON_KEY)) return GOOGLE_ICON_KEY;

  const size = 48;
  const tex = scene.textures.createCanvas(GOOGLE_ICON_KEY, size, size);
  const ctx = tex?.getContext();
  if (tex && ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const r = 17;
    const lw = 7.5;

    ctx.clearRect(0, 0, size, size);
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';

    // Red top arc
    ctx.beginPath();
    ctx.strokeStyle = '#EA4335';
    ctx.arc(cx, cy, r, -Math.PI * 0.82, -Math.PI * 0.22);
    ctx.stroke();

    // Yellow left arc
    ctx.beginPath();
    ctx.strokeStyle = '#FBBC05';
    ctx.arc(cx, cy, r, Math.PI * 0.72, Math.PI * 1.18);
    ctx.stroke();

    // Green bottom arc
    ctx.beginPath();
    ctx.strokeStyle = '#34A853';
    ctx.arc(cx, cy, r, Math.PI * 0.16, Math.PI * 0.74);
    ctx.stroke();

    // Blue right arc
    ctx.beginPath();
    ctx.strokeStyle = '#4285F4';
    ctx.arc(cx, cy, r, -Math.PI * 0.04, Math.PI * 0.2);
    ctx.stroke();

    // Blue horizontal crossbar of the "G"
    ctx.fillStyle = '#4285F4';
    ctx.fillRect(cx - 1, cy - lw / 2, r + lw / 2, lw);

    tex.refresh();
  }
  return GOOGLE_ICON_KEY;
};

interface PillStyle {
  readonly fill: number;
  readonly hoverFill: number;
  readonly border: number;
  readonly hoverBorder: number;
  readonly textColor: string;
  readonly label: string;
  readonly showGoogleIcon: boolean;
  readonly badgeBg: number | null;
  readonly dotColor: number | null;
  readonly pulseDot: boolean;
}

const styleForState = (cloud: CloudSyncState): PillStyle => {
  if (!cloud.configured) {
    return {
      fill: 0x162235,
      hoverFill: 0x1e293b,
      border: 0x334155,
      hoverBorder: 0x64748b,
      textColor: '#94a3b8',
      label: 'Cloud Save · Setup',
      showGoogleIcon: true,
      badgeBg: 0xffffff,
      dotColor: null,
      pulseDot: false,
    };
  }
  if (cloud.status === 'conflict') {
    return {
      fill: 0x78350f,
      hoverFill: 0x92400e,
      border: 0xfcd34d,
      hoverBorder: 0xfef08a,
      textColor: '#fef08a',
      label: 'Choose Cloud Save',
      showGoogleIcon: false,
      badgeBg: null,
      dotColor: 0xfcd34d,
      pulseDot: true,
    };
  }
  if (cloud.status === 'syncing') {
    return {
      fill: 0x0c4a6e,
      hoverFill: 0x075985,
      border: 0x38bdf8,
      hoverBorder: 0x7dd3fc,
      textColor: '#e0f2fe',
      label: 'Syncing cloud...',
      showGoogleIcon: false,
      badgeBg: null,
      dotColor: 0x38bdf8,
      pulseDot: true,
    };
  }
  if (cloud.status === 'error') {
    return {
      fill: 0x7f1d1d,
      hoverFill: 0x991b1b,
      border: 0xf87171,
      hoverBorder: 0xfca5a5,
      textColor: '#fee2e2',
      label: 'Sync Error · Retry',
      showGoogleIcon: false,
      badgeBg: null,
      dotColor: 0xf87171,
      pulseDot: false,
    };
  }
  if (cloud.account) {
    const shortName = cloud.account.name.length > 13 ? `${cloud.account.name.slice(0, 12)}…` : cloud.account.name;
    return {
      fill: 0x064e3b,
      hoverFill: 0x065f46,
      border: 0x34d399,
      hoverBorder: 0x6ee7b7,
      textColor: '#ecfdf5',
      label: `${shortName} · Synced`,
      showGoogleIcon: false,
      badgeBg: null,
      dotColor: 0x4ade80,
      pulseDot: false,
    };
  }
  // Signed-out: crisp official-style Google Sign-In pill.
  return {
    fill: 0xffffff,
    hoverFill: 0xf1f5f9,
    border: 0xdadce0,
    hoverBorder: 0x4285f4,
    textColor: '#1f2937',
    label: 'Sign in with Google',
    showGoogleIcon: true,
    badgeBg: null,
    dotColor: null,
    pulseDot: false,
  };
};

export interface GoogleSignInButtonHandle {
  readonly container: Phaser.GameObjects.Container;
  update(cloud: CloudSyncState): void;
}

/**
 * Polished rounded Google Sign-In / Cloud Account button for the HomeScene top bar.
 * Displays the 4-color Google "G" mark when signed out and live sync status when signed in.
 */
export const createGoogleSignInButton = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  onClick: () => void,
): GoogleSignInButtonHandle => {
  const iconKey = ensureGoogleIconTexture(scene);
  const radius = Math.floor(h / 2);

  const container = scene.add.container(x, y);
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x000000, 0.32);
  shadow.fillRoundedRect(-w / 2, -h / 2 + 2, w, h, radius);

  const bg = scene.add.graphics();
  const badgeCircle = scene.add.circle(-w / 2 + 20, 0, 11, 0xffffff, 1).setVisible(false);
  const googleIcon = scene.add.image(-w / 2 + 20, 0, iconKey).setDisplaySize(18, 18);
  const statusDot = scene.add.circle(-w / 2 + 18, 0, 4.5, 0x4ade80, 1).setVisible(false);
  const labelText = scene.add
    .text(10, 0, 'Sign in with Google', {
      fontFamily: FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#1f2937',
    })
    .setOrigin(0.5);

  container.add([shadow, bg, badgeCircle, googleIcon, statusDot, labelText]);

  let currentStyle: PillStyle = styleForState({
    configured: true,
    status: 'signed-out',
    account: null,
    lastSyncedAt: null,
    conflict: null,
    error: null,
  });
  let hovered = false;
  let pulseTween: Phaser.Tweens.Tween | null = null;

  const redrawBg = (): void => {
    bg.clear();
    bg.fillStyle(hovered ? currentStyle.hoverFill : currentStyle.fill, 0.98);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
    bg.lineStyle(hovered ? 1.8 : 1.2, hovered ? currentStyle.hoverBorder : currentStyle.border, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
  };

  const update = (cloud: CloudSyncState): void => {
    if (!container.active) return;
    currentStyle = styleForState(cloud);
    redrawBg();

    googleIcon.setVisible(currentStyle.showGoogleIcon);
    if (currentStyle.badgeBg !== null && currentStyle.showGoogleIcon) {
      badgeCircle.setFillStyle(currentStyle.badgeBg, 1).setVisible(true);
    } else {
      badgeCircle.setVisible(false);
    }

    if (pulseTween) {
      pulseTween.stop();
      pulseTween = null;
    }
    statusDot.setAlpha(1).setScale(1);

    if (currentStyle.dotColor !== null) {
      statusDot.setFillStyle(currentStyle.dotColor, 1).setVisible(true);
      if (currentStyle.pulseDot) {
        pulseTween = scene.tweens.add({
          targets: statusDot,
          alpha: 0.35,
          scale: 1.35,
          duration: 620,
          yoyo: true,
          repeat: -1,
        });
      }
    } else {
      statusDot.setVisible(false);
    }

    labelText.setText(currentStyle.label).setColor(currentStyle.textColor);
    labelText.setX(currentStyle.showGoogleIcon ? 12 : 8);
  };

  const hitArea = new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h);
  container.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);
  if (container.input) container.input.cursor = 'pointer';

  container.on('pointerover', () => {
    hovered = true;
    redrawBg();
    scene.tweens.add({ targets: container, scale: 1.03, duration: 90, ease: 'Quad.Out' });
  });
  container.on('pointerout', () => {
    hovered = false;
    redrawBg();
    scene.tweens.add({ targets: container, scale: 1, duration: 90, ease: 'Quad.Out' });
  });
  container.on('pointerdown', () => {
    scene.tweens.add({ targets: container, scale: 0.97, duration: 60, yoyo: true });
    onClick();
  });

  redrawBg();
  return { container, update };
};
