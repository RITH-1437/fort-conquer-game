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
import { FUSION_RECIPES } from '../src/data/fusion/recipes.ts';
import { HYBRID_MONSTERS } from '../src/data/fusion/hybrids.ts';
import { COST_ANCHORS, costForStats, hybridCost } from '../src/data/fusion/cost.ts';
import {
  indexRecipes,
  matchRecipe,
  previewFusion,
  recipeKey,
} from '../src/data/fusion/matcher.ts';
import {
  inheritsBody,
  inheritsCadence,
  inheritsElement,
  inheritsSkill,
} from '../src/data/fusion/anatomy.ts';
import { LAYERS } from '../src/data/traits.ts';
import {
  GENERATOR_UPGRADE_COSTS,
  STORE_BY_TYPE,
  STORE_ITEMS,
  STORE_TABS,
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

// 5. Order independence: every permutation matches the same recipe.
const permutations = <T>(xs: readonly T[]): T[][] =>
  xs.length <= 1
    ? [[...xs]]
    : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));

for (const r of FUSION_RECIPES) {
  const perms = permutations(r.ingredients);
  const matched = perms.filter((p) => matchRecipe(FUSION_RECIPES, p as [string, string, string]) === r);
  check(`recipe ${r.id} matches in all 6 orders`, matched.length === perms.length, `${matched.length}/${perms.length}`);
}

// 6. No two recipes share the same multiset.
{
  const keys = new Map<string, string>();
  for (const r of FUSION_RECIPES) {
    const key = recipeKey(r.ingredients);
    check(`recipe ${r.id} multiset unique`, !keys.has(key), key);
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
  const apex = matchRecipe(FUSION_RECIPES, ['dog', 'tiger', 'lion']);
  check('Tiger + Lion + Dog → Apex Chimera (any order)', apex?.result === 'apexChimera');
  const seraphic = matchRecipe(FUSION_RECIPES, ['angel', 'dragon', 'falcon']);
  check('Dragon + Falcon + Angel → Seraphic Dragon (any order)', seraphic?.result === 'seraphicDragon');
}

// 11. Lab preview reports consumed inputs and rejects bad combos.
{
  const ok = previewFusion(FUSION_RECIPES, ['lion', 'dog', 'tiger']);
  check('preview consumes exactly the 3 inputs', ok.consumed.length === 3, ok.consumed.join(','));
  check('preview exposes all 3 anatomy parts', ok.anatomy !== null);
  const repeat = previewFusion(FUSION_RECIPES, ['dog', 'tiger', 'tiger']);
  check('preview accepts repeated beasts (Tiger + Tiger + Dog → Iron Gale)', repeat.recipe?.result === 'ironGale' && repeat.consumed.length === 3);
  const dupNone = previewFusion(FUSION_RECIPES, ['dog', 'dog', 'tiger']);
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
}

const summarize = (m: MonsterDef): string =>
  `${m.id}:${m.cost}pt/${m.movement}/${m.element}/${m.durability}hp`;

console.log(`\nRoster (${ALL_MONSTERS.length}):`);
for (const m of ALL_MONSTERS) console.log(`  ${summarize(m)}`);

console.log(failures === 0 ? '\nAll data checks passed.' : `\n${failures} check(s) failed.`);
if (failures > 0) throw new Error(`${failures} data check(s) failed`);
