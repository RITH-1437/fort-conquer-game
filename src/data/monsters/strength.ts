import type { MonsterDef } from '../../core/types.ts';

export type StrengthLevel = 1 | 2 | 3;

/** Map a monster cost to the Blue / Purple / Red strength bands. */
export const strengthLevelOf = (monster: MonsterDef): StrengthLevel => {
  if (monster.cost >= 8) return 3;
  if (monster.cost >= 5) return 2;
  return 1;
};

export const groupMonstersByStrengthLevel = (
  monsters: readonly MonsterDef[],
): Readonly<Record<StrengthLevel, readonly MonsterDef[]>> => {
  const buckets: Record<StrengthLevel, MonsterDef[]> = { 1: [], 2: [], 3: [] };
  for (const monster of monsters) buckets[strengthLevelOf(monster)].push(monster);
  return buckets;
};
