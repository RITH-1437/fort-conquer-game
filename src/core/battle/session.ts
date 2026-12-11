/**
 * BattleSession: the entry point UI (OC) and rendering (AGY) use.
 *
 * - Call `queue(action)` from input handlers at any time.
 * - Call `advance(elapsedMs)` once per frame; it runs as many fixed ticks as
 *   the elapsed time covers and returns the events from those ticks.
 * - Read `state` for drawing. Treat it as read-only.
 *
 * Every applied input is recorded with its tick, so `replayLog` can rebuild
 * the battle exactly (see src/core/replay/replay.ts).
 */
import { createReplayRecorder, type ReplayRecorder } from '../replay/replay.ts';
import type {
  BattleAction,
  BattleConfig,
  BattleEvent,
  BattleState,
  MonsterCatalog,
  ReplayLog,
} from '../types.ts';
import { createBattle, stepBattle } from './simulation.ts';

/** Caps catch-up work after a long frame (e.g. a background tab). */
const MAX_TICKS_PER_ADVANCE = 20;

export interface BattleSession {
  readonly state: BattleState;
  readonly replayLog: ReplayLog;
  queue(action: BattleAction): void;
  /** Runs exactly one tick. Useful for tests and headless runs. */
  step(): BattleEvent[];
  /** Runs fixed ticks for real elapsed time; leftover time carries over. */
  advance(elapsedMs: number): BattleEvent[];
}

export const createBattleSession = (
  config: BattleConfig,
  catalog: MonsterCatalog,
  /** Runs before each tick; the wave system (Task 02) spawns enemies here. */
  beforeTick?: (state: BattleState, events: BattleEvent[]) => void,
): BattleSession => {
  const state = createBattle(config);
  const recorder: ReplayRecorder = createReplayRecorder(config);
  let pending: BattleAction[] = [];
  let carryMs = 0;

  const step = (): BattleEvent[] => {
    const events: BattleEvent[] = [];
    beforeTick?.(state, events);
    const actions = pending;
    pending = [];
    for (const action of actions) recorder.record(state.tick, action);
    events.push(...stepBattle(state, catalog, actions));
    return events;
  };

  return {
    state,
    replayLog: recorder.log,
    queue(action) {
      pending.push(action);
    },
    step,
    advance(elapsedMs) {
      carryMs += elapsedMs;
      const events: BattleEvent[] = [];
      let ticks = 0;
      while (carryMs >= config.tickMs && ticks < MAX_TICKS_PER_ADVANCE) {
        carryMs -= config.tickMs;
        ticks++;
        events.push(...step());
      }
      if (ticks === MAX_TICKS_PER_ADVANCE) carryMs = 0;
      return events;
    },
  };
};
