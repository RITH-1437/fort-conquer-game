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
// Fresh player: only the Dog, no coins, generator level 1.
const fresh = P.newProfile();
ok('new profile owns only the Dog', fresh.unlocked.length === 1 && fresh.unlocked[0] === 'dog' && P.ownedCount(fresh, 'dog') === 3 && P.ownedCount(fresh, 'tiger') === 0);
ok('new profile: no coins, generator Lv 1, no hybrids', fresh.coins === 0 && fresh.generatorLevel === 1 && Object.keys(fresh.hybrids).length === 0);
ok('Stage 1 deck is only the Dog', P.battleDeck(fresh, MONSTER_CATALOG).join(',') === 'dog');
ok('Apex Chimera needs beasts a new player lacks', P.fuseBlock(fresh, apex) === 'missing-ingredients');

// Store: coins buy beasts that are unlocked for the next stage.
ok('Tiger is locked in the Store at Stage 1', P.beastBlock(fresh, 'tiger') === 'locked');
ok('Boar blocked while storage is full', P.beastBlock(fresh, 'boar') === 'storage-full');
ok('Boar needs coins when there is room', P.beastBlock({ ...fresh, fortLevel: 2 }, 'boar') === 'coins');
// Fort Lv3 = 7 storage slots, so rewards are not capped here.
let s1 = P.recordBattle({ ...fresh, fortLevel: 3 }, 1, true);
ok('win Stage 1: coins, +2 Dogs, stage cleared', s1.coins === P.coinReward(1, true) && s1.coins > 0 && P.ownedCount(s1, 'dog') === 5 && P.nextStage(s1) === 2, `coins ${s1.coins}`);
const boarPrice = P.beastPrice(s1, 'boar');
s1 = P.buyBeast(s1, 'boar');
ok('buying Boar adds it to the deck and spends coins', P.isUnlocked(s1, 'boar') && P.ownedCount(s1, 'boar') === 1 && s1.coins === P.coinReward(1, true) - boarPrice);
ok('deck now Dog + Boar', P.battleDeck(s1, MONSTER_CATALOG).join(',') === 'dog,boar');
ok('owned beast: extra copy costs half', P.beastPrice(s1, 'boar') === Math.ceil(boarPrice / 2));
const broke = { ...s1, coins: 0 };
ok('buy without coins changes nothing', P.buyBeast(broke, 'boar') === broke);
const lost = P.recordBattle(s1, 2, false);
ok('defeat: a few coins, +1 cheapest beast, no progress', lost.stagesCleared === 1 && lost.coins === s1.coins + 4 && P.ownedCount(lost, 'dog') === 6);

// Generator upgrades bought with coins.
const rich = { ...fresh, coins: 500 };
ok('generator Lv1 → Lv2 costs coins', P.generatorPrice(rich) === P.GENERATOR_COIN_PRICES[2]);
const g2 = P.buyGenerator(rich);
ok('buying generator raises level and rate', g2.generatorLevel === 2 && P.generatorRateOf(g2) === 3 && g2.coins === 500 - P.GENERATOR_COIN_PRICES[2]);
const g3 = P.buyGenerator(g2);
ok('generator caps at Lv3', g3.generatorLevel === 3 && P.generatorBlock(g3) === 'max' && P.buyGenerator(g3) === g3);
ok('generator needs coins', P.generatorBlock(fresh) === 'coins');

// Fort (base) levels: 2000 → 10000 HP, bought with coins.
ok('new profile fort Lv1 = 2000 HP', fresh.fortLevel === 1 && P.fortHpOf(fresh) === 2000);
ok('fort HP table matches spec', P.FORT_HP_BY_LEVEL.join(',') === '2000,2500,3000,4000,5000,6000,7000,8000,9000,10000');
let f = { ...fresh, coins: 10_000 };
const hpSeen: number[] = [P.fortHpOf(f)];
for (let i = 0; i < 12; i++) { f = P.buyFort(f); hpSeen.push(P.fortHpOf(f)); }
ok('fort upgrades step through every level and cap at Lv10 (10000 HP)', f.fortLevel === 10 && P.fortHpOf(f) === 10000 && P.fortBlock(f) === 'max' && new Set(hpSeen).size === 10);
ok('fort upgrade prices rise', P.FORT_COIN_PRICES.every((c, i, a) => i === 0 || c > a[i - 1]!));
ok('fort upgrade needs coins', P.fortBlock(fresh) === 'coins' && P.buyFort(fresh) === fresh);

// Storage level = fort level: 3, 5, 7, 10, 12, 15, 18, 20, 22, 25 beasts.
ok('fort Lv1 = storage Lv1 = 3 beasts', P.storageLevelOf(fresh) === 1 && P.storageCapacity(fresh) === 3);
ok('new player storage is full (3 Dogs)', P.totalOwnedBeasts(fresh) === 3 && P.storageRoom(fresh) === 0);
const fullRich = { ...fresh, coins: 500, stagesCleared: 1 };
ok('extra copy blocked when storage is full', P.beastBlock(fullRich, 'dog') === 'storage-full' && P.buyBeast(fullRich, 'dog') === fullRich);
ok('a new beast is blocked when storage is full', P.beastBlock(fullRich, 'boar') === 'storage-full' && P.buyBeast(fullRich, 'boar') === fullRich);
const winFull = P.recordBattle(fresh, 1, true);
ok('battle rewards stop at storage capacity', P.totalOwnedBeasts(winFull) === 3 && winFull.coins > 0);
const fort2 = { ...fullRich, fortLevel: 2 };
ok('storage table matches spec', P.STORAGE_BY_LEVEL.join(',') === '3,5,7,10,12,15,18,20,22,25');
ok('fort Lv2 = storage Lv2 = 5 beasts', P.storageCapacity(fort2) === 5 && P.storageRoom(fort2) === 2);
ok('fort Lv3 holds 7', P.storageCapacity({ ...fresh, fortLevel: 3 }) === 7);
const bought = P.buyBeast(P.buyBeast(fort2, 'boar'), 'boar');
ok('with room, buying adds Lab copies until full', P.ownedCount(bought, 'boar') === 2 && P.totalOwnedBeasts(bought) === 5 && P.storageRoom(bought) === 0);
ok('fort Lv10 holds 25 beasts', P.storageCapacity({ ...fresh, fortLevel: 10 }) === 25);

