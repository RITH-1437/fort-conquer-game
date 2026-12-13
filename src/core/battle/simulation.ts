/**
 * Headless 5-lane battle simulation (Task 01).
 *
 * Pure TypeScript: no Phaser, no DOM, no wall-clock time, no Math.random.
 * Given the same config, catalog and actions per tick, every run produces
 * identical state — the replay system depends on this.
 *
 * Tick order:
 *   1. generator income
 *   2. queued actions (summon / upgrade)
 *   3. each unit, in uid order: attack, or move (walk units can be blocked).
 *      Targeting rule: walk units hit only walk (ground) units; fly units hit
 *      both walk and fly units. This holds whatever the catalog says.
 *   4. units arriving at a fort line deal their breach hit and stay there,
 *      sieging the fort (attacking it) until killed; dead units are removed
 *   5. outcome check, then tick/time advance
 */
import { accrueIncome, generatorRate, nextUpgradeCost, roundPoints } from '../economy/generator.ts';
import { nextRandom, normalizeSeed } from '../replay/rng.ts';
import {
  LAYER_OF,
  type BattleAction,
  type BattleConfig,
  type BattleEvent,
  type BattleState,
  type GeneratorLevel,
  type LaneIndex,
  type Layer,
  type MonsterCatalog,
  type MonsterDef,
  type MonsterId,
  type RejectReason,
  type Side,
  type UnitScale,
  type UnitState,
} from '../types.ts';
import { BLOCK_DISTANCE } from './config.ts';
import { BATTLE_SKILLS } from './skills.ts';

const opponent = (side: Side): Side => (side === 'player' ? 'enemy' : 'player');

/** +1 for player units (toward the enemy fort at 1), -1 for enemy units. */
const direction = (side: Side): 1 | -1 => (side === 'player' ? 1 : -1);

export const createBattle = (config: BattleConfig): BattleState => ({
  config,
  tick: 0,
  timeMs: 0,
  rngState: normalizeSeed(config.seed),
  nextUid: 1,
  units: [],
  forts: {
    player: { hp: config.playerFortHp, maxHp: config.playerFortHp },
    enemy: { hp: config.enemyFortHp, maxHp: config.enemyFortHp },
  },
  economy: { points: config.startingPoints, generatorLevel: config.startingGeneratorLevel ?? 1 },
  cardReadyAtMs: {},
  skillReadyAtMs: { lightning: 0, fireball: 0, beastClaws: 0 },
  waves: null,
  defenderHero: { nextAttackAtMs: 0, targetUid: null, shotsFired: 0 },
  outcome: 'ongoing',
});

const countUnits = (state: BattleState, side: Side, lane?: LaneIndex): number =>
  state.units.filter((u) => u.side === side && (lane === undefined || u.lane === lane)).length;

/**
 * Places a unit on its side's fort line, enforcing unit caps only.
 * Used by player summons (after cost/cooldown checks) and by the wave
 * system (Task 02) for enemy spawns, which cost nothing.
 */
export const spawnUnit = (
  state: BattleState,
  catalog: MonsterCatalog,
  side: Side,
  defId: MonsterId,
  lane: LaneIndex,
  events: BattleEvent[],
  scale: UnitScale = {},
  isBoss = false,
): UnitState | RejectReason => {
  const def = catalog[defId];
  if (!def) return 'unknown-monster';
  if (countUnits(state, side, lane) >= state.config.unitCapPerLane) return 'lane-cap';
  if (countUnits(state, side) >= state.config.unitCapTotal) return 'total-cap';

  const unit: UnitState = {
    uid: state.nextUid++,
    defId,
    side,
    lane,
    layer: LAYER_OF[def.movement],
    position: side === 'player' ? 0 : 1,
    hp: Math.round(def.durability * (scale.hp ?? 1)),
    maxHp: Math.round(def.durability * (scale.hp ?? 1)),
    power: scale.power ?? 1,
    haste: scale.haste ?? 1,
    speedMul: scale.speed ?? 1,
    isBoss,
    nextAttackAtMs: state.timeMs,
    activity: 'advancing',
    atFort: false,
    targetUid: null,
  };
  state.units.push(unit);
  events.push({ type: 'unitSpawned', uid: unit.uid, side, defId, lane });
  return unit;
};

const reject = (events: BattleEvent[], action: BattleAction, reason: RejectReason): false => {
  events.push({ type: 'actionRejected', action, reason });
  return false;
};

