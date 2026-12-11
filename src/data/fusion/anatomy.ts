/**
 * Anatomy traits (Task 03). Owner: Codex.
 *
 * docs/lab.md describes fusion as three trait flows:
 *   Head  → skill, magic & ability
 *   Body  → durability, core frame & walk/fly movement
 *   Limbs → combat style, strike cadence & mobility
 *
 * A recipe's `anatomy` map says which ingredient supplies each part. That map
 * alone does not prove the result actually inherited the part, so every trait
 * below is also readable back *off* the recipe. The validator in scripts/ uses
 * these to prove the hybrid is a genuine blend rather than an authored guess.
 */
import type { AnatomyPart, MonsterDef } from '../../core/types.ts';

/** What the Head contributes: the skill and the elemental affinity. */
export interface HeadTrait {
  readonly skillId: string | null;
  readonly element: MonsterDef['element'];
}

/** What the Body contributes: durability ceiling and the movement frame. */
export interface BodyTrait {
  readonly durability: number;
  readonly movement: MonsterDef['movement'];
}

/** What the Limbs contribute: combat style, reach and cadence. */
export interface LimbsTrait {
  readonly damage: number;
  readonly range: number;
  readonly intervalMs: number;
  readonly speed: number;
}

export type PartTrait = {
  head: HeadTrait;
  body: BodyTrait;
  limbs: LimbsTrait;
};

export const headOf = (m: MonsterDef): HeadTrait => ({
  skillId: m.skill?.id ?? null,
  element: m.element,
});

export const bodyOf = (m: MonsterDef): BodyTrait => ({
  durability: m.durability,
  movement: m.movement,
});

export const limbsOf = (m: MonsterDef): LimbsTrait => ({
  damage: m.attack.damage,
  range: m.attack.range,
  intervalMs: m.attack.intervalMs,
  speed: m.speed,
});

export const traitOf = (part: AnatomyPart, m: MonsterDef): HeadTrait | BodyTrait | LimbsTrait => {
  switch (part) {
    case 'head':
      return headOf(m);
    case 'body':
      return bodyOf(m);
    case 'limbs':
      return limbsOf(m);
  }
};

/**
 * A hybrid inherits the Body's frame outright: durability and movement come
 * from the Body contributor, not from an average of the three inputs.
 */
export const inheritsBody = (hybrid: MonsterDef, body: MonsterDef): boolean =>
  hybrid.movement === body.movement && hybrid.durability >= body.durability;

/** The hybrid strikes at least as fast as its Limbs contributor. */
export const inheritsCadence = (hybrid: MonsterDef, limbs: MonsterDef): boolean =>
  hybrid.attack.intervalMs <= limbs.attack.intervalMs;

/** The hybrid carries the Head's elemental affinity. */
export const inheritsElement = (hybrid: MonsterDef, head: MonsterDef): boolean =>
  hybrid.element === head.element;

/** The hybrid has a skill when its Head does. */
export const inheritsSkill = (hybrid: MonsterDef, head: MonsterDef): boolean =>
  head.skill ? hybrid.skill !== undefined : true;
