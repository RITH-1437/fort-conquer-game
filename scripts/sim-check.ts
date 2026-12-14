/**
 * Headless checks for the core battle simulation (Task 01).
 * Run: npm run check:sim   (Node ≥ 22.18 runs .ts files natively)
 *
 * Uses a small fixture catalog so it does not depend on Codex's roster data.
 */
import { DEFAULT_BATTLE_CONFIG } from '../src/core/battle/config.ts';
import { createBattleSession } from '../src/core/battle/session.ts';
import { spawnUnit } from '../src/core/battle/simulation.ts';
import { hashBattleState, runReplay } from '../src/core/replay/replay.ts';
import { createStageSession, stageTickHook } from '../src/core/waves/runner.ts';
import { bossLaneOf, bossScale, buildStageDef, lanesCovered, stageScale } from '../src/core/waves/stages.ts';
import { MAX_STAGE, WORLDS, stageInWorld, stageLabel, worldOf } from '../src/core/waves/worlds.ts';
import { isBossStage, type BattleConfig, type BattleEvent, type EnemyPool, type MonsterCatalog, type MonsterDef } from '../src/core/types.ts';

const unit = (over: Partial<MonsterDef> & Pick<MonsterDef, 'id' | 'movement'>): MonsterDef => ({
  name: over.id,
  type: 'Beast',
  role: 'Fixture',
  durability: 100,
  speed: 0.1,
  attack: { damage: 10, range: 0.03, intervalMs: 500, targets: ['ground'] },
  breachDamage: 50,
  cost: 2,
  summonCooldownMs: 1000,
  element: 'physical',
  ...over,
});

const catalog: MonsterCatalog = {
  dog: unit({ id: 'dog', movement: 'walk', cost: 2 }),
  lion: unit({ id: 'lion', movement: 'walk', cost: 6, durability: 300, attack: { damage: 30, range: 0.03, intervalMs: 800, targets: ['ground'] } }),
  // Walker with zero reach: it can never land a hit, so an enemy wall blocks it without a fight.
  skyHunter: unit({ id: 'skyHunter', movement: 'walk', attack: { damage: 10, range: 0, intervalMs: 500, targets: ['ground'] } }),
  // Walker whose data wrongly claims it can hit air: the core rule must still stop it.
  badWalker: unit({ id: 'badWalker', movement: 'walk', durability: 5000, speed: 0, attack: { damage: 50, range: 0.2, intervalMs: 200, targets: ['air', 'ground'] } }),
  // Flies and only hits air: must pass over ground units untouched.
  falcon: unit({ id: 'falcon', movement: 'fly', speed: 0.25, attack: { damage: 10, range: 0.05, intervalMs: 400, targets: ['air'] } }),
  wall: unit({ id: 'wall', movement: 'walk', speed: 0, durability: 10_000, attack: { damage: 0, range: 0, intervalMs: 1000, targets: [] } }),
  // Stationary defender near the player fort that kills anything that walks into reach: lets wave tests clear every enemy.
  tower: unit({ id: 'tower', movement: 'fly', speed: 0, durability: 1e9, cost: 0, summonCooldownMs: 0, breachDamage: 0, attack: { damage: 1e6, range: 0.3, intervalMs: 100, targets: ['ground', 'air'] } }),
};

const config: BattleConfig = { ...DEFAULT_BATTLE_CONFIG, seed: 42 };
const ticksFor = (ms: number) => Math.round(ms / config.tickMs);

let failures = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
};
const rejections = (events: BattleEvent[]) =>
  events.flatMap((e) => (e.type === 'actionRejected' ? [e.reason] : []));

// 1a. Beast Claws is a valid deterministic battle skill and respects cooldown.
{
  const s = createBattleSession(config, catalog);
  s.queue({ type: 'castSkill', skill: 'beastClaws' });
  const castEvents = s.step();
  check(
    'beast claws casts and emits a skill event',
    castEvents.some((event) => event.type === 'skillCast' && event.skill === 'beastClaws'),
  );
  s.queue({ type: 'castSkill', skill: 'beastClaws' });
  check(
    'beast claws respects its 15-second cooldown',
    rejections(s.step()).includes('skill-cooldown'),
  );
}

// 1. Generator income: 1/s at level 1 (10-level curve 1 -> 5/s).
{
  const s = createBattleSession(config, catalog);
  for (let i = 0; i < ticksFor(1000); i++) s.step();
  check('generator L1 earns 1 point/sec', s.state.economy.points === config.startingPoints + 1, `points=${s.state.economy.points}`);
}