/** Validates and applies one player action. Returns true when it took effect. */
export const applyAction = (
  state: BattleState,
  catalog: MonsterCatalog,
  action: BattleAction,
  events: BattleEvent[],
): boolean => {
  if (state.outcome !== 'ongoing') return reject(events, action, 'battle-over');

  switch (action.type) {
    case 'summon': {
      const def = catalog[action.monsterId];
      if (!def) return reject(events, action, 'unknown-monster');
      if (state.economy.points < def.cost) return reject(events, action, 'not-enough-points');
      if (state.timeMs < (state.cardReadyAtMs[def.id] ?? 0)) return reject(events, action, 'card-cooldown');

      const spawned = spawnUnit(state, catalog, 'player', def.id, action.lane, events);
      if (typeof spawned === 'string') return reject(events, action, spawned);

      state.economy.points = roundPoints(state.economy.points - def.cost);
      state.cardReadyAtMs[def.id] = state.timeMs + def.summonCooldownMs;
      return true;
    }
    case 'upgradeGenerator': {
      const cost = nextUpgradeCost(state);
      if (cost === null) return reject(events, action, 'generator-max');
      if (state.economy.points < cost) return reject(events, action, 'not-enough-points');

      state.economy.points = roundPoints(state.economy.points - cost);
      const level = (state.economy.generatorLevel + 1) as GeneratorLevel;
      state.economy.generatorLevel = level;
      events.push({ type: 'generatorUpgraded', level, rate: generatorRate(level) });
      return true;
    }
    case 'castSkill': {
      const skill = BATTLE_SKILLS[action.skill];
      if (state.timeMs < state.skillReadyAtMs[action.skill]) {
        return reject(events, action, 'skill-cooldown');
      }

      // Strongest enemies first (current hp, then uid for a stable order).
      const targets = state.units
        .filter((u) => u.side === 'enemy' && u.hp > 0)
        .sort((a, b) => b.hp - a.hp || a.uid - b.uid)
        .slice(0, skill.maxTargets);

      const hits: { uid: number; damage: number }[] = [];
      for (const target of targets) {
        const damage = Math.min(target.hp, skill.damage);
        target.hp = Math.max(0, target.hp - damage);
        hits.push({ uid: target.uid, damage });
      }

      state.skillReadyAtMs[action.skill] = state.timeMs + skill.cooldownMs;
      events.push({ type: 'skillCast', skill: action.skill, hits });
      for (const target of targets) {
        if (target.hp === 0) {
          events.push({ type: 'unitDied', uid: target.uid, side: target.side, lane: target.lane });
        }
      }
      return true;
    }
  }
};

/**
 * Layers a monster can attack. Walk units can never hit fly units; fly units
 * can hit both. Enforced here so roster data cannot break the rule.
 */
export const effectiveTargets = (def: MonsterDef): readonly Layer[] =>
  def.movement === 'walk' ? ['ground'] : ['ground', 'air'];

/** Distance from `from` to `to` along `from`'s direction of travel (negative = behind). */
const aheadDistance = (from: UnitState, to: UnitState): number =>
  (to.position - from.position) * direction(from.side);

const rollDamage = (state: BattleState, base: number): number => {
  const variance = state.config.damageVariance;
  const roll = 1 + variance * (2 * nextRandom(state) - 1);
  return Math.max(1, Math.round(base * roll));
};

const updateUnit = (
  state: BattleState,
  catalog: MonsterCatalog,
  unit: UnitState,
  events: BattleEvent[],
): void => {
  const def = catalog[unit.defId];
  if (!def) return;

  const enemiesInLane = state.units.filter(
    (e) => e.side !== unit.side && e.lane === unit.lane && e.hp > 0,
  );

  // 1. Attack the nearest enemy ahead that this unit can hit.
  let target: UnitState | null = null;
  let targetDistance = Infinity;
  for (const enemy of enemiesInLane) {
    if (!effectiveTargets(def).includes(enemy.layer)) continue;
    const d = aheadDistance(unit, enemy);
    if (d < -BLOCK_DISTANCE || d > def.attack.range) continue;
    if (d < targetDistance || (d === targetDistance && target !== null && enemy.uid < target.uid)) {
      target = enemy;
      targetDistance = d;
    }
  }

  if (target) {
    unit.activity = 'attacking';
    unit.targetUid = target.uid;
    if (state.timeMs >= unit.nextAttackAtMs) {
      const damage = rollDamage(state, def.attack.damage * unit.power);
      target.hp = Math.max(0, target.hp - damage);
      unit.nextAttackAtMs = state.timeMs + Math.round(def.attack.intervalMs / unit.haste);
      events.push({ type: 'attack', attacker: unit.uid, target: target.uid, damage });
      if (target.hp === 0) {
        events.push({ type: 'unitDied', uid: target.uid, side: target.side, lane: target.lane });
      }
    }
    return;
  }

  unit.targetUid = null;

  // 2. At the enemy fort: keep attacking the fort until something kills this unit.
  if (unit.atFort) {
    unit.activity = 'attacking';
    if (state.timeMs >= unit.nextAttackAtMs) {
      const fortSide = opponent(unit.side);
      const fort = state.forts[fortSide];
      const damage = rollDamage(state, def.attack.damage * unit.power);
      fort.hp = Math.max(0, fort.hp - damage);
      unit.nextAttackAtMs = state.timeMs + Math.round(def.attack.intervalMs / unit.haste);
      events.push({ type: 'fortDamaged', side: fortSide, lane: unit.lane, damage, hpLeft: fort.hp, by: unit.uid, hit: 'siege' });
    }
    return;
  }

  // 3. walk units are body-blocked by enemy ground units; fly units pass over them.
  if (unit.layer === 'ground') {
    const blocked = enemiesInLane.some((e) => {
      if (e.layer !== 'ground') return false;
      const d = aheadDistance(unit, e);
      return d >= -BLOCK_DISTANCE && d <= BLOCK_DISTANCE;
    });
    if (blocked) {
      unit.activity = 'blocked';
      return;
    }
  }

  // 4. Advance.
  unit.activity = 'advancing';
  const step = (def.speed * unit.speedMul * state.config.tickMs) / 1000;
  unit.position = Math.min(1, Math.max(0, unit.position + direction(unit.side) * step));
};

