/**
 * Coin-powered battle skills (Task 05 handoff / OC batch).
 *
 * These are player-cast AoE strikes shown at the bottom-left of the battle
 * HUD. They cost meta `coins` from the saved profile, so the UI layer checks
 * the balance and deducts the coins; the headless simulation only owns the
 * deterministic damage + cooldown rules in `applyAction`.
 */
import type { BattleSkillId } from '../types.ts';

export interface BattleSkillDef {
  readonly id: BattleSkillId;
  readonly name: string;
  /** Emoji shown on the HUD button. */
  readonly icon: string;
  /** Profile coins spent per cast (meta currency, never battle points). */
  readonly coinCost: number;
  /** In-battle cooldown in milliseconds. */
  readonly cooldownMs: number;
  /** Damage dealt to each enemy unit hit by one cast. */
  readonly damage: number;
  /** Maximum enemy units hit per cast; 99 means every enemy on the field. */
  readonly maxTargets: number;
  readonly description: string;
}

export const BATTLE_SKILLS: Readonly<Record<BattleSkillId, BattleSkillDef>> = {
  lightning: {
    id: 'lightning',
    name: 'Lightning',
    icon: '⚡',
    coinCost: 30,
    cooldownMs: 12_000,
    damage: 160,
    maxTargets: 4,
    description: 'Strikes up to 4 enemies for 160 damage.',
  },
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    icon: '🔥',
    coinCost: 50,
    cooldownMs: 18_000,
    damage: 90,
    maxTargets: 99,
    description: 'Burns every enemy on the field for 90 damage.',
  },
  beastClaws: {
    id: 'beastClaws',
    name: 'Beast Claws',
    icon: '🐾',
    coinCost: 40,
    cooldownMs: 15_000,
    damage: 120,
    maxTargets: 6,
    description: 'Rakes up to 6 enemies for 120 damage.',
  },
};

export const BATTLE_SKILL_IDS: readonly BattleSkillId[] = ['lightning', 'fireball', 'beastClaws'];
