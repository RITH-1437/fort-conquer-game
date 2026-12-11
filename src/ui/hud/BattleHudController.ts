import type Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { BattleSession } from '@core/battle/session.ts';
import type { BattleEvent, LaneIndex, MonsterCatalog, MonsterId } from '@core/types.ts';
import { DeckBar, LanePicker, type LanePickerLayout } from '@ui/deck/index.ts';
import { BattleHud } from './BattleHud.ts';

/**
 * Minimal read-only host surface implemented by `BattleScene` so `src/ui/`
 * never imports `BattleScene` at runtime (keeping the module graph acyclic).
 */
export interface BattleUiHost {
  readonly scene: Phaser.Scene;
  getSession(): BattleSession;
  getCatalog(): MonsterCatalog;
  getAudio(): AudioManager;
  getDeck(): readonly MonsterId[];
  getStageNumber(): number;
  getLaneBounds(): LanePickerLayout;
  restartStage(stage: number): void;
}

/**
 * Coordinates the complete Task 05 Battle UI (`BattleHud` + `LanePicker` + `DeckBar`)
 * on top of `BattleScene`.
 */
export class BattleHudController {
  private readonly host: BattleUiHost;
  private readonly hud: BattleHud;
  private readonly lanePicker: LanePicker;
  private readonly deckBar: DeckBar;
  private readonly keyHandlers: Array<{ readonly event: string; readonly fn: () => void }> = [];

  constructor(host: BattleUiHost) {
    this.host = host;
    const stage = host.getStageNumber();

    this.hud = new BattleHud(host.scene, {
      session: host.getSession(),
      audio: host.getAudio(),
      stageNumber: stage,
      onRestart: () => host.restartStage(stage),
    });

    this.lanePicker = new LanePicker(host.scene, host.getLaneBounds(), {
      initialLane: 2,
      onSelect: () => this.deckBar.sync(),
    });

    this.deckBar = new DeckBar(host.scene, {
      session: host.getSession(),
      catalog: host.getCatalog(),
      deck: host.getDeck(),
      getSelectedLane: () => this.lanePicker.getSelectedLane(),
    });

    const kb = host.scene.input.keyboard;
    if (kb) {
      const bind = (event: string, fn: () => void): void => {
        kb.on(event, fn);
        this.keyHandlers.push({ event, fn });
      };
      bind('keydown-SPACE', () => host.restartStage(stage));
      bind('keydown-N', () => host.restartStage(stage + 1));
      bind('keydown-B', () => host.restartStage(5));
    }
  }

  getSelectedLane(): LaneIndex {
    return this.lanePicker.getSelectedLane();
  }

  sync(): void {
    this.hud.sync();
    this.deckBar.sync();
  }

  handleEvents(events: readonly BattleEvent[]): void {
    for (const event of events) {
      this.hud.handleEvent(event);
    }
  }

  destroy(): void {
    const kb = this.host.scene.input.keyboard;
    if (kb) {
      for (const h of this.keyHandlers) {
        kb.off(h.event, h.fn);
      }
    }
    this.keyHandlers.length = 0;
    this.hud.destroy();
    this.lanePicker.destroy();
    this.deckBar.destroy();
  }
}

/** Mounts the real Task 05 Battle HUD, 5-lane picker, and deck bar onto a `BattleUiHost`. */
export const mountBattleUi = (host: BattleUiHost): BattleHudController =>
  new BattleHudController(host);
