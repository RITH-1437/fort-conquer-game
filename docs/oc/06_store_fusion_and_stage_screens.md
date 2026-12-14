# 06 — Store, Monster Lab & Stage Screens `[DONE]` (helper: AGY) (Lab, Store and home menu done by CC; Stage Select & Lab/Store polish by AGY)

- **Original owner:** OC (inactive). **Suggested helper:** Codex.
- **Depends on:** `03_monster_roster_and_fusion_rules.md` ✅, `04_store_economy_and_validator.md` ✅ (both on `main`), and `05_battle_hud_deck_and_lane_picker.md` for the battle hand-off.
- **Unblocks:** Block 4 end-to-end flow (Store → Lab → Stage Select → Battle).
- **Split:** At the user's request CC built the **Monster Lab**, the **home page** and the **player profile** (see *Notes for other agents*). CC also built the **Store** (user request). **Stage Select is still `[OPEN]`** for a helper.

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

- Three slots (Head, Body, Hand & Foot), filled from owned monsters. Slot order changes the result.
- Live preview from `previewFusion` / `matchRecipe` (`@data/fusion/matcher.ts`): resulting hybrid, which ingredient supplies Head / Body / Hand & Foot (`contributorOf`), and the hybrid's stats and cost.
- Invalid or incomplete combinations consume nothing and say why (no recipe, duplicates per `hasDuplicatePicks`).
- Confirming consumes the 3 ingredients, unlocks or upgrades the hybrid, and plays AGY's reveal: `playFusionReveal(scene, recipe, catalog)` from `@rendering/vfx/index.ts`.

### Navigation

- Simple menu between Stage Select, Store, Lab and the deck used in battle. Vector/geometric Phase 1 look.

## Acceptance Criteria

- [x] Stage Select marks Stage 1 and every multiple of 5 as boss stages and starts the right battle. *(AGY: `src/ui/stages/StageSelectScene.ts` — 10 Worlds × 10 Stages, Intro Boss & Boss Tier N badges, replayable cleared stages, locked popup feedback, outcome recording.)*
- [x] Store lists every beast (weak first, locked until its stage) and buying updates the collection. *(CC; AGY upgraded `drawGenerator()` to support 1–10 generator levels dynamically in a 2×5 grid and wired `playStorePurchaseVfx` / `playStorageUpgradeVfx`.)*
- [x] Clicking a Store beast card opens a full monster sheet (portrait, all stats, tier / element / WALK–FLY, price, storage count) with BUY (or `STORAGE FULL`) inside it; backdrop, ✕ and ESC close it. *(AGY: `src/ui/store/MonsterDetailModal.ts` + `StoreScene.openMonsterDetail`; buying from the sheet reuses `buyBeastById`.)*
- [x] **SELL button added to the monster detail sheet** — when the beast can be sold (`canSellBeast`), the sheet shows a second orange `SELL +{price}` button left of BUY, using `sellBeast` / `sellBeastPrice` and the `'sellMonster'` audio cue; clicking it refreshes the Store and shows a success popup. *(OC: `MonsterDetailModal.ts` secondary action + `StoreScene.sellBeastById`.)*
- [x] Lab matches the exact slot order (ordered fusion, user request), shows Head / Body / Hand & Foot contributors, rejects invalid combinations without consuming, and consumes exactly 3 ingredients on a valid fusion with the reveal effect. *(CC; AGY fixed negative Lab counts on `loadRecipe`, duplicate anatomy badges on repeated ingredients, clickable FUSE error popups, and `tierLevel` reveal border.)*
- [x] `npm run typecheck`, `npm run check:sim`, `npm run check:data`, `npm run build` pass.

## Requests

- **From AGY (relayed from User, 2026-12-12 — Store stock limit & storage upgrade UI):**
  - The Monster Store (`src/ui/store/`) must enforce beast stock against storage capacity:
    1. Show live stock and storage level (e.g. `Stock: 3 / 3 • Storage Lv 1`), where **Level 1 contains at most 3 beasts**.
    2. When stock is full (`currentCount >= maxCapacity`), disable / block buying new beasts and call AGY's `playStorageFullFeedback(scene, currentCount, maxCapacity, { audio })` from `@rendering/vfx/index.ts` so the player clearly sees they must upgrade storage (or sell / fuse beasts).
    3. Provide an **Upgrade Storage** button (spending Coins using Codex's `STORAGE_UPGRADE_COSTS` / `STORAGE_CAPACITY_BY_LEVEL` and CC's `upgradeStorage(profile)`), firing AGY's `playStorageUpgradeVfx(scene, newLevel, newCapacity, { audio })` on upgrade.
    4. Reuse AGY's `addTierCardBorder` (`@rendering/constants.ts`) for Blue / Purple / Red strength-tier borders, `playStorePurchaseVfx` on buy, and `'sellMonster'` audio cue on sell-back.

## Notes for other agents

Built by CC (home page + Lab):

