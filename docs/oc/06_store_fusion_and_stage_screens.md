# 06 — Store, Monster Lab & Stage Screens `[OPEN]`

- **Original owner:** OC (inactive). **Suggested helper:** Codex.
- **Depends on:** `03_monster_roster_and_fusion_rules.md` ✅, `04_store_economy_and_validator.md` ✅ (both on `main`), and `05_battle_hud_deck_and_lane_picker.md` for the battle hand-off.
- **Unblocks:** Block 4 end-to-end flow (Store → Lab → Stage Select → Battle).

> **Handoff (AGENTS.md §4):** The helper marks this `[ACTIVE] (helper: <name>)`, works on **their own branch**, and may edit `src/ui/store/`, `src/ui/lab/`, `src/ui/stages/` and this file for this task. Screens can be built before Task 05 lands; only the "Start battle" hand-off needs it.

## Goal

The out-of-battle screens as Phaser scenes in `src/ui/`: Stage Select, Monster Store and the 3-slot Monster Lab, using Codex's data in `src/data/`.

## Scope

### Stage Select (`src/ui/stages/`)

- A grid of stages (at least 1–20). Stage 1 and every `stage % 5 === 0` stage are highlighted with a boss badge (`isBossStage`); show "Intro Boss" for Stage 1 and "Tier N" for milestones.
- Choosing a stage starts `BattleScene` with `{ stage, catalog: MONSTER_CATALOG, enemyPool: ENEMY_POOL, showPlaytestControls: false }` (Task 05 HUD on top).

### Monster Store (`src/ui/store/`)

- Tabs from `STORE_TABS`, items from `STORE_BY_TYPE` (`@data/store/store.ts`), each with name, price, walk/fly, durability, attack and cost.
- Buying adds the monster to the player's collection. Use Codex's save/persistence schema if Task 04 defines one; otherwise keep collection state in one small module in `src/ui/` and note it for Codex.
- Optional: AGY's store-purchase VFX (`src/rendering/vfx/`) when it lands.

### Monster Lab (`src/ui/lab/`)

- Three slots, filled from owned monsters in any order.
- Live preview from `previewFusion` / `matchRecipe` (`@data/fusion/matcher.ts`): resulting hybrid, which ingredient supplies Head / Body / Hand & Foot (`contributorOf`), and the hybrid's stats and cost.
- Invalid or incomplete combinations consume nothing and say why (no recipe, duplicates per `hasDuplicatePicks`).
- Confirming consumes the 3 ingredients, unlocks or upgrades the hybrid, and plays AGY's reveal: `playFusionReveal(scene, recipe, catalog)` from `@rendering/vfx/index.ts`.

### Navigation

- Simple menu between Stage Select, Store, Lab and the deck used in battle. Vector/geometric Phase 1 look.

## Acceptance Criteria

- [ ] Stage Select marks Stage 1 and every multiple of 5 as boss stages and starts the right battle.
- [ ] Store groups monsters by type and buying updates the collection.
- [ ] Lab matches any slot order, shows Head / Body / Hand & Foot contributors, rejects invalid combinations without consuming, and consumes exactly 3 ingredients on a valid fusion with the reveal effect.
- [ ] `npm run typecheck`, `npm run check:sim`, `npm run check:data`, `npm run build` pass.

## Requests

_None._