const hasBreached = (unit: UnitState): boolean =>
  unit.side === 'player' ? unit.position >= 1 : unit.position <= 0;

/**
 * Player Tower Defender Hero: fires short-range arrows at the closest enemy
 * threatening the Player Fort (`position <= range`) across all 5 lanes.
 */
const updateDefenderHero = (state: BattleState, events: BattleEvent[]): void => {
  const cfg = state.config.defenderHero;
  if (!cfg || cfg.range <= 0 || cfg.damage <= 0) {
    state.defenderHero.targetUid = null;
    return;
  }

  let closest: UnitState | null = null;
  for (const unit of state.units) {
    if (unit.side !== 'enemy' || unit.hp <= 0) continue;
    if (unit.position > cfg.range) continue;
    if (!cfg.targets.includes(unit.layer)) continue;
    if (
      closest === null ||
      unit.position < closest.position ||
      (unit.position === closest.position && unit.uid < closest.uid)
    ) {
      closest = unit;
    }
  }

  state.defenderHero.targetUid = closest?.uid ?? null;
  if (!closest || state.timeMs < state.defenderHero.nextAttackAtMs) return;

  const damage = rollDamage(state, cfg.damage);
  closest.hp = Math.max(0, closest.hp - damage);
  state.defenderHero.nextAttackAtMs = state.timeMs + cfg.intervalMs;
  state.defenderHero.shotsFired += 1;
  events.push({ type: 'heroAttack', target: closest.uid, lane: closest.lane, damage });
  if (closest.hp === 0) {
    events.push({ type: 'unitDied', uid: closest.uid, side: closest.side, lane: closest.lane });
  }
};

/**
 * Advances the battle by one tick. `actions` are the player's inputs for
 * this tick. Returns the events produced, in order.
 */
export const stepBattle = (
  state: BattleState,
  catalog: MonsterCatalog,
  actions: readonly BattleAction[] = [],
): BattleEvent[] => {
  const events: BattleEvent[] = [];

  if (state.outcome !== 'ongoing') {
    for (const action of actions) reject(events, action, 'battle-over');
    return events;
  }

  accrueIncome(state);
  for (const action of actions) applyAction(state, catalog, action, events);

  for (const unit of state.units) {
    if (unit.hp > 0) updateUnit(state, catalog, unit, events);
  }

  // Player Tower Defender Hero shoots short-range arrows at nearby enemy threats.
  updateDefenderHero(state, events);

  // Units arriving at a fort line deal their breach hit once, then stay and siege.
  for (const unit of state.units) {
    if (unit.hp <= 0 || unit.atFort || !hasBreached(unit)) continue;
    const def = catalog[unit.defId];
    const fortSide = opponent(unit.side);
    const fort = state.forts[fortSide];
    const damage = Math.round((def?.breachDamage ?? 0) * unit.power);
    fort.hp = Math.max(0, fort.hp - damage);
    unit.atFort = true;
    if (def) unit.nextAttackAtMs = state.timeMs + Math.round(def.attack.intervalMs / unit.haste);
    events.push({ type: 'fortDamaged', side: fortSide, lane: unit.lane, damage, hpLeft: fort.hp, by: unit.uid, hit: 'breach' });
  }

  state.units = state.units.filter((u) => u.hp > 0);

  if (state.forts.player.hp <= 0) state.outcome = 'defeat';
  else if (state.forts.enemy.hp <= 0) state.outcome = 'victory';
  if (state.outcome !== 'ongoing') events.push({ type: 'outcome', outcome: state.outcome });

  state.tick += 1;
  state.timeMs += state.config.tickMs;
  return events;
};
