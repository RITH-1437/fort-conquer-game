import type { BattleState } from '../types.ts';

/** Normalizes any seed to a 32-bit unsigned integer. */
export const normalizeSeed = (seed: number): number => (Math.trunc(seed) >>> 0) || 0x9e3779b9;

/**
 * mulberry32: small, fast, deterministic PRNG.
 * Returns a float in [0, 1) and advances the state stored on the battle.
 * This is the ONLY source of randomness the simulation may use.
 */
export const nextRandom = (state: BattleState): number => {
  let t = (state.rngState = (state.rngState + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
