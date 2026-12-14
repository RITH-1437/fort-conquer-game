/**
 * Balance & fusion validation (Tasks 03/04). Owner: Codex.
 * Run: npm run check:data
 *
 * Proves the roster and fusion data are internally consistent:
 * cost curve anchors, recipe references, order-independence, anatomy trait
 * inheritance, ingredient consumption, dead-end fusions and enemy pool coverage.
 *
 * Exits non-zero on any failure so it can gate a build.
 */
import { ALL_MONSTERS, ENEMY_POOL, MONSTER_CATALOG } from '../src/data/monsters/catalog.ts';
import { enemyPoolForStage, STARTER_BEASTS, storeBeastsAt, storeUnlockStage } from '../src/data/monsters/unlocks.ts';
import { BASE_MONSTERS } from '../src/data/monsters/base.ts';
import { buildStageDef } from '../src/core/waves/stages.ts';
import { DEFAULT_BATTLE_CONFIG } from '../src/core/battle/config.ts';
import { FUSION_RECIPES } from '../src/data/fusion/recipes.ts';
import { HYBRID_MONSTERS } from '../src/data/fusion/hybrids.ts';
import { COST_ANCHORS, costForStats, hybridCost } from '../src/data/fusion/cost.ts';
import {
  indexRecipes,
  matchRecipe,
  previewFusion,
  recipeKey,
} from '../src/data/fusion/matcher.ts';
import { groupMonstersByStrengthLevel } from '../src/data/monsters/strength.ts';
import {
  inheritsBody,
  inheritsCadence,
  inheritsElement,
  inheritsSkill,
} from '../src/data/fusion/anatomy.ts';
import { LAYERS } from '../src/data/traits.ts';
import {
  GENERATOR_UPGRADE_COSTS,
  MAX_STORAGE_LEVEL,
  STORAGE_CAPACITY_BY_LEVEL,
  STORAGE_UPGRADE_COSTS,
  STORE_BY_TYPE,
  STORE_ITEMS,
  STORE_TABS,
  sellPriceForBase,
  sellPriceForHybrid,
  sellPriceForUpgraded,
  storageCapacityFor,
  storePriceFor,
} from '../src/data/store/store.ts';
import type { MonsterDef } from '../src/core/types.ts';

let failures = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
};

// 1. Cost curve must reproduce the documented baselines.
for (const anchor of COST_ANCHORS) {
  const def = ALL_MONSTERS.find((m) => m.id === anchor.id);
  check(
    `cost anchor ${anchor.id} = ${anchor.expected}`,
    def !== undefined && costForStats(def) === anchor.expected,
    def ? `got ${costForStats(def)}` : 'missing',
  );
}

// 2. Every base monster's authored cost matches its own statline.
for (const m of BASE_MONSTERS) {
  check(`${m.id} cost matches its statline`, m.cost === costForStats(m), `${m.cost} vs ${costForStats(m)}`);
}

// Gorilla is the current two-foot walker; its reach should exceed every quadruped walker.
{
  const gorilla = BASE_MONSTERS.find((m) => m.id === 'gorilla');
  const fourFootWalkers = BASE_MONSTERS.filter((m) => m.movement === 'walk' && m.id !== 'gorilla');
  const maxFourFootRange = Math.max(...fourFootWalkers.map((m) => m.attack.range));
  check(
    'two-foot gorilla outranges four-foot walkers',
    gorilla !== undefined && fourFootWalkers.length > 0 && gorilla.attack.range > maxFourFootRange,
    `gorilla=${gorilla?.attack.range ?? 'missing'}, four-foot max=${maxFourFootRange}`,
  );
}

// 3. Roster integrity.
const ids = new Set<string>();
for (const m of ALL_MONSTERS) {
  check(`${m.id} id unique`, !ids.has(m.id) || m === MONSTER_CATALOG[m.id]);
  ids.add(m.id);
}
check('catalog has 22 base monsters', BASE_MONSTERS.length === 22, `${BASE_MONSTERS.length}`);
check('catalog is fully indexed', Object.keys(MONSTER_CATALOG).length === ALL_MONSTERS.length);

