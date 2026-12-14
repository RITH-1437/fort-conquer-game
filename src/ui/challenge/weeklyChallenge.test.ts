import { afterEach, describe, expect, it, vi } from 'vitest';
import { newProfile } from '@ui/profile/profile.ts';
import { createWeeklyChallenge, recordWeeklyChallengeClear, weeklyChallengeBestTimeMs } from './weeklyChallenge.ts';

const storage = new Map<string, string>();

afterEach(() => {
  storage.clear();
  vi.unstubAllGlobals();
});

describe('weekly challenge rotation and records', () => {
  it('keeps the rule through Sunday and rotates at Monday 00:00 UTC', () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });

    const profile = newProfile();
    const monday = createWeeklyChallenge(profile, new Date('2026-12-14T00:00:00.000Z'));
    const sunday = createWeeklyChallenge(profile, new Date('2026-12-20T23:59:59.000Z'));
    const nextMonday = createWeeklyChallenge(profile, new Date('2026-12-21T00:00:00.000Z'));

    expect(sunday).toEqual(monday);
    expect(nextMonday.weekKey).not.toBe(monday.weekKey);
    expect(nextMonday.rule).not.toBe(monday.rule);
  });

  it('stores the fastest clear time for a week and stage', () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const challenge = createWeeklyChallenge(newProfile(), new Date('2026-12-14T00:00:00.000Z'));

    expect(weeklyChallengeBestTimeMs(challenge)).toBeNull();
    expect(recordWeeklyChallengeClear(challenge, 92_000)).toBe(92_000);
    expect(recordWeeklyChallengeClear(challenge, 95_000)).toBe(92_000);
    expect(recordWeeklyChallengeClear(challenge, 81_000)).toBe(81_000);
    expect(weeklyChallengeBestTimeMs(challenge)).toBe(81_000);
  });
});
