import Phaser from 'phaser';
import { LANE_COUNT, isBossStage } from '@core/types.ts';
import { DEFAULT_BATTLE_CONFIG } from '@core/battle/config.ts';
import { BASE_MONSTERS } from '@data/monsters/base.ts';
import { MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { enemyPoolForStage } from '@data/monsters/unlocks.ts';
import { HYBRID_MONSTERS } from '@data/fusion/hybrids.ts';
import { MAX_STAGE, WORLDS, stageLabel, worldOf } from '@core/waves/worlds.ts';
import { ensureFortTexture, preloadMonsterSprites } from '@rendering/entities/index.ts';
import { drawWorldBackground, preloadWorldBackgrounds } from '@rendering/scenes/worldBackground.ts';
import type { BattleSceneData, BattleScene } from '@rendering/scenes/BattleScene.ts';
import { popUp } from '@rendering/motion/index.ts';
import { showChangelogCard } from '@rendering/vfx/index.ts';
import { addPortrait } from '@ui/common/portrait.ts';
import {
  getCloudState,
  initCloudSync,
  showCloudAccountModal,
  showSaveConflictModal,
  signInWithGoogle,
  subscribeCloudState,
  subscribeProfileApplied,
  type CloudSyncState,
} from '@ui/cloud/index.ts';
import {
  battleDeck,
  coinReward,
  fortHpOf,
  storageCapacity,
  loadProfile,
  nextStage,
  ownedCount,
  recordBattle,
  resetProfile,
  saveProfile,
  tieredCatalog,
  type PlayerProfile,
} from '@ui/profile/profile.ts';

/**
 * Home / Splash screen: clean, uncluttered landing screen focused on
 * jumping straight into Battle, Monster Lab, or Store.
 * Detailed instructions and version history live in clean pop-up modals
 * (? GUIDE and UPDATES) rather than crowding the splash page.
 */

const C = {
  bg: 0x0b1018,
  lane: 0x141d2a,
  laneAlt: 0x18233a,
  laneLine: 0x24344a,
  panel: 0x0e1622,
  gold: 0xfcd34d,
  text: '#e8eef5',
  muted: '#8aa0b8',
  accent: '#7dd3fc',
} as const;

const FONT = 'system-ui, "Segoe UI", sans-serif';
const COUNTDOWN_STEP_MS = 700;

const enemyFortHpForLevel = (level: number): number =>
  Math.round(2000 * Math.pow(1.5, Math.max(0, level - 1)));

interface Drifter {
  readonly shape: Phaser.GameObjects.Image | Phaser.GameObjects.Shape;
  readonly speed: number;
  readonly direction: 1 | -1;
}

/** Data the battle hands back when the player returns to the home page. */
export interface HomeSceneData {
  readonly toast?: string;
}

export class HomeScene extends Phaser.Scene {
  /** Removes the battle-result watcher started by startBattle (see there). */
  private static detachWatcher: (() => void) | null = null;
  private profile!: PlayerProfile;
  private drifters: Drifter[] = [];
  private starting = false;
  private modalOpen = false;
  private resetArmed = false;
  private cloudBg: Phaser.GameObjects.Rectangle | null = null;
  private cloudText: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('home');
  }

  preload(): void {
    preloadMonsterSprites(this);
    preloadWorldBackgrounds(this);
  }

  create(data?: HomeSceneData): void {
    HomeScene.detachWatcher?.();
    initCloudSync();
    this.profile = loadProfile();
    this.starting = false;
    this.modalOpen = false;
    this.resetArmed = false;
    this.drifters = [];
    this.cloudBg = null;
    this.cloudText = null;
    this.cameras.main.fadeIn(320, 11, 16, 24);

    this.drawBackdrop();
    this.spawnDrifters();
    this.drawFlankingForts();
    this.drawTopBar();
    this.drawHero();
    this.drawActions();
    this.drawFooter();
    if (data?.toast) this.showToast(data.toast);

    const applyCloudUi = (cloud: CloudSyncState): void => {
      this.refreshCloudPill(cloud);
      if (cloud.conflict && !this.modalOpen && !this.starting) {
        this.openConflictModal(cloud);
      }
    };
    const unsubCloud = subscribeCloudState(applyCloudUi);
    const unsubApplied = subscribeProfileApplied((source) => {
      if (this.starting) return;
      const toast =
        source === 'cloud'
          ? 'Google Cloud save loaded!'
          : 'Local progress saved to Google Cloud!';
      this.scene.restart({ toast } satisfies HomeSceneData);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubCloud();
      unsubApplied();
    });
    applyCloudUi(getCloudState());

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', () => {
      if (!this.modalOpen) this.beginStart();
    });
    keyboard?.on('keydown-L', () => {
      if (!this.modalOpen) this.openLab();
    });
    keyboard?.on('keydown-S', () => {
      if (!this.modalOpen) this.openStore();
    });
  }

  update(_time: number, delta: number): void {
    const { width } = this.scale;
    for (const d of this.drifters) {
      d.shape.x += d.direction * d.speed * delta;
      if (d.direction === 1 && d.shape.x > width + 40) d.shape.x = -40;
      if (d.direction === -1 && d.shape.x < -40) d.shape.x = width + 40;
    }
  }

  // ---------------------------------------------------------------------------
  // Atmospheric Background
  // ---------------------------------------------------------------------------

  private laneY(lane: number): number {
    const laneHeight = this.scale.height / LANE_COUNT;
    return laneHeight * lane + laneHeight / 2;
  }

  private drawBackdrop(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);

    const currentWorld = worldOf(nextStage(this.profile));
    const worldBg = drawWorldBackground(this, currentWorld, 0, 0, width, height);
    if (worldBg) {
      worldBg.setAlpha(0.28);
    } else {
      const laneHeight = height / LANE_COUNT;
      for (let lane = 0; lane < LANE_COUNT; lane++) {
        this.add
          .rectangle(width / 2, this.laneY(lane), width, laneHeight - 6, lane % 2 === 0 ? C.lane : C.laneAlt)
          .setAlpha(0.45);
      }
    }

    // Soft vignette overlay keeping the hero typography and buttons crisp.
    this.add.rectangle(width / 2, height / 2, width, height, 0x050911, 0.56);
  }

  private spawnDrifters(): void {
    const { width } = this.scale;
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      const y = this.laneY(lane);
      for (let i = 0; i < 2; i++) {
        const player = (lane + i) % 2 === 0;
        const fly = (lane + i) % 3 === 0;
        const x = ((i + 0.7) / 2.2) * width + lane * 48;
        const pool = BASE_MONSTERS.filter((m) => (m.movement === 'fly') === fly);
        const m = pool[(lane + i * 3) % pool.length]!;
        const shape = addPortrait(this, x, fly ? y - 14 : y + 4, m.id, m, 82, fly ? 36 : 34).setAlpha(0.22);
        if (!player && shape instanceof Phaser.GameObjects.Image) shape.setFlipX(true);
        this.drifters.push({ shape, speed: fly ? 0.042 : 0.026, direction: player ? 1 : -1 });
      }
    }
  }

  private drawFlankingForts(): void {
    const { width, height } = this.scale;
    const world = worldOf(nextStage(this.profile));
    const playerKey = ensureFortTexture(this, 'player', this.profile.fortLevel);
    const enemyKey = ensureFortTexture(this, 'enemy', world.index);

    if (playerKey) {
      const pImg = this.add.image(134, height / 2 + 26, playerKey).setAlpha(0.75);
      pImg.setScale(Math.min(180 / Math.max(1, pImg.width), 200 / Math.max(1, pImg.height)));
    }
    if (enemyKey) {
      const eImg = this.add.image(width - 134, height / 2 + 26, enemyKey).setAlpha(0.75).setFlipX(true);
      eImg.setScale(Math.min(180 / Math.max(1, eImg.width), 200 / Math.max(1, eImg.height)));
    }
  }

  // ---------------------------------------------------------------------------
  // Clean Foreground UI
  // ---------------------------------------------------------------------------

  private drawTopBar(): void {
    const { width } = this.scale;
    const stage = nextStage(this.profile);

    // Compact left status chip.
    this.add.rectangle(196, 36, 332, 36, C.panel, 0.88).setStrokeStyle(1, C.laneLine);
    this.add
      .text(196, 36, `Stage ${stageLabel(stage)}  ·  ${this.profile.coins} coins  ·  Fort Lv ${this.profile.fortLevel}`, {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
      .setOrigin(0.5);

    // Compact right utility pills: Google Cloud Save, ? GUIDE & UPDATES.
    this.drawCloudPill(width - 376, 36, 188, 34);
    this.pillButton(width - 210, 36, 118, 34, '? GUIDE', 0x162235, () => this.openGuide());
    this.pillButton(width - 82, 36, 114, 34, 'UPDATES', 0x0c4a6e, () => this.openChangelog());
  }

  private drawCloudPill(x: number, y: number, w: number, h: number): void {
    const bg = this.add
      .rectangle(x, y, w, h, 0x162235, 0.92)
      .setStrokeStyle(1, 0x3b4d68)
      .setInteractive({ useHandCursor: true });
    const txt = this.add
      .text(x, y, 'G  GOOGLE SIGN IN', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#e2e8f0' })
      .setOrigin(0.5);
    bg.on('pointerover', () => bg.setAlpha(1).setStrokeStyle(1, C.gold));
    bg.on('pointerout', () => {
      bg.setAlpha(0.92);
      this.refreshCloudPill(getCloudState());
    });
    bg.on('pointerdown', () => this.handleCloudButtonClick());
    this.cloudBg = bg;
    this.cloudText = txt;
  }

  private refreshCloudPill(cloud: CloudSyncState): void {
    if (!this.cloudBg?.active || !this.cloudText?.active) return;

    if (!cloud.configured) {
      this.cloudBg.setFillStyle(0x162235, 0.78).setStrokeStyle(1, 0x334155);
      this.cloudText.setText('CLOUD SAVE · SETUP').setColor('#94a3b8');
      return;
    }
    if (cloud.status === 'conflict') {
      this.cloudBg.setFillStyle(0x78350f, 0.95).setStrokeStyle(1.5, C.gold);
      this.cloudText.setText('!  CHOOSE SAVE').setColor('#fef08a');
      return;
    }
    if (cloud.status === 'syncing') {
      this.cloudBg.setFillStyle(0x0c4a6e, 0.92).setStrokeStyle(1, 0x38bdf8);
      this.cloudText.setText('●  SYNCING...').setColor('#bae6fd');
      return;
    }
    if (cloud.status === 'error') {
      this.cloudBg.setFillStyle(0x7f1d1d, 0.92).setStrokeStyle(1, 0xf87171);
      this.cloudText.setText('!  SYNC ERROR').setColor('#fecaca');
      return;
    }
    if (cloud.account) {
      const shortName = cloud.account.name.length > 14 ? `${cloud.account.name.slice(0, 13)}…` : cloud.account.name;
      this.cloudBg.setFillStyle(0x064e3b, 0.92).setStrokeStyle(1, 0x34d399);
      this.cloudText.setText(`●  ${shortName}`).setColor('#d1fae5');
      return;
    }
    this.cloudBg.setFillStyle(0x1d4ed8, 0.92).setStrokeStyle(1, 0x60a5fa);
    this.cloudText.setText('G  GOOGLE SIGN IN').setColor('#ffffff');
  }

  private handleCloudButtonClick(): void {
    if (this.starting || this.modalOpen) return;
    const cloud = getCloudState();
    if (cloud.conflict) {
      this.openConflictModal(cloud);
      return;
    }
    if (!cloud.configured || cloud.account) {
      this.openCloudAccountModal(cloud);
      return;
    }
    void signInWithGoogle();
  }

  private openCloudAccountModal(cloud: CloudSyncState): void {
    if (this.starting || this.modalOpen) return;
    this.modalOpen = true;
    showCloudAccountModal(
      this,
      cloud,
      () => {
        this.modalOpen = false;
      },
      (msg) => this.showToast(msg),
    );
  }

  private openConflictModal(cloud: CloudSyncState): void {
    if (this.starting || this.modalOpen || !cloud.conflict) return;
    this.modalOpen = true;
    showSaveConflictModal(this, cloud.conflict, () => {
      this.modalOpen = false;
    });
  }

  private pillButton(x: number, y: number, w: number, h: number, label: string, fill: number, onClick: () => void): void {
    const bg = this.add.rectangle(x, y, w, h, fill, 0.92).setStrokeStyle(1, 0x3b4d68).setInteractive({ useHandCursor: true });
    this.add
      .text(x, y, label, { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#e2e8f0' })
      .setOrigin(0.5);
    bg.on('pointerover', () => bg.setAlpha(1).setStrokeStyle(1, C.gold));
    bg.on('pointerout', () => bg.setAlpha(0.92).setStrokeStyle(1, 0x3b4d68));
    bg.on('pointerdown', onClick);
  }

  private drawHero(): void {
    const { width } = this.scale;
    const title = this.add
      .text(width / 2, 182, 'FORT CONQUER', {
        fontFamily: FONT,
        fontSize: '82px',
        fontStyle: 'bold',
        color: C.text,
        stroke: '#070b12',
        strokeThickness: 9,
      })
      .setOrigin(0.5)
      .setShadow(0, 8, '#000000', 16, true, true);

    this.add
      .text(width / 2, 246, 'Defend five lanes. Forge beasts. Break the enemy fort.', {
        fontFamily: FONT,
        fontSize: '19px',
        color: C.accent,
      })
      .setOrigin(0.5);

    title.setScale(0.9).setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 550, ease: 'Back.Out' });
  }

  private actionButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    sub: string,
    fill: number,
    hover: number,
    pulse: boolean,
    onClick: () => void,
  ): void {
    const button = this.add.container(x, y);
    const glow = this.add.rectangle(0, 0, w + 12, h + 12).setStrokeStyle(3.5, C.gold, pulse ? 0.65 : 0);
    const bg = this.add.rectangle(0, 0, w, h, fill).setStrokeStyle(pulse ? 3 : 2, pulse ? C.gold : 0x475569, 1);
    const title = this.add
      .text(0, -10, label, {
        fontFamily: FONT,
        fontSize: pulse ? '30px' : '22px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    const subtitle = this.add
      .text(0, pulse ? 22 : 16, sub, {
        fontFamily: FONT,
        fontSize: pulse ? '14px' : '13px',
        color: '#dbeafe',
      })
      .setOrigin(0.5);
    button.add([glow, bg, title, subtitle]);

    if (pulse) {
      this.tweens.add({ targets: glow, scaleX: 1.05, scaleY: 1.14, alpha: 0, duration: 1150, repeat: -1 });
    }
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setFillStyle(hover);
      this.tweens.add({ targets: button, scale: 1.035, duration: 110 });
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(fill);
      this.tweens.add({ targets: button, scale: 1, duration: 110 });
    });
    bg.on('pointerdown', onClick);
  }

  private drawActions(): void {
    const { width } = this.scale;
    const stage = nextStage(this.profile);
    const bossTag = isBossStage(stage) ? ' · BOSS' : '';
    const hybrids = Object.values(this.profile.hybrids).filter((t) => t > 0).length;
    const hasStagesScene = Boolean(this.scene.get('stages'));

    // Primary Hero CTA.
    this.actionButton(
      width / 2,
      354,
      380,
      90,
      '▶  START BATTLE',
      `Stage ${stageLabel(stage)} · ${worldOf(stage).name}${bossTag}`,
      0x1d4ed8,
      0x2563eb,
      true,
      () => this.beginStart(),
    );

    // Secondary navigation row.
    const rowY = 472;
    if (hasStagesScene) {
      this.actionButton(width / 2 - 270, rowY, 240, 66, 'STAGES', `${Math.min(this.profile.stagesCleared, MAX_STAGE)}/${MAX_STAGE} cleared`, 0x0f766e, 0x0d9488, false, () =>
        this.scene.start('stages'),
      );
      this.actionButton(width / 2, rowY, 240, 66, 'MONSTER LAB', `${hybrids}/${HYBRID_MONSTERS.length} hybrids · L`, 0x6d28d9, 0x7c3aed, false, () =>
        this.openLab(),
      );
      this.actionButton(width / 2 + 270, rowY, 240, 66, 'STORE', `${this.profile.coins} coins · S`, 0xb45309, 0xd97706, false, () =>
        this.openStore(),
      );
    } else {
      this.actionButton(width / 2 - 146, rowY, 264, 68, 'MONSTER LAB', `Fuse & upgrade (${hybrids}/${HYBRID_MONSTERS.length}) · L`, 0x6d28d9, 0x7c3aed, false, () =>
        this.openLab(),
      );
      this.actionButton(width / 2 + 146, rowY, 264, 68, 'STORE', `${this.profile.coins} coins · S`, 0xb45309, 0xd97706, false, () =>
        this.openStore(),
      );
    }
  }

  private drawFooter(): void {
    const { width, height } = this.scale;
    const next = nextStage(this.profile);
    const current = worldOf(next);
    const owned = BASE_MONSTERS.reduce((n, m) => n + ownedCount(this.profile, m.id), 0);

    // Single unobtrusive footer bar replacing three stacked info boxes.
    this.add.rectangle(width / 2, height - 30, width, 60, 0x070b12, 0.72).setStrokeStyle(1, 0x1a2638);
    this.add
      .text(
        34,
        height - 30,
        `World ${current.index}/${WORLDS.length} ${current.name}  ·  Cleared ${Math.min(this.profile.stagesCleared, MAX_STAGE)}/${MAX_STAGE}  ·  Storage ${owned}/${storageCapacity(this.profile)}`,
        { fontFamily: FONT, fontSize: '13px', color: C.muted },
      )
      .setOrigin(0, 0.5);

    const link = this.add
      .text(width - 34, height - 30, 'Reset progress', { fontFamily: FONT, fontSize: '13px', color: '#64748b' })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    link.on('pointerdown', () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        link.setText('Click again to erase progress').setColor('#fca5a5');
        this.time.delayedCall(3000, () => {
          this.resetArmed = false;
          if (link.active) link.setText('Reset progress').setColor('#64748b');
        });
        return;
      }
      resetProfile();
      this.scene.restart({ toast: 'Progress reset. Fresh start!' });
    });
  }

  // ---------------------------------------------------------------------------
  // Modals (? GUIDE & UPDATES)
  // ---------------------------------------------------------------------------

  private openChangelog(): void {
    if (this.starting || this.modalOpen) return;
    this.modalOpen = true;
    showChangelogCard(this, () => {
      this.modalOpen = false;
    });
  }

  private openGuide(): void {
    if (this.starting || this.modalOpen) return;
    this.modalOpen = true;
    const { width, height } = this.scale;
    const root = this.add.container(0, 0).setDepth(420);
    const backdrop = this.add.rectangle(width / 2, height / 2, width, height, 0x04070e, 0.74).setInteractive();
    const modal = this.add.container(width / 2, height / 2);

    const w = 620;
    const h = 360;
    const panel = this.add.rectangle(0, 0, w, h, 0x0b1220, 0.98).setStrokeStyle(2, 0x38bdf8, 0.9);
    const strip = this.add.rectangle(0, -h / 2 + 3, w - 4, 6, 0x38bdf8, 0.95);
    const title = this.add
      .text(-w / 2 + 24, -h / 2 + 32, 'HOW TO PLAY', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#fcd34d' })
      .setOrigin(0, 0.5);

    const tips = [
      'Battle points charge every second — spend them to summon beasts.',
      'Select a lane (1–5 or click), then pick or drag a card (Q W E R T Y).',
      'Walkers clash on the ground; fliers soar over ground blockers.',
      'Press [U] during battle to upgrade your Point Generator.',
      'Monster Lab: fuse 3 beasts of the same type into a hybrid, then ★ upgrade.',
      '10 worlds × 10 stages (100 total). Stage 1 and every 5th stage feature a boss.',
    ];

    const tipObjs = tips.map((line, i) =>
      this.add.text(-w / 2 + 26, -h / 2 + 74 + i * 38, `•  ${line}`, {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#e2e8f0',
        wordWrap: { width: w - 52 },
      }),
    );

    const closeBg = this.add.rectangle(0, h / 2 - 34, 130, 34, 0x1e293b).setStrokeStyle(1, 0x475569).setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(0, h / 2 - 34, 'GOT IT', { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);

    let closed = false;
    const close = (): void => {
      if (closed) return;
      closed = true;
      this.input.keyboard?.off('keydown-ESC', close);
      this.modalOpen = false;
      if (root.active) root.destroy(true);
    };
    this.input.keyboard?.on('keydown-ESC', close);
    backdrop.on('pointerdown', close);
    closeBg.on('pointerover', () => closeBg.setFillStyle(0x334155));
    closeBg.on('pointerout', () => closeBg.setFillStyle(0x1e293b));
    closeBg.on('pointerdown', close);

    modal.add([panel, strip, title, ...tipObjs, closeBg, closeTxt]);
    root.add([backdrop, modal]);
    popUp(this, modal, { durationMs: 180, fromScale: 0.9, toScale: 1, liftY: 8 });
  }

  private showToast(message: string): void {
    const { width } = this.scale;
    const toast = this.add
      .text(width / 2, 94, message, {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#0b1018',
        backgroundColor: '#fcd34d',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.tweens.add({ targets: toast, alpha: 0, delay: 3200, duration: 500, onComplete: () => toast.destroy() });
  }

  // ---------------------------------------------------------------------------
  // Navigation & Battle Launch
  // ---------------------------------------------------------------------------

  private openLab(): void {
    if (this.starting || this.modalOpen) return;
    this.scene.start('lab');
  }

  private openStore(): void {
    if (this.starting || this.modalOpen) return;
    this.scene.start('store');
  }

  /** Covers the menu cleanly with a focused stage-ready screen, then launches BattleScene. */
  private beginStart(): void {
    if (this.starting || this.modalOpen) return;
    this.starting = true;

    const { width, height } = this.scale;
    const stage = nextStage(this.profile);
    const world = worldOf(stage);
    const catalog = tieredCatalog(this.profile, MONSTER_CATALOG);

    // Opaque battlefield-styled transition overlay so countdown does not overlap menu buttons.
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x060a12, 0).setDepth(100);
    this.tweens.add({ targets: overlay, fillAlpha: 0.97, duration: 220 });

    const bossNote = stage === 1 ? ' · INTRO BOSS' : isBossStage(stage) ? ` · BOSS TIER ${stage / 5}` : '';
    this.add
      .text(width / 2, height / 2 - 140, `STAGE ${stageLabel(stage)} · ${world.name.toUpperCase()}${bossNote}`, {
        fontFamily: FONT,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
      .setOrigin(0.5)
      .setDepth(101);

    const deckNames = battleDeck(this.profile, catalog)
      .map((id) => catalog[id]?.name ?? id)
      .join('  ·  ');
    this.add
      .text(width / 2, height / 2 + 132, `Deck: ${deckNames}\nLanes 1–5  ·  Cards Q–Y  ·  Upgrade U  ·  Pause P`, {
        fontFamily: FONT,
        fontSize: '15px',
        color: C.muted,
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setDepth(101);

    const counter = this.add
      .text(width / 2, height / 2 - 6, '', { fontFamily: FONT, fontSize: '132px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5)
      .setDepth(101);

    const steps = ['3', '2', '1', 'GO!'];
    steps.forEach((step, i) => {
      this.time.delayedCall(220 + i * COUNTDOWN_STEP_MS, () => {
        counter.setText(step).setScale(1.5).setAlpha(0);
        this.tweens.add({ targets: counter, scale: 1, alpha: 1, duration: 240, ease: 'Back.Out' });
      });
    });

    this.time.delayedCall(220 + steps.length * COUNTDOWN_STEP_MS, () => {
      this.cameras.main.fadeOut(220, 5, 8, 13);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.startBattle(stage));
    });
  }

  private startBattle(stage: number): void {
    const scenes = this.scene;
    const game = this.game;
    const catalog = tieredCatalog(this.profile, MONSTER_CATALOG);
    const world = worldOf(stage);

    const recorded = new WeakSet<object>();
    let last: { played: number; victory: boolean } | null = null;
    const watchOutcome = (): void => {
      const battle = scenes.get('battle') as BattleScene | null;
      if (!battle || !scenes.isActive('battle')) return;
      const state = battle.getSession().state;
      if ((state.outcome !== 'victory' && state.outcome !== 'defeat') || recorded.has(state)) return;
      recorded.add(state);
      const played = state.waves?.stage ?? stage;
      const victory = state.outcome === 'victory';
      saveProfile(recordBattle(loadProfile(), played, victory));
      last = { played, victory };
    };
    game.events.on(Phaser.Core.Events.POST_STEP, watchOutcome);
    HomeScene.detachWatcher = (): void => {
      watchOutcome();
      game.events.off(Phaser.Core.Events.POST_STEP, watchOutcome);
      HomeScene.detachWatcher = null;
    };

    const data: BattleSceneData = {
      stage,
      config: {
        ...DEFAULT_BATTLE_CONFIG,
        startingGeneratorLevel: this.profile.generatorLevel,
        playerFortHp: fortHpOf(this.profile),
        enemyFortHp: enemyFortHpForLevel(world.index),
      },
      catalog,
      enemyPool: enemyPoolForStage(stage),
      enemyPoolForStage,
      playerFortLevel: this.profile.fortLevel,
      enemyFortLevel: world.index,
      deck: battleDeck(this.profile, catalog),
      showPlaytestControls: false,
      onExitToMenu: () => {
        HomeScene.detachWatcher?.();
        const result = last as { played: number; victory: boolean } | null;
        const toast = !result
          ? undefined
          : result.victory
            ? `Stage ${stageLabel(result.played)} cleared! +${coinReward(result.played, true)} coins.`
            : `Defeated on Stage ${stageLabel(result.played)}. +${coinReward(result.played, false)} coins.`;
        scenes.stop('battle');
        scenes.start('home', { toast } satisfies HomeSceneData);
      },
    };
    this.scene.start('battle', data);
  }
}