for (const m of ALL_MONSTERS) {
  check(`${m.id} cost >= 2`, m.cost >= 2, `${m.cost}`);
  check(`${m.id} durability > 0`, m.durability > 0);
  check(`${m.id} speed > 0`, m.speed > 0);
  check(`${m.id} attack interval > 0`, m.attack.intervalMs > 0);
  check(`${m.id} breach damage > 0`, m.breachDamage > 0);
  check(`${m.id} summon cooldown > 0`, m.summonCooldownMs > 0, `${m.summonCooldownMs}ms`);
  // A unit's layer must appear in its own attack targets, else it can never
  // fight its own layer, which makes fly-vs-fly matchups impossible.
  check(`${m.id} can hit its own layer`, m.attack.targets.includes(LAYERS[m.movement]), m.attack.targets.join(','));
  // Targeting rule: walk units hit only walk units; fly units hit walk and fly.
  check(
    `${m.id} targets follow walk/fly rule`,
    m.movement === 'walk'
      ? m.attack.targets.length === 1 && m.attack.targets[0] === 'ground'
      : m.attack.targets.includes('ground') && m.attack.targets.includes('air'),
    `${m.movement}: ${m.attack.targets.join(',')}`,
  );
  check(`${m.id} skill element matches body element`, !m.skill || m.skill.element === m.element);
  // Cooldown must scale with power, per docs/combat.md §1.
  check(`${m.id} cooldown scales with cost`, m.summonCooldownMs >= m.cost * 400, `${m.summonCooldownMs}ms for cost ${m.cost}`);
}

// 4. Recipe references resolve.
for (const r of FUSION_RECIPES) {
  for (const id of r.ingredients) {
    check(`recipe ${r.id} ingredient ${id} exists`, MONSTER_CATALOG[id] !== undefined);
  }
  for (const [part, id] of Object.entries(r.anatomy)) {
    check(
      `recipe ${r.id} ${part} contributor is an ingredient`,
      (r.ingredients as readonly string[]).includes(id),
      id,
    );
  }
  check(`recipe ${r.id} result exists`, MONSTER_CATALOG[r.result] !== undefined);
  check(`recipe ${r.id} result is a Hybrid`, MONSTER_CATALOG[r.result]?.type === 'Hybrid');
  // Same-type rule: all walk or all fly (repeats allowed), and the hybrid moves the same way.
  const moves = new Set(r.ingredients.map((id) => MONSTER_CATALOG[id]?.movement));
  check(`recipe ${r.id} uses one movement type`, moves.size === 1, r.ingredients.join('+'));
  check(`recipe ${r.id} hybrid moves like its ingredients`, moves.has(MONSTER_CATALOG[r.result]?.movement));
  check(`recipe ${r.id} has 3 inputs`, r.ingredients.length === 3);
}

// 5. Slot order is significant: Head / Body / Limbs are exact ordered slots.
{
  const dogLionTiger = matchRecipe(FUSION_RECIPES, ['dog', 'lion', 'tiger']);
  const lionDogTiger = matchRecipe(FUSION_RECIPES, ['lion', 'dog', 'tiger']);
  check('ordered fusion differentiates Dog+Lion+Tiger', dogLionTiger?.result !== lionDogTiger?.result);
  check('Tiger+Lion+Dog maps to Apex Chimera', matchRecipe(FUSION_RECIPES, ['tiger', 'lion', 'dog'])?.result === 'apexChimera');
  check('Dragon+Falcon+Angel maps to Seraphic Dragon', matchRecipe(FUSION_RECIPES, ['dragon', 'falcon', 'angel'])?.result === 'seraphicDragon');

  const walkerOrders: readonly [string, string, string][] = [
    ['dog', 'lion', 'tiger'],
    ['lion', 'dog', 'tiger'],
    ['lion', 'tiger', 'dog'],
    ['dog', 'tiger', 'lion'],
    ['tiger', 'dog', 'lion'],
    ['tiger', 'lion', 'dog'],
  ];
  check(
    'all 6 Dog/Lion/Tiger ordered combinations resolve',
    walkerOrders.every((ids) => matchRecipe(FUSION_RECIPES, ids as [string, string, string]) !== null),
  );

  const flierOrders: readonly [string, string, string][] = [
    ['dragon', 'falcon', 'angel'],
    ['falcon', 'dragon', 'angel'],
    ['angel', 'dragon', 'falcon'],
    ['dragon', 'angel', 'falcon'],
    ['falcon', 'angel', 'dragon'],
    ['angel', 'falcon', 'dragon'],
  ];
  check(
    'all 6 Dragon/Falcon/Angel ordered combinations resolve',
    flierOrders.every((ids) => matchRecipe(FUSION_RECIPES, ids as [string, string, string]) !== null),
  );
}

