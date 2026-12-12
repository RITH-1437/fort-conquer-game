import Phaser from 'phaser';
import { LANE_COUNT, isBossStage } from '@core/types.ts';
import { DEFAULT_BATTLE_CONFIG } from '@core/battle/config.ts';
import { BASE_MONSTERS } from '@data/monsters/base.ts';
import { MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { enemyPoolForStage } from '@data/monsters/unlocks.ts';
import { HYBRID_MONSTERS } from '@data/fusion/hybrids.ts';
import { MAX_STAGE, WORLDS, stageLabel, worldOf } from '@core/waves/worlds.ts';
import { preloadMonsterSprites } from '@rendering/entities/index.ts';
import { drawWorldBackground, preloadWorldBackgrounds } from '@rendering/scenes/worldBackground.ts';
import type { BattleSceneData, BattleScene } from '@rendering/scenes/BattleScene.ts';
import { addPortrait } from '@ui/common/portrait.ts';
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
 * Home page: the first screen of the game.
 *
 * - START BATTLE plays the next stage after a "get ready" countdown, so the
 *   player has time to prepare. Nothing starts until they press it.
 * - MONSTER LAB opens the Lab to fuse beasts into hybrids and keep upgrading
 *   them (★ tiers). Upgraded hybrids join the battle deck.
 * - Battle results come back here: rewards (more beasts) are saved to the
 *   player profile.
 *
 * Phase 1 look: vector/geometric shapes only.
 */

const C = {
  bg: 0x0b1018,
  lane: 0x141d2a,
  laneAlt: 0x18233a,
  laneLine: 0x24344a,
  player: 0x38bdf8,
  enemy: 0xf87171,
  gold: 0xfcd34d,
  text: '#e8eef5',
  muted: '#8aa0b8',
  accent: '#7dd3fc',
} as const;

const FONT = 'system-ui, "Segoe UI", sans-serif';
const COUNTDOWN_STEP_MS = 800;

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
  private resetArmed = false;

  constructor() {
    super('home');
  }

  preload(): void {
    preloadMonsterSprites(this);
    preloadWorldBackgrounds(this);
  }

  create(data?: HomeSceneData): void {
    // Stop watching a battle we came back from (e.g. via the pause menu's quit).
    HomeScene.detachWatcher?.();
    this.profile = loadProfile();
    this.starting = false;
    this.resetArmed = false;
    this.drifters = [];
    this.cameras.main.fadeIn(400, 11, 16, 24);

    this.drawBattlefield();
    this.spawnDrifters();
    this.drawForts();
    this.drawTitle();
    this.drawMenu();
    this.drawProgress();
    this.drawWorlds();
    this.drawHowToPlay();
    this.drawReset();
    if (data?.toast) this.showToast(data.toast);

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', () => this.beginStart());
    keyboard?.on('keydown-L', () => this.openLab());
    keyboard?.on('keydown-S', () => this.openStore());
  }

  update(_time: number, delta: number): void {
    const { width } = this.scale;
    for (const d of this.drifters) {
      d.shape.x += d.direction * d.speed * delta;
      if (d.direction === 1 && d.shape.x > width + 30) d.shape.x = -30;
      if (d.direction === -1 && d.shape.x < -30) d.shape.x = width + 30;
    }
  }

  // ---------------------------------------------------------------------------
  // Background
  // ---------------------------------------------------------------------------

  private laneY(lane: number): number {
    const laneHeight = this.scale.height / LANE_COUNT;
    return laneHeight * lane + laneHeight / 2;
  }

  private drawBattlefield(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);
    const laneHeight = height / LANE_COUNT;
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      this.add
        .rectangle(width / 2, this.laneY(lane), width, laneHeight - 6, lane % 2 === 0 ? C.lane : C.laneAlt)
        .setStrokeStyle(1, C.laneLine, 0.6)
        .setAlpha(0.55);
    }
    this.add.rectangle(width / 2, height / 2, width, height, 0x05080d, 0.5);
  }

  private spawnDrifters(): void {
    const { width } = this.scale;
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      const y = this.laneY(lane);
      for (let i = 0; i < 3; i++) {
        const player = (lane + i) % 2 === 0;
        const fly = (lane * 3 + i) % 4 === 0;
        const x = ((i + 1) / 4) * width + lane * 37;
        // Real monster pictures march along the lanes: player side faces right, enemies face left.
        const pool = BASE_MONSTERS.filter((m) => (m.movement === 'fly') === fly);
        const m = pool[(lane + i * 2) % pool.length]!;
        const shape = addPortrait(this, x, fly ? y - 18 : y + 4, m.id, m, 90, fly ? 40 : 36).setAlpha(0.32);
        if (!player && shape instanceof Phaser.GameObjects.Image) shape.setFlipX(true);
        this.drifters.push({ shape, speed: fly ? 0.05 : 0.03, direction: player ? 1 : -1 });
      }
    }
  }

  private drawForts(): void {
    const { width, height } = this.scale;
    const forts: readonly [number, number][] = [
      [50, C.player],
      [width - 50, C.enemy],
    ];
    for (const [x, color] of forts) {
      const fort = this.add.rectangle(x, height / 2, 48, height - 80, color, 0.14).setStrokeStyle(2, color, 0.7);
      this.tweens.add({ targets: fort, alpha: 0.5, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
  }

  // ---------------------------------------------------------------------------
  // Foreground
  // ---------------------------------------------------------------------------

  private drawTitle(): void {
    const { width } = this.scale;
    const title = this.add
      .text(width / 2, 100, 'FORT CONQUER', {
        fontFamily: FONT,
        fontSize: '78px',
        fontStyle: 'bold',
        color: C.text,
        stroke: '#0b1018',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, '#000000', 12, true, true);
    this.add
      .text(width / 2, 162, 'Hold five lanes. Build beasts in the Lab. Break the enemy fort.', {
        fontFamily: FONT,
        fontSize: '20px',
        color: C.accent,
      })
      .setOrigin(0.5);
    title.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 700, ease: 'Back.Out' });
  }

  private menuButton(
    x: number,
    y: number,
    label: string,
    sub: string,
    fill: number,
    hover: number,
    pulse: boolean,
    onClick: () => void,
  ): void {
    const button = this.add.container(x, y);
    const glow = this.add.rectangle(0, 0, 322, 100).setStrokeStyle(4, C.gold, pulse ? 0.7 : 0);
    const bg = this.add.rectangle(0, 0, 310, 88, fill).setStrokeStyle(3, C.gold, 1);
    const title = this.add
      .text(0, -12, label, { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    const subtitle = this.add
      .text(0, 24, sub, { fontFamily: FONT, fontSize: '15px', color: '#dbeafe' })
      .setOrigin(0.5);
    button.add([glow, bg, title, subtitle]);

    if (pulse) {
      this.tweens.add({ targets: glow, scaleX: 1.05, scaleY: 1.14, alpha: 0, duration: 1100, repeat: -1 });
    }
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setFillStyle(hover);
      this.tweens.add({ targets: button, scale: 1.04, duration: 120 });
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(fill);
      this.tweens.add({ targets: button, scale: 1, duration: 120 });
    });
    bg.on('pointerdown', onClick);
  }

  private drawMenu(): void {
    const { width } = this.scale;
    const stage = nextStage(this.profile);
    const bossTag = isBossStage(stage) ? ' · BOSS' : '';
    const hybrids = Object.values(this.profile.hybrids).filter((t) => t > 0).length;

    this.menuButton(width / 2 - 340, 270, 'START BATTLE', `Stage ${stageLabel(stage)} · ${worldOf(stage).name}${bossTag}`, 0x1d4ed8, 0x2563eb, true, () =>
      this.beginStart(),
    );
    this.menuButton(width / 2, 270, 'MONSTER LAB', `Fuse & upgrade (${hybrids}/${HYBRID_MONSTERS.length})  ·  L`, 0x6d28d9, 0x7c3aed, false, () =>
      this.openLab(),
    );
    this.menuButton(width / 2 + 340, 270, 'STORE', `${this.profile.coins} coins · beasts, fort, generator · S`, 0xb45309, 0xd97706, false, () =>
      this.openStore(),
    );
  }

  private drawProgress(): void {
    const { width } = this.scale;
    const y = 360;
    this.add.rectangle(width / 2, y + 48, 700, 96, 0x0e1622, 0.9).setStrokeStyle(1, C.laneLine, 1);

    const owned = BASE_MONSTERS.reduce((n, m) => n + ownedCount(this.profile, m.id), 0);
    this.add.text(width / 2 - 330, y + 12, 'YOUR PROGRESS', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#fcd34d' });
    this.add.text(
      width / 2 - 330,
      y + 38,
      `Cleared ${this.profile.stagesCleared}  ·  Storage ${owned}/${storageCapacity(this.profile)}  ·  ${this.profile.coins} coins  ·  Fort Lv ${this.profile.fortLevel}`,
      { fontFamily: FONT, fontSize: '16px', color: C.text },
    );

    const unlocked = HYBRID_MONSTERS.filter((h) => (this.profile.hybrids[h.id] ?? 0) > 0).length;
    this.add.text(
      width / 2 - 330,
      y + 64,
      unlocked ? `Hybrids built: ${unlocked}/${HYBRID_MONSTERS.length} · keep fusing to upgrade ★` : 'No hybrids yet. Build one in the Monster Lab!',
      { fontFamily: FONT, fontSize: '15px', color: unlocked ? '#6ee7b7' : C.muted },
    );

    // Hybrid gallery: unlocked ones in full colour with their ★, locked ones dimmed.
    HYBRID_MONSTERS.forEach((h, i) => {
      // Fit all hybrids between x = width/2 + 30 and the panel's right edge.
      const step = Math.min(52, 300 / Math.max(1, HYBRID_MONSTERS.length - 1));
      const cx = width / 2 + 40 + i * step;
      const tier = this.profile.hybrids[h.id] ?? 0;
      addPortrait(this, cx, y + 40, h.id, h, Math.min(50, step - 2), 34).setAlpha(tier > 0 ? 1 : 0.22);
      this.add
        .text(cx, y + 70, tier > 0 ? `★${tier}` : '🔒', {
          fontFamily: FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: tier > 0 ? '#fcd34d' : '#5b6b80',
        })
        .setOrigin(0.5, 0);
    });
  }

  private drawHowToPlay(): void {
    const { width } = this.scale;
    const tips = [
      'Points build up every second; spend them to summon.',
      'Pick a lane (1–5), then a card (Q W E R T Y).',
      'Walkers fight on the ground; fliers pass over them.',
      'Upgrade the generator (U): 2/s → 3/s → 5/s.',
      'Lab: fuse 3 beasts → hybrid. Fuse again → ★ upgrade.',
      '10 worlds × 10 stages. Every 5th stage has a boss.',
    ];
    const panelW = 880;
    const top = 570;
    this.add.rectangle(width / 2, top + 64, panelW, 128, 0x0e1622, 0.9).setStrokeStyle(1, C.laneLine, 1);
    this.add.text(width / 2 - panelW / 2 + 24, top + 12, 'HOW TO PLAY', {
      fontFamily: FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#fcd34d',
    });
    tips.forEach((tip, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      this.add.text(width / 2 - panelW / 2 + 24 + col * 430, top + 38 + row * 28, `•  ${tip}`, {
        fontFamily: FONT,
        fontSize: '14px',
        color: C.text,
        wordWrap: { width: 410 },
      });
    });
  }

  /** 10 world thumbnails (each world = 10 stages, its own background). */
  private drawWorlds(): void {
    const { width } = this.scale;
    const top = 470;
    const next = nextStage(this.profile);
    const current = worldOf(next);
    this.add.rectangle(width / 2, top + 46, 880, 92, 0x0e1622, 0.9).setStrokeStyle(1, C.laneLine, 1);
    this.add.text(width / 2 - 416, top + 8, `WORLDS · ${current.index}/${WORLDS.length} ${current.name}`, {
      fontFamily: FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fcd34d',
    });
    this.add
      .text(width / 2 + 416, top + 8, `Stage ${Math.min(this.profile.stagesCleared, MAX_STAGE)}/${MAX_STAGE} cleared`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: C.muted,
      })
      .setOrigin(1, 0);
    WORLDS.forEach((world, i) => {
      const cx = width / 2 - 378 + i * 84;
      const cy = top + 50;
      const unlocked = world.firstStage <= next;
      const cleared = this.profile.stagesCleared >= world.lastStage;
      const img = drawWorldBackground(this, world, cx - 38, cy - 20, 76, 40);
      img?.setAlpha(unlocked ? 1 : 0.25);
      this.add
        .rectangle(cx, cy, 76, 40)
        .setStrokeStyle(world === current ? 3 : 1, world === current ? C.gold : 0x334155, 1);
      this.add
        .text(cx, cy, cleared ? '✓' : unlocked ? '' : '🔒', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#6ee7b7' })
        .setOrigin(0.5)
        .setShadow(0, 1, '#000000', 3, true, true);
      this.add
        .text(cx, cy + 24, `${world.index} ${world.name}`, {
          fontFamily: FONT,
          fontSize: '10px',
          color: unlocked ? C.text : '#5b6b80',
        })
        .setOrigin(0.5, 0);
    });
  }

  private drawReset(): void {
    const { width, height } = this.scale;
    const link = this.add
      .text(width - 90, height - 24, 'Reset progress', { fontFamily: FONT, fontSize: '13px', color: '#5b6b80' })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    link.on('pointerdown', () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        link.setText('Click again to erase all progress').setColor('#fca5a5');
        this.time.delayedCall(3000, () => {
          this.resetArmed = false;
          link.setText('Reset progress').setColor('#5b6b80');
        });
        return;
      }
      resetProfile();
      this.scene.restart({ toast: 'Progress reset. Fresh start!' });
    });
  }

  private showToast(message: string): void {
    const { width } = this.scale;
    const toast = this.add
      .text(width / 2, 214, message, {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#0b1018',
        backgroundColor: '#fcd34d',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(5);
    this.tweens.add({ targets: toast, alpha: 0, delay: 3500, duration: 600, onComplete: () => toast.destroy() });
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  private openLab(): void {
    if (this.starting) return;
    this.scene.start('lab');
  }

  private openStore(): void {
    if (this.starting) return;
    this.scene.start('store');
  }

  /** Shows a short "get ready" countdown, then starts the next stage. */
  private beginStart(): void {
    if (this.starting) return;
    this.starting = true;

    const { width, height } = this.scale;
    const stage = nextStage(this.profile);
    const catalog = tieredCatalog(this.profile, MONSTER_CATALOG);
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x05080d, 0).setDepth(10);
    this.tweens.add({ targets: overlay, fillAlpha: 0.85, duration: 300 });

    this.add
      .text(width / 2, height / 2 - 150, 'GET READY', { fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: '#fcd34d' })
      .setOrigin(0.5)
      .setDepth(11);

    const deckNames = battleDeck(this.profile, catalog)
      .map((id) => catalog[id]?.name ?? id)
      .join('  ·  ');
    const world = worldOf(stage);
    const bossNote = stage === 1 ? ' · Intro Boss' : isBossStage(stage) ? ` · Boss Tier ${stage / 5}` : '';
    const readyLabel = `World ${world.index} · ${world.name} · Stage ${stageLabel(stage)} (${stage}/${MAX_STAGE})${bossNote}`;
    this.add
      .text(width / 2, height / 2 + 150, `${readyLabel}\nDeck: ${deckNames}\nLanes 1–5  ·  Cards Q–Y  ·  Upgrade U  ·  Mute M`, {
        fontFamily: FONT,
        fontSize: '17px',
        color: C.muted,
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setDepth(11);

    const counter = this.add
      .text(width / 2, height / 2, '', { fontFamily: FONT, fontSize: '140px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5)
      .setDepth(11);

    const steps = ['3', '2', '1', 'GO!'];
    steps.forEach((step, i) => {
      this.time.delayedCall(300 + i * COUNTDOWN_STEP_MS, () => {
        counter.setText(step).setScale(1.6).setAlpha(0);
        this.tweens.add({ targets: counter, scale: 1, alpha: 1, duration: 260, ease: 'Back.Out' });
      });
    });

    this.time.delayedCall(300 + steps.length * COUNTDOWN_STEP_MS, () => {
      this.cameras.main.fadeOut(300, 5, 8, 13);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.startBattle(stage));
    });
  }

  private startBattle(stage: number): void {
    const scenes = this.scene;
    const game = this.game;
    const catalog = tieredCatalog(this.profile, MONSTER_CATALOG);

    // Record every finished battle the moment it ends, once each, whichever
    // button the player then uses (Return home, Retry or Next stage). Each
    // retry / next stage is a new session with a new state object.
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
    // Detached on the way home, however the player leaves (result screen or pause menu).
    HomeScene.detachWatcher = (): void => {
      watchOutcome();
      game.events.off(Phaser.Core.Events.POST_STEP, watchOutcome);
      HomeScene.detachWatcher = null;
    };

    const data: BattleSceneData = {
      stage,
      // Battles start at the generator level and fort HP bought in the Store.
      config: { ...DEFAULT_BATTLE_CONFIG, startingGeneratorLevel: this.profile.generatorLevel, playerFortHp: fortHpOf(this.profile) },
      catalog,
      // Only beasts unlocked for enemies by this stage: Stage 1 is weak (Dogs only).
      enemyPool: enemyPoolForStage(stage),
      deck: battleDeck(this.profile, catalog),
      showPlaytestControls: false,
      onExitToMenu: () => {
        HomeScene.detachWatcher?.();
        const result = last as { played: number; victory: boolean } | null;
        const toast = !result
          ? undefined
          : result.victory
            ? `Stage ${stageLabel(result.played)} cleared! +${coinReward(result.played, true)} coins and new beasts. Visit the Store!`
            : `Defeated. +${coinReward(result.played, false)} coins. Try the Store or the Lab!`;
        scenes.stop('battle');
        scenes.start('home', { toast } satisfies HomeSceneData);
      },
    };
    this.scene.start('battle', data);
  }

}
