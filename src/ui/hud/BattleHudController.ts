import type Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { BattleSession } from '@core/battle/session.ts';
import type { BattleEvent, LaneIndex, MonsterCatalog, MonsterId } from '@core/types.ts';
import { LANE_COUNT } from '@core/types.ts';
import { DeckBar, LanePicker, type LanePickerLayout } from '@ui/deck/index.ts';
import type { PauseSceneData } from '@ui/pause/PauseScene.ts';
import { BattleHud } from './BattleHud.ts';

/** Scene keys used by pause: the pause menu and the home page it can quit to. */
const PAUSE_SCENE = 'pause';
const HOME_SCENE = 'home';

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
/** Lane index under a screen point inside the lane area, or null outside it. */
const laneAtPoint = (b: LanePickerLayout, x: number, y: number): LaneIndex | null => {
  if (x < b.leftX || x > b.rightX || y < b.topY || y > b.bottomY) return null;
  const lane = Math.floor(((y - b.topY) / (b.bottomY - b.topY)) * LANE_COUNT);
  return Math.max(0, Math.min(LANE_COUNT - 1, lane)) as LaneIndex;
};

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
      catalog: host.getCatalog(),
      onRestart: () => host.restartStage(stage),
      onPause: () => this.pause(),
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
      // Drag a card onto the battlefield: the lane under the pointer gets the summon.
      laneAt: (x, y) => laneAtPoint(host.getLaneBounds(), x, y),
      onDragOverLane: (lane) => {
        if (lane !== this.lanePicker.getSelectedLane()) this.lanePicker.selectLane(lane);
      },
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

  /**
   * Freezes the battle (Phaser scene pause: no update, timers, tweens or
   * input) and opens the pause menu on top. Ignored once the battle is over.
   */
  pause(): void {
    const scene = this.host.scene;
    const scenes = scene.scene;
    if (scenes.isPaused() || this.host.getSession().state.outcome !== 'ongoing') return;
    if (!scenes.get(PAUSE_SCENE)) return;

    const battleKey = scenes.key;
    const stage = this.host.getStageNumber();
    const data: PauseSceneData = {
      stage,
      onResume: () => {
        scenes.stop(PAUSE_SCENE);
        scenes.resume(battleKey);
      },
      onRestart: () => {
        scenes.stop(PAUSE_SCENE);
        this.host.restartStage(stage);
      },
      onQuit: () => {
        scenes.stop(PAUSE_SCENE);
        if (scenes.get(HOME_SCENE)) {
          scenes.stop(battleKey);
          scenes.start(HOME_SCENE);
        } else {
          scenes.resume(battleKey);
        }
      },
    };
    scenes.launch(PAUSE_SCENE, data);
    scenes.bringToTop(PAUSE_SCENE);
    scenes.pause();
  }

  getSelectedLane(): LaneIndex {
    return this.lanePicker.getSelectedLane();
  }

  sync(): void {
    this.hud.sync();
    const { state } = this.host.getSession();
    const counts = [0, 0, 0, 0, 0];
    for (const u of state.units) {
      if (u.side === 'player') {
        counts[u.lane] = (counts[u.lane] ?? 0) + 1;
      }
    }
    this.lanePicker.syncCounts(counts, state.config.unitCapPerLane);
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