// 6. No two recipes share the same ordered slot key.
{
  const keys = new Map<string, string>();
  for (const r of FUSION_RECIPES) {
    const key = recipeKey(r.ingredients);
    check(`recipe ${r.id} ordered key unique`, !keys.has(key), key);
    keys.set(key, r.id);
  }
}

// 7. Anatomy inheritance: the hybrid really inherits Head / Body / Limbs.
for (const r of FUSION_RECIPES) {
  const hybrid = MONSTER_CATALOG[r.result];
  const head = MONSTER_CATALOG[r.anatomy.head];
  const body = MONSTER_CATALOG[r.anatomy.body];
  const limbs = MONSTER_CATALOG[r.anatomy.limbs];
  if (!hybrid || !head || !body || !limbs) {
    check(`recipe ${r.id} anatomy resolves`, false);
    continue;
  }
  check(`recipe ${r.id} hybrid inherits Head element`, inheritsElement(hybrid, head), `${hybrid.element} vs ${head.element}`);
  check(`recipe ${r.id} hybrid inherits Head skill`, inheritsSkill(hybrid, head));
  check(`recipe ${r.id} hybrid inherits Body frame`, inheritsBody(hybrid, body), `${hybrid.movement}/${hybrid.durability} vs ${body.movement}/${body.durability}`);
  check(`recipe ${r.id} hybrid inherits Limbs cadence`, inheritsCadence(hybrid, limbs), `${hybrid.attack.intervalMs}ms vs ${limbs.attack.intervalMs}ms`);
}

// 8. Hybrid cost is derived, not authored.
for (const h of HYBRID_MONSTERS) {
  check(`hybrid ${h.id} cost matches curve`, h.cost === hybridCost({ ...h, cost: 0 }), `${h.cost}`);
}

// 9. No dead-end fusions: every hybrid is reachable from a recipe, every recipe produces a valid hybrid, no duplicates.
{
  const results = new Set(FUSION_RECIPES.map((r) => r.result));
  for (const h of HYBRID_MONSTERS) {
    check(`hybrid ${h.id} is reachable from a recipe`, results.has(h.id));
  }
  const index = indexRecipes(FUSION_RECIPES);
  check('recipe index size matches recipes', index.size === FUSION_RECIPES.length, `${index.size}`);
}

// 10. Documented recipes must exist by name.
{
  const apex = matchRecipe(FUSION_RECIPES, ['tiger', 'lion', 'dog']);
  check('Tiger + Lion + Dog → Apex Chimera', apex?.result === 'apexChimera');
  const seraphic = matchRecipe(FUSION_RECIPES, ['dragon', 'falcon', 'angel']);
  check('Dragon + Falcon + Angel → Seraphic Dragon', seraphic?.result === 'seraphicDragon');
}