// 2. Upgrades across all 10 levels (1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10), and max level is rejected.
{
  const s = createBattleSession({ ...config, startingPoints: 99 }, catalog);
  const rates: number[] = [];
  for (let lv = 2; lv <= 10; lv++) {
    s.state.economy.points = 99;
    s.queue({ type: 'upgradeGenerator' });
    const ev = s.step();
    rates.push(...ev.flatMap((e) => (e.type === 'generatorUpgraded' ? [e.rate] : [])));
  }
  s.state.economy.points = 99;
  s.queue({ type: 'upgradeGenerator' });
  const overflow = s.step();
  check(
    'generator upgrades across levels 2..10 (2 -> 10/s)',
    rates.join(',') === '2,3,4,5,6,7,8,9,10',
    `rates=${rates.join(',')}`,
  );
  check('upgrade past level 10 is rejected', rejections(overflow).includes('generator-max'));
}

// 2b. Store upgrade: a battle can start at a higher generator level.
{
  const s = createBattleSession({ ...config, startingGeneratorLevel: 2 }, catalog);
  check('battle starts at the bought generator level', s.state.economy.generatorLevel === 2);
  for (let i = 0; i < ticksFor(1000); i++) s.step();
  check('starting Lv2 earns 2 points/sec', s.state.economy.points === config.startingPoints + 2, `points=${s.state.economy.points}`);
}

// 3. Summon checks: points and per-card cooldown.
{
  const s = createBattleSession({ ...config, startingPoints: 4 }, catalog);
  s.queue({ type: 'summon', monsterId: 'lion', lane: 0 });
  s.queue({ type: 'summon', monsterId: 'dog', lane: 0 });
  s.queue({ type: 'summon', monsterId: 'dog', lane: 1 });
  const reasons = rejections(s.step());
  check('summon rejected without enough points', reasons[0] === 'not-enough-points');
  check('second Dog rejected by card cooldown', reasons[1] === 'card-cooldown');
  check('first Dog summoned', s.state.units.length === 1);
}

// 4. Lane cap.
{
  const s = createBattleSession({ ...config, startingPoints: 99, unitCapPerLane: 2 }, { ...catalog, dog: { ...catalog.dog!, summonCooldownMs: 0 } });
  for (let i = 0; i < 3; i++) s.queue({ type: 'summon', monsterId: 'dog', lane: 2 });
  check('lane cap rejects the 3rd unit', rejections(s.step()).includes('lane-cap'));
}

// 5. walk unit is blocked by an enemy ground unit; fly unit passes over it.
{
  const s = createBattleSession({ ...config, startingPoints: 99 }, catalog);
  spawnUnit(s.state, catalog, 'enemy', 'wall', 3, []);
  s.state.units[0]!.position = 0.5;
  s.queue({ type: 'summon', monsterId: 'skyHunter', lane: 3 });
  s.queue({ type: 'summon', monsterId: 'falcon', lane: 3 });
  const all: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(10_000); i++) all.push(...s.step());
  const walker = s.state.units.find((u) => u.defId === 'skyHunter');
  check('walk unit is blocked by enemy ground unit', walker?.activity === 'blocked', `pos=${walker?.position.toFixed(3)}`);
  const falcon = s.state.units.find((u) => u.defId === 'falcon');
  const falconHitWall = all.some((e) => e.type === 'attack' && e.attacker === falcon?.uid);
  check('fly unit is not body-blocked and attacks the walk unit below it', falconHitWall && falcon?.activity !== 'blocked', `pos=${falcon?.position.toFixed(3)}`);
}

// 5b. Targeting rule: walk units cannot attack fly units; fly units can attack walk units.
{
  const s = createBattleSession({ ...config, startingPoints: 99 }, catalog);
  spawnUnit(s.state, catalog, 'player', 'badWalker', 4, []);
  s.state.units[0]!.position = 0.6;
  spawnUnit(s.state, catalog, 'enemy', 'falcon', 4, []);
  const all: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(8_000); i++) all.push(...s.step());
  const walker = s.state.units.find((u) => u.defId === 'badWalker');
  const walkerHitFly = all.some((e) => e.type === 'attack' && e.attacker === walker?.uid);
  const flyHitWalker = all.some((e) => e.type === 'attack' && e.target === walker?.uid);
  check('walk unit never attacks a fly unit (even if its data says it can)', walker !== undefined && !walkerHitFly);
  check('fly unit attacks a walk unit', flyHitWalker);
}

