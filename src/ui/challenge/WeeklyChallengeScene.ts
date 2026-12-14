import Phaser from 'phaser';
import { DEFAULT_BATTLE_CONFIG } from '@core/battle/config.ts';
import type { BattleScene, BattleSceneData } from '@rendering/scenes/BattleScene.ts';
import { MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { enemyPoolForStage } from '@data/monsters/unlocks.ts';
import { worldOf } from '@core/waves/worlds.ts';
import {
  activeHeroKindOf,
  activeHeroLevelOf,
  battleDeck,
  enemyFortHpForStage,
  fortHpOf,
  heroConfigOf,
  loadProfile,
  recordBattle,
  saveProfile,
  tieredCatalog,
  type PlayerProfile,
} from '@ui/profile/profile.ts';
import { applyWeeklyChallengeRule, createWeeklyChallenge, formatChallengeTime, recordWeeklyChallengeClear, weeklyChallengeBestTimeMs, type WeeklyChallenge } from './weeklyChallenge.ts';

const FONT = 'system-ui, "Segoe UI", sans-serif';

export interface WeeklyChallengeSceneData {
  readonly challenge?: WeeklyChallenge;
  readonly toast?: string;
}

export class WeeklyChallengeScene extends Phaser.Scene {
  private static detachWatcher: (() => void) | null = null;
  private profile!: PlayerProfile;
  private challenge!: WeeklyChallenge;
  private toast?: string;
  private starting = false;

  constructor() {
    super('weekly');
  }

  create(data?: WeeklyChallengeSceneData): void {
    WeeklyChallengeScene.detachWatcher?.();
    this.profile = loadProfile();
    this.challenge = data?.challenge ?? createWeeklyChallenge(this.profile, new Date());
    this.toast = data?.toast;
    this.starting = false;
    this.cameras.main.fadeIn(200, 11, 16, 24);

    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x0b1018);
    this.add
      .text(width / 2, 100, 'WEEKLY CHALLENGE', {
        fontFamily: FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, 144, `ROTATES MONDAY 00:00 UTC  ·  WEEK OF ${this.challenge.weekKey}`, {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#8aa0b8',
      })
      .setOrigin(0.5);

    this.add
      .rectangle(width / 2, 340, 620, 280, 0x101a27)
      .setStrokeStyle(2, 0x38bdf8, 0.85);
    this.add
      .text(width / 2, 250, this.challenge.title, {
        fontFamily: FONT,
        fontSize: '29px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, 304, `${this.challenge.description}\nCampaign Stage ${this.challenge.stage} · Same weekly rule for every retry.`, {
        fontFamily: FONT,
        fontSize: '17px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 10,
        wordWrap: { width: 520 },
      })
      .setOrigin(0.5);
    const bestTime = weeklyChallengeBestTimeMs(this.challenge);
    this.add
      .text(width / 2, 385, `PERSONAL BEST  ·  ${bestTime === null ? 'NO CLEAR YET' : formatChallengeTime(bestTime)}`, {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: bestTime === null ? '#94a3b8' : '#6ee7b7',
      })
      .setOrigin(0.5);
    this.button(width / 2, 468, 248, 48, 'START CHALLENGE', 0x1d4ed8, () => this.startBattle());
    this.button(width / 2, 535, 160, 38, '← HOME', 0x1e293b, () => this.scene.start('home'));

    this.input.keyboard?.on('keydown-ESC', this.goHome);
    this.input.keyboard?.on('keydown-ENTER', this.startBattle);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', this.goHome);
      this.input.keyboard?.off('keydown-ENTER', this.startBattle);
    });
    if (this.toast) this.showToast(this.toast);
  }

  private readonly goHome = (): void => {
    if (!this.starting) this.scene.start('home');
  };

  private readonly startBattle = (): void => {
    if (this.starting) return;
    this.starting = true;
    const scenes = this.scene;
    const game = this.game;
    const stage = this.challenge.stage;
    const world = worldOf(stage);
    const catalog = tieredCatalog(this.profile, MONSTER_CATALOG);
    const baseConfig = {
      ...DEFAULT_BATTLE_CONFIG,
      startingGeneratorLevel: this.profile.generatorLevel,
      playerFortHp: fortHpOf(this.profile),
      enemyFortHp: enemyFortHpForStage(stage),
      defenderHero: heroConfigOf(this.profile),
    };
    const config = applyWeeklyChallengeRule(baseConfig, this.challenge);
    const recorded = new WeakSet<object>();
    let resultToast: string | undefined;
    let resultChallenge = this.challenge;

    const watchOutcome = (): void => {
      const battle = scenes.get('battle') as BattleScene | null;
      if (!battle || !scenes.isActive('battle')) return;
      const state = battle.getSession().state;
      if ((state.outcome !== 'victory' && state.outcome !== 'defeat') || recorded.has(state)) return;
      recorded.add(state);
      const playedStage = state.waves?.stage ?? stage;
      resultChallenge = { ...this.challenge, stage: playedStage };
      saveProfile(recordBattle(loadProfile(), playedStage, state.outcome === 'victory'));
      if (state.outcome === 'victory') {
        const previousBest = weeklyChallengeBestTimeMs(resultChallenge);
        const best = recordWeeklyChallengeClear(resultChallenge, state.timeMs);
        resultToast =
          previousBest === null || state.timeMs < previousBest
            ? `New weekly best: ${formatChallengeTime(best)}!`
            : `Weekly challenge cleared in ${formatChallengeTime(state.timeMs)}.`;
      } else {
        resultToast = 'Weekly challenge lost. Try again before the rule rotates.';
      }
    };
    game.events.on(Phaser.Core.Events.POST_STEP, watchOutcome);
    WeeklyChallengeScene.detachWatcher = (): void => {
      watchOutcome();
      game.events.off(Phaser.Core.Events.POST_STEP, watchOutcome);
      WeeklyChallengeScene.detachWatcher = null;
    };

    const battleData: BattleSceneData = {
      stage,
      config,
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
        WeeklyChallengeScene.detachWatcher?.();
        scenes.stop('battle');
        scenes.start('weekly', { challenge: resultChallenge, toast: resultToast } satisfies WeeklyChallengeSceneData);
      },
    };
    this.scene.start('battle', battleData);
  }

  private button(x: number, y: number, width: number, height: number, label: string, fill: number, onClick: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);
    const bg = this.add
      .rectangle(0, 0, width, height, fill)
      .setStrokeStyle(1, 0x475569)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    bg.on('pointerover', () => bg.setAlpha(0.85));
    bg.on('pointerout', () => bg.setAlpha(1));
    bg.on('pointerdown', onClick);
    container.add([bg, text]);
    return container;
  }

  private showToast(message: string): void {
    const toast = this.add
      .text(this.scale.width / 2, 586, message, {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#0b1018',
        backgroundColor: '#fcd34d',
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: toast, alpha: 0, delay: 3500, duration: 500, onComplete: () => toast.destroy() });
  }
}