// 11. Lab preview reports consumed inputs and rejects bad combos.
{
  const ok = previewFusion(FUSION_RECIPES, ['lion', 'dog', 'tiger']);
  check('preview consumes exactly the 3 inputs', ok.consumed.length === 3, ok.consumed.join(','));
  check('preview exposes all 3 anatomy parts', ok.anatomy !== null);
  const repeat = previewFusion(FUSION_RECIPES, ['tiger', 'tiger', 'dog']);
  check('preview accepts ordered repeated beasts', repeat.recipe?.result === 'ironGale' && repeat.consumed.length === 3);
  const savage = previewFusion(FUSION_RECIPES, ['dog', 'dog', 'tiger']);
  check('Dog + Dog + Tiger repeat fusion succeeds', savage.recipe?.result === 'savageHound');
  check('Dog + Dog + Tiger consumes exactly 2 Dogs and 1 Tiger',
    savage.consumed.filter((id) => id === 'dog').length === 2 &&
    savage.consumed.filter((id) => id === 'tiger').length === 1);
  const dupNone = previewFusion(FUSION_RECIPES, ['dog', 'dog', 'horse']);
  check('preview reports no-recipe for an unknown repeat combo', dupNone.reason === 'no-recipe');
  const none = previewFusion(FUSION_RECIPES, ['angel', 'dragon', 'lion']);
  check('preview reports no-recipe for unknown combos', none.reason === 'no-recipe');
}

// 12. Enemy pool references and wave usability.
{
  const pool = ENEMY_POOL;
  const all = [...pool.walkers, ...pool.fliers, ...pool.elites, pool.warden, pool.boss];
  for (const id of all) check(`enemy pool id ${id} exists`, MONSTER_CATALOG[id] !== undefined);
  for (const id of pool.walkers) check(`pool walker ${id} is walk`, MONSTER_CATALOG[id]?.movement === 'walk');
  for (const id of pool.fliers) check(`pool flier ${id} is fly`, MONSTER_CATALOG[id]?.movement === 'fly');
  check('pool has enough walkers to avoid repeats', pool.walkers.length >= 2, `${pool.walkers.length}`);
  check('pool warden is not the milestone boss', pool.warden !== pool.boss);
}

// 12b. Unlock schedule: only weak beasts early; enemies one stage behind the Store.
{
  for (const m of BASE_MONSTERS) check(`${m.id} has an unlock stage`, Number.isFinite(storeUnlockStage(m.id)));
  check('a new player owns only the Dog', STARTER_BEASTS.length === 1 && STARTER_BEASTS[0] === 'dog');
  check('Stage 1 Store offers ONLY Dog (Scout Hound)', storeBeastsAt(1).map((m) => m.id).join(',') === 'dog', storeBeastsAt(1).map((m) => m.id).join(','));
  const s1 = enemyPoolForStage(1);
  const s1ids = [...s1.walkers, ...s1.fliers, ...s1.elites, s1.warden, s1.boss];
  check('Stage 1 enemies are only the Dog', s1ids.every((id) => id === 'dog'), s1ids.join(','));
  for (let stage = 1; stage <= 20; stage++) {
    const pool = enemyPoolForStage(stage);
    const firstEnemyFlier = pool.fliers.concat(pool.elites, [pool.boss]).filter((id) => MONSTER_CATALOG[id]?.movement === 'fly');
    const playerCanOwnFlier = storeBeastsAt(stage - 1).some((m) => m.movement === 'fly');
    if (firstEnemyFlier.length > 0) check(`stage ${stage}: enemy fliers only after the Store offered a flier`, playerCanOwnFlier);
  }
  const stageNineFinal = buildStageDef(9, enemyPoolForStage(9)).waves[2]!;
  const finalEnemies = stageNineFinal.spawns.map((spawn) => spawn.monsterId);
  check(
    'Stage 9 final wave mixes four-foot, two-foot, and flying enemies',
    finalEnemies.some((id) => id !== 'gorilla' && MONSTER_CATALOG[id]?.movement === 'walk') &&
      finalEnemies.includes('gorilla') &&
      finalEnemies.some((id) => MONSTER_CATALOG[id]?.movement === 'fly'),
  );
  // Stage bosses vary: walk and fly alternate, no back-to-back repeats, milestones stay strong.
  {
    const bosses = Array.from({ length: 100 }, (_, i) => enemyPoolForStage(i + 1).boss);
    const flyBosses = bosses.filter((id) => MONSTER_CATALOG[id]?.movement === 'fly').length;
    const repeats = bosses.filter((id, i) => i > 0 && id === bosses[i - 1]).length;
    check('stage bosses are not mostly fliers (30-70% fly)', flyBosses >= 30 && flyBosses <= 70, `${flyBosses}/100 fly`);
    check('stage bosses rarely repeat back to back', repeats <= 1, `${repeats} repeats`);
    check('stage bosses use at least 12 different beasts', new Set(bosses).size >= 12, `${new Set(bosses).size} distinct`);
    const weakMilestones = [10, 15, 20, 25, 30, 40, 50, 75, 100].filter((st) => (MONSTER_CATALOG[bosses[st - 1]!]?.cost ?? 0) < 6);
    check('milestone bosses from stage 10 cost 6+', weakMilestones.length === 0, weakMilestones.join(','));
  }
  check('stronger beasts unlock later', storeUnlockStage('dragon') > storeUnlockStage('lion') && storeUnlockStage('lion') > storeUnlockStage('dog'));
  check('full enemy pool keeps a distinct warden and boss', ENEMY_POOL.warden !== ENEMY_POOL.boss);
}

