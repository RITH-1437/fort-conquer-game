import { isDefaultProfile, type PlayerProfile } from '@ui/profile/profile.ts';

export const FIRST_BATTLE_GUIDE_SEEN_KEY = 'fort-conquer.first-battle-guide.v1';

export const shouldShowFirstBattleGuide = (profile: PlayerProfile, stage: number): boolean => {
  if (stage !== 1 || !isDefaultProfile(profile)) return false;
  try {
    return globalThis.localStorage?.getItem(FIRST_BATTLE_GUIDE_SEEN_KEY) !== '1';
  } catch (error) {
    console.warn('Could not read the first-battle guide preference.', error);
    return true;
  }
};

export const markFirstBattleGuideSeen = (): void => {
  try {
    globalThis.localStorage?.setItem(FIRST_BATTLE_GUIDE_SEEN_KEY, '1');
  } catch (error) {
    console.warn('Could not save the first-battle guide preference.', error);
  }
};
