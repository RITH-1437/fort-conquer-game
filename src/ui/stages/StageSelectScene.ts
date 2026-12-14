import Phaser from 'phaser';
import { DEFAULT_BATTLE_CONFIG } from '@core/battle/config.ts';
import { isBossStage } from '@core/types.ts';
import { MAX_STAGE, STAGES_PER_WORLD, WORLDS, stageLabel, worldOf, type WorldDef } from '@core/waves/worlds.ts';
import { MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { enemyPoolForStage } from '@data/monsters/unlocks.ts';
import { preloadMonsterSprites } from '@rendering/entities/index.ts';
import type { BattleScene, BattleSceneData } from '@rendering/scenes/BattleScene.ts';
import { drawWorldBackground, loadWorldBackgroundAsync, preloadWorldBackgrounds } from '@rendering/scenes/worldBackground.ts';
import { showChangelogCard, showErrorPopupCard } from '@rendering/vfx/index.ts';
import { shouldShowFirstBattleGuide } from '@ui/tutorial/firstBattleGuideEligibility.ts';
import { showFirstBattleGuide } from '@ui/tutorial/firstBattleGuide.ts';
import {
  activeHeroKindOf,
  activeHeroLevelOf,
  battleDeck,
  coinReward,
  enemyFortHpForStage,
  fortHpOf,
  heroConfigOf,
  loadProfile,
  nextStage,
  recordBattle,
  saveProfile,
  tieredCatalog,
  type PlayerProfile,
} from '@ui/profile/profile.ts';

/**
 * Stage Select screen (Task 06): lets players browse all 10 Worlds × 10 Stages
 * (100 stages total), see Intro Boss / Tier N boss milestones, and launch or
 * replay any unlocked stage directly into BattleScene.
 */

const FONT = 'system-ui, "Segoe UI", sans-serif';
const C = {
  bg: 0x0b1018,
  panel: 0x101a27,
  panelLine: 0x24344a,
  card: 0x152030,
  cardLocked: 0x0e1520,
  text: '#e8eef5',
  muted: '#8aa0b8',
  good: '#6ee7b7',
  bad: '#fca5a5',
  gold: '#fcd34d',
  boss: '#fb7185',
} as const;

export interface StageSelectSceneData {
  readonly toast?: string;
  readonly worldIndex?: number;
}

export class StageSelectScene extends Phaser.Scene {
  private static detachWatcher: (() => void) | null = null;
  private profile!: PlayerProfile;
  private selectedWorld = 0;
  private dynamic!: Phaser.GameObjects.Container;
  private changelogOpen = false;
  private firstBattleGuideOpen = false;

  constructor() {
    super('stages');
  }

  preload(): void {
    preloadWorldBackgrounds(this);
    preloadMonsterSprites(this);
  }

  create(data?: StageSelectSceneData): void {
    StageSelectScene.detachWatcher?.();
    this.profile = loadProfile();
    this.changelogOpen = false;
    this.firstBattleGuideOpen = false;
    const defaultWorld = worldOf(nextStage(this.profile)).index - 1;
    this.selectedWorld =
      data?.worldIndex !== undefined
        ? Math.max(0, Math.min(WORLDS.length - 1, data.worldIndex - 1))
        : defaultWorld;
    this.cameras.main.fadeIn(220, 11, 16, 24);

    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);

    this.add
      .text(width / 2, 30, 'STAGE SELECT', {
        fontFamily: FONT,
        fontSize: '32px',
        fontStyle: 'bold',
        color: C.text,
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, 62, '10 Worlds × 10 Stages · Boss milestones on Stage 1 and every 5th stage', {
        fontFamily: FONT,
        fontSize: '14px',
        color: C.muted,
      })
      .setOrigin(0.5);

    this.navButton(92, 36, 130, 38, '← HOME', 0x1e293b, () => this.goHome());
    this.navButton(224, 36, 112, 38, 'UPDATES', 0x0c4a6e, () => {
      if (this.changelogOpen) return;
      this.changelogOpen = true;
      showChangelogCard(this, () => {
        this.changelogOpen = false;
      });
    });
    this.navButton(112, 684, 150, 36, 'STORE [S]', 0x92400e, () => this.scene.start('store'));
    this.navButton(278, 684, 166, 36, 'MONSTER LAB [L]', 0x5b21b6, () => this.scene.start('lab'));

    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.changelogOpen && !this.firstBattleGuideOpen) this.goHome();
    });
    this.input.keyboard?.on('keydown-S', () => this.scene.start('store'));
    this.input.keyboard?.on('keydown-L', () => this.scene.start('lab'));
    this.input.keyboard?.on('keydown-LEFT', () => this.shiftWorld(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.shiftWorld(1));

    this.dynamic = this.add.container(0, 0);
    this.refresh();

    if (data?.toast) {
      this.showToast(data.toast);
    }
  }

  private goHome(): void {
    this.scene.start('home');
  }

  private shiftWorld(delta: number): void {
    const next = Math.max(0, Math.min(WORLDS.length - 1, this.selectedWorld + delta));
    if (next === this.selectedWorld) return;
    this.selectedWorld = next;
    this.refresh();
  }

  private refresh(): void {
    this.dynamic.removeAll(true);
    this.drawHeaderStats();
    this.drawWorldTabs();
    const world = WORLDS[this.selectedWorld]!;
    this.drawWorldBanner(world);
    this.drawStageGrid(world);
  }

  private drawHeaderStats(): void {
    const { width } = this.scale;
    const cleared = Math.min(this.profile.stagesCleared, MAX_STAGE);
    const pill = this.add.rectangle(width - 170, 36, 286, 40, C.card).setStrokeStyle(1.5, 0x334155);
    const txt = this.add
      .text(width - 170, 36, `Cleared ${cleared}/${MAX_STAGE}  ·  ${this.profile.coins} coins`, {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: C.gold,
      })
      .setOrigin(0.5);
    this.dynamic.add([pill, txt]);
  }

  private drawWorldTabs(): void {
    const maxUnlocked = nextStage(this.profile);
    const startX = 34;
    const tabW = 114;
    const gap = 8;
    const topY = 92;
    const tabH = 68;

    WORLDS.forEach((world, idx) => {
      const x = startX + idx * (tabW + gap);
      const cx = x + tabW / 2;
      const cy = topY + tabH / 2;
      const selected = idx === this.selectedWorld;
      const unlocked = world.firstStage <= maxUnlocked;
      const clearedInWorld = Math.max(0, Math.min(STAGES_PER_WORLD, this.profile.stagesCleared - world.firstStage + 1));
      const allCleared = clearedInWorld >= STAGES_PER_WORLD;

      const bg = drawWorldBackground(this, world, x, topY, tabW, tabH);
      if (bg) {
        bg.setAlpha(unlocked ? (selected ? 0.95 : 0.65) : 0.2);
        this.dynamic.add(bg);
      }
      const shade = this.add
        .rectangle(cx, cy, tabW, tabH, 0x070c14, selected ? 0.35 : 0.58)
        .setStrokeStyle(selected ? 2.5 : 1, selected ? 0xfcd34d : allCleared ? 0x34d399 : 0x334155);
      shade.setInteractive({ useHandCursor: true });
      shade.on('pointerdown', () => {
        this.selectedWorld = idx;
        this.refresh();
      });

      const title = this.add
        .text(cx, topY + 15, `W${world.index} · ${world.name}`, {
          fontFamily: FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: selected ? C.gold : unlocked ? C.text : C.muted,
        })
        .setOrigin(0.5);
      const badge = this.add
        .text(
          cx,
          topY + 44,
          allCleared ? '✓ 10/10' : unlocked ? `${clearedInWorld}/10` : '🔒',
          {
            fontFamily: FONT,
            fontSize: '12px',
            fontStyle: 'bold',
            color: allCleared ? C.good : unlocked ? C.text : C.muted,
          },
        )
        .setOrigin(0.5);

      this.dynamic.add([shade, title, badge]);
    });
  }

  private drawWorldBanner(world: WorldDef): void {
    const x = 34;
    const y = 176;
    const w = 1212;
    const h = 66;
    const bg = drawWorldBackground(this, world, x, y, w, h);
    if (bg) {
      bg.setAlpha(0.45);
      this.dynamic.add(bg);
    } else {
      loadWorldBackgroundAsync(this, world, () => this.refresh());
    }
    const frame = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x0a111c, 0.72).setStrokeStyle(1.5, C.panelLine);
    const clearedInWorld = Math.max(0, Math.min(STAGES_PER_WORLD, this.profile.stagesCleared - world.firstStage + 1));

    const left = this.add
      .text(x + 22, y + 14, `WORLD ${world.index} — ${world.name.toUpperCase()}`, {
        fontFamily: FONT,
        fontSize: '21px',
        fontStyle: 'bold',
        color: C.gold,
      });
    const minHp = enemyFortHpForStage(world.firstStage);
    const maxHp = enemyFortHpForStage(world.lastStage);
    const sub = this.add
      .text(x + 22, y + 40, `Stages ${world.firstStage}–${world.lastStage}  ·  Enemy Base ${minHp.toLocaleString('en-US')}–${maxHp.toLocaleString('en-US')} HP  ·  Cleared ${clearedInWorld}/${STAGES_PER_WORLD}`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: C.text,
      });
    const navHint = this.add
      .text(x + w - 20, y + h / 2, 'Use ◀ ▶ keys or click a World tab above', {
        fontFamily: FONT,
        fontSize: '12px',
        color: C.muted,
      })
      .setOrigin(1, 0.5);

    this.dynamic.add([frame, left, sub, navHint]);
  }

  private drawStageGrid(world: WorldDef): void {
    const maxUnlocked = nextStage(this.profile);
    const startX = 34;
    const startY = 260;
    const cardW = 228;
    const cardH = 180;
    const gapX = 18;
    const gapY = 18;

    for (let i = 0; i < STAGES_PER_WORLD; i++) {
      const stage = world.firstStage + i;
      const col = i % 5;
      const row = Math.floor(i / 5);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);
      const cx = x + cardW / 2;
      const cy = y + cardH / 2;

      const cleared = stage <= this.profile.stagesCleared;
      const isNext = stage === maxUnlocked;
      const unlocked = stage <= maxUnlocked;
      const boss = isBossStage(stage);

      const borderHex = isNext ? 0xfcd34d : boss && unlocked ? 0xfb7185 : cleared ? 0x34d399 : 0x26354a;
      const card = this.add
        .rectangle(cx, cy, cardW, cardH, unlocked ? C.card : C.cardLocked)
        .setStrokeStyle(isNext ? 2.5 : 1.5, borderHex);

      // Top accent bar.
      const strip = this.add.rectangle(cx, y + 4, cardW - 4, 6, borderHex, unlocked ? 0.9 : 0.35);

      const title = this.add
        .text(x + 14, y + 18, `Stage ${stageLabel(stage)}`, {
          fontFamily: FONT,
          fontSize: '20px',
          fontStyle: 'bold',
          color: unlocked ? C.text : C.muted,
        });
      const num = this.add
        .text(x + cardW - 14, y + 20, `#${stage}`, {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: C.muted,
        })
        .setOrigin(1, 0);

      // Boss / Wave badge.
      const bossLabel =
        stage === 1
          ? 'INTRO BOSS'
          : stage % 5 === 0
            ? `BOSS · TIER ${stage / 5}`
            : '3 WAVES · STANDARD';
      const badgeBgColor = boss ? (stage === 1 ? 0x78350f : 0x7f1d1d) : 0x1e293b;
      const badgeStroke = boss ? (stage === 1 ? 0xfbbf24 : 0xfb7185) : 0x334155;
      const badgeColor = boss ? (stage === 1 ? '#fde68a' : '#fecdd3') : C.muted;
      const badgeBg = this.add
        .rectangle(cx, y + 66, cardW - 28, 24, badgeBgColor, unlocked ? 0.95 : 0.45)
        .setStrokeStyle(1, badgeStroke, unlocked ? 0.9 : 0.35);
      const badgeTxt = this.add
        .text(cx, y + 66, bossLabel, {
          fontFamily: FONT,
          fontSize: '11px',
          fontStyle: 'bold',
          color: badgeColor,
        })
        .setOrigin(0.5);

      const rewardTxt = this.add
        .text(cx, y + 100, `Win reward: +${coinReward(stage, true)} coins`, {
          fontFamily: FONT,
          fontSize: '12px',
          color: unlocked ? C.gold : '#5b6b80',
        })
        .setOrigin(0.5);

      const actionLabel = !unlocked
        ? '🔒 LOCKED'
        : isNext
          ? '▶ PLAY NEXT'
          : cleared
            ? '✓ CLEARED · REPLAY'
            : '▶ PLAY';
      const actionFill = !unlocked ? 0x1a2332 : isNext ? 0x1d4ed8 : 0x0f5132;
      const actionBtn = this.add
        .rectangle(cx, y + 144, cardW - 28, 34, actionFill)
        .setStrokeStyle(1, isNext ? 0x60a5fa : unlocked ? 0x34d399 : 0x334155);
      const actionTxt = this.add
        .text(cx, y + 144, actionLabel, {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: unlocked ? '#ffffff' : '#64748b',
        })
        .setOrigin(0.5);

      card.setInteractive({ useHandCursor: true });
      card.on('pointerover', () => {
        if (unlocked) card.setFillStyle(0x1c2b40);
      });
      card.on('pointerout', () => {
        card.setFillStyle(unlocked ? C.card : C.cardLocked);
      });
      card.on('pointerdown', () => this.onStageClick(stage, unlocked));

      this.dynamic.add([card, strip, title, num, badgeBg, badgeTxt, rewardTxt, actionBtn, actionTxt]);
    }
  }

  private onStageClick(stage: number, unlocked: boolean): void {
    if (this.firstBattleGuideOpen) return;
    if (!unlocked) {
      showErrorPopupCard(
        this,
        `Stage ${stageLabel(stage)} locked`,
        `Clear Stage ${stageLabel(Math.max(1, stage - 1))} first to unlock this battle.`,
        { tag: 'STAGES' },
      );
      return;
    }
    if (shouldShowFirstBattleGuide(this.profile, stage)) {
      this.firstBattleGuideOpen = true;
      showFirstBattleGuide(this, () => {
        this.firstBattleGuideOpen = false;
        this.startBattle(stage);
      });
      return;
    }
    this.startBattle(stage);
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
    StageSelectScene.detachWatcher = (): void => {
      watchOutcome();
      game.events.off(Phaser.Core.Events.POST_STEP, watchOutcome);
      StageSelectScene.detachWatcher = null;
    };

    const data: BattleSceneData = {
      stage,
      config: {
        ...DEFAULT_BATTLE_CONFIG,
        startingGeneratorLevel: this.profile.generatorLevel,
        playerFortHp: fortHpOf(this.profile),
        // Enemy Base Tower HP: Stage 1 = 2,000 HP; Stage N = 2,000 + N * 1,000 HP (+1,000/stage).
        enemyFortHp: enemyFortHpForStage(stage),
        defenderHero: heroConfigOf(this.profile),
      },
      catalog,
      enemyPool: enemyPoolForStage(stage),
      enemyPoolForStage,
      playerFortLevel: this.profile.fortLevel,
      playerHeroLevel: activeHeroLevelOf(this.profile),
      playerHeroKind: activeHeroKindOf(this.profile),
      enemyFortLevel: world.index,
      deck: battleDeck(this.profile, catalog),
      showPlaytestControls: false,
      onExitToMenu: () => {
        StageSelectScene.detachWatcher?.();
        const result = last as { played: number; victory: boolean } | null;
        const toast = !result
          ? undefined
          : result.victory
            ? `Stage ${stageLabel(result.played)} cleared! +${coinReward(result.played, true)} coins.`
            : `Defeated on Stage ${stageLabel(result.played)}. +${coinReward(result.played, false)} coins.`;
        const returnWorld = result ? worldOf(result.played).index : world.index;
        scenes.stop('battle');
        scenes.start('stages', { toast, worldIndex: returnWorld } satisfies StageSelectSceneData);
      },
    };
    this.scene.start('battle', data);
  }

  private navButton(x: number, y: number, w: number, h: number, label: string, fill: number, onClick: () => void): void {
    const bg = this.add.rectangle(x, y, w, h, fill).setStrokeStyle(1, 0x475569);
    this.add
      .text(x, y, label, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setAlpha(0.85));
    bg.on('pointerout', () => bg.setAlpha(1));
    bg.on('pointerdown', onClick);
  }

  private showToast(message: string): void {
    const { width } = this.scale;
    const toast = this.add
      .text(width / 2, 684, message, {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#0b1018',
        backgroundColor: '#fcd34d',
        padding: { x: 16, y: 7 },
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.tweens.add({ targets: toast, alpha: 0, delay: 3200, duration: 500, onComplete: () => toast.destroy() });
  }
}
