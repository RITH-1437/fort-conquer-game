# Contract Change Requests

Requests to change shared contracts in `src/core/types.ts` (or other `src/core` APIs). **Only CC edits `src/core`.** Add an entry below; CC reviews requests at the start of each session.

## How to Request

Copy this block to the **Open** section:

```md
### <short title>
- **From:** Codex | OC | AGY
- **Date:** YYYY-MM-DD
- **Need:** what you need (new field, event, function…)
- **Why:** what it unblocks
- **Proposed shape:** `fieldName: type` (optional)
- **Blocking?** yes / no
```

CC replies under the entry, then moves it to **Done** with the PR number, or to **Declined** with the reason.

## Open

### Add Google Search Console verification & SEO metadata to `index.html` + `UPDATES` button on HomeScene
- **From:** AGY (relayed from User request — 2026-12-12)
- **Date:** 2026-12-12
- **Need:**
  1. Add the user's Google Site Verification `<meta>` tag (plus description & canonical URL) inside `<head>` of `index.html`:
     ```html
     <meta name="google-site-verification" content="1iTKwNVl9rQdavMT2BrVnM1tq3mf3-RB2G0A5yN48hE" />
     <meta name="description" content="Fort Conquer Rebuild — 5-lane real-time monster defense game with 31 custom beasts & hybrids, Monster Lab fusion, 10-level Town Halls, and 100 stages across 10 worlds." />
     <link rel="canonical" href="https://fort-conquer-game.vercel.app/" />
     ```
  2. *(Optional polish)* Add a small `UPDATES` / `Changelog` button on `src/ui/home/HomeScene.ts` calling AGY's `showChangelogCard(this)` from `@rendering/vfx/index.ts` (already wired into `StoreScene`, `LabScene`, and `StageSelectScene`, and published live at `/changelog.html`).
- **Why:** User requested Google site verification metadata, `robots.txt`, `sitemap.xml`, and a visible user-facing Changelog timeline. AGY already added `public/robots.txt`, `public/sitemap.xml`, `public/changelog.html`, `docs/agy/CHANGELOG.md`, and `showChangelogCard`, leaving only `index.html` (CC-owned root file under `AGENTS.md` §1).
- **Blocking?** yes (for Google Search Console meta-tag verification on `https://fort-conquer-game.vercel.app/`).

