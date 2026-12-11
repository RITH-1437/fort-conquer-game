/**
 * Headless checks (plain Node, no Phaser) for the player profile and Monster Lab rules.
 * Run: npm run check:profile
 */
import * as P from './profile.ts';
import { FUSION_RECIPES } from '../../data/fusion/recipes.ts';
import { MONSTER_CATALOG } from '../../data/monsters/catalog.ts';
import type { FusionRecipe } from '../../core/types.ts';

let fails = 0;
const ok = (name: string, cond: boolean, d = ''): void => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${d ? '  (' + d + ')' : ''}`);
  if (!cond) fails++;
};
const apex = FUSION_RECIPES.find((r: FusionRecipe) => r.result === 'apexChimera')!;
let p = P.newProfile();
ok('new profile: 3 of each base beast, no hybrids', P.ownedCount(p, 'dog') === 3 && Object.keys(p.hybrids).length === 0);
ok('can fuse Apex Chimera at start', P.fuseBlock(p, apex) === null);
p = P.fuse(p, apex);
ok('first fusion unlocks tier 1 and consumes ingredients', P.hybridTier(p, 'apexChimera') === 1 && P.ownedCount(p, 'tiger') === 2 && P.ownedCount(p, 'dog') === 2);
p = P.fuse(p, apex);
ok('second fusion upgrades to ★2', P.hybridTier(p, 'apexChimera') === 2);
p = P.fuse(p, apex); p = P.fuse(p, apex);
ok('runs out of ingredients and blocks', P.fuseBlock(p, apex) === 'missing-ingredients' && P.hybridTier(p, 'apexChimera') === 3, `tier=${P.hybridTier(p,'apexChimera')}`);
const blocked = P.fuse(p, apex);
ok('blocked fuse changes nothing', blocked === p);
let q = P.addBeasts(P.newProfile(), { tiger: 20, lion: 20, dog: 20 });
for (let i = 0; i < 10; i++) q = P.fuse(q, apex);
ok('tier caps at 5', P.hybridTier(q, 'apexChimera') === 5 && P.fuseBlock(q, apex) === 'max-tier');
const cat = P.tieredCatalog(q, MONSTER_CATALOG);
ok('★5 hybrid is stronger in battle', cat.apexChimera!.durability === Math.round(MONSTER_CATALOG.apexChimera!.durability * 1.8) && cat.apexChimera!.name.endsWith('★5'));
ok('base beasts untouched by tiers', cat.dog === MONSTER_CATALOG.dog);
const deck = P.battleDeck(q, cat);
ok('deck has 6 cards incl. unlocked hybrid', deck.length === 6 && deck.includes('apexChimera'), deck.join(','));
ok('fresh deck is 6 base beasts', P.battleDeck(P.newProfile(), MONSTER_CATALOG).length === 6);
let r = P.recordBattle(P.newProfile(), 1, true);
ok('win Stage 1 (boss): +2 each, stagesCleared 1', r.stagesCleared === 1 && P.ownedCount(r, 'dog') === 5 && P.nextStage(r) === 2);
r = P.recordBattle(r, 2, false);
ok('defeat: small reward, no progress', r.stagesCleared === 1 && P.ownedCount(r, 'dog') === 6);
// Same-type rule: walk + walk + walk or fly + fly + fly only; repeats allowed.
ok('walk + walk + walk is one type', !P.mixesMovement(['tiger', 'lion', 'dog']));
ok('fly + fly + fly is one type', !P.mixesMovement(['dragon', 'falcon', 'angel']));
ok('walk + fly is mixed', P.mixesMovement(['falcon', 'angel', 'dog']));
const mixed: FusionRecipe = { ...apex, ingredients: ['tiger', 'falcon', 'dog'] };
ok('mixed walk + fly recipe is blocked', P.fuseBlock(P.newProfile(), mixed) === 'mixed-movement');
ok('blocked mixed fuse changes nothing', P.fuse(P.newProfile(), mixed).beasts.falcon === 3);
const repeat: FusionRecipe = { ...apex, result: 'ironGale', ingredients: ['tiger', 'tiger', 'dog'] };
const afterRepeat = P.fuse(P.newProfile(), repeat);
ok('repeat recipe (Tiger + Tiger + Hound) fuses and uses 2 Tigers', P.hybridTier(afterRepeat, 'ironGale') === 1 && P.ownedCount(afterRepeat, 'tiger') === 1 && P.ownedCount(afterRepeat, 'dog') === 2);
const oneTiger = P.addBeasts(P.newProfile(), { tiger: -2 });
ok('repeat recipe needs 2 of the beast', P.fuseBlock(oneTiger, repeat) === 'missing-ingredients');

console.log(fails ? `\n${fails} profile check(s) failed.` : '\nAll profile checks passed.');
if (fails > 0) throw new Error(`${fails} profile check(s) failed`);
