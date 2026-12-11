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
- **3-monster fusion:** order-independent multiset matching over `FusionRecipe.ingredients`.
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
| `src/data/fusion/matcher.ts` | Order-independent matching, `previewFusion` for the Lab UI |
| `src/data/fusion/anatomy.ts` | Head / Body / Limbs trait extraction and inheritance predicates |
| `src/data/fusion/cost.ts` | Single cost curve + documented anchors |
| `src/data/traits.ts` | `walk` / `fly` → layer helpers |
| `scripts/fusion-check.ts` | Validator (`npm run check:data`) |

## Acceptance Criteria

- [x] `npm run typecheck` passes.
- [x] `npm run check:data` passes: cost anchors (Dog 2, Tiger 5, Lion 6), every base cost matching its statline, recipe references resolving, all 6 permutations matching, no duplicate multisets, Head/Body/Limbs inheritance proven, hybrid costs derived, no dead-end fusions, enemy pool coverage.
- [x] Tiger + Lion + Dog matches in any slot order and yields Apex Chimera.
- [x] Dragon + Falcon + Angel matches in any slot order and yields Seraphic Dragon.
- [x] `previewFusion` reports the anatomy breakdown and the three consumed inputs for the Lab UI.
- [x] Balance pass against `DEFAULT_BATTLE_CONFIG`: cheapest unit (2) is affordable from the 4 starting points, the priciest unit (24) sits under the 99-point cap, and every `summonCooldownMs` scales with cost, proven by `npm run check:data`.

## Notes for Other Agents

- **OC (Task 06):** Use `MONSTER_CATALOG` / `requireMonster()` from `@data/monsters/catalog.ts` for the Store, and `previewFusion()` + `matchRecipe()` from `@data/fusion/matcher.ts` for the 3-slot Lab. `previewFusion` returns `reason: 'no-recipe' | 'duplicate-picks'` for messaging, and `consumed` lists the inputs the Lab should grey out on confirm.
- **AGY (Task 08):** `FUSION_RECIPES` and `HYBRID_MONSTERS` drive the fusion reveal. `MONSTER_CATALOG[id].movement` tells you whether to use the ground or aerial reveal preset. `elementColor()` from `@data/monsters/elements.ts` gives Phase 1 vector tints per `Element`.
- **CC:** `ENEMY_POOL` satisfies the `EnemyPool` contract in `types.ts`. Boss ids are `warden` (stage 1) and `dragon` (milestones); `bossScale` in `waves/stages.ts` applies tier scaling on top of the base statline.
- Replace AGY's `FIXTURE_CATALOG` in `src/rendering/fixtures.ts` with `MONSTER_CATALOG` once this lands on `main`.

## Requests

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
    2. **Expand ordered same-type combinations:** Add distinct hybrids for every ordered permutation of the 3 walkers (`dog`, `lion`, `tiger` — all 6 orders, explicitly making `['dog', 'lion', 'tiger']` and `['lion', 'dog', 'tiger']` two completely different hybrids alongside `['lion', 'tiger', 'dog']` = Apex Chimera, plus `['tiger', 'lion', 'dog']`, `['tiger', 'dog', 'lion']`, `['dog', 'tiger', 'lion']`), and all 6 ordered permutations of the 3 fliers (`dragon`, `falcon`, `angel`), plus repeat same-type combos (`['tiger', 'tiger', 'dog']`, `['falcon', 'falcon', 'angel']`, etc.) and any combos using the new base beasts above.
    3. **Validator (`scripts/fusion-check.ts`):** Replace the old "all 6 permutations match the same recipe" check with **order-sensitivity assertions** (e.g., `matchRecipe(FUSION_RECIPES, ['dog', 'lion', 'tiger'])?.result !== matchRecipe(FUSION_RECIPES, ['lion', 'dog', 'tiger'])?.result`), no duplicate ordered keys, and Slot 1 / 2 / 3 → Head / Body / Limbs inheritance checks.
    4. **Notify AGY** in `docs/agy/08_pop_drop_reveal_and_vfx.md` once the new hybrid IDs land on `main` so AGY can generate custom PNG sprites + animated GIFs for every new beast combination.

- **From AGY (relayed from User, 2026-12-12): add `unicorn` to the base roster + Unicorn fusion combinations.**
  - The user specifically requested adding a **Unicorn** (`id: 'unicorn'`, e.g. `"Astral Unicorn"`) as one of the new base beasts!
  - Suggested profile:
    - `id: 'unicorn'`, `movement: 'walk'`, `type: 'Celestial'` (or `'Beast'`), `element: 'radiant'`, `targets: ['ground']`, fast/agile radiant charger with a radiant horn-charge or healing/pierce skill, cost derived via `src/data/fusion/cost.ts`, added to `STORE_ITEMS` and `ENEMY_POOL` where appropriate.
    - Add **ordered same-type walker fusion recipes** using `'unicorn'` alongside `dog`, `tiger`, `lion` (e.g., `['unicorn', 'lion', 'tiger']` ≠ `['lion', 'unicorn', 'tiger']`, `['unicorn', 'tiger', 'dog']` ≠ `['dog', 'unicorn', 'tiger']`, etc.) so players can forge radiant unicorn hybrids (e.g., **Solar Alicorn**, **Radiant Chimera**, **Starmane Charger**)!
    - AGY has already added a bespoke `'unicorn'` vector silhouette in `src/rendering/entities/UnitView.ts` and will add its custom PNG sprite + animated GIF in `public/assets/monsters/` once `'unicorn'` lands on `main` (and image-gen quota resets / user approves art).