// 6. Combat: opposing walk units fight and one dies.
{
  const s = createBattleSession({ ...config, startingPoints: 99 }, catalog);
  spawnUnit(s.state, catalog, 'enemy', 'dog', 1, []);
  s.queue({ type: 'summon', monsterId: 'lion', lane: 1 });
  const all: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(20_000); i++) all.push(...s.step());
  const died = all.find((e) => e.type === 'unitDied');
  check('Lion defeats an enemy Dog in melee', died?.type === 'unitDied' && died.side === 'enemy');
}

// 7. Shared Fort HP across lanes → victory (Enemy Fort Lv1 = 2000 HP).
{
  const fast = { ...catalog, falcon: { ...catalog.falcon!, breachDamage: 800, summonCooldownMs: 0, cost: 0 } };
  const s = createBattleSession({ ...config, startingPoints: 0 }, fast);
  for (const lane of [0, 2, 4] as const) s.queue({ type: 'summon', monsterId: 'falcon', lane });
  const all: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(10_000); i++) all.push(...s.step());
  const lanesHit = new Set(all.flatMap((e) => (e.type === 'fortDamaged' ? [e.lane] : [])));
  check('default enemy fort starts at 2000 HP and player fort at 1000 HP', config.enemyFortHp === 2000 && config.playerFortHp === 1000);
  check('breaches from 3 lanes drain one shared Enemy Fort HP', lanesHit.size === 3 && s.state.forts.enemy.hp === 0);
  check('enemy fort at 0 → victory', s.state.outcome === 'victory');
}

// 7b. Fort siege: a unit at the enemy fort stays and keeps attacking it until killed.
{
  const s = createBattleSession({ ...config, startingPoints: 99 }, catalog);
  s.queue({ type: 'summon', monsterId: 'dog', lane: 2 });
  const all: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(15_000); i++) all.push(...s.step());
  const dog = s.state.units.find((u) => u.defId === 'dog');
  const hits = all.flatMap((e) => (e.type === 'fortDamaged' && e.side === 'enemy' ? [e] : []));
  const breach = hits.filter((e) => e.hit === 'breach');
  const siege = hits.filter((e) => e.hit === 'siege');
  check('unit reaching the enemy fort stays there', dog !== undefined && dog.atFort && dog.position === 1);
  check('breach hit happens once, then the unit keeps sieging', breach.length === 1 && breach[0]!.damage === 50 && siege.length >= 5, `breach=${breach.length} siege=${siege.length}`);
  check('siege hits use the attack damage', siege.every((e) => e.damage >= 9 && e.damage <= 11), siege.slice(0, 3).map((e) => e.damage).join(','));
  check('sieging counts as attacking for rendering', dog?.activity === 'attacking');

  // An enemy spawning at its fort fights the sieging unit; the siege stops once it dies.
  spawnUnit(s.state, catalog, 'enemy', 'lion', 2, all);
  const after: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(15_000); i++) after.push(...s.step());
  const dogDied = after.some((e) => e.type === 'unitDied' && e.side === 'player');
  const lastDeath = after.findIndex((e) => e.type === 'unitDied' && e.side === 'player');
  const siegeAfterDeath = after.slice(lastDeath + 1).some((e) => e.type === 'fortDamaged' && e.side === 'enemy');
  check('a spawned enemy kills the sieging unit', dogDied && !s.state.units.some((u) => u.defId === 'dog'));
  check('fort damage stops once the sieging unit is dead', dogDied && !siegeAfterDeath);
}

// 8. Determinism: same inputs → same hash; replay log reproduces the run.
{
  const script = (tick: number) =>
    tick % 37 === 0
      ? ({ type: 'summon', monsterId: tick % 2 ? 'dog' : 'lion', lane: (tick % 5) as 0 | 1 | 2 | 3 | 4 } as const)
      : null;
  const enemyWaves = (state: typeof s1.state, events: BattleEvent[]) => {
    if (state.tick % 60 === 0) spawnUnit(state, catalog, 'enemy', 'dog', (state.tick / 60) % 5 as 0 | 1 | 2 | 3 | 4, events);
  };
  const run = () => {
    const s = createBattleSession({ ...config, startingPoints: 20 }, catalog, enemyWaves);
    for (let t = 0; t < 1200; t++) {
      const a = script(t);
      if (a) s.queue(a);
      s.step();
    }
    return s;
  };
  const s1 = run();
  const s2 = run();
  const h1 = hashBattleState(s1.state);
  check('two identical runs produce the same state hash', h1 === hashBattleState(s2.state), h1);
  const replayed = runReplay(s1.replayLog, catalog, 1200, enemyWaves);
  check('replay log reproduces the run exactly', hashBattleState(replayed.state) === h1);
  const other = createBattleSession({ ...config, seed: 7, startingPoints: 20 }, catalog, enemyWaves);
  for (let t = 0; t < 1200; t++) {
    const a = script(t);
    if (a) other.queue(a);
    other.step();
  }
  check('a different seed changes the outcome', hashBattleState(other.state) !== h1);
}

