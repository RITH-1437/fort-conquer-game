import Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { BattleSession } from '@core/battle/session.ts';
import { FORT_HP_BY_LEVEL } from '@ui/profile/profile.ts';
import { displayPoints, generatorRate, nextUpgradeCost } from '@core/economy/generator.ts';
import { stageLabel, worldOf } from '@core/waves/worlds.ts';
import {
  isBossStage,
  MAX_GENERATOR_LEVEL,
  WAVE_DIFFICULTY,
  WAVE_ORDER,
  type BattleEvent,
  type FortState,
  type MonsterCatalog,
  type RejectReason,
} from '@core/types.ts';
import {
  showPopupCard,
  type PopupCardHandle,
  type PopupCardTone,
} from '@rendering/vfx/index.ts';

export interface BattleHudOptions {
  readonly session: BattleSession;
  readonly audio: AudioManager;
  readonly stageNumber: number;
  readonly catalog?: MonsterCatalog;
  readonly onRestart?: () => void;
  /** Shows a PAUSE button (and P / Esc keys) that calls this. */
  readonly onPause?: () => void;
}

const formatRate = (rate: number): string => (Number.isInteger(rate) ? `${rate}` : rate.toFixed(1));

export const REJECT_LABELS: Readonly<Record<RejectReason, string>> = {
  'battle-over': 'Battle finished',
  'unknown-monster': 'Unknown monster',
  'not-enough-points': 'Not enough points',
  'card-cooldown': 'Card cooling down',
  'lane-cap': 'Lane is full',
  'total-cap': 'Army cap reached',
  'generator-max': 'Generator at max level',
  'skill-cooldown': 'Skill recharging',
};

const REJECT_DETAILS: Readonly<Record<RejectReason, { readonly tone: PopupCardTone; readonly tag: string; readonly detail: string }>> = {
  'battle-over': { tone: 'info', tag: 'BATTLE ENDED', detail: 'Start a rematch or return to Home.' },
  'unknown-monster': { tone: 'error', tag: 'SUMMON FAILED', detail: 'Selected beast is not in the battle catalog.' },
  'not-enough-points': { tone: 'coins', tag: 'LOW BATTLE POINTS', detail: 'Wait for points to charge or press [U] to upgrade.' },
  'card-cooldown': { tone: 'warning', tag: 'COOLING DOWN', detail: 'Wait for this monster card to recharge.' },
  'lane-cap': { tone: 'warning', tag: 'LANE FULL', detail: 'Pick another lane (1–5) to summon.' },
  'total-cap': { tone: 'warning', tag: 'ARMY CAP', detail: 'Wait for active units to clear before summoning.' },
  'generator-max': { tone: 'info', tag: 'GENERATOR MAX', detail: 'Point generator is already at maximum level.' },
  'skill-cooldown': { tone: 'warning', tag: 'SKILL COOLING DOWN', detail: 'Wait for the coin skill to recharge before casting again.' },
};

interface FortBarParts {
  readonly fill: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
  readonly width: number;
  lastHp: number;
  lastMaxHp: number;
}

/**
 * Top Battle HUD bar (Task 05):
 * - Shared Player & Enemy Fort HP bars from `state.forts`
 * - Stage title + Boss badge ("Intro Boss" for Stage 1, "Boss Tier N" for milestones)
 * - Live wave name/difficulty/countdown from `state.waves`
 * - Live points (`displayPoints`) + generator rate (`2/s`, `3/s`, `5/s`)
 * - Mute & Retry controls + `actionRejected` / `generatorUpgraded` toasts
 */
