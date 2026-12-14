import Phaser from 'phaser';
import { stageLabel } from '@core/waves/worlds.ts';
import { popUp } from '@rendering/motion/index.ts';
import { nextStage, totalOwnedBeasts, type PlayerProfile } from '@ui/profile/profile.ts';
import {
  resolveSaveConflict,
  signOutGoogle,
  syncNow,
  type CloudSyncState,
  type SaveConflict,
} from './cloudSync.ts';

const FONT = 'system-ui, "Segoe UI", sans-serif';

const formatTime = (iso: string | null): string => {
  if (!iso) return 'Just now';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recently';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recently';
  }
};

const profileSummaryLines = (p: PlayerProfile): readonly string[] => {
  const hybrids = Object.values(p.hybrids).filter((t) => t > 0).length;
  const totalBeasts = totalOwnedBeasts(p);
  return [
    `Stage:  ${stageLabel(nextStage(p))}  (${p.stagesCleared} cleared)`,
    `Coins:  ${p.coins}`,
    `Fort:   Lv ${p.fortLevel}  ·  Gen Lv ${p.generatorLevel}`,
    `Army:   ${totalBeasts} stored  ·  ${hybrids} hybrid${hybrids === 1 ? '' : 's'}`,
  ];
};

const makeButton = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fill: number,
  hover: number,
  onClick: () => void,
): { readonly bg: Phaser.GameObjects.Rectangle; readonly txt: Phaser.GameObjects.Text } => {
  const bg = scene.add
    .rectangle(x, y, w, h, fill)
    .setStrokeStyle(1, 0x64748b)
    .setInteractive({ useHandCursor: true });
  const txt = scene.add
    .text(x, y, label, { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffffff' })
    .setOrigin(0.5);
  bg.on('pointerover', () => bg.setFillStyle(hover));
  bg.on('pointerout', () => bg.setFillStyle(fill));
  bg.on('pointerdown', onClick);
  return { bg, txt };
};

/** Opens the Cloud Save / Google Account modal (or setup notice if env vars are missing). */
export const showCloudAccountModal = (
  scene: Phaser.Scene,
  state: CloudSyncState,
  onClose: () => void,
  onActionToast?: (message: string) => void,
): void => {
  const { width, height } = scene.scale;
  const root = scene.add.container(0, 0).setDepth(430);
  const backdrop = scene.add.rectangle(width / 2, height / 2, width, height, 0x04070e, 0.76).setInteractive();
  const modal = scene.add.container(width / 2, height / 2);

  const w = 520;
  const h = state.configured ? 310 : 280;
  const panel = scene.add.rectangle(0, 0, w, h, 0x0b1220, 0.98).setStrokeStyle(2, 0x38bdf8, 0.9);
  const strip = scene.add.rectangle(0, -h / 2 + 3, w - 4, 6, 0x38bdf8, 0.95);
  const title = scene.add
    .text(-w / 2 + 24, -h / 2 + 32, 'GOOGLE CLOUD SAVE', {
      fontFamily: FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#fcd34d',
    })
    .setOrigin(0, 0.5);

  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    scene.input.keyboard?.off('keydown-ESC', close);
    if (root.active) root.destroy(true);
    onClose();
  };
  scene.input.keyboard?.on('keydown-ESC', close);
  backdrop.on('pointerdown', close);

  const children: Phaser.GameObjects.GameObject[] = [panel, strip, title];

  if (!state.configured) {
    const info = scene.add.text(
      -w / 2 + 24,
      -h / 2 + 68,
      // Players only need to know their progress is safe; setup steps are for developers.
      import.meta.env.DEV
        ? 'Google Cloud Save is ready in code, but Supabase keys are not set yet.\n\n' +
          'To enable cross-device sync:\n' +
          '1. Run docs/agy/supabase-cloud-save.sql in your Supabase project.\n' +
          '2. Enable Google Auth in Supabase and set VITE_SUPABASE_URL &\n' +
          '   VITE_SUPABASE_ANON_KEY in .env.local / Vercel (see .env.example).'
        : 'Cloud Save is not available right now.\n\n' +
          'Your progress is saved on this device and is safe.\n' +
          'Google sign-in will appear here once cloud saves are switched on.',
      {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#cbd5e1',
        lineSpacing: 6,
        wordWrap: { width: w - 48 },
      },
    );
    const closeBtn = makeButton(scene, 0, h / 2 - 36, 130, 36, 'GOT IT', 0x1e293b, 0x334155, close);
    children.push(info, closeBtn.bg, closeBtn.txt);
  } else if (state.account) {
    const statusLabel =
      state.status === 'synced'
        ? '●  Synced across devices'
        : state.status === 'syncing'
          ? '●  Syncing...'
          : state.status === 'conflict'
            ? '!  Save conflict needs your choice'
            : state.status === 'error'
              ? `!  Sync error: ${state.error ?? 'Unknown error'}`
              : 'Signed in';
    const statusColor =
      state.status === 'synced'
        ? '#4ade80'
        : state.status === 'syncing'
          ? '#38bdf8'
          : state.status === 'error'
            ? '#f87171'
            : '#fcd34d';

    const nameText = scene.add.text(-w / 2 + 24, -h / 2 + 72, state.account.name, {
      fontFamily: FONT,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#f8fafc',
    });
    const emailText = scene.add.text(-w / 2 + 24, -h / 2 + 98, state.account.email || 'Google Account', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#94a3b8',
    });
    const statusText = scene.add.text(-w / 2 + 24, -h / 2 + 138, statusLabel, {
      fontFamily: FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: statusColor,
      wordWrap: { width: w - 48 },
    });
    const timeText = scene.add.text(
      -w / 2 + 24,
      -h / 2 + 166,
      `Last synced: ${formatTime(state.lastSyncedAt)}`,
      { fontFamily: FONT, fontSize: '13px', color: '#8aa0b8' },
    );
    const hintText = scene.add.text(
      -w / 2 + 24,
      -h / 2 + 196,
      'Progress saves automatically after battles, Store purchases, and Lab fusions.',
      { fontFamily: FONT, fontSize: '12px', color: '#64748b', wordWrap: { width: w - 48 } },
    );

    const syncBtn = makeButton(scene, -142, h / 2 - 40, 134, 36, 'SYNC NOW', 0x0369a1, 0x0284c7, () => {
      close();
      void syncNow();
      onActionToast?.('Checking Google Cloud save...');
    });
    const signOutBtn = makeButton(scene, 0, h / 2 - 40, 126, 36, 'SIGN OUT', 0x7f1d1d, 0x991b1b, () => {
      close();
      void signOutGoogle();
      onActionToast?.('Signed out. Local progress kept on this device.');
    });
    const closeBtn = makeButton(scene, 142, h / 2 - 40, 126, 36, 'CLOSE', 0x1e293b, 0x334155, close);

    children.push(
      nameText,
      emailText,
      statusText,
      timeText,
      hintText,
      syncBtn.bg,
      syncBtn.txt,
      signOutBtn.bg,
      signOutBtn.txt,
      closeBtn.bg,
      closeBtn.txt,
    );
  }

  modal.add(children);
  root.add([backdrop, modal]);
  popUp(scene, modal, { durationMs: 180, fromScale: 0.9, toScale: 1, liftY: 8 });
};

