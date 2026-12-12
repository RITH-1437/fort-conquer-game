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

/**
 * Enemy roster for one stage: only beasts unlocked for enemies by then.
 * Regular walkers and fliers cost up to 5; elites cost 6+; the boss is the
 * priciest unlocked beast and the warden (Stage 1 intro boss) the next one.
 */
export const enemyPoolForStage = (stage: number): EnemyPool => {
  const open = BASE_MONSTERS.filter((m) => enemyUnlockStage(m.id) <= stage).sort(
    (a, b) => a.cost - b.cost || a.id.localeCompare(b.id),
  );
  const ids = (xs: readonly MonsterDef[]): MonsterId[] => xs.map((m) => m.id);
  const walkers = ids(open.filter((m) => m.movement === 'walk' && m.cost <= 5));
  const fliers = ids(open.filter((m) => m.movement === 'fly' && m.cost <= 5));
  const priciest = open[open.length - 1]!;
  const runnerUp = open.length > 1 ? open[open.length - 2]! : priciest;
  const elites = ids(open.filter((m) => m.cost >= 6 && m.id !== priciest.id));
  return {
    walkers: walkers.length > 0 ? walkers : [open[0]!.id],
    fliers,
    elites,
    warden: runnerUp.id,
    boss: priciest.id,
  };
};
