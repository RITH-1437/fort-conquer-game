import type { BattleConfig } from '../types.ts';

export const WEEKLY_CHALLENGE_RULES = [
  {
    id: 'thin-supply',
    title: 'THIN SUPPLY',
    description: 'Start with only 2 battle points instead of 4.',
  },
  {
    id: 'limited-army',
    title: 'LIMITED ARMY',
    description: 'Your army is limited to 12 units and 4 per lane.',
  },
  {
    id: 'wild-swings',
    title: 'WILD SWINGS',
    description: 'Damage varies more on every attack.',
  },
] as const;

export type WeeklyChallengeRule = (typeof WEEKLY_CHALLENGE_RULES)[number]['id'];

export interface WeeklyChallenge {
  readonly weekKey: string;
  readonly stage: number;
  readonly seed: number;
  readonly rule: WeeklyChallengeRule;
  readonly title: string;
  readonly description: string;
}

export const createWeeklyChallenge = (stage: number, weekKey: string, weekNumber: number): WeeklyChallenge => {
  const rule = WEEKLY_CHALLENGE_RULES[((weekNumber % WEEKLY_CHALLENGE_RULES.length) + WEEKLY_CHALLENGE_RULES.length) % WEEKLY_CHALLENGE_RULES.length]!;
  const seed = ((weekNumber * 1_000_003 + stage * 97) >>> 0) || 1;
  return { weekKey, stage, seed, rule: rule.id, title: rule.title, description: rule.description };
};

export const applyWeeklyChallengeRule = (base: BattleConfig, challenge: WeeklyChallenge): BattleConfig => {
  const seeded = { ...base, seed: challenge.seed };
  switch (challenge.rule) {
    case 'thin-supply':
      return { ...seeded, startingPoints: 2 };
    case 'limited-army':
      return { ...seeded, unitCapPerLane: 4, unitCapTotal: 12 };
    case 'wild-swings':
      return { ...seeded, damageVariance: 0.25 };
  }
};