export class BattleHud {
  private readonly scene: Phaser.Scene;
  private readonly session: BattleSession;
  private readonly audio: AudioManager;
  private readonly catalog?: MonsterCatalog;
  private readonly root: Phaser.GameObjects.Container;
  private readonly playerFortBar: FortBarParts;
  private readonly enemyFortBar: FortBarParts;
  private readonly armyPillBg: Phaser.GameObjects.Rectangle;
  private readonly armyPillText: Phaser.GameObjects.Text;
  private readonly bossBarContainer: Phaser.GameObjects.Container;
  private readonly bossBarFill: Phaser.GameObjects.Rectangle;
  private readonly bossBarName: Phaser.GameObjects.Text;
  private readonly bossBarHp: Phaser.GameObjects.Text;
  private readonly bossBarWidth = 440;
  private readonly waveText: Phaser.GameObjects.Text;
  private readonly wavePips: Phaser.GameObjects.Rectangle[] = [];
  private readonly pointsText: Phaser.GameObjects.Text;
  private readonly pointsBarFill: Phaser.GameObjects.Rectangle;
  private readonly pointsBarWidth = 228;
  private readonly upgradeTick: Phaser.GameObjects.Rectangle;
  private activePopup: PopupCardHandle | null = null;
  private readonly muteText: Phaser.GameObjects.Text;
  private readonly keyHandlers: Array<{ readonly event: string; readonly fn: () => void }> = [];

  constructor(scene: Phaser.Scene, options: BattleHudOptions) {
    this.scene = scene;
    this.session = options.session;
    this.audio = options.audio;
    this.catalog = options.catalog;

    const { width } = scene.scale;
    const stage = options.stageNumber;
    const boss = isBossStage(stage);

    this.root = scene.add.container(0, 0).setDepth(220);

    // Top bar backdrop + subtle bottom glow line.
    const barBg = scene.add
      .rectangle(width / 2, 42, width, 84, 0x090f19, 0.97)
      .setStrokeStyle(1, 0x1e293b);
    const barGlow = scene.add.rectangle(width / 2, 83, width, 2, 0x38bdf8, 0.35);
    this.root.add([barBg, barGlow]);

    // 1. Shared Player Fort HP bar (left) & Enemy Fort HP bar (right).
    // Player fort level comes from its max HP; enemy fort level scales with the stage's world (1..10).
    const fortLevel = FORT_HP_BY_LEVEL.indexOf(this.session.state.forts.player.maxHp) + 1;
    const playerLabel = fortLevel > 0 ? `PLAYER FORT · LV ${fortLevel}` : 'PLAYER FORT';
    const enemyLevel = worldOf(stage).index;
    const enemyLabel = `ENEMY FORT · LV ${enemyLevel}`;
    this.playerFortBar = this.createFortBar(152, 42, playerLabel, 0x38bdf8, 0x22c55e, '#7dd3fc');
    this.enemyFortBar = this.createFortBar(width - 224, 42, enemyLabel, 0xf43f5e, 0xfb7185, '#fda4af');

    // Live Army Cap pill directly beneath Player Fort bar so the 20-unit cap never surprises players.
    this.armyPillBg = scene.add
      .rectangle(152, 71, 224, 18, 0x0f172a, 0.94)
      .setStrokeStyle(1, 0x334155, 0.9);
    this.armyPillText = scene.add
      .text(152, 71, 'ARMY 0 / 20', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#93c5fd',
        letterSpacing: 0.6,
      })
      .setOrigin(0.5);
    this.root.add([this.armyPillBg, this.armyPillText]);