// 9. Stage builder: boss flags, tiers, 3 waves covering all 5 lanes.
const pool: EnemyPool = { walkers: ['dog'], fliers: ['falcon'], elites: ['lion'], warden: 'lion', boss: 'lion' };
{
  const stages = Array.from({ length: 20 }, (_, i) => buildStageDef(i + 1, pool));
  const bossStages = stages.filter((d) => d.isBoss).map((d) => d.stage);
  check('boss stages are 1 and every multiple of 5', bossStages.join(',') === '1,5,10,15,20', bossStages.join(','));
  check('boss flags match isBossStage', stages.every((d) => d.isBoss === isBossStage(d.stage)));
  check('milestone tier = stage / 5', stages[9]!.bossTier === 2 && stages[0]!.bossTier === 0);
  check('every stage has normal → mid → final waves', stages.every((d) => d.waves.map((w) => w.kind).join() === 'normal,mid,final'));
  check('every wave reaches all 5 lanes', stages.every((d) => d.waves.every((w) => lanesCovered(w).length === 5)));
  const count = (stage: number) => buildStageDef(stage, pool).waves.map((w) => w.spawns.length);
  const [n, m, f] = count(7);
  check('waves escalate in size (Easy < Medium < Hard to Break)', n! < m! && m! < f!, `${n}/${m}/${f}`);
  const bossIn = (stage: number) => buildStageDef(stage, pool).waves[2]!.spawns.filter((s) => s.isBoss).length;
  check('every stage has a Final Boss in Wave 3', bossIn(1) === 1 && bossIn(5) === 1 && bossIn(7) === 1);
  const bossLane = (stage: number) => buildStageDef(stage, pool).waves[2]!.spawns.find((s) => s.isBoss)!.lane;
  const bossLanes = Array.from({ length: 100 }, (_, i) => bossLane(i + 1));
  check('Final Boss lane varies by stage (all 5 lanes used, not always mid)', new Set(bossLanes).size === 5, bossLanes.slice(0, 10).join(','));
  check('Final Boss lane is deterministic per stage', bossLanes.every((l, i) => l === bossLaneOf(i + 1) && l === bossLane(i + 1)));
  const hp = (stage: number) => bossScale(stage).hp ?? 1;
  const ratio = (stage: number) => Number(((bossScale(stage).hp ?? 1) / (stageScale(stage, 'final').hp ?? 1)).toFixed(2));
  const allInRange = Array.from({ length: MAX_STAGE }, (_, i) => ratio(i + 1)).every((r) => r >= 5 && r <= 10.05);
  check(
    'every stage Final Boss is 5x to 10x stronger than normal Wave 3 beasts',
    allInRange && hp(1) < hp(5) && hp(5) < hp(10) && hp(10) < hp(15),
    `ratios S1=${ratio(1)}x S5=${ratio(5)}x S10=${ratio(10)}x S20=${ratio(20)}x`,
  );
}

// 9b. Worlds: 10 worlds × 10 stages = 100 stages, each world ends on a boss.
{
  check('campaign has 100 stages in 10 worlds of 10', MAX_STAGE === 100 && WORLDS.length === 10 && WORLDS.every((w) => w.lastStage - w.firstStage === 9));
  check('stages map to worlds in order', worldOf(1).index === 1 && worldOf(10).index === 1 && worldOf(11).index === 2 && worldOf(100).index === 10);
  check('stage labels read world-stage', stageLabel(23) === '3-3' && stageInWorld(30) === 10 && stageLabel(100) === '10-10');
  check('every world has unique id and ends on a boss stage', new Set(WORLDS.map((w) => w.id)).size === 10 && WORLDS.every((w) => isBossStage(w.lastStage)));
  check('all 100 stages build 3 waves', Array.from({ length: MAX_STAGE }, (_, i) => buildStageDef(i + 1, pool)).every((d) => d.waves.length === 3));
}

