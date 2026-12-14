import {
  createWeeklyChallenge as createChallenge,
  type WeeklyChallenge,
} from '@core/challenge/weeklyChallenge.ts';
import { MAX_STAGE } from '@core/waves/worlds.ts';
import { nextStage, type PlayerProfile } from '@ui/profile/profile.ts';

export { applyWeeklyChallengeRule, type WeeklyChallenge } from '@core/challenge/weeklyChallenge.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const BEST_KEY_PREFIX = 'fort-conquer.weekly-best.v1';

export const createWeeklyChallenge = (profile: PlayerProfile, date: Date): WeeklyChallenge => {
  const dayStartMs = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  const weekStartMs = dayStartMs - daysSinceMonday * DAY_MS;
  const weekNumber = Math.floor(weekStartMs / WEEK_MS);
  const weekKey = new Date(weekStartMs).toISOString().slice(0, 10);
  const stage = Math.min(MAX_STAGE, nextStage(profile));
  return createChallenge(stage, weekKey, weekNumber);
};

const bestTimeKey = (challenge: WeeklyChallenge): string =>
  `${BEST_KEY_PREFIX}.${challenge.weekKey}.stage-${challenge.stage}`;

export const weeklyChallengeBestTimeMs = (challenge: WeeklyChallenge): number | null => {
  let raw: string | null | undefined;
  try {
    raw = globalThis.localStorage?.getItem(bestTimeKey(challenge));
  } catch (error) {
    console.warn('Could not read the weekly challenge best time.', error);
    return null;
  }
  if (raw === null || raw === undefined) return null;
  const timeMs = Number(raw);
  return Number.isFinite(timeMs) && timeMs > 0 ? timeMs : null;
};

export const recordWeeklyChallengeClear = (challenge: WeeklyChallenge, timeMs: number): number => {
  const best = weeklyChallengeBestTimeMs(challenge);
  const next = best === null ? timeMs : Math.min(best, timeMs);
  try {
    globalThis.localStorage?.setItem(bestTimeKey(challenge), String(next));
  } catch (error) {
    console.warn('Could not save the weekly challenge best time.', error);
  }
  return next;
};

export const formatChallengeTime = (timeMs: number): string => {
  const totalSeconds = Math.floor(timeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
};