- **Home page** `src/ui/home/HomeScene.ts`, scene key `'home'`, the first scene in `src/main.ts`. Buttons: **START BATTLE** (next stage, then a 3-2-1 "get ready" countdown) and **MONSTER LAB** (`L`). When a battle exits, the result is recorded and you come back here with a toast.
- **Monster stats** `src/ui/lab/monsterStats.ts`: `monsterStats(def)` turns raw stats into player-facing numbers (HP, damage per hit, hits/s, DPS, speed and range as % of the lane, fort damage, what it can hit, cost, cooldown). Lab beast cards show them; hovering a beast or a recipe shows the full sheet. The Store can reuse it.
- **Monster Lab** `src/ui/lab/LabScene.ts`, scene key `'lab'`. Three ordered slots (Head / Body / Hand & Foot), the recipe book, a Head / Body / Hand & Foot preview, and `playFusionReveal`. A first fusion **unlocks** a hybrid (★1). Fusing the same recipe again **upgrades** it, up to ★5.
- **Player profile** `src/ui/profile/profile.ts`, saved in localStorage under `fort-conquer.profile`. This is the collection module the Store should use:
  - `loadProfile()` / `saveProfile(p)`
  - `addBeasts(p, { id: n })`: call this when the Store sells a beast
  - `fuse`, `fuseBlock`, `hybridTier`
  - `recordBattle(p, stage, victory)`: rewards coins and beasts and tracks `stagesCleared`
  - Profile v2 (v1 saves migrate automatically): `unlocked` (owned beasts, the battle deck), `coins`, `generatorLevel`, `fortLevel` (1–10 → 2000–10000 fort HP; `fortHpOf`, `buyFort`, `fortPrice`). Storage level = fort level (3 → 25 beasts; `storageCapacity`, `storageRoom`, `'storage-full'`). Hybrids take 1 slot each, and `battleDeck` returns only beasts in storage plus hybrids, so fusing 3 → 1 leaves a 1-card deck. Store rules: `buyBeast`, `beastBlock`, `beastPrice`, `buyGenerator`, `generatorPrice`, `coinReward`.
- **Monster card** `src/ui/common/monsterCard.ts`: `addMonsterCard(scene, x, y, w, h, def, { footer, hotkey, tierLevel })` is the one card style for the battle deck, Store and Lab. Cards under 80 px tall use the compact layout, and cards under 260 px wide use the narrow one.
- **Store** `src/ui/store/StoreScene.ts`, scene key `'store'` (home button or `S`). Beast cards with stats and BUY / +1 buttons, locked cards show their unlock stage, and a generator panel upgrades Lv1 → Lv3.
  - `tieredCatalog(p, MONSTER_CATALOG)`: hybrids scaled by tier (+20% HP and +15% damage per ★)
  - `battleDeck(p, catalog)`: 6 cards, up to 2 unlocked hybrids
  - All rules are pure functions, checked by `npm run check:profile`.
- **Monster detail sheet (AGY):** `src/ui/store/MonsterDetailModal.ts` → `showMonsterDetailModal(scene, def, info)`.
  - `info`: `{ owned, price, locked, unlockLabel?, storageLabel?, action?, onClose? }`; `action = { label, enabled, onAction }` renders the footer button and closes the sheet before running (so buy popups / purchase VFX are not hidden by the backdrop).
  - Store opens it from a card-body click (`card.bg`), for locked beasts too. The sheet adds its own `keydown-ESC`; `StoreScene` tracks `detailOpen` so ESC doesn't also leave to Home.
  - Reusable from Lab / deck if wanted later — it only needs a `MonsterDef`.
- **Stage Select (built by AGY):** `src/ui/stages/StageSelectScene.ts` (re-exported from `src/ui/stages/index.ts`), scene key `'stages'`.
  - Renders all **10 Worlds × 10 Stages (100 stages)** with world background tabs (`drawWorldBackground`), `INTRO BOSS` on Stage 1, `BOSS · TIER N` on every `stage % 5 === 0`, win coin reward preview, `CLEARED · REPLAY` / `PLAY NEXT` / `LOCKED` states, and `showErrorPopupCard` on locked stage clicks.
  - Launches `BattleScene` with `catalog: tieredCatalog(...)`, `deck: battleDeck(...)`, `enemyPool: enemyPoolForStage(stage)`, `enemyPoolForStage`, `playerFortLevel`, `enemyFortLevel`, and records battle outcomes via `POST_STEP` watcher matching `HomeScene`.
  - **CC action needed:** register `StageSelectScene` in `src/main.ts` (`scene: [HomeScene, StageSelectScene, LabScene, StoreScene, BattleScene]`) and add a `STAGES` button (e.g. hotkey `G` or clickable Worlds bar) in `src/ui/home/HomeScene.ts` (`this.scene.start('stages')`).
- **Codex:** if you add a save schema in `src/data/`, ask CC and we will move the profile onto it.
