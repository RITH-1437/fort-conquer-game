/**
 * Beast unlock schedule (added by CC at the user's request).
 *
 * - A new player owns only the Dog. Every other base beast is locked until
 *   it is bought in the Store, and it only appears in the Store from its
 *   unlock stage on, so Stage 1 offers only weak beasts.
 * - Enemies follow the same schedule one stage later, so the player always
 *   gets a chance to buy an answer first (walk units cannot hit fliers, so
 *   enemy fliers must never come before the player can own one).
 *
 * Plain data: no Phaser, no DOM.
 */
import type { EnemyPool, MonsterDef, MonsterId } from '../../core/types.ts';
import { BASE_MONSTERS } from './base.ts';

/** Beasts a brand-new player owns. */
export const STARTER_BEASTS: readonly MonsterId[] = ['dog'];

/** First stage at which each base beast can be bought in the Store. Stage 1 opens ONLY Dog (Scout Hound). */
export const BEAST_UNLOCK_STAGE: Readonly<Record<MonsterId, number>> = {
  dog: 1,
  boar: 2,
  fox: 2,
  bat: 2,
  wasp: 2,
  falcon: 3,
  tiger: 4,
  beetle: 4,
  angel: 5,
  owl: 5,
  lion: 6,
  horse: 6,
  wolf: 7,
  gorilla: 8,
  mantis: 9,
  phoenix: 11,
  unicorn: 12,
  hippo: 13,
  dragon: 15,
  griffin: 18,
  elephant: 22,
  wyvern: 26,
};

/** Stage from which a beast is offered in the Store. Unknown ids never unlock. */
export const storeUnlockStage = (id: MonsterId): number => BEAST_UNLOCK_STAGE[id] ?? Number.POSITIVE_INFINITY;

/** Stage from which enemies may use a beast: one stage after the Store offers it (the Dog from Stage 1). */
export const enemyUnlockStage = (id: MonsterId): number =>
  STARTER_BEASTS.includes(id) ? 1 : storeUnlockStage(id) + 1;

/** Base beasts the Store offers at a stage, cheapest first. */
export const storeBeastsAt = (stage: number): readonly MonsterDef[] =>
  BASE_MONSTERS.filter((m) => storeUnlockStage(m.id) <= stage).sort((a, b) => a.cost - b.cost);

/** Beasts that cost this much or more are strong enough to be a stage boss. */
const BOSS_MIN_COST = 6;

/**
 * Boss candidates of one movement type at a stage: beasts costing
 * BOSS_MIN_COST+, or (early on) the 2 strongest of that type, strongest first.
 */
const bossGroup = (open: readonly MonsterDef[], fly: boolean): MonsterDef[] => {
  const ofType = open
    .filter((m) => (m.movement === 'fly') === fly)
    .sort((a, b) => b.cost - a.cost || b.durability - a.durability || a.id.localeCompare(b.id));
  const strong = ofType.filter((m) => m.cost >= BOSS_MIN_COST);
  return strong.length > 0 ? strong : ofType.slice(0, 2);
};

const enemyOpenAt = (stage: number): MonsterDef[] => BASE_MONSTERS.filter((m) => enemyUnlockStage(m.id) <= stage);

/** The boss a stage would get before the no-repeat rule. */
const rawStageBoss = (open: readonly MonsterDef[], stage: number): { group: MonsterDef[]; index: number } => {
  const wantFly = stage % 2 === 0;
  const preferred = bossGroup(open, wantFly);
  const other = bossGroup(open, !wantFly);
  // Milestones stay tough: if the wanted type has no strong beast yet, use the other type.
  const weakMilestone =
    stage % 5 === 0 && (preferred[0]?.cost ?? 0) < BOSS_MIN_COST && (other[0]?.cost ?? 0) >= BOSS_MIN_COST;
  const group = preferred.length > 0 && !weakMilestone ? preferred : other;
  const index = stage % 5 === 0 ? 0 : Math.floor(stage / 2) % group.length;
  return { group, index };
};

/**
 * Picks a varied Final Boss for a stage from the unlocked beasts:
 * - odd stages get a walking boss and even stages a flying one (when the
 *   enemy side has one), so bosses are not always fliers;
 * - within a type the boss rotates stage by stage, using beasts costing
 *   BOSS_MIN_COST+ (or the strongest 2 of that type early on);
 * - milestone stages (`stage % 5 === 0`) get the strongest of their type;
 * - a stage never repeats the previous stage's boss when another fits, and
 *   the stage before a milestone avoids the milestone's boss.
 */
const pickStageBoss = (open: readonly MonsterDef[], stage: number): MonsterDef => {
  const { group, index } = rawStageBoss(open, stage);
  const at = (i: number): MonsterDef => group[i % group.length]!;
  if (stage % 5 === 0 || group.length === 1) return at(index);
  const prevStage = stage - 1;
  const prev = prevStage >= 1 ? (() => { const r = rawStageBoss(enemyOpenAt(prevStage), prevStage); return r.group[r.index]!; })() : undefined;
  const nextStage = stage + 1;
  const next = nextStage % 5 === 0 ? (() => { const r = rawStageBoss(enemyOpenAt(nextStage), nextStage); return r.group[r.index]!; })() : undefined;
  for (let k = 0; k < group.length; k++) {
    const pick = at(index + k);
    if (pick.id !== prev?.id && pick.id !== next?.id) return pick;
  }
  return at(index);
};

/**
 * Enemy roster for one stage: only beasts unlocked for enemies by then.
 * Regular walkers and fliers cost up to 5; elites cost 6+. The boss varies by
 * stage and alternates walk / fly (see pickStageBoss); the warden (Stage 1
 * intro boss) is the strongest other beast.
 */
export const enemyPoolForStage = (stage: number): EnemyPool => {
  const open = BASE_MONSTERS.filter((m) => enemyUnlockStage(m.id) <= stage).sort(
    (a, b) => a.cost - b.cost || a.id.localeCompare(b.id),
  );
  const ids = (xs: readonly MonsterDef[]): MonsterId[] => xs.map((m) => m.id);
  const walkers = ids(open.filter((m) => m.movement === 'walk' && m.cost <= 5));
  const fliers = ids(open.filter((m) => m.movement === 'fly' && m.cost <= 5));
  const boss = pickStageBoss(open, stage);
  const others = open.filter((m) => m.id !== boss.id);
  // Warden: the priciest beast that isn't this stage's boss.
  const warden = others.length > 0 ? others[others.length - 1]! : boss;
  const elites = ids(open.filter((m) => m.cost >= 6 && m.id !== boss.id));
  return {
    walkers: walkers.length > 0 ? walkers : [open[0]!.id],
    fliers,
    elites,
    warden: warden.id,
    boss: boss.id,
  };
};
