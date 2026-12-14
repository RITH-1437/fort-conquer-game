import { DEFAULT_BATTLE_CONFIG } from '../src/core/battle/config.ts';
import { applyWeeklyChallengeRule, createWeeklyChallenge } from '../src/core/challenge/weeklyChallenge.ts';

const assert = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(message);
};

const first = createWeeklyChallenge(12, '2026-12-14', 2970);
const repeat = createWeeklyChallenge(12, '2026-12-14', 2970);
assert(
  repeat.weekKey === first.weekKey &&
    repeat.stage === first.stage &&
    repeat.seed === first.seed &&
    repeat.rule === first.rule &&
    repeat.title === first.title &&
    repeat.description === first.description,
  'the same week and stage produce the same challenge',
);
assert(first.seed > 0, 'challenge seeds are non-zero');

const nextWeek = createWeeklyChallenge(12, '2026-12-21', 2971);
assert(nextWeek.rule !== first.rule, 'the rule rotates every week');
assert(nextWeek.seed !== first.seed, 'the seed changes every week');

for (let offset = 0; offset < 3; offset += 1) {
  const challenge = createWeeklyChallenge(12, `week-${offset}`, 2970 + offset);
  const config = applyWeeklyChallengeRule(DEFAULT_BATTLE_CONFIG, challenge);
  assert(config.seed === challenge.seed, 'challenge seed is applied');
  switch (challenge.rule) {
    case 'thin-supply':
      assert(config.startingPoints === 2, 'Thin Supply reduces starting points');
      break;
    case 'limited-army':
      assert(config.unitCapPerLane === 4 && config.unitCapTotal === 12, 'Limited Army lowers unit caps');
      break;
    case 'wild-swings':
      assert(config.damageVariance === 0.25, 'Wild Swings increases damage variance');
      break;
  }
}

console.log('Weekly challenge checks passed.');