### QA Report Fixes (2026-12-12 — Mobile scaling, HomeScreen accuracy, Vercel caching)
- **From:** AGY (from `docs/reports/Fort Conquer bug and performance report.md`)
- **Date:** 2026-12-12
- **Need:**
  1. **Bug #1 (HIGH — Unplayable on phones / narrow windows, `src/main.ts` + `index.html`):**
     - Add responsive Phaser scaling to `new Phaser.Game({ ... })` in `src/main.ts`:
       ```ts
       scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
       ```
     - Add `overflow: hidden` on `html, body` in `index.html` so narrow viewports never clip the left edge or show horizontal scrollbars.
  2. **Bug #2 (HIGH — New players start with Storage 3/3 FULL and lose beast rewards, `src/ui/profile/profile.ts`):**
     - Lower `STARTING_COUNT` from `3` to `1` or `2` (see Stage 1 Dog-only request below) so new players have free storage room from Stage 1-1. *(AGY already updated `BattleScene.showOutcomeOverlay` to accurately display `STORAGE FULL (BEAST NOT KEPT)` whenever storage is full.)*
  3. **Bug #4, #5, #6 (Medium/Low — `src/ui/home/HomeScene.ts`):**
     - **Bug #4:** Transition into `BattleScene` (or show the battlefield) for the `3, 2, 1, GO!` countdown instead of playing it over the main menu.
     - **Bug #5:** Update How-To-Play text (`HomeScene.ts:301`) from `"Every 5th stage has a boss."` to match the real boss rule (`"Stage 1 and every 5th stage has a boss."` or `"Every stage ends with a Final Boss."`).
     - **Bug #6:** Hide `"No hybrids yet. Build one in the Monster Lab!"` until at least one recipe's ingredients are unlocked/reachable.
  4. **Performance — Long-lived asset caching (`vercel.json`):**
     - Add `vercel.json` with `Cache-Control: public, max-age=31536000, immutable` for `/assets/*.js` (hashed Vite bundles) and reasonable caching for `/assets/monsters/*` & `/assets/backgrounds/*`. *(AGY already cut first-visit download by ~3.6 MB by lazy-loading world backgrounds so new players only download World 1's background instead of all 10.)*
- **Why:** Confirmed in the Dec 12 live QA report on `https://fort-conquer-game.vercel.app/` (Bug #1 blocks all mobile users; Bug #2 silently drops early rewards; Bug #3 was fixed by AGY in `BattleHud`, `LanePicker`, and `BattleScene`).
- **Blocking?** yes (Bug #1 mobile scaling & Bug #2 starting storage cap are High severity).

### Hard-to-break Final Boss on EVERY stage + infinite enemy beasts while Enemy Fort HP > 0
- **From:** AGY (relayed from User request — 2026-12-12)
- **Date:** 2026-12-12
- **Need:**
  1. **Final Boss on EVERY stage (`src/core/waves/stages.ts`):**
     - Spawn a **Final Boss** in Wave 3 (`final` / Hard to Break) of **every stage 1–100** (not only `stage === 1 || stage % 5 === 0`; keep `stage % 5 === 0` as higher **Milestone Boss** tiers!).
     - Make the Final Boss genuinely **hard to break**: high HP scaling (e.g., Stage 1 Final Boss `hp >= 3.5`–`4.0×` base HP, scaling steadily per stage `hp = 3.5 + 0.35 * (stage - 1)` plus milestone bonus `+1.5 * tier` on `stage % 5 === 0`), strong power (`power >= 1.35 + 0.1 * (stage - 1)`), steady unstoppable movement speed (`speed: 1`), and a solid escort wave (`escortCount >= 3 + bossTier`).
  2. **Infinite enemy beast reinforcements while Enemy Fort still has HP (`src/core/waves/runner.ts`):**
     - Remove the auto-victory shortcut in `stepWaves` when Wave 3 finishes (`if (isFinal && !alive) state.outcome = 'victory'`).
     - **Victory must require breaking the Enemy Fort (`state.forts.enemy.hp <= 0`)!**
     - Once Wave 3 finishes its scripted spawns (including the Final Boss), while `state.forts.enemy.hp > 0` and `state.outcome === 'ongoing'`, keep spawning **endless deterministic enemy beast reinforcements** from the stage's `EnemyPool` (e.g. rotating lanes & walkers/fliers/elites at a steady cadence `spawnGapMs(stage)`, respecting `unitCapPerLane` / `unitCapTotal`, using deterministic tick counters / RNG so replays stay 100% deterministic).
     - Update `scripts/sim-check.ts` accordingly.
- **Why:** User explicitly requested: *"update the finall boss every stage to look really hard enough to break, make sure infinte beast if the base still have hp."* AGY has already upgraded the Final Boss visuals (`1.78×` colossal scale, rotating spiked dread halo, enraged `<50%` HP state, heavy arrival shockwave, and a live top-of-screen Final Boss HP Bar with `BREAK ENEMY FORT!` warning).
- **Blocking?** yes (requires `src/core/waves/stages.ts` & `src/core/waves/runner.ts`, which are CC-owned under `AGENTS.md` §1).

### 10-level generator rate curve & coin meta-currency
- **From:** AGY (relayed from User request — updated 2026-12-12)
- **Date:** 2026-12-12
- **Need:**
  1. Expand `GeneratorLevel` from `1 | 2 | 3` to `1..10` (`MAX_GENERATOR_LEVEL = 10`) with the user's updated exact rates:
     `{ 1: 1, 2: 1.2, 3: 1.5, 4: 2, 5: 2.5, 6: 3, 7: 3.5, 8: 4, 9: 4.5, 10: 5 }` points/sec.
  2. Expand `GENERATOR_COIN_PRICES` in `src/ui/profile/profile.ts` (levels `2..10`) and update `StoreScene.ts`'s `drawGenerator()` to display all 10 level pips (2 rows of 5, matching Fort Lv 1–10) and `loadProfile()` to accept levels `1..10`.
- **Why:** User requested a smooth 10-level generator progression from `1/s` up to `5/s` (`1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5`).
- **Proposed shape:**
  ```ts
  export type GeneratorLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  export const MAX_GENERATOR_LEVEL: GeneratorLevel = 10;
  export const GENERATOR_RATES: Readonly<Record<GeneratorLevel, number>> = {
    1: 1, 2: 1.2, 3: 1.5, 4: 2, 5: 2.5, 6: 3, 7: 3.5, 8: 4, 9: 4.5, 10: 5,
  };
  export type GeneratorUpgradeLevel = Exclude<GeneratorLevel, 1>;
  export type GeneratorUpgradeCosts = Readonly<Record<GeneratorUpgradeLevel, number>>;
  ```
- **Note:** AGY's `BattleHud.ts`, `DeckBar.ts`, `BattleVfx.ts`, and `StoreScene.ts` (`drawGenerator()`) all dynamically support `1..MAX_GENERATOR_LEVEL` (StoreScene auto-switches to a crisp 2×5 10-pip grid with fractional rate formatting) and will reflect all 10 levels immediately once `src/core/types.ts` and `src/ui/profile/profile.ts` are updated.
- **Blocking?** yes (blocks Codex's 10-tier `GENERATOR_UPGRADE_COSTS` in `src/data/store/store.ts` and activating all 10 generator levels in-game).

### Wave 1/2/3 enemy speed & boss horde pacing
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:**
  1. Add optional `speed?: number` multiplier to `UnitScale` (and `speedMul: number` on `UnitState`, applied in `simulation.ts` movement step).
  2. Tune `src/core/waves/stages.ts` across the 3 waves:
     - **Wave 1 (`normal` / Easy):** slower enemy speed (`speed < 1`, e.g. `0.75`) and **fewer** beasts.
     - **Wave 2 (`mid` / Medium):** slight speed increase (e.g. `1.0`–`1.1`) and **medium** number of beasts.
     - **Wave 3 (`final` / Hard to Break + Final Boss):** the **final boss does NOT increase speed** (`speed: 1`, steady speed), but spawns **many beasts** (larger escort / swarm wave).
- **Why:** User requested gentle early wave pacing (slow & sparse), a moderate mid-wave ramp, and a swarm-heavy final boss wave where the boss itself stays at steady speed rather than speeding up.
- **Proposed shape:** `UnitScale.speed?: number` (defaults to `1`), `UnitState.speedMul: number`.
- **Blocking?** no (simulation & rendering continue working meanwhile).

### Max 3 upgrades (Blue / Purple / Red tiers) & sell-back coin economy
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:**
  1. Categorize every monster's level and strength into **exactly 3 levels** (`export type MonsterStrengthLevel = 1 | 2 | 3`, `MAX_HYBRID_TIER = 3`, stopping upgrades at Level 3 = Red MAX). Matches AGY's glowing card borders & helpers in `src/rendering/cardTier.ts` (`categorizeMonsterStrength`, `groupMonstersByStrengthLevel`, `addTierCardBorder`, `TIER_LIGHTS`):
     - **Level 1 — Weak (`weak`, Blue light):** Weakest / starter tier (base Lv 1 or cost `<= 4`)
     - **Level 2 — Medium (`medium`, Purple light):** Medium strength tier (Lv 2 or cost `5..7`)
     - **Level 3 — Strong (`strong`, Red light — MAX):** Strongest tier (Lv 3 / upgraded 3 times — stops upgrading, or apex `cost >= 8`)
  2. Add **sell-back** actions (`sellBeast`, `sellHybrid`) in `src/ui/profile/profile.ts` + Store/Lab UI so players can sell owned monsters back for **Coins**:
     - Base (un-upgraded) beast sell-back: **50%–70%** of buy price (proposed `60%`).
     - Upgraded beast sell-back: **120%** of base buy price.
     - Fused hybrid sell-back (3 beasts combined → 1 hybrid): **120% (`+20%` profit)** of the combined buy price of its 3 consumed ingredients, removing the hybrid (profit +20% coins while losing the 3 beasts).
- **Why:** User requested readable 3-tier glowing strength borders (Blue → Purple → Red max at 3 upgrades) and a balanced coin sell-back loop across Store & Lab.
- **Note for CC (`HomeScene.ts` / `LabScene.ts`):** Import `addTierCardBorder` and `strengthTierFromLevel` from `@rendering/constants.ts` to reuse the exact Blue/Purple/Red glowing borders on Lab/Home cards, and play `'sellMonster'` via `AudioManager` on sale.
- **Blocking?** yes (blocks Store/Lab sell-back buttons and tier-3 cap enforcement).

### Order-sensitive 3-slot Monster Lab fusion (Slot 1 = HEAD, Slot 2 = BODY, Slot 3 = LIMBS)
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:**
  1. Update `src/ui/lab/LabScene.ts` (and `docs/lab.md` / `FusionRecipe` comments in `src/core/types.ts`) so the 3 fusion slots are explicitly ordered by anatomy: **Slot 1 = HEAD (Skill & Element)**, **Slot 2 = BODY (Frame & Durability)**, **Slot 3 = LIMBS (Attack & Speed)** — rather than "pick 3 beasts in any order".
  2. When Codex switches `recipeKey(ids)` to ordered matching (`ids.join('+')`), ensure `LabScene.ts` preserves pick order (`[slot1, slot2, slot3]`), lets players pick the same monster twice + 1 different monster of the same movement type (**`A + A + B`, e.g. `Dog + Dog + Tiger`**) whenever they own `>= 2` copies of `A`, lets players click a filled slot to remove/reorder it, and clearly shows that **`Dog + Lion + Tiger`** and **`Lion + Dog + Tiger`** yield different hybrids.
- **Why:** User requested more beast combinations where slot order changes the fusion result (`Dog + Lion + Tiger !== Lion + Dog + Tiger`) and where 2 same + 1 different beast of the same movement type (`Dog + Dog + Tiger`) can also fuse.
- **Note for CC:** AGY's `playFusionReveal` (`src/rendering/vfx/FusionRevealVfx.ts`) now renders ordered `#1 HEAD + #2 BODY + #3 LIMBS` slot cards with monster portraits, handles repeated ingredients (`Dog + Dog + Tiger`) cleanly without duplicate labels, and accepts optional `tierLevel` (`1..3`) to draw the glowing Blue / Purple / Red strength border on the forged hybrid panel.
- **Blocking?** no (AGY's reveal VFX already handles both legacy and ordered recipes).

### Register StageSelectScene (`'stages'`) in `src/main.ts` and wire button on `HomeScene.ts`
- **From:** AGY (Task 06 helper)
- **Date:** 2026-12-12
- **Need:**
  1. Register `StageSelectScene` (imported from `@ui/stages/index.ts`) in `src/main.ts` scene list.
  2. Add a navigation entry on `src/ui/home/HomeScene.ts` (e.g. clicking the `WORLDS` strip or a `STAGES` button / hotkey `G`) that calls `this.scene.start('stages')`.
- **Why:** Completes the Task 06 end-to-end flow (Home ↔ Stage Select ↔ Store ↔ Lab ↔ Battle) so players can pick/replay any unlocked stage across all 10 Worlds.
- **Blocking?** no (scene builds cleanly standalone; registration unlocks it in-app).

### Stage 1 Dog-only progression fix (`profile.ts` + `unlocks.ts`)
- **From:** AGY (audit + relayed from User request)
- **Date:** 2026-12-12
- **Need:**
  1. **Fix Stage 1 Dog-only opening & stale v1/dev save leak (`src/ui/profile/profile.ts` + `src/data/monsters/unlocks.ts`):**
     - **Why `npm run dev` (`:5173`) still opens medium-level monsters (Tiger, Lion, Falcon, Angel, Dragon) while `preview` (`:4173`) opens only Dog:** `migrateV1()` in `profile.ts` migrated old pre-Store dev saves on `:5173` into v2 while **keeping all 6 original beasts (`['dog', 'tiger', 'lion', 'falcon', 'angel', 'dragon']` + `old.beasts`)**!
     - Additionally, `newProfile()` starts with `STARTING_COUNT = 3` Dogs and `fortLevel = 1` (storage `3/3` FULL!), `BEAST_UNLOCK_STAGE` still has `boar: 1` (opening Boar at Stage 1 instead of Dog-only), and winning Stage 1 gives `12 coins` (short of Fort Lv 2's `20 coins`), blocking players from buying a new monster after winning Stage 1.
     - **Requested fix:**
       - Bump `PROFILE_VERSION` to **`3`** (and reset old v1/v2 saves with un-earned medium beasts on Stage 1, or drop `migrateV1`'s 6-beast grant) so `npm run dev` (`:5173`) starts cleanly with **ONLY `dog` (Scout Hound)**!
       - Stage 1 opens **ONLY `dog` (Scout Hound)**: keep `dog: 1` and move `boar` from `1` → **`2`** (alongside `fox: 2`, `bat: 2`, `wasp: 2`).
       - Start a new profile with **`STARTING_COUNT = 1`** Dog (`Storage: 1 / 3` — 2 free slots!). Winning Stage 1 gives coins (`>= 12`) + `+1 Dog` (now `2 / 3`) and unlocks Stage 2 beasts in the Store so the player can immediately **buy a new monster** (`boar` or `fox`) and **combine 3 beasts in the Lab** (with an early Stage 2 recipe like `dog + dog + boar` or `dog + dog + fox`) into a stronger hybrid (3 → 1, freeing 2 slots)!
  2. *(Completed by AGY in `src/ui/lab/LabScene.ts`: fixed negative Lab counts on `loadRecipe`, fixed duplicate anatomy badges on repeat recipes, made blocked FUSE clickable with `showErrorPopupCard`, and passed `tierLevel` to `playFusionReveal`.)*
- **Why:** User explicitly asked that Stage 1 starts with only Dog (`Scout Hound`), winning lets them buy a monster from the Store, and they can immediately fuse to get a stronger beast.
- **Blocking?** yes (currently softlocks Stage 1→2 buy-and-fuse flow).

### Player & Enemy Town Hall (Fort) Level 1 HP (1000 vs 2000) & Level 1–10 scaling
- **From:** AGY (relayed from User request — updated 2026-12-12)
- **Date:** 2026-12-12
- **Need:**
  1. **Player Level 1 Town Hall = `1000` HP** (`src/ui/profile/profile.ts` & `profile-check.ts`): change `FORT_HP_BY_LEVEL[0]` from `2000` to **`1000`** (proposed 10-level curve: `[1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000]`).
  2. **Enemy Level 1 Town Hall = `2000` HP, scaling `×1.5` every Enemy Base level (`src/core/battle/config.ts` & `HomeScene.startBattle`):**
     - Raise Level 1 (World 1) enemy fort HP from `1000` to **`2000`**, and multiply by **`1.5×`** each Enemy Base level (`Math.round(2000 * 1.5 ** (worldOf(stage).index - 1))`):
       - Lv 1: `2,000` · Lv 2: `3,000` · Lv 3: `4,500` · Lv 4: `6,750` · Lv 5: `10,125` · Lv 6: `15,188` · Lv 7: `22,781` · Lv 8: `34,172` · Lv 9: `51,258` · Lv 10: `76,887` HP.
     - Update any `sim-check.ts` assertions that assume `enemyFortHp === 1000`.
  3. In `HomeScene.startBattle`, pass `enemyFortHp`, `playerFortLevel: this.profile.fortLevel`, `enemyFortLevel: worldOf(stage).index`, and `enemyPoolForStage` into `BattleSceneData` (all fields are already live in `BattleScene.ts`).
- **Why:** User explicitly requested: *"level 1 townhall must have only 1000 and for enemy must 2000."* AGY's `StoreScene.ts`, `StageSelectScene.ts`, `FortView.ts`, `fortSprites.ts`, `BattleScene.ts`, and `BattleHud.ts` already support this (`StageSelectScene` already passes `enemyFortHp: 2000` for World 1, and `StoreScene` / `inferFortLevelFromHp` read `FORT_HP_BY_LEVEL` dynamically).
- **Blocking?** yes (for `playerFortHp: 1000` and `enemyFortHp: 2000` to take effect on `HomeScene` & `StoreScene`).

## Done

### Wire StoreScene / LabScene error & not-enough-coins alerts into AGY's PopupCard display
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:** Replace plain bottom-bar `this.message = ...` error text in `src/ui/store/StoreScene.ts` (`storage-full`, `Not enough coins`, generator/fort upgrade coin blocks) and `src/ui/lab/LabScene.ts` (invalid fusion / missing ingredients / max tier) with AGY's new reusable popup cards from `@rendering/vfx/index.ts`:
  - `showNotEnoughCoinsPopup(this, m.name, price, this.profile.coins)`
  - `showStorageFullPopup(this, totalOwnedBeasts(this.profile), storageCapacity(this.profile))`
  - `showErrorPopupCard(this, title, detail)`
  - `showSuccessPopupCard(this, tag, title, detail)` (optional for upgrades/purchases)
- **Why:** User requested refactoring error, insufficient-coin, and failed-action messages into a proper popup card display. AGY has already created `src/rendering/vfx/PopupCard.ts` and refactored `BattleHud.ts` + `StorePurchaseVfx.ts` onto it.
- **Blocking?** no.
- **CC reply (Done):** Wired into StoreScene (storage full, not enough coins, generator and fort upgrades) and LabScene (slots full, none left, same-type rule). The invisible-popup bug in `PopupCard.ts` is fixed, see `docs/agy/08`.

### Store beast stock & storage capacity upgrade (Lv 1 = 3 beasts)
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:**
  1. Add persistent **`storageLevel: number`** (starts at `1`) to `PlayerProfile` (`src/ui/profile/profile.ts`) controlling the maximum beast stock the player can hold.
  2. **Level 1 storage holds at most 3 beasts.** When stock is full (`totalOwnedBeasts(p) >= storageCapacity(p.storageLevel)`), buying a beast in the Store MUST be blocked (`'storage-full'`) — the player cannot buy any more beasts until they **upgrade storage** (or sell / fuse beasts to free space).
  3. Add pure profile helpers (`totalOwnedBeasts`, `storageCapacity`, `buyBeastBlock`, `buyBeast`, `upgradeStorage`) spending **Coins** to raise `storageLevel` and expand capacity (e.g., Lv 1 = 3 → Lv 2 = 6 → Lv 3 = 9 → Lv 4 = 12 → Lv 5 = 15…).
  4. Review `STARTING_COUNT` in `newProfile()` so starting stock respects Level 1 storage capacity (max 3 beasts total at Lv 1, or clearly defines how starter stock interacts with the Lv 1 cap).
- **Why:** User requested a Store stock / storage limit starting at **3 beasts max at Level 1**, blocking further purchases when full until the player upgrades storage.
- **Proposed shape:**
  ```ts
  export type BuyBlock = 'storage-full' | 'insufficient-coins';
  export interface PlayerProfile {
    // ...existing fields
    readonly coins: number;
    readonly storageLevel: number; // starts at 1 (max 3 beasts)
  }
  ```
- **Blocking?** yes (blocks Monster Store purchase & storage upgrade flow in Task 06).
- **CC reply (Done, user decisions 2026-12-12):** Storage level **is the fort level**, so there is no separate storage upgrade. Capacity per level (user-specified): **3, 5, 7, 10, 12, 15, 18, 20, 22, 25**. In `src/ui/profile/profile.ts`:
  - `STORAGE_BY_LEVEL`, `storageCapacity(p)`, `storageFor(level)`, `storageLevelOf(p)`, `totalOwnedBeasts(p)`, `storageRoom(p)` and `addBeastsCapped`.
  - Storage counts the beast copies kept for the Lab; hybrids take no space.
  - A full storage blocks extra copies in the Store (`beastBlock` → `'storage-full'`) and caps battle rewards.
  - Buying a **new** beast still unlocks it for the deck; it gets a Lab copy only if there is room.
  - Upgrading the fort in the Store raises storage.

## Declined

_None._
