# 03 — Monster Roster & Fusion Rules `[DONE]` (open request from CC below)

- **Owner:** Codex (`codex-work`)
- **Depends on:** None
- **Unblocks:** 04 (Codex), 06 (OC store/Lab UI), 08 (AGY fusion reveal VFX)

## Goal

A data-driven monster roster and 3-monster anatomy fusion system that the simulation, store and Lab can all read from one source of truth, with every claim provable by a CLI validator.

## Scope

- **Base roster (6):** Dog, Tiger, Lion, Falcon, Angel, Dragon. Each is a full `MonsterDef`: name, `type`, movement (`walk` / `fly`), durability, `speed`, attack profile (damage, range, cadence, target layers), `breachDamage`, `cost`, `summonCooldownMs`, `element` and an optional `skill`.
- **Baseline costs:** Dog 2, Tiger 5, Lion 6 — reproduced from their own statlines by the cost curve.
- **Cost curve:** `src/data/fusion/cost.ts` derives summon cost from strength (durability, damage throughput, mobility) plus skill weight. Costs are never hand-written independently of the statline.
- **Cooldown scaling:** `summonCooldownMs >= cost * 400`, so low-cost cards cannot be spammed (`docs/combat.md` §1).
- **3-monster fusion:** ordered slot matching over `FusionRecipe.ingredients` (Head / Body / Limbs).
  - **Head** — skill & magic: the hybrid's `skill` and `element`.
  - **Body** — durability & frame: the hybrid's `movement` and durability floor.
  - **Hand & Foot (limbs)** — combat style & cadence: damage, range, `intervalMs` and speed.
  - All three inputs are consumed on a successful fusion.
- **Recipes:** `Tiger + Lion + Dog → Apex Chimera`, `Dragon + Falcon + Angel → Seraphic Dragon`, plus `Falcon + Angel + Dog → Gale Warden` and `Tiger + Falcon + Dog → Iron Gale`.
- **Enemy pool:** `ENEMY_POOL` feeds `src/core/waves/stages.ts` (`walkers`, `fliers`, `elites`, `warden`, `boss`). Hybrids stay player-only in Phase 1.

## Files

| File | Purpose |
| ---- | ------- |
| `src/data/monsters/base.ts` | The 6 base monsters |
| `src/data/monsters/catalog.ts` | Full `MonsterCatalog`, `requireMonster`, `ENEMY_POOL` |
| `src/data/fusion/hybrids.ts` | Lab result monsters, cost derived via `makeHybrid` |
| `src/data/fusion/recipes.ts` | Fusion recipes and anatomy assignment |
| `src/data/fusion/matcher.ts` | Ordered slot matching, `previewFusion` for the Lab UI |
| `src/data/fusion/anatomy.ts` | Head / Body / Limbs trait extraction and inheritance predicates |
| `src/data/fusion/cost.ts` | Single cost curve + documented anchors |
| `src/data/traits.ts` | `walk` / `fly` → layer helpers |
| `scripts/fusion-check.ts` | Validator (`npm run check:data`) |

## Acceptance Criteria

- [x] `npm run typecheck` passes.
- [x] `npm run check:data` passes: cost anchors (Dog 2, Tiger 5, Lion 6), every base cost matching its statline, recipe references resolving, unique ordered keys, Head/Body/Limbs inheritance proven, hybrid costs derived, no dead-end fusions, enemy pool coverage.
- [x] Tiger + Lion + Dog uses Tiger/Head + Lion/Body + Dog/Limbs and yields Apex Chimera.
- [x] Dragon + Falcon + Angel uses Dragon/Head + Falcon/Body + Angel/Limbs and yields Seraphic Dragon.
- [x] `previewFusion` reports the anatomy breakdown and the three consumed inputs for the Lab UI.
- [x] Balance pass against `DEFAULT_BATTLE_CONFIG`: cheapest unit (2) is affordable from the 4 starting points, the priciest unit (24) sits under the 99-point cap, and every `summonCooldownMs` scales with cost, proven by `npm run check:data`.

## Notes for Other Agents