// 13. Drawability: every monster can be summoned from a full point pool.
{
  const cheapest = Math.min(...ALL_MONSTERS.map((m) => m.cost));
  const priciest = Math.max(...ALL_MONSTERS.map((m) => m.cost));
  check('cheapest unit is affordable early', cheapest <= 4, `cheapest ${cheapest}`);
  check('every unit affordable under the 99 point cap', priciest <= 99, `priciest ${priciest}`);
}

// Strength tiers: all three cost bands are populated and balanced.
{
  const tiers = groupMonstersByStrengthLevel(ALL_MONSTERS);
  check('strength Level 1 Weak band is populated', tiers[1].length > 0);
  check('strength Level 2 Medium band is populated', tiers[2].length > 0);
  check('strength Level 3 Strong band is populated', tiers[3].length > 0);
  for (const m of ALL_MONSTERS) {
    const level = m.cost >= 8 ? 3 : m.cost >= 5 ? 2 : 1;
    check(`${m.id} strength tier matches cost band`, tiers[level].some((tierMonster) => tierMonster.id === m.id));
  }
}

// Store economy: grouping, pricing and generator upgrades (Task 04).
{
  // Every base monster is purchasable exactly once; hybrids are Lab-only.
  check('store lists exactly the base roster', STORE_ITEMS.length === BASE_MONSTERS.length, `${STORE_ITEMS.length}`);
  for (const m of BASE_MONSTERS) {
    check(`store lists ${m.id}`, STORE_ITEMS.some((i) => i.monsterId === m.id));
  }
  for (const h of HYBRID_MONSTERS) {
    check(`hybrid ${h.id} is not sold in the store`, !STORE_ITEMS.some((i) => i.monsterId === h.id));
  }

  // Every store item resolves and is priced from its battle cost.
  for (const item of STORE_ITEMS) {
    const def = MONSTER_CATALOG[item.monsterId];
    check(`store item ${item.monsterId} resolves`, def !== undefined);
    if (!def) continue;
    check(`store item ${item.monsterId} type matches catalog`, item.type === def.type, `${item.type} vs ${def.type}`);
    check(`store item ${item.monsterId} price derives from cost`, item.price === def.cost * 2, `${item.price}`);
    check(`store item ${item.monsterId} price equals storePriceFor`, item.price === storePriceFor(item.monsterId));
  }

  // Grouping is exact: every item lands in its own type bucket, none are lost.
  const grouped = STORE_TABS.flatMap((t) => STORE_BY_TYPE[t]);
  check('every store item is reachable through a tab', grouped.length === STORE_ITEMS.length, `${grouped.length}`);
  check('no store item appears in two tabs', new Set(grouped.map((i) => i.monsterId)).size === grouped.length);
  for (const tab of STORE_TABS) {
    for (const item of STORE_BY_TYPE[tab]) {
      check(`store tab ${tab} holds only ${tab}`, item.type === tab, `${item.monsterId}:${item.type}`);
    }
  }
  check('Hybrid tab is empty by design', STORE_BY_TYPE.Hybrid.length === 0);
  check('Hybrid is not a rendered tab', !STORE_TABS.includes('Hybrid'));
  check('store has 4 type tabs', STORE_TABS.length === 4, STORE_TABS.join(','));

  // Generator upgrade path: priced across all 10 levels (2..10), strictly increasing.
  const genLevels = [2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
  for (const lv of genLevels) {
    check(`generator upgrade to L${lv} is priced`, GENERATOR_UPGRADE_COSTS[lv] > 0, `${GENERATOR_UPGRADE_COSTS[lv]}`);
  }
  check(
    'generator upgrades strictly increase across levels 2..10',
    genLevels.every((lv, i) => i === 0 || GENERATOR_UPGRADE_COSTS[lv] > GENERATOR_UPGRADE_COSTS[genLevels[i - 1]!]),
    genLevels.map((lv) => GENERATOR_UPGRADE_COSTS[lv]).join(' -> '),
  );
  check(
    'in-battle generator costs (core BattleConfig) match the store table',
    genLevels.every((lv) => DEFAULT_BATTLE_CONFIG.generatorUpgradeCosts[lv] === GENERATOR_UPGRADE_COSTS[lv]),
    `core ${genLevels.map((lv) => DEFAULT_BATTLE_CONFIG.generatorUpgradeCosts[lv]).join('/')} vs store ${genLevels.map((lv) => GENERATOR_UPGRADE_COSTS[lv]).join('/')}`,
  );

  check('base sell-back is 50%-70% of store price',
    BASE_MONSTERS.every((m) => {
      const price = sellPriceForBase(m.id);
      return price >= storePriceFor(m.id) * 0.5 && price <= storePriceFor(m.id) * 0.7;
    }));
  check('upgraded sell-back is 120% of store price',
    BASE_MONSTERS.every((m) => sellPriceForUpgraded(m.id) === Math.round(storePriceFor(m.id) * 1.2)));
  for (const recipe of FUSION_RECIPES) {
    const ingredientSum = recipe.ingredients.reduce((sum, id) => sum + storePriceFor(id), 0);
    check(`hybrid ${recipe.result} sell-back adds 20%`,
      sellPriceForHybrid(recipe) === Math.round(ingredientSum * 1.2));
  }

  check('storage starts at 3 beasts', STORAGE_CAPACITY_BY_LEVEL[1] === 3);
  check('maximum storage level is 10', MAX_STORAGE_LEVEL === 10);
  for (let level = 1; level <= MAX_STORAGE_LEVEL; level++) {
    check(`storage level ${level} has a capacity`, storageCapacityFor(level) > 0);
  }
  check('storage capacities strictly increase',
    Array.from({ length: MAX_STORAGE_LEVEL - 1 }, (_, i) => i + 1)
      .every((level) => storageCapacityFor(level + 1) > storageCapacityFor(level)));
  for (let level = 2; level <= MAX_STORAGE_LEVEL; level++) {
    check(`storage upgrade to L${level} is priced`, STORAGE_UPGRADE_COSTS[level]! > 0);
  }
  check('storage upgrade costs strictly increase',
    Array.from({ length: MAX_STORAGE_LEVEL - 2 }, (_, i) => i + 2)
      .every((level) => STORAGE_UPGRADE_COSTS[level + 1]! > STORAGE_UPGRADE_COSTS[level]!));
}

const summarize = (m: MonsterDef): string =>
  `${m.id}:${m.cost}pt/${m.movement}/${m.element}/${m.durability}hp`;

console.log(`\nRoster (${ALL_MONSTERS.length}):`);
for (const m of ALL_MONSTERS) console.log(`  ${summarize(m)}`);

console.log(failures === 0 ? '\nAll data checks passed.' : `\n${failures} check(s) failed.`);
if (failures > 0) throw new Error(`${failures} data check(s) failed`);