// 10. Wave runner: waves start in order, every stage spawns a Final Boss, and infinite reinforcements continue while Enemy Fort HP > 0.
const stageConfig: BattleConfig = { ...config, playerFortHp: 1_000_000, startingPoints: 0 };
const runStage = (stage: number, maxTicks = 5000) => {
  const def = buildStageDef(stage, pool);
  const s = createStageSession(stageConfig, catalog, def);
  // Enemies stay and siege the fort until killed, so defend every lane.
  for (const lane of [0, 1, 2, 3, 4] as const) s.queue({ type: 'summon', monsterId: 'tower', lane });
  const all: BattleEvent[] = [];
  let bossHp = 0;
  for (let i = 0; i < maxTicks && s.state.outcome === 'ongoing'; i++) {
    all.push(...s.step());
    const boss = s.state.units.find((u) => u.isBoss);
    if (boss) bossHp = Math.max(bossHp, boss.maxHp);
  }
  return { s, def, all, bossHp };
};
{
  const { s, all, bossHp } = runStage(5, 5000);
  const started = all.flatMap((e) => (e.type === 'waveStarted' ? [e.difficulty] : []));
  check('waves start Easy → Medium → Hard to Break', started.join(',') === 'Easy,Medium,Hard to Break', started.join(','));
  const boss = all.find((e) => e.type === 'bossIncoming');
  check('bossIncoming fires on a boss stage', boss?.type === 'bossIncoming' && boss.tier === 1);
  const expectedBossHp = Math.round(catalog.lion!.durability * (bossScale(5).hp ?? 1));
  check('boss spawns with tier-scaled HP', bossHp === expectedBossHp, `maxHp=${bossHp}`);
  check(
    'infinite enemy beasts keep spawning while Enemy Fort has HP',
    s.state.outcome === 'ongoing' && (s.state.waves?.endlessSpawned ?? 0) >= 5,
    `endless=${s.state.waves?.endlessSpawned ?? 0}`,
  );
  const stage3 = runStage(3, 5000);
  check('regular stages also spawn a Final Boss', stage3.all.some((e) => e.type === 'bossIncoming'));
}

// 11. Replays stay exact with waves running.
{
  const def = buildStageDef(10, pool);
  const s = createStageSession({ ...config, startingPoints: 30 }, catalog, def);
  for (let t = 0; t < 2000 && s.state.outcome === 'ongoing'; t++) {
    if (t % 45 === 0) s.queue({ type: 'summon', monsterId: t % 90 ? 'dog' : 'lion', lane: ((t / 45) % 5) as 0 | 1 | 2 | 3 | 4 });
    s.step();
  }
  const replayed = runReplay(s.replayLog, catalog, s.state.tick, stageTickHook(def, catalog));
  check('replay with waves reproduces the run exactly', hashBattleState(replayed.state) === hashBattleState(s.state), `tick=${s.state.tick}`);
}

// 12. Player Tower Defender Hero: short-range arrow attack hits ground & air enemies near the tower only.
{
  const s = createBattleSession({ ...config, startingPoints: 0 }, catalog);
  const farEnemy = spawnUnit(s.state, catalog, 'enemy', 'wall', 2, []);
  if (typeof farEnemy !== 'string') farEnemy.position = 0.6;
  const earlyEvents: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(1500); i++) earlyEvents.push(...s.step());
  check('defender hero ignores enemies outside short range', !earlyEvents.some((e) => e.type === 'heroAttack'));

  const nearFly = spawnUnit(s.state, catalog, 'enemy', 'falcon', 4, []);
  if (typeof nearFly !== 'string') nearFly.position = 0.2;
  const nearEvents: BattleEvent[] = [];
  for (let i = 0; i < ticksFor(2000); i++) nearEvents.push(...s.step());
  const heroHits = nearEvents.filter((e) => e.type === 'heroAttack');
  check(
    'defender hero fires short-range arrows at nearby enemies (incl. air)',
    heroHits.length >= 2 && s.state.defenderHero.shotsFired >= 2,
    `shots=${s.state.defenderHero.shotsFired}`,
  );
}

console.log(failures === 0 ? '\nAll simulation checks passed.' : `\n${failures} check(s) failed.`);
if (failures > 0) throw new Error(`${failures} simulation check(s) failed`);
