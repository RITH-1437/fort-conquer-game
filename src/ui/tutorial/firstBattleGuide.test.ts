import { afterEach, describe, expect, it, vi } from 'vitest';
import { newProfile, recordBattle } from '@ui/profile/profile.ts';
import { markFirstBattleGuideSeen, shouldShowFirstBattleGuide } from './firstBattleGuideEligibility.ts';

const storage = new Map<string, string>();

afterEach(() => {
  storage.clear();
  vi.unstubAllGlobals();
});

describe('first battle guide eligibility', () => {
  it('shows only for a new player entering Stage 1', () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });

    expect(shouldShowFirstBattleGuide(newProfile(), 1)).toBe(true);
    expect(shouldShowFirstBattleGuide(newProfile(), 2)).toBe(false);
    expect(shouldShowFirstBattleGuide(recordBattle(newProfile(), 1, false), 1)).toBe(false);
  });

  it('does not show again after the guide was marked seen', () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    markFirstBattleGuideSeen();

    expect(shouldShowFirstBattleGuide(newProfile(), 1)).toBe(false);
  });
});
