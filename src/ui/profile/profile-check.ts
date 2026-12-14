/**
 * Headless checks (plain Node, no Phaser) for the player profile and Monster Lab rules.
 * Run: npm run check:profile
 */
import * as P from './profile.ts';
import { FUSION_RECIPES } from '../../data/fusion/recipes.ts';
import { MONSTER_CATALOG } from '../../data/monsters/catalog.ts';
import { CHANGELOG_ENTRIES } from '../../core/changelog.ts';
import { APP_VERSION_LABEL } from '../../core/version.ts';
import type { FusionRecipe } from '../../core/types.ts';

let fails = 0;
const ok = (name: string, cond: boolean, d = ''): void => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${d ? '  (' + d + ')' : ''}`);
  if (!cond) fails++;
};
const apex = FUSION_RECIPES.find((r: FusionRecipe) => r.result === 'apexChimera')!;
// Fresh player: only 1 Dog (Storage 1/3, leaving 2 free slots!), no coins, generator Lv 1, fort Lv 1 = 1000 HP.
const fresh = P.newProfile();
ok(
  'new profile owns only 1 Dog (Storage 1/3)',
  fresh.unlocked.length === 1 && fresh.unlocked[0] === 'dog' && P.ownedCount(fresh, 'dog') === 1 && P.storageRoom(fresh) === 2,
);
ok('new profile: no coins, generator Lv 1, no hybrids', fresh.coins === 0 && fresh.generatorLevel === 1 && Object.keys(fresh.hybrids).length === 0);
ok('Stage 1 deck is only the Dog', P.battleDeck(fresh, MONSTER_CATALOG).join(',') === 'dog');
ok('Apex Chimera needs beasts a new player lacks', P.fuseBlock(fresh, apex) === 'missing-ingredients');

// Store: Stage 1 opens ONLY Dog; Boar unlocks at Stage 2.
ok('Boar is locked at Stage 1 (Dog-only opening)', P.beastBlock(fresh, 'boar') === 'locked');
ok('Tiger is locked in the Store at Stage 1', P.beastBlock(fresh, 'tiger') === 'locked');
// Winning Stage 1 keeps rewards because Storage starts 1/3!
let s1 = P.recordBattle(fresh, 1, true);
ok(
  'win Stage 1: coins, +2 Dogs (fills 3/3), unlocks Stage 2',
  s1.coins === P.coinReward(1, true) && s1.coins > 0 && P.ownedCount(s1, 'dog') === 3 && P.nextStage(s1) === 2,
  `coins ${s1.coins}`,
);
// With Fort Lv2 (5 storage slots), player can immediately buy Boar after Stage 1.
let s1Room = { ...s1, fortLevel: 2 };
const boarPrice = P.beastPrice(s1Room, 'boar');
s1Room = P.buyBeast(s1Room, 'boar');
ok('buying Boar adds it to the deck and spends coins', P.isUnlocked(s1Room, 'boar') && P.ownedCount(s1Room, 'boar') === 1 && s1Room.coins === s1.coins - boarPrice);
ok('deck now Dog + Boar', P.battleDeck(s1Room, MONSTER_CATALOG).join(',') === 'dog,boar');
ok('owned beast: extra copy costs half', P.beastPrice(s1Room, 'boar') === Math.ceil(boarPrice / 2));
const broke = { ...s1Room, coins: 0 };
ok('buy without coins changes nothing', P.buyBeast(broke, 'boar') === broke);
const lost = P.recordBattle(s1Room, 2, false);
ok('defeat: +4 coins, +1 cheapest beast, no progress', lost.stagesCleared === 1 && lost.coins === s1Room.coins + 4 && P.ownedCount(lost, 'dog') === 4);

// Generator upgrades bought with coins across all 10 levels (1 -> 10/s).
let g = { ...fresh, coins: 5000 };
ok('generator Lv1 starts at 1 pt/s', P.generatorRateOf(g) === 1);
ok('generator Lv1 → Lv2 costs coins', P.generatorPrice(g) === P.GENERATOR_COIN_PRICES[2]);
const ratesSeen: number[] = [P.generatorRateOf(g)];
for (let i = 0; i < 12; i++) {
  g = P.buyGenerator(g);
  if (ratesSeen[ratesSeen.length - 1] !== P.generatorRateOf(g)) ratesSeen.push(P.generatorRateOf(g));
}
ok(
  'generator upgrades across all 10 levels (1 -> 10/s) and caps at Lv10',
  g.generatorLevel === 10 &&
    P.generatorBlock(g) === 'max' &&
    P.buyGenerator(g) === g &&
    ratesSeen.join(',') === '1,2,3,4,5,6,7,8,9,10',
  ratesSeen.join(','),
);
ok('generator needs coins', P.generatorBlock(fresh) === 'coins');

// Fort (Town Hall) levels: Lv1 = 1000 HP → Lv10 = 10000 HP, bought with coins.
ok('new profile fort Lv1 = 1000 HP', fresh.fortLevel === 1 && P.fortHpOf(fresh) === 1000);
ok('fort HP table matches spec', P.FORT_HP_BY_LEVEL.join(',') === '1000,2000,3000,4000,5000,6000,7000,8000,9000,10000');
ok(
  'enemy fort HP scales per stage: Stage 1 = 2000, Stage 6 = 8000, Stage 20 = 22000 (+1000/stage)',
  P.enemyFortHpForStage(1) === 2000 &&
    P.enemyFortHpForStage(6) === 8000 &&
    P.enemyFortHpForStage(20) === 22000 &&
    P.enemyFortHpForStage(7) - P.enemyFortHpForStage(6) === 1000,
);
let f = { ...fresh, coins: 10_000 };
const hpSeen: number[] = [P.fortHpOf(f)];
for (let i = 0; i < 12; i++) {
  f = P.buyFort(f);
  hpSeen.push(P.fortHpOf(f));
}
ok('fort upgrades step through every level and cap at Lv10 (10000 HP)', f.fortLevel === 10 && P.fortHpOf(f) === 10000 && P.fortBlock(f) === 'max' && new Set(hpSeen).size === 10);
ok('fort upgrade prices rise', P.FORT_COIN_PRICES.every((c, i, a) => i === 0 || c > a[i - 1]!));
ok('fort upgrade needs coins', P.fortBlock(fresh) === 'coins' && P.buyFort(fresh) === fresh);

// Storage level = fort level: 3, 5, 7, 10, 12, 15, 18, 20, 22, 25 beasts.
ok('fort Lv1 = storage Lv1 = 3 beasts', P.storageLevelOf(fresh) === 1 && P.storageCapacity(fresh) === 3);
const fullRich = { ...fresh, beasts: { dog: 3 }, coins: 500, stagesCleared: 1 };
ok('extra copy blocked when storage is full', P.beastBlock(fullRich, 'dog') === 'storage-full' && P.buyBeast(fullRich, 'dog') === fullRich);
ok('a new beast is blocked when storage is full', P.beastBlock(fullRich, 'boar') === 'storage-full' && P.buyBeast(fullRich, 'boar') === fullRich);
const winFull = P.recordBattle({ ...fresh, beasts: { dog: 3 } }, 1, true);
ok('battle rewards stop at storage capacity', P.totalOwnedBeasts(winFull) === 3 && winFull.coins > 0);
const fort2 = { ...fullRich, fortLevel: 2 };
ok('storage table matches spec', P.STORAGE_BY_LEVEL.join(',') === '3,5,7,10,12,15,18,20,22,25');
ok('fort Lv2 = storage Lv2 = 5 beasts', P.storageCapacity(fort2) === 5 && P.storageRoom(fort2) === 2);
ok('fort Lv3 holds 7', P.storageCapacity({ ...fresh, fortLevel: 3 }) === 7);
const bought = P.buyBeast(P.buyBeast(fort2, 'boar'), 'boar');
ok('with room, buying adds Lab copies until full', P.ownedCount(bought, 'boar') === 2 && P.totalOwnedBeasts(bought) === 5 && P.storageRoom(bought) === 0);
ok('fort Lv10 holds 25 beasts', P.storageCapacity({ ...fresh, fortLevel: 10 }) === 25);

// Sell-back economy: base beast sells at 60%, hybrid sells at +20% profit over 3 ingredients.
ok('cannot sell your very last beast', !P.canSellBeast(fresh, 'dog') && P.sellBeast(fresh, 'dog') === fresh);
const soldDog = P.sellBeast(fullRich, 'dog');
ok(
  'selling a base beast pays 60% and frees 1 storage slot',
  P.ownedCount(soldDog, 'dog') === 2 && soldDog.coins === fullRich.coins + P.sellBeastPrice('dog'),
);

// Lab fusion with a full collection (★1–★5 via normal fusion; ★5→★6→★7→★8→★9→★10 MAX via 3× same-star only).
const all = ['dog', 'tiger', 'lion', 'falcon', 'angel', 'dragon', 'boar', 'gorilla', 'bat', 'phoenix'];
let p = P.addBeasts({ ...fresh, unlocked: all }, { tiger: 3, lion: 3, dog: 2 });
ok('can fuse Apex Chimera with ingredients', P.fuseBlock(p, apex) === null);
p = P.fuse(p, apex);
ok('first fusion unlocks tier 1 and consumes ingredients', P.hybridTier(p, 'apexChimera') === 1 && P.ownedCount(p, 'tiger') === 2 && P.ownedCount(p, 'dog') === 2);
const soldHybrid = P.sellHybrid(p, apex);
ok(
  'selling a fused hybrid awards +20% over its 3 ingredients and removes it',
  P.hybridTier(soldHybrid, 'apexChimera') === 0 && soldHybrid.coins === p.coins + P.sellHybridPrice(p, apex),
);
p = P.fuse(p, apex);
ok('second fusion upgrades to ★2', P.hybridTier(p, 'apexChimera') === 2);
p = P.fuse(p, apex);
ok('third fusion reaches ★3 and is not tier-capped', P.hybridTier(p, 'apexChimera') === 3 && P.fuseBlock(p, apex) !== 'max-tier');
p = P.addBeasts(p, { tiger: 2, lion: 2, dog: 2 });
p = P.fuse(p, apex);
ok('fourth fusion reaches ★4 (Gold)', P.hybridTier(p, 'apexChimera') === 4);
p = P.addBeasts(p, { tiger: 2, lion: 2, dog: 2 });
p = P.fuse(p, apex);
ok(
  'fifth fusion reaches ★5 (Cyan) and grants 1× ★5 copy',
  P.hybridTier(p, 'apexChimera') === 5 && P.hybridCopyCount(p, 'apexChimera', 5) === 1,
);

// Normal recipe cannot jump past ★5: forging again mints extra ★5 copies for same-star ascension.
p = P.addBeasts(p, { tiger: 2, lion: 2, dog: 2 });
p = P.fuse(p, apex);
p = P.fuse(p, apex);
ok(
  'normal fusion past ★5 mints extra ★5 copies (stays ★5, now 3× ★5)',
  P.hybridTier(p, 'apexChimera') === 5 && P.hybridCopyCount(p, 'apexChimera', 5) === 3,
);

// Strict same-star rule from ★5 onward: cannot mix A★5 with base beasts or different stars.
const k5 = P.hybridCopyKey('apexChimera', 5);
const mix5WithBase = P.resolveLabFusion(P.addBeasts(p, { dog: 2 }), [k5, 'dog', 'dog'], FUSION_RECIPES, true);
ok('★5 hybrid cannot mix with base beasts (same-star-only)', !mix5WithBase.ok && mix5WithBase.reason === 'same-star-only');

// A★5 + A★5 + A★5 → A★6!
p = P.applyLabFusion(p, [k5, k5, k5], FUSION_RECIPES);
ok(
  'A★5 + A★5 + A★5 ascends to ★6 and consumes 3× ★5',
  P.hybridTier(p, 'apexChimera') === 6 &&
    P.hybridCopyCount(p, 'apexChimera', 5) === 0 &&
    P.hybridCopyCount(p, 'apexChimera', 6) === 1,
);

// Cannot mix A★5 + A★6 + A★6 (mismatched star tiers).
const k6 = P.hybridCopyKey('apexChimera', 6);
const mixedStar = P.resolveLabFusion(
  { ...p, hybridCopies: { [k5]: 1, [k6]: 2 } },
  [k5, k6, k6],
  FUSION_RECIPES,
  true,
);
ok('mismatched star hybrids (★5 + ★6 + ★6) are blocked', !mixedStar.ok && mixedStar.reason === 'same-star-only');

// Ascend ★6 → ★7 → ★8 → ★9 → ★10 MAX via 3× identical same-star copies at every step.
for (let s = 6; s <= 9; s++) {
  const ks = P.hybridCopyKey('apexChimera', s);
  const seeded = { ...p, hybridCopies: { ...(p.hybridCopies ?? {}), [ks]: 3 } };
  p = P.applyLabFusion(seeded, [ks, ks, ks], FUSION_RECIPES);
  ok(`3× ★${s} ascends to ★${s + 1}`, P.hybridTier(p, 'apexChimera') === s + 1 && P.hybridCopyCount(p, 'apexChimera', s + 1) === 1);
}

ok('★10 MAX blocks further recipe upgrades', P.hybridTier(p, 'apexChimera') === 10 && P.fuseBlock(p, apex) === 'max-tier');
const blocked = P.fuse(p, apex);
ok('blocked fuse changes nothing', blocked === p);
const cat = P.tieredCatalog(p, MONSTER_CATALOG);
ok('★10 hybrid is stronger in battle', cat.apexChimera!.durability === Math.round(MONSTER_CATALOG.apexChimera!.durability * 2.8) && cat.apexChimera!.name.endsWith('★10'));
ok('base beasts untouched by tiers', cat.dog === MONSTER_CATALOG.dog);

// A ★10 MAX hybrid cannot be fused again even with 3 copies.
const k10 = P.hybridCopyKey('apexChimera', 10);
const withThree10 = { ...p, hybridCopies: { [k10]: 3 } };
const refusionAttempt = P.resolveLabFusion(withThree10, [k10, k10, k10], FUSION_RECIPES, true);
ok(
  '★10 MAX hybrid is permanently locked from re-fusion',
  !refusionAttempt.ok && refusionAttempt.reason === 'max-tier' && P.applyLabFusion(withThree10, [k10, k10, k10], FUSION_RECIPES) === withThree10,
);

// A maxed signature recipe must not lock its 3 cards: they can still forge another walk hybrid.
const maxedPicks = P.addBeasts(p, { tiger: 1, lion: 1, dog: 1 });
const fallbackFusion = P.resolveLabFusion(maxedPicks, ['dog', 'tiger', 'lion'], FUSION_RECIPES, true);
ok(
  'maxed signature combo falls through to another same-type hybrid',
  fallbackFusion.ok &&
    fallbackFusion.kind === 'hybrid' &&
    fallbackFusion.recipe.result !== 'apexChimera',
);
const q = P.addBeasts(p, { tiger: 2, lion: 2, dog: 2 });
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
// Locomotion rule: two-foot + four-foot (both ground walkers) fuse together; neither fuses with fly.
ok('Gorilla is two-foot, Tiger is four-foot, Falcon is fly', P.locomotionOf('gorilla') === 'two_foot' && P.locomotionOf('tiger') === 'four_foot' && P.locomotionOf('falcon') === 'fly');
ok('two-foot + four-foot + four-foot can fuse (Gorilla + Boar + Tiger)', !P.mixesMovement(['gorilla', 'boar', 'tiger']));
ok('two-foot + four-foot with a flier is blocked', P.mixesMovement(['gorilla', 'tiger', 'falcon']) && P.mixesMovement(['dog', 'gorilla', 'bat']));
const titan = FUSION_RECIPES.find((r: FusionRecipe) => r.result === 'titanBrute')!;
ok('Titan Brute recipe mixes two-foot + four-foot and is allowed', P.fuseBlock(P.addBeasts(fresh, { gorilla: 1, boar: 1, tiger: 1 }), titan) === null);
const flyMix: FusionRecipe = { ...titan, id: 'flyMix', ingredients: ['gorilla', 'tiger', 'falcon'] };
ok('two-foot + four-foot + fly recipe is blocked', P.fuseBlock(P.addBeasts(fresh, { gorilla: 1, tiger: 1, falcon: 1 }), flyMix) === 'mixed-movement');
const mixed: FusionRecipe = { ...apex, ingredients: ['tiger', 'falcon', 'dog'] };
const stocked = P.addBeasts(fresh, { tiger: 3, falcon: 3, dog: 2 });
ok('mixed walk + fly recipe is blocked', P.fuseBlock(stocked, mixed) === 'mixed-movement');
ok('blocked mixed fuse changes nothing', P.fuse(stocked, mixed) === stocked);
const repeat: FusionRecipe = { ...apex, result: 'ironGale', ingredients: ['tiger', 'tiger', 'dog'] };
const afterRepeat = P.fuse(stocked, repeat);
ok('repeat recipe (Tiger + Tiger + Hound) fuses and uses 2 Tigers', P.hybridTier(afterRepeat, 'ironGale') === 1 && P.ownedCount(afterRepeat, 'tiger') === 1 && P.ownedCount(afterRepeat, 'dog') === 2);
const oneTiger = P.addBeasts(stocked, { tiger: -2 });
ok('repeat recipe needs 2 of the beast', P.fuseBlock(oneTiger, repeat) === 'missing-ingredients');

// Cloud sync helpers: normalizeProfile, profilesEqual, isDefaultProfile, sync listener.
ok('fresh profile is detected as default', P.isDefaultProfile(fresh) && !P.isDefaultProfile(s1));
ok('profilesEqual ignores zero-count entries and unlocked order', P.profilesEqual(
  { ...fresh, beasts: { dog: 1, boar: 0 }, unlocked: ['dog', 'boar'] },
  { ...fresh, beasts: { dog: 1 }, unlocked: ['boar', 'dog'] },
));
const normalized = P.normalizeProfile({
  ...s1,
  stagesCleared: 999,
  coins: -10,
  fortLevel: 99,
  generatorLevel: 99,
  hybrids: { apexChimera: 99, bad: 0 },
});
ok(
  'normalizeProfile clamps out-of-range values safely',
  normalized !== null &&
    normalized.stagesCleared === 100 &&
    normalized.coins === 0 &&
    normalized.fortLevel === P.MAX_FORT_LEVEL &&
    normalized.generatorLevel === 10 &&
    normalized.hybrids.apexChimera === P.MAX_HYBRID_TIER &&
    normalized.hybrids.bad === undefined,
);
ok('normalizeProfile rejects invalid payloads', P.normalizeProfile(null) === null && P.normalizeProfile({}) === null);

// Version drift guard: the newest in-game update entry must match APP_VERSION.
const versionEntry = CHANGELOG_ENTRIES[0];
ok(
  'latest changelog entry matches APP_VERSION (bump both on every update)',
  versionEntry !== undefined && versionEntry.version === APP_VERSION_LABEL,
);

let syncedCount = 0;
P.setProfileSyncListener(() => {
  syncedCount++;
});
P.saveProfile(fresh);
P.saveProfile(fresh, { skipSync: true });
P.setProfileSyncListener(null);
ok('saveProfile triggers sync listener unless skipSync is true', syncedCount === 1);

// Hero Archer Hunter-Rank progression: E → D → C → B → A → S → SS → National → Monarch.
ok(
  'new profile starts with E-Rank Hero Archer',
  fresh.heroLevel === 1 && P.heroRankOf(fresh).id === 'E' && P.HERO_RANKS.length === 9,
);
ok('Hero Archer upgrade needs coins', P.heroBlock(fresh) === 'coins' && P.buyHeroUpgrade(fresh) === fresh);
let h = { ...fresh, coins: 10_000 };
const seenRanks: string[] = [P.heroRankOf(h).id];
for (let i = 0; i < 12; i++) {
  const next = P.buyHeroUpgrade(h);
  if (next !== h) {
    h = next;
    seenRanks.push(P.heroRankOf(h).id);
  }
}
ok(
  'Hero Archer ascends E → D → C → B → A → S → SS → National → Monarch and caps at Monarch',
  seenRanks.join(',') === 'E,D,C,B,A,S,SS,National,Monarch' &&
    h.heroLevel === P.MAX_HERO_LEVEL &&
    P.heroBlock(h) === 'max' &&
    P.buyHeroUpgrade(h) === h,
  seenRanks.join(','),
);
const eCfg = P.heroConfigFor(1);
const mCfg = P.heroConfigFor(P.MAX_HERO_LEVEL);
ok(
  'Monarch Hero Archer is strictly stronger, faster, and longer-ranged than E-Rank',
  mCfg.damage > eCfg.damage && mCfg.intervalMs < eCfg.intervalMs && mCfg.range > eCfg.range,
);

// Star Evolution & Cross-Fusion: A+A+A → A★2, A★2+A+A → A★3, A★2+B+C → bonus-tier Hybrid (2-foot, 4-foot, fly).
const dogs = P.addBeasts(fresh, { dog: 5, gorilla: 3, dragon: 3, tiger: 1, lion: 1 });
const dogEvolved = P.applyLabFusion(dogs, ['dog', 'dog', 'dog'], FUSION_RECIPES);
ok(
  '4-foot A+A+A evolves Dog into Dog ★2 and consumes 3 Dogs',
  P.ownedCount(dogEvolved, 'dog__s2') === 1 && P.ownedCount(dogEvolved, 'dog') === 3,
);
const dogStar3 = P.applyLabFusion(dogEvolved, ['dog__s2', 'dog', 'dog'], FUSION_RECIPES);
ok(
  'A★2 + A + A evolves Dog ★2 into Dog ★3',
  P.ownedCount(dogStar3, 'dog__s3') === 1 && P.ownedCount(dogStar3, 'dog__s2') === 0 && P.ownedCount(dogStar3, 'dog') === 1,
);
const gorillaS2 = P.applyLabFusion(dogs, ['gorilla', 'gorilla', 'gorilla'], FUSION_RECIPES);
ok(
  '2-foot A+A+A evolves Gorilla into Gorilla ★2',
  P.ownedCount(gorillaS2, 'gorilla__s2') === 1 && P.locomotionOf('gorilla__s2') === 'two_foot',
);
const dragonS2 = P.applyLabFusion(dogs, ['dragon', 'dragon', 'dragon'], FUSION_RECIPES);
ok(
  'fly A+A+A evolves Dragon into Dragon ★2',
  P.ownedCount(dragonS2, 'dragon__s2') === 1 && P.locomotionOf('dragon__s2') === 'fly',
);
const crossFused = P.applyLabFusion(dogEvolved, ['dog__s2', 'tiger', 'lion'], FUSION_RECIPES);
ok(
  'A★2 + B + C fuses into the ordered Dawn Prowler hybrid with bonus ★2 tier immediately',
  P.hybridTier(crossFused, 'dawnProwler') === 2 && P.ownedCount(crossFused, 'dog__s2') === 0,
);
const evolvedCat = P.tieredCatalog(dogEvolved, MONSTER_CATALOG);
ok(
  'tieredCatalog scales Dog ★2 and battleDeck prioritizes Dog ★2 over Dog ★1',
  evolvedCat.dog__s2 !== undefined &&
    evolvedCat.dog__s2.durability > MONSTER_CATALOG.dog!.durability &&
    P.battleDeck(dogEvolved, evolvedCat).includes('dog__s2'),
);

// Universal same-type fusion: ANY 3 walk beasts or ANY 3 fly beasts can combine!
const customPool = P.addBeasts(fresh, {
  dog: 2,
  wolf: 2,
  horse: 2,
  gorilla: 2,
  bat: 2,
  phoenix: 2,
  wasp: 2,
  dragon: 2,
});
const customWalk = P.resolveLabFusion(customPool, ['gorilla', 'wolf', 'horse'], FUSION_RECIPES, true);
ok(
  'any 3 WALK beasts (even non-book combos like Gorilla + Wolf + Horse) can fuse into a walk hybrid',
  customWalk.ok && customWalk.kind === 'hybrid' && MONSTER_CATALOG[customWalk.resultId]?.movement === 'walk',
  customWalk.ok ? customWalk.resultId : customWalk.reason,
);
const customFly = P.resolveLabFusion(customPool, ['bat', 'phoenix', 'wasp'], FUSION_RECIPES, true);
ok(
  'any 3 FLY beasts (even non-book combos like Bat + Phoenix + Wasp) can fuse into a fly hybrid',
  customFly.ok && customFly.kind === 'hybrid' && MONSTER_CATALOG[customFly.resultId]?.movement === 'fly',
  customFly.ok ? customFly.resultId : customFly.reason,
);
const customMixed = P.resolveLabFusion(customPool, ['gorilla', 'wolf', 'bat'], FUSION_RECIPES, true);
ok(
  'mixing WALK + FLY is still strictly blocked',
  !customMixed.ok && customMixed.reason === 'mixed-movement',
);
const evolvedCustom = P.applyLabFusion(P.addBeasts(dogEvolved, { wolf: 1, horse: 1 }), ['dog__s2', 'wolf', 'horse'], FUSION_RECIPES);
ok(
  'evolved Dog ★2 + arbitrary WALK beasts (Wolf + Horse) fuses with bonus ★2 tier',
  Object.values(evolvedCustom.hybrids).some((t) => t >= 2) && P.ownedCount(evolvedCustom, 'dog__s2') === 0,
);

// Hybrid re-fusion: fused Hybrids can be picked and fused again with same-type beasts/hybrids!
const withHybrid: P.PlayerProfile = {
  ...P.addBeasts(fresh, { tiger: 2, lion: 2, bat: 2, falcon: 2 }),
  hybrids: { fangBoar: 1, nightStinger: 1 },
};
ok('owned hybrid has movementOf and ownedCount === 1', P.movementOf('fangBoar') === 'walk' && P.ownedCount(withHybrid, 'fangBoar') === 1);
const hybridWalkFuse = P.resolveLabFusion(withHybrid, ['fangBoar', 'tiger', 'lion'], FUSION_RECIPES, true);
ok(
  'walk Hybrid (Fang Boar) + Tiger + Lion ascends into a stronger walk Hybrid',
  hybridWalkFuse.ok &&
    hybridWalkFuse.kind === 'hybrid' &&
    MONSTER_CATALOG[hybridWalkFuse.resultId]!.cost > MONSTER_CATALOG.fangBoar!.cost,
  hybridWalkFuse.ok ? hybridWalkFuse.resultId : hybridWalkFuse.reason,
);
const afterHybridFuse = P.applyLabFusion(withHybrid, ['fangBoar', 'tiger', 'lion'], FUSION_RECIPES);
ok(
  'fusing a Hybrid consumes the old Hybrid and grants the new stronger Hybrid',
  P.hybridTier(afterHybridFuse, 'fangBoar') === 0 &&
    hybridWalkFuse.ok &&
    P.hybridTier(afterHybridFuse, hybridWalkFuse.resultId) >= 1,
);
const hybridFlyFuse = P.resolveLabFusion(withHybrid, ['nightStinger', 'bat', 'falcon'], FUSION_RECIPES, true);
ok(
  'fly Hybrid (Night Stinger) + Bat + Falcon ascends into a stronger fly Hybrid',
  hybridFlyFuse.ok &&
    hybridFlyFuse.kind === 'hybrid' &&
    MONSTER_CATALOG[hybridFlyFuse.resultId]!.movement === 'fly',
  hybridFlyFuse.ok ? hybridFlyFuse.resultId : hybridFlyFuse.reason,
);
const hybridMixed = P.resolveLabFusion(withHybrid, ['fangBoar', 'bat', 'falcon'], FUSION_RECIPES, true);
ok('mixing walk Hybrid + fly beasts is strictly blocked', !hybridMixed.ok && hybridMixed.reason === 'mixed-movement');

// Wizard Defender Hero: buyable with coins, upgradeable E → Monarch, and swappable with Archer.
ok('new profile starts with Wizard locked and Archer equipped', !P.isWizardUnlocked(fresh) && P.activeHeroKindOf(fresh) === 'archer');
ok('cannot equip locked Wizard', P.equipHero(fresh, 'wizard') === fresh);
ok('buying Wizard needs coins', P.wizardBlock(fresh) === 'coins' && P.buyWizard(fresh) === fresh);
let wiz = P.buyWizard({ ...fresh, coins: 10_000 });
ok(
  'buying Wizard unlocks E-Rank Lv 1, deducts unlock cost, and equips Wizard',
  P.isWizardUnlocked(wiz) &&
    wiz.wizardLevel === 1 &&
    wiz.coins === 10_000 - P.WIZARD_UNLOCK_COST &&
    P.activeHeroKindOf(wiz) === 'wizard' &&
    P.heroConfigOf(wiz).damage === P.wizardRankFor(1).damage,
);
const swapped = P.equipHero(wiz, 'archer');
ok('can swap between Wizard and Archer freely once unlocked', P.activeHeroKindOf(swapped) === 'archer' && P.activeHeroKindOf(P.equipHero(swapped, 'wizard')) === 'wizard');
for (let i = 0; i < 12; i++) wiz = P.buyWizard(wiz);
ok(
  'Wizard upgrades across all 9 ranks to Monarch Level and caps cleanly',
  wiz.wizardLevel === P.MAX_WIZARD_LEVEL && P.wizardBlock(wiz) === 'max' && P.wizardRankOf(wiz)?.id === 'Monarch',
);

console.log(fails ? `\n${fails} profile check(s) failed.` : '\nAll profile checks passed.');
if (fails > 0) throw new Error(`${fails} profile check(s) failed`);