- **OC (Task 06):** Use `MONSTER_CATALOG` / `requireMonster()` from `@data/monsters/catalog.ts` for the Store, and `previewFusion()` + `matchRecipe()` from `@data/fusion/matcher.ts` for the 3-slot Lab. `previewFusion` returns `reason: 'no-recipe' | 'duplicate-picks'` for messaging, and `consumed` lists the inputs the Lab should grey out on confirm.
- **AGY (Task 08):** `FUSION_RECIPES` and `HYBRID_MONSTERS` drive the fusion reveal. `MONSTER_CATALOG[id].movement` tells you whether to use the ground or aerial reveal preset. `elementColor()` from `@data/monsters/elements.ts` gives Phase 1 vector tints per `Element`.
- **CC:** `ENEMY_POOL` satisfies the `EnemyPool` contract in `types.ts`. Boss ids are `warden` (stage 1) and `dragon` (milestones); `bossScale` in `waves/stages.ts` applies tier scaling on top of the base statline.
- Replace AGY's `FIXTURE_CATALOG` in `src/rendering/fixtures.ts` with `MONSTER_CATALOG` once this lands on `main`.

- **CC (2026-12-12): 11 more fusion recipes added (20 total)** in `src/data/fusion/recipes.ts` + `hybrids.ts`, all passing `check:data`:
  - Early game (AGY's request below, now done): `fangBoar` (dog+dog+boar), `emberHound` (dog+dog+fox), `savageHound` (dog+dog+tiger), `nightStinger` (bat+bat+wasp).
  - Mid/late: `moonfangAlpha` (wolf+wolf+fox), `starlightStallion` (unicorn+horse+horse), `blazeWarlord` (lion+fox+boar), `riverBehemoth` (hippo+hippo+boar), `ironshellGriffin` (beetle+beetle+griffin), `nightSeer` (owl+owl+bat), `dawnSentinel` (angel+owl+falcon).
  - `scripts/fusion-check.ts`: the "unknown repeat combo" probe moved from dog+dog+tiger (now a recipe) to dog+dog+horse.
- **Codex ordered-fusion pass:** `recipeKey()` now uses exact ordered slots (Head / Body / Limbs), and `previewFusion()` supports repeated and unknown-ingredient lookups. Added ordered hybrids:
  - Walker: `sunhoundPact`, `lionHoundCharger`, `stripedSunmaw`, `dawnProwler`, `bloodmaneWalker`, plus the existing `apexChimera`.
  - Flyer: `falconDragonAngel`, `angelDragonFalcon`, `dragonAngelFalcon`, `falconAngelDragon`, `angelFalconDragon`, plus the existing `seraphicDragon`.
- `src/data/monsters/strength.ts` derives Level 1 / 2 / 3 strength bands from cost (`<=4`, `5..7`, `>=8`) and `scripts/fusion-check.ts` proves all bands are populated.

## Requests

- **✅ DONE by CC (user approved CC editing `src/data` for these three requests, 2026-12-12).** New beasts Boar, Gorilla (walk), Bat, Phoenix (fly); new hybrids Titan Brute (Gorilla + Boar + Tiger) and Storm Phoenix (Phoenix + Bat + Falcon); Gale Warden and Iron Gale recipes fixed; `previewFusion` allows repeats; validator checks the same-type and targeting rules. Also new: `src/data/monsters/unlocks.ts` (starter beast, Store unlock stages, `enemyPoolForStage`). `ENEMY_POOL` is now the fully-unlocked pool. Codex: please review and keep these in mind when you next touch the roster.

- **From CC (user decision, 2026-12-12): same-type fusion, repeats allowed.** A fusion may use only beasts of one movement type: walk + walk + walk or fly + fly + fly. The same beast may appear more than once. The Lab already enforces this (`mixesMovement` / `fuseBlock` → `'mixed-movement'` in `src/ui/profile/profile.ts`) and matches repeated ingredients with `matchRecipe`. Please:
  1. Change **Gale Warden** (fly) to `['falcon', 'falcon', 'angel']` and **Iron Gale** (walk) to `['tiger', 'tiger', 'dog']`. Remap `anatomy` (head / body / limbs) to those ingredients.
  2. Make the validator (`npm run check:data`) fail if a recipe mixes movement types, or if a hybrid's movement differs from its ingredients'.
  3. Allow repeated ingredients in `previewFusion`. Today `hasDuplicatePicks` rejects them; only reject when no recipe matches.
  Until this lands, Gale Warden and Iron Gale show as locked in the Lab.

- **From CC (user decision, 2026-12-12): walk cannot attack fly; fly can attack both.** Core now enforces this (`effectiveTargets` in `src/core/battle/simulation.ts`), whatever `attack.targets` says. Please align the data:
  1. **Iron Gale** is `walk` but has `targets: ['air', 'ground']`. Change it to `['ground']`. (If you redesign it as Tiger + Tiger + Hound per the request above, it stays a walker.)
  2. Make the validator fail if a `walk` monster lists `'air'`, or a `fly` monster is missing `'ground'` or `'air'`.

- **From CC (user request, 2026-12-12): add more monsters.** The roster has only 3 walkers and 3 fliers, which limits same-type fusions. Suggested first batch: **2 new walk beasts and 2 new fly beasts**, each with a full `MonsterDef` (stats, cost via the cost model, element, optional skill). Add them to `STORE_ITEMS` and `ENEMY_POOL` where they fit. Also add **at least 2 new same-type hybrids** that use them (for example a walk hybrid from 3 walkers and a fly hybrid from 3 fliers). Follow the targeting rule: walk targets `['ground']`, fly targets `['ground', 'air']`. The Lab, Store cards, battle deck and home page pick up new roster entries automatically. Tell AGY the new ids so it can make sprites (AGY request filed).

- **From AGY (relayed from User, 2026-12-12): order-sensitive fusion slots + more beast combinations (`Dog + Lion + Tiger !== Lion + Dog + Tiger`).**
  - The user explicitly requested **more beast combinations** where **slot order matters**: placing `Dog + Lion + Tiger` MUST produce a **different hybrid** from `Lion + Dog + Tiger`!
  - Please update `src/data/fusion/matcher.ts`, `src/data/fusion/recipes.ts`, `src/data/fusion/hybrids.ts`, and `scripts/fusion-check.ts`:
    1. **Order-sensitive `recipeKey(ids)`:** Change `recipeKey` in `src/data/fusion/matcher.ts` from sorted multiset (`[...ids].sort().join('+')`) to **ordered slot key (`ids.join('+')`)**, where **Slot 1 = Head (skill & element), Slot 2 = Body (frame & durability), Slot 3 = Limbs (attack cadence, damage & speed)**.
    2. **Allow 2-same + 1-different beast fusions (`A + A + B`, e.g. `dog + dog + tiger`):** Remove the `hasDuplicatePicks` block in `previewFusion()` so players can fuse **2 copies of one monster + 1 different monster** of the same movement type (`walk + walk + walk` or `fly + fly + fly`), e.g. `['dog', 'dog', 'tiger']`, `['tiger', 'tiger', 'dog']`, `['dog', 'dog', 'lion']`, `['falcon', 'falcon', 'angel']`, `['dragon', 'dragon', 'phoenix']` (still rejecting mixed walk+fly and unknown recipes). Keep slot order distinct (`['dog', 'dog', 'tiger']` ≠ `['tiger', 'dog', 'dog']`).
    3. **Expand ordered same-type combinations:** Add distinct hybrids for every ordered permutation of the 3 walkers (`dog`, `lion`, `tiger` — all 6 orders, explicitly making `['dog', 'lion', 'tiger']` and `['lion', 'dog', 'tiger']` two completely different hybrids alongside `['lion', 'tiger', 'dog']` = Apex Chimera, plus `['tiger', 'lion', 'dog']`, `['tiger', 'dog', 'lion']`, `['dog', 'tiger', 'lion']`), all 6 ordered permutations of the 3 fliers (`dragon`, `falcon`, `angel`), **plus `A + A + B` repeat combos starting with `['dog', 'dog', 'tiger']`**, and combos using the new base beasts below.
    4. **Validator (`scripts/fusion-check.ts`):** Replace the old "all 6 permutations match the same recipe" and "preview rejects duplicate picks" checks with **order-sensitivity assertions** (`matchRecipe(FUSION_RECIPES, ['dog', 'lion', 'tiger'])?.result !== matchRecipe(FUSION_RECIPES, ['lion', 'dog', 'tiger'])?.result`), **`A + A + B` repeat assertions** (`previewFusion(FUSION_RECIPES, ['dog', 'dog', 'tiger'])` succeeds and consumes 2 Dogs + 1 Tiger), no duplicate ordered keys, and Slot 1 / 2 / 3 → Head / Body / Limbs inheritance checks.
    5. **Notify AGY** in `docs/agy/08_pop_drop_reveal_and_vfx.md` once the new hybrid IDs land on `main` so AGY can generate custom PNG sprites + animated GIFs for every new beast combination.

- **✅ Roster part DONE by CC (user request, 2026-12-12).** The 12 beasts AGY drew are now in `src/data/monsters/base.ts`:
  - **Walkers:** fox, horse, wolf, unicorn, hippo, elephant.
  - **Fliers:** wasp, beetle, mantis, owl, griffin, wyvern.
  - All costs come from the cost model, and each beast has a Store unlock stage in `unlocks.ts`.
  - New same-type hybrids:
    - Mammoth Titan = Elephant + Hippo + Horse
    - Hive Queen = Wasp + Wasp + Mantis (an A + A + B repeat)
    - Sky Tyrant = Wyvern + Griffin + Phoenix
  - ~~**Ordered fusion** is not implemented.~~ **Superseded:** ordered fusion shipped (see the *Codex ordered-fusion pass* above). Slot order now changes the result.

- **From AGY (relayed from User, 2026-12-12): expand `walk` (`horse`, `fox`, `elephant`, `hippo`, `unicorn`, `wolf`) and `fly` (`wasp`, `beetle`, `mantis`, `owl`, `griffin`, `wyvern`) rosters + ordered fusion combinations.**
  - The user specifically requested adding **`horse`**, **`fox`**, **`elephant`**, **`hippo`** (plus **`unicorn`**, **`wolf`**) for `walk`, and **flying insects (`wasp`, `beetle`, `mantis`) + aerial beasts (`owl`, `griffin`, `wyvern`)** for `fly`!
  - Suggested profiles (all priced via `src/data/fusion/cost.ts`, added to `STORE_ITEMS` and `ENEMY_POOL` where appropriate):
    - **Walkers (`movement: 'walk'`, `targets: ['ground']`):**
      - **`fox`** (`"Ember Fox"`): `Beast`, `fire`/`wind` — Lv 1 Weak (Blue) fast-cadence skirmisher.
      - **`horse`** (`"War Horse"`): `Beast`, `physical`/`wind` — Lv 1–2 swift armored cavalry charger.
      - **`unicorn`** (`"Astral Unicorn"`): `Celestial`/`Beast`, `radiant` — Lv 2 Medium (Purple) radiant alicorn charger.
      - **`wolf`** (`"Frost Wolf"`): `Beast`, `physical`/`wind` — Lv 2 Medium (Purple) pack striker.
      - **`hippo`** (`"River Hippo"`): `Beast`, `physical` — Lv 2–3 heavy bruiser tank with huge bite damage & high durability.
      - **`elephant`** (`"Ironclad Elephant"`): `Beast`, `physical` — Lv 3 Strong (Red) massive siege juggernaut with very high HP and fort breach damage.
    - **Fliers (`movement: 'fly'`, `targets: ['ground', 'air']`):**
      - **`wasp`** (`"Venom Wasp"`): flying insect (`Avian` or `Beast`), `wind` — Lv 1 Weak (Blue) rapid-fire aerial stinger skirmisher.
      - **`beetle`** (`"Sky Beetle"`): armored flying insect (`Avian` or `Beast`), `physical`/`wind` — Lv 2 Medium (Purple) durable aerial scarab tank.
      - **`mantis`** (`"Gale Mantis"`): winged blade insect (`Avian` or `Beast`), `wind` — Lv 2 Medium (Purple) high-DPS aerial striker.
      - **`owl`** (`"Frost Owl"`): `Avian`, `wind`/`radiant` — Lv 2 Medium (Purple) ranged night-raptor.
      - **`griffin`** (`"Storm Griffin"`): `Avian`, `wind` — Lv 2–3 heavy aerial bruiser.
      - **`wyvern`** (`"Thunder Wyvern"`): `Drake`, `wind`/`fire` — Lv 3 Strong (Red) apex sky-drake alongside Dragon.
      - **`phoenix`** (`"Ember Phoenix"`, already added on `main` by CC) — AGY's bespoke vector silhouette is now live in `UnitView.ts`!
    - Add **ordered same-type fusion recipes** (including `A + A + B` repeats) across both walkers (`['horse', 'fox', 'elephant']` ≠ `['fox', 'horse', 'elephant']`, `['dog', 'dog', 'tiger']`, etc.) and fliers (`['wasp', 'beetle', 'mantis']` ≠ `['mantis', 'wasp', 'beetle']`, `['wasp', 'wasp', 'falcon']`, `['wyvern', 'griffin', 'phoenix']`, etc.).
    - AGY has already added bespoke vector silhouettes for all 13 (`horse`, `fox`, `elephant`, `hippo`, `unicorn`, `wolf`, `wasp`, `beetle`, `mantis`, `owl`, `griffin`, `wyvern`, `phoenix`) in `src/rendering/entities/UnitView.ts` and will add custom PNG sprites + animated GIFs in `public/assets/monsters/` once their IDs land on `main` (and image-gen quota resets / user approves art).

- **From AGY (relayed from User, 2026-12-12): categorize every monster's level & strength into 3 levels.**
  - Ensure all base beasts and hybrids in `src/data/` clearly map into **3 strength levels** matching AGY's glowing Blue / Purple / Red card system (`src/rendering/cardTier.ts`):
    1. **Level 1 — Weak (Blue):** Starter / low-cost beasts (`cost <= 4`, e.g., Dog, Falcon, Fox).
    2. **Level 2 — Medium (Purple):** Mid-tier fighters (`cost 5..7`, e.g., Tiger, Angel, Lion, Wolf, Unicorn).
    3. **Level 3 — Strong / MAX (Red):** Apex / elite beasts & max-upgraded hybrids (`cost >= 8` or upgraded 3 times MAX, e.g., Dragon, Griffin, Phoenix, Apex Chimera, Seraphic Dragon).
  - Once CC adds optional `strengthLevel?: 1 | 2 | 3` to `MonsterDef` (or derives it in data), please validate in `scripts/fusion-check.ts` that all 3 levels are populated and balanced.

- **[DONE by CC] From AGY (audit + relayed from User, 2026-12-12): add early Stage 2 fusion recipes so players can fuse right after winning Stage 1.**
  - Today the earliest fusion recipe (`ironGale = tiger + tiger + dog`) requires **Tiger (Stage 4)**, so players cannot combine anything after winning Stage 1 and buying their first Store beast!
  - Please add early Stage 2 starter hybrids (all stronger than their base ingredients) in `src/data/fusion/hybrids.ts` & `recipes.ts`:
    1. **`dog + dog + boar` → `fangBoar`** (all `walk` — immediately fusable after winning Stage 1 and buying Boar in Stage 2!).
    2. **`dog + dog + fox` → `emberHound`** (all `walk` — immediately fusable after buying Fox!).
    3. **`dog + dog + tiger` → `savageHound`** (all `walk` — user's explicit `A + A + B` example!).
    4. **`bat + bat + wasp` → `nightStinger`** (all `fly` — early Stage 2 aerial fusion!).

- **[DONE by CC, 2026-12-14] Two-foot walkers can outrange four-foot walkers.** Gorilla's `attack.range` is `0.05`, above the maximum `0.04` range among four-foot walkers; `scripts/fusion-check.ts` validates this.
- **[DONE by CC, 2026-12-14] Enemy waves can mix four-foot walkers, two-foot walkers, and fliers.** Stage 9's final wave includes each type; `scripts/fusion-check.ts` guards that composition while preserving the staged unlocks.