// Lab fusion with a full collection.
const all = ['dog', 'tiger', 'lion', 'falcon', 'angel', 'dragon', 'boar', 'gorilla', 'bat', 'phoenix'];
let p = P.addBeasts({ ...fresh, unlocked: all }, { tiger: 3, lion: 3, dog: 0 });
ok('can fuse Apex Chimera with ingredients', P.fuseBlock(p, apex) === null);
p = P.fuse(p, apex);
ok('first fusion unlocks tier 1 and consumes ingredients', P.hybridTier(p, 'apexChimera') === 1 && P.ownedCount(p, 'tiger') === 2 && P.ownedCount(p, 'dog') === 2);
p = P.fuse(p, apex);
ok('second fusion upgrades to ★2', P.hybridTier(p, 'apexChimera') === 2);
p = P.fuse(p, apex); p = P.fuse(p, apex);
ok('runs out of ingredients and blocks', P.fuseBlock(p, apex) === 'missing-ingredients' && P.hybridTier(p, 'apexChimera') === 3, `tier=${P.hybridTier(p,'apexChimera')}`);
const blocked = P.fuse(p, apex);
ok('blocked fuse changes nothing', blocked === p);
let q = P.addBeasts({ ...fresh, unlocked: all }, { tiger: 20, lion: 20, dog: 20 });
for (let i = 0; i < 10; i++) q = P.fuse(q, apex);
ok('tier caps at 5', P.hybridTier(q, 'apexChimera') === 5 && P.fuseBlock(q, apex) === 'max-tier');
const cat = P.tieredCatalog(q, MONSTER_CATALOG);
ok('★5 hybrid is stronger in battle', cat.apexChimera!.durability === Math.round(MONSTER_CATALOG.apexChimera!.durability * 1.8) && cat.apexChimera!.name.endsWith('★5'));
ok('base beasts untouched by tiers', cat.dog === MONSTER_CATALOG.dog);
const deck = P.battleDeck(q, cat);
ok('deck holds only beasts in storage plus hybrids', deck.join(',') === 'dog,tiger,lion,apexChimera', deck.join(','));
const many = P.addBeasts({ ...q, fortLevel: 10 }, { boar: 1, bat: 1, falcon: 1, angel: 1, gorilla: 1, phoenix: 1, dragon: 1 });
const big = P.battleDeck(many, cat);
ok('deck caps at 6: hybrid + cheapest + strongest', big.length === 6 && big[0] === 'dog' && big.includes('dragon') && big.includes('apexChimera'), big.join(','));

// User rule: 3 beasts fused into 1 hybrid leave 1 card for battle.
const trio = { ...fresh, beasts: { tiger: 2, dog: 1 } };
const ironGaleRecipe = FUSION_RECIPES.find((r: FusionRecipe) => r.result === 'ironGale')!;
const fusedTrio = P.fuse(trio, ironGaleRecipe);
ok('3 beasts fuse into 1: deck has only the hybrid', P.battleDeck(fusedTrio, MONSTER_CATALOG).join(',') === 'ironGale', P.battleDeck(fusedTrio, MONSTER_CATALOG).join(','));
ok('a hybrid takes 1 storage slot (3 → 1)', P.totalOwnedBeasts(trio) === 3 && P.totalOwnedBeasts(fusedTrio) === 1);

// Same-type rule: walk + walk + walk or fly + fly + fly only; repeats allowed.
ok('walk + walk + walk is one type', !P.mixesMovement(['tiger', 'lion', 'dog']));
ok('fly + fly + fly is one type', !P.mixesMovement(['dragon', 'falcon', 'angel']));
ok('walk + fly is mixed', P.mixesMovement(['falcon', 'angel', 'dog']));
const mixed: FusionRecipe = { ...apex, ingredients: ['tiger', 'falcon', 'dog'] };
const stocked = P.addBeasts(fresh, { tiger: 3, falcon: 3 });
ok('mixed walk + fly recipe is blocked', P.fuseBlock(stocked, mixed) === 'mixed-movement');
ok('blocked mixed fuse changes nothing', P.fuse(stocked, mixed) === stocked);
const repeat: FusionRecipe = { ...apex, result: 'ironGale', ingredients: ['tiger', 'tiger', 'dog'] };
const afterRepeat = P.fuse(stocked, repeat);
ok('repeat recipe (Tiger + Tiger + Hound) fuses and uses 2 Tigers', P.hybridTier(afterRepeat, 'ironGale') === 1 && P.ownedCount(afterRepeat, 'tiger') === 1 && P.ownedCount(afterRepeat, 'dog') === 2);
const oneTiger = P.addBeasts(stocked, { tiger: -2 });
ok('repeat recipe needs 2 of the beast', P.fuseBlock(oneTiger, repeat) === 'missing-ingredients');

console.log(fails ? `\n${fails} profile check(s) failed.` : '\nAll profile checks passed.');
if (fails > 0) throw new Error(`${fails} profile check(s) failed`);