    // 2. Center stage header + Boss badge + 3-wave progress pills + battle points gauge.
    const stageText = scene.add
      .text(width / 2 - (boss ? 58 : 0), 16, `STAGE ${stageLabel(stage)}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: boss ? '#fef08a' : '#f1f5f9',
      })
      .setOrigin(0.5);
    this.root.add(stageText);

    if (boss) {
      const badgeLabel = stage === 1 ? 'INTRO BOSS' : `BOSS TIER ${stage / 5}`;
      const badgeX = width / 2 + 56;
      const badgeBg = scene.add
        .rectangle(badgeX, 16, 108, 20, stage === 1 ? 0x78350f : 0x7f1d1d, 0.96)
        .setStrokeStyle(1.5, 0xfbbf24, 0.95);
      const badgeText = scene.add
        .text(badgeX, 16, badgeLabel, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fef08a',
          letterSpacing: 0.8,
        })
        .setOrigin(0.5);
      this.root.add([badgeBg, badgeText]);
    }

    // 3-wave pill indicators (W1 • W2 • W3) aligned cleanly alongside wave status.
    const pipStartX = width / 2 - 156;
    for (let i = 0; i < 3; i++) {
      const pipX = pipStartX + i * 24;
      const pip = scene.add
        .rectangle(pipX, 39, 18, 10, 0x1e293b, 0.95)
        .setStrokeStyle(1, 0x475569, 0.9);
      this.wavePips.push(pip);
      this.root.add(pip);
    }

    this.waveText = scene.add
      .text(width / 2 + 24, 39, 'Preparing waves…', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    this.pointsText = scene.add
      .text(width / 2, 59, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    // Live Battle Points progress gauge under the points counter.
    const pointsBarBg = scene.add
      .rectangle(width / 2, 74, this.pointsBarWidth, 6, 0x0f172a, 0.95)
      .setStrokeStyle(1, 0x1e3a5f, 0.9);
    this.pointsBarFill = scene.add
      .rectangle(width / 2 - this.pointsBarWidth / 2, 74, 0, 4, 0x38bdf8, 0.95)
      .setOrigin(0, 0.5);
    this.upgradeTick = scene.add
      .rectangle(width / 2, 74, 2, 8, 0xfacc15, 0.95)
      .setVisible(false);

    this.root.add([this.waveText, this.pointsText, pointsBarBg, this.pointsBarFill, this.upgradeTick]);

    // 2b. Dramatic Final Boss HP bar docked below the top HUD whenever a Boss is active.
    this.bossBarContainer = scene.add.container(width / 2, 102).setVisible(false);
    const bossBg = scene.add
      .rectangle(0, 0, this.bossBarWidth + 28, 30, 0x1c0810, 0.94)
      .setStrokeStyle(1.5, 0xfbbf24, 0.92);
    const bossTrack = scene.add
      .rectangle(0, 7, this.bossBarWidth, 8, 0x090d14, 0.96)
      .setStrokeStyle(1, 0x7f1d1d, 0.9);
    this.bossBarFill = scene.add
      .rectangle(-this.bossBarWidth / 2, 7, this.bossBarWidth, 6, 0xf43f5e, 1)
      .setOrigin(0, 0.5);
    this.bossBarName = scene.add
      .text(-this.bossBarWidth / 2, -6, '☠ FINAL BOSS', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fef08a',
        letterSpacing: 0.8,
      })
      .setOrigin(0, 0.5);
    this.bossBarHp = scene.add
      .text(this.bossBarWidth / 2, -6, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fecdd3',
      })
      .setOrigin(1, 0.5);
    this.bossBarContainer.add([bossBg, bossTrack, this.bossBarFill, this.bossBarName, this.bossBarHp]);
    this.root.add(this.bossBarContainer);

    // 3. Utility buttons (far right: Mute + Retry with hover polish).
    const muteBg = scene.add
      .rectangle(width - 78, 26, 66, 24, 0x16202e, 0.95)
      .setStrokeStyle(1, 0x334155, 0.9)
      .setInteractive({ useHandCursor: true });
    this.muteText = scene.add
      .text(width - 78, 26, this.muteLabel(), {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);
    muteBg.on('pointerover', () => muteBg.setFillStyle(0x1e293b, 1).setStrokeStyle(1, 0x38bdf8, 0.9));
    muteBg.on('pointerout', () => muteBg.setFillStyle(0x16202e, 0.95).setStrokeStyle(1, 0x334155, 0.9));
    muteBg.on('pointerdown', () => this.toggleMute());
    this.root.add([muteBg, this.muteText]);

    if (options.onRestart) {
      const retryBg = scene.add
        .rectangle(width - 78, 56, 66, 24, 0x16202e, 0.95)
        .setStrokeStyle(1, 0x334155, 0.9)
        .setInteractive({ useHandCursor: true });
      const retryText = scene.add
        .text(width - 78, 56, 'RETRY', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0.5);
      retryBg.on('pointerover', () => retryBg.setFillStyle(0x1e293b, 1).setStrokeStyle(1, 0xfbbf24, 0.9));
      retryBg.on('pointerout', () => retryBg.setFillStyle(0x16202e, 0.95).setStrokeStyle(1, 0x334155, 0.9));
      retryBg.on('pointerdown', () => options.onRestart?.());
      this.root.add([retryBg, retryText]);
    }

    if (options.onPause) {
      const onPause = options.onPause;
      const pauseBg = scene.add
        .rectangle(width / 2 - 250, 41, 104, 34, 0x1e293b, 0.95)
        .setStrokeStyle(1.5, 0xfcd34d, 0.8)
        .setInteractive({ useHandCursor: true });
      const pauseText = scene.add
        .text(width / 2 - 250, 41, '❚❚  PAUSE', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fde68a',
        })
        .setOrigin(0.5);
      pauseBg.on('pointerover', () => pauseBg.setFillStyle(0x334155, 0.95));
      pauseBg.on('pointerout', () => pauseBg.setFillStyle(0x1e293b, 0.95));
      pauseBg.on('pointerdown', () => onPause());
      this.root.add([pauseBg, pauseText]);
    }

    const kb = scene.input.keyboard;
    if (kb) {
      if (options.onPause) {
        const pauseFn = (): void => options.onPause?.();
        for (const event of ['keydown-P', 'keydown-ESC']) {
          kb.on(event, pauseFn);
          this.keyHandlers.push({ event, fn: pauseFn });
        }
      }
      const muteFn = (): void => this.toggleMute();
      kb.on('keydown-M', muteFn);
      this.keyHandlers.push({ event: 'keydown-M', fn: muteFn });
    }

    this.sync();
  }

  private createFortBar(
    x: number,
    y: number,
    title: string,
    borderHex: number,
    fillHex: number,
    titleCss: string,
  ): FortBarParts {
    const barWidth = 220;

    const titleText = this.scene.add
      .text(x, y - 18, title, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: titleCss,
        letterSpacing: 1,
      })
      .setOrigin(0.5);

    const bg = this.scene.add
      .rectangle(x, y + 4, barWidth + 4, 20, 0x05080f, 0.96)
      .setStrokeStyle(1.5, borderHex, 0.9);

    const fill = this.scene.add
      .rectangle(x - barWidth / 2, y + 4, barWidth, 16, fillHex, 1)
      .setOrigin(0, 0.5);

    const label = this.scene.add
      .text(x, y + 4, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f8fafc',
        stroke: '#05080f',
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    this.root.add([titleText, bg, fill, label]);

    return { fill, label, width: barWidth, lastHp: -1, lastMaxHp: -1 };
  }

  private syncFortBar(bar: FortBarParts, fort: FortState, shiftColor: boolean): void {
    if (fort.hp === bar.lastHp && fort.maxHp === bar.lastMaxHp) return;
    bar.lastHp = fort.hp;
    bar.lastMaxHp = fort.maxHp;

    const ratio = fort.maxHp > 0 ? Phaser.Math.Clamp(fort.hp / fort.maxHp, 0, 1) : 0;
    bar.fill.width = Math.max(0, bar.width * ratio);
    bar.label.setText(`${Math.max(0, Math.round(fort.hp))} / ${fort.maxHp}`);

    if (shiftColor) {
      bar.fill.fillColor = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444;
    }
  }

  private muteLabel(): string {
    return this.audio.isMuted() ? 'SFX OFF' : 'SFX ON';
  }

  private toggleMute(): void {
    const muted = this.audio.toggleMute();
    this.muteText.setText(this.muteLabel());
    this.showToast(muted ? 'Audio Muted' : 'Audio On', '#7dd3fc');
  }

  /** Refresh HUD bars, points, and wave status from read-only BattleState. */
  sync(): void {
    const { state } = this.session;
    this.syncFortBar(this.playerFortBar, state.forts.player, true);
    this.syncFortBar(this.enemyFortBar, state.forts.enemy, false);

    // Live Army Cap readout (Bug #3 fix: players can clearly see total army vs cap).
    let playerUnits = 0;
    for (const u of state.units) {
      if (u.side === 'player') playerUnits++;
    }
    const armyCap = state.config.unitCapTotal;
    const armyFull = playerUnits >= armyCap;
    const armyNear = !armyFull && playerUnits >= Math.max(1, armyCap - 3);
    this.armyPillText.setText(
      armyFull ? `ARMY ${playerUnits} / ${armyCap} · CAP FULL!` : `ARMY ${playerUnits} / ${armyCap}  (MAX ${state.config.unitCapPerLane}/LANE)`,
    );
    this.armyPillText.setColor(armyFull ? '#fde047' : armyNear ? '#fbbf24' : '#93c5fd');
    this.armyPillBg
      .setFillStyle(armyFull ? 0x7f1d1d : 0x0f172a, 0.95)
      .setStrokeStyle(1, armyFull ? 0xfb7185 : armyNear ? 0xf59e0b : 0x334155, 0.95);

    const pts = displayPoints(state);
    const rate = generatorRate(state.economy.generatorLevel);
    const cap = Math.max(1, state.config.pointCap);
    this.pointsText.setText(
      `POINTS: ${pts} / ${state.config.pointCap}   •   GEN LV ${state.economy.generatorLevel}/${MAX_GENERATOR_LEVEL} (${formatRate(rate)}/s)`,
    );

    const ptsRatio = Phaser.Math.Clamp(state.economy.points / cap, 0, 1);
    this.pointsBarFill.width = this.pointsBarWidth * ptsRatio;

    const upgCost = nextUpgradeCost(state);
    if (upgCost !== null && upgCost <= cap) {
      const tickX =
        this.scene.scale.width / 2 - this.pointsBarWidth / 2 + (upgCost / cap) * this.pointsBarWidth;
      this.upgradeTick.setPosition(tickX, 74).setVisible(true);
      this.pointsBarFill.fillColor = state.economy.points >= upgCost ? 0xfacc15 : 0x38bdf8;
    } else {
      this.upgradeTick.setVisible(false);
      this.pointsBarFill.fillColor = 0x38bdf8;
    }

    // Update live Final Boss HP bar whenever an enemy boss is active on screen.
    const activeBoss = state.units.find((u) => u.side === 'enemy' && u.isBoss && u.hp > 0);
    if (activeBoss && state.outcome === 'ongoing') {
      const defName = (this.catalog?.[activeBoss.defId]?.name ?? activeBoss.defId).toUpperCase();
      const ratio = activeBoss.maxHp > 0 ? Phaser.Math.Clamp(activeBoss.hp / activeBoss.maxHp, 0, 1) : 0;
      const enraged = ratio <= 0.5;
      this.bossBarContainer.setVisible(true);
      this.bossBarName.setText(`☠ FINAL BOSS · ${defName}${enraged ? ' (ENRAGED)' : ''}`);
      this.bossBarHp.setText(
        `${Math.max(0, Math.ceil(activeBoss.hp))} / ${Math.ceil(activeBoss.maxHp)} HP  ·  BREAK ENEMY FORT!`,
      );
      this.bossBarFill.width = Math.max(0, this.bossBarWidth * ratio);
      this.bossBarFill.fillColor = enraged ? 0xf97316 : 0xf43f5e;
    } else {
      this.bossBarContainer.setVisible(false);
    }

    const waves = state.waves;
    const pipColors = [0x10b981, 0xf59e0b, 0xf43f5e] as const;
    if (waves) {
      this.wavePips.forEach((pip, idx) => {
        if (waves.status === 'cleared' || idx < waves.waveIndex) {
          pip.setFillStyle(0x22c55e, 0.95).setStrokeStyle(1, 0x86efac, 1);
        } else if (idx === waves.waveIndex) {
          pip.setFillStyle(pipColors[idx] ?? 0x38bdf8, 0.95).setStrokeStyle(1.5, 0xf8fafc, 0.95);
        } else {
          pip.setFillStyle(0x1e293b, 0.85).setStrokeStyle(1, 0x475569, 0.8);
        }
      });
      const kind = WAVE_ORDER[waves.waveIndex] ?? 'final';
      const difficulty = WAVE_DIFFICULTY[kind];
      if (waves.status === 'countdown') {
        const secs = Math.max(0, Math.ceil((waves.waveStartAtMs - state.timeMs) / 1000));
        this.waveText.setText(`Wave ${waves.waveIndex + 1}/3 (${difficulty}) — ${secs}s`);
        this.waveText.setColor('#fde047');
      } else if (waves.status === 'cleared') {
        this.waveText.setText('All 3 waves cleared!');
        this.waveText.setColor('#6ee7b7');
      } else if (kind === 'final' && waves.status === 'clearing') {
        this.waveText.setText('Wave 3/3 — SIEGE ENEMY FORT!');
        this.waveText.setColor('#fda4af');
      } else {
        this.waveText.setText(`Wave ${waves.waveIndex + 1}/3 — ${difficulty}`);
        this.waveText.setColor(kind === 'final' ? '#fda4af' : kind === 'mid' ? '#fcd34d' : '#cbd5e1');
      }
    } else {
      this.wavePips.forEach((pip) => pip.setVisible(false));
      this.waveText.setText('Free Battle');
      this.waveText.setColor('#cbd5e1');
    }
  }

  /** React to simulation events that belong to HUD feedback (rejections and upgrades). */
  handleEvent(event: BattleEvent): void {
    switch (event.type) {
      case 'actionRejected': {
        const meta = REJECT_DETAILS[event.reason];
        this.showPopupFeedback(meta.tone, meta.tag, REJECT_LABELS[event.reason], meta.detail);
        break;
      }
      case 'generatorUpgraded': {
        this.showPopupFeedback(
          'success',
          'GENERATOR UPGRADED',
          `Level ${event.level} • ${formatRate(event.rate)} pts/s`,
          'Battle points now generate faster.',
        );
        break;
      }
      default:
        break;
    }
  }

  showToast(message: string, color: string): void {
    const tone: PopupCardTone =
      color === '#fda4af' ? 'error' : color === '#38bdf8' || color === '#7dd3fc' ? 'info' : 'success';
    const tag = tone === 'error' ? 'NOTICE' : tone === 'info' ? 'STATUS' : 'UPDATE';
    this.showPopupFeedback(tone, tag, message);
  }

  private showPopupFeedback(tone: PopupCardTone, tag: string, title: string, detail?: string): void {
    this.activePopup = showPopupCard(this.scene, {
      tone,
      tag,
      title,
      detail,
      compact: true,
      dismissOnClick: false,
      cue: null, // BattleScene already dispatches BattleEvent audio cues via AudioManager.
      x: this.scene.scale.width / 2,
      y: 582,
      holdMs: tone === 'warning' || tone === 'error' ? 2600 : 1600,
    });
  }

  destroy(): void {
    this.activePopup?.dismiss(true);
    this.activePopup = null;
    const kb = this.scene.input.keyboard;
    if (kb) {
      for (const h of this.keyHandlers) {
        kb.off(h.event, h.fn);
      }
    }
    this.keyHandlers.length = 0;
    this.root.destroy(true);
  }
}
