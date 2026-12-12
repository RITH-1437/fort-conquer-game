/**
 * Deterministic replay: a battle is fully described by its config (incl.
 * seed) plus the player actions applied on each tick. Re-running those
 * inputs reproduces the battle exactly; hashBattleState proves it.
 */
import { createBattle, stepBattle } from '../battle/simulation.ts';
import type {
  BattleAction,
  BattleConfig,
  BattleEvent,
  BattleState,
  MonsterCatalog,
  ReplayEntry,
  ReplayLog,
} from '../types.ts';

export interface ReplayRecorder {
  readonly log: ReplayLog;
  record(tick: number, action: BattleAction): void;
}

export const createReplayRecorder = (config: BattleConfig): ReplayRecorder => {
  const entries: ReplayEntry[] = [];
  return {
    log: { version: 1, config, entries },
    record(tick, action) {
      entries.push({ tick, action });
    },
  };
};

/** Groups replay entries by tick, preserving their recorded order. */
const actionsByTick = (entries: readonly ReplayEntry[]): Map<number, BattleAction[]> => {
  const byTick = new Map<number, BattleAction[]>();
  for (const { tick, action } of entries) {
    const list = byTick.get(tick);
    if (list) list.push(action);
    else byTick.set(tick, [action]);
  }
  return byTick;
};

export interface ReplayResult {
  readonly state: BattleState;
  readonly events: BattleEvent[];
}

/**
 * Re-runs a recorded battle for `ticks` ticks (or until it ends).
 * `onTick` lets callers inject non-player spawns (e.g. the wave system),
 * which must themselves be deterministic.
 */
export const runReplay = (
  log: ReplayLog,
  catalog: MonsterCatalog,
  ticks: number,
  onTick?: (state: BattleState, events: BattleEvent[]) => void,
): ReplayResult => {
  const state = createBattle(log.config);
  const byTick = actionsByTick(log.entries);
  const events: BattleEvent[] = [];
  while (state.tick < ticks && state.outcome === 'ongoing') {
    onTick?.(state, events);
    events.push(...stepBattle(state, catalog, byTick.get(state.tick)));
  }
  return { state, events };
};

/** FNV-1a hash of the battle's simulation-relevant state. */
export const hashBattleState = (state: BattleState): string => {
  const snapshot = JSON.stringify([
    state.tick,
    state.timeMs,
    state.rngState,
    state.nextUid,
    state.outcome,
    state.economy,
    state.forts,
    state.cardReadyAtMs,
    state.defenderHero,
    state.units,
  ]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < snapshot.length; i++) {
    hash ^= snapshot.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};