/** Side-by-side modal letting the player choose between Local Device save and Google Cloud save. */
export const showSaveConflictModal = (
  scene: Phaser.Scene,
  conflict: SaveConflict,
  onClose: () => void,
): void => {
  const { width, height } = scene.scale;
  const root = scene.add.container(0, 0).setDepth(440);
  const backdrop = scene.add.rectangle(width / 2, height / 2, width, height, 0x04070e, 0.82).setInteractive();
  const modal = scene.add.container(width / 2, height / 2);

  const w = 680;
  const h = 380;
  const panel = scene.add.rectangle(0, 0, w, h, 0x0b1220, 0.99).setStrokeStyle(2, 0xfcd34d, 0.92);
  const strip = scene.add.rectangle(0, -h / 2 + 3, w - 4, 6, 0xfcd34d, 0.95);

  const title = scene.add
    .text(0, -h / 2 + 34, 'CHOOSE WHICH SAVE TO KEEP', {
      fontFamily: FONT,
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#fcd34d',
    })
    .setOrigin(0.5);

  const subtitle = scene.add
    .text(0, -h / 2 + 64, 'This device and your Google account have different progress. Pick one to continue:', {
      fontFamily: FONT,
      fontSize: '13px',
      color: '#cbd5e1',
    })
    .setOrigin(0.5);

  const buildCard = (
    cx: number,
    heading: string,
    sub: string,
    accent: number,
    profile: PlayerProfile,
  ): Phaser.GameObjects.GameObject[] => {
    const cardW = 296;
    const cardH = 190;
    const cy = -8;
    const box = scene.add.rectangle(cx, cy, cardW, cardH, 0x111c2e, 0.96).setStrokeStyle(1.5, accent, 0.9);
    const head = scene.add
      .text(cx - cardW / 2 + 16, cy - cardH / 2 + 22, heading, {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0, 0.5);
    const meta = scene.add
      .text(cx - cardW / 2 + 16, cy - cardH / 2 + 44, sub, {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#94a3b8',
      })
      .setOrigin(0, 0.5);
    const lines = profileSummaryLines(profile).map((line, i) =>
      scene.add.text(cx - cardW / 2 + 16, cy - cardH / 2 + 74 + i * 26, line, {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#e2e8f0',
      }),
    );
    return [box, head, meta, ...lines];
  };

  const localCard = buildCard(-162, 'THIS DEVICE (LOCAL)', 'Saved in this browser', 0xf59e0b, conflict.local);
  const cloudCard = buildCard(
    162,
    'GOOGLE CLOUD SAVE',
    `Updated: ${formatTime(conflict.cloudUpdatedAt)}`,
    0x38bdf8,
    conflict.cloud,
  );

  let busy = false;
  const pick = (choice: 'local' | 'cloud'): void => {
    if (busy) return;
    busy = true;
    localBtn.txt.setText(choice === 'local' ? 'SAVING...' : 'KEEP LOCAL');
    cloudBtn.txt.setText(choice === 'cloud' ? 'LOADING...' : 'KEEP CLOUD');
    void resolveSaveConflict(choice).finally(() => {
      if (root.active) root.destroy(true);
      onClose();
    });
  };

  const localBtn = makeButton(scene, -162, h / 2 - 48, 220, 42, 'KEEP LOCAL SAVE', 0xb45309, 0xd97706, () =>
    pick('local'),
  );
  const cloudBtn = makeButton(scene, 162, h / 2 - 48, 220, 42, 'KEEP CLOUD SAVE', 0x0369a1, 0x0284c7, () =>
    pick('cloud'),
  );

  modal.add([
    panel,
    strip,
    title,
    subtitle,
    ...localCard,
    ...cloudCard,
    localBtn.bg,
    localBtn.txt,
    cloudBtn.bg,
    cloudBtn.txt,
  ]);
  root.add([backdrop, modal]);
  popUp(scene, modal, { durationMs: 180, fromScale: 0.9, toScale: 1, liftY: 8 });
};
