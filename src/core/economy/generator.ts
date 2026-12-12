import {
  GENERATOR_RATES,
  MAX_GENERATOR_LEVEL,
  type BattleState,
  type GeneratorLevel,
  type GeneratorUpgradeLevel,
} from '../types.ts';

export const generatorRate = (level: GeneratorLevel): number => GENERATOR_RATES[level];

/** Cost of the next upgrade, or null at max level. */
export const nextUpgradeCost = (state: BattleState): number | null => {
  const { generatorLevel } = state.economy;
  if (generatorLevel >= MAX_GENERATOR_LEVEL) return null;
  return state.config.generatorUpgradeCosts[(generatorLevel + 1) as GeneratorUpgradeLevel];
};

/**
 * Points are kept to 3 decimals so repeated fractional income (e.g. 0.1 per
 * tick) lands exactly on whole numbers instead of 1.9999999.
 */
export const roundPoints = (points: number): number => Math.round(points * 1000) / 1000;

/** Adds one tick of generator income, clamped to the point cap. */
export const accrueIncome = (state: BattleState): void => {
  const income = (generatorRate(state.economy.generatorLevel) * state.config.tickMs) / 1000;
  state.economy.points = Math.min(state.config.pointCap, roundPoints(state.economy.points + income));
};

/** Points the HUD should display (whole points only). */
export const displayPoints = (state: BattleState): number => Math.floor(state.economy.points);
