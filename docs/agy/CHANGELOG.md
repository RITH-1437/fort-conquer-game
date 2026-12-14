# Fort Conquer Rebuild — Changelog & Development Timeline

Live game: **https://fort-conquer-game.vercel.app/**  
Web timeline view: **https://fort-conquer-game.vercel.app/changelog.html**

All notable changes, art milestones, balance updates, and bug fixes are documented in reverse chronological order.

---

## v1.3.3 — Dec 15, 2026 (A Different Final Boss Every Stage)

- **Boss variety:** odd stages get a walking boss and even stages a flying one, rotating through strong unlocked beasts (15 distinct across 100 stages; was 10, with Wyvern on every stage from 27 on and 83% fliers).
- **Milestones** (every 5th stage) use the strongest boss of their type, and a stage never repeats the previous boss when another fits.
- `check:data` now guards boss variety (fly share, repeats, distinct count, milestone strength).

## v1.3.2 — Dec 15, 2026 (Store Intros for Every Hero & Monster)

- **Store:** tapping any monster card plays its intro, then opens its sheet; tapping the hero card or any rank card plays that Archer or Wizard intro.
- Intros are skippable (tap, Esc, Space, Enter), and Esc during an intro no longer leaves the Store.

## v1.3.1 — Dec 14, 2026 (Faster Loading, Smoother Battles & Skill Effects)

- **Performance (PR #90):** scenes load lazily, so the start-up chunk shrank from 277 kB to 140 kB (Phaser loads separately).
- **Battle polish (PR #92):** smoother two-foot, four-foot and fly animations, new skill VFX, polished wave, boss and Lab reveals, and new audio hooks.
- **Fixes (PR #90, PR #91):** the STAGES button always shows on first launch, early taps wait for scenes to load, and players see a clear message when Cloud Save is off.

## v1.3.0 — Dec 14, 2026 (First-Battle Guide & Weekly Challenge)

- Added a skippable three-step guide before a new player's first Stage 1 battle.
- Added a deterministic weekly rule rotation, applied to the player's next campaign stage.
- Challenge clears keep campaign rewards and progress, and personal best times are tracked locally per week and stage.

## v1.2.0 — Dec 14, 2026 (10-Star Hybrid Ascension, Final Boss Intros & Full Monster Art)

- **Hybrid Ascension (PR #86):**
  - Extended hybrids from ★5 to ★10; ★5–★10 ascension requires three copies of the same hybrid at the same star tier.
- **Campaign & Art (PR #84, PR #85):**
  - Added Final Boss intros to every stage and expanded custom sprite coverage to all 52 monsters.
- **Combat Balance (PR #87):**
  - Increased Gorilla's attack range to `0.05`, above the four-foot walker maximum of `0.04`; validated the Stage 9 mix of ground, two-foot, and flying enemies.

## v1.1.0 — Dec 13, 2026 (Coin Skills, 5-Star Fusions, Attack Flair & Installable App)

- Added Lightning and Fireball coin skills, expanded hybrid fusion up to ★5, and introduced additional attack effects.
- Added selling in the Monster sheet and installable PWA support.

## v1.0.0 — Dec 12, 2026 (Mobile Scaling, 10-Level Generator, Endless Siege, Town Hall Balance & Sell-Back)

- **Mobile & Stage Select (`src/main.ts`, `index.html`, `vercel.json` — PR #54):**
  - Added responsive `Phaser.Scale.FIT` + `CENTER_BOTH` scaling and `overflow: hidden` so the game fits phones, tablets, and narrow desktop windows cleanly.
  - Registered `StageSelectScene` (`'stages'`), activating the **STAGES** button on Home.
  - Added `vercel.json` long-lived `Cache-Control` headers for `/assets/*`.
- **10-Level Point Generator & Town Hall Rebalance (`src/core/types.ts`, `config.ts`, `store.ts`, `profile.ts` — PR #54):**
  - Expanded Point Generator to **10 levels**: `1 → 1.2 → 1.5 → 2 → 2.5 → 3 → 3.5 → 4 → 4.5 → 5` pts/s (in-battle and in Store's 2×5 pip grid).
  - Rebalanced **Player Lv 1 Town Hall = `1,000` HP** (`1,000 → 10,000`) and **Enemy Lv 1 Town Hall = `2,000` HP** scaling `×1.5` per world.
- **Hard-to-Break Final Boss Every Stage + Infinite Enemy Beasts (`stages.ts`, `runner.ts`, `simulation.ts` — PR #54):**
  - Every stage (`1–100`) now ends Wave 3 with a tough, steady-speed Final Boss (`3.5×`+ HP scaling steeply by stage/tier).
  - Wave 1 starts slower & lighter (`0.78×` speed), Wave 2 ramps up, and once Wave 3 spawns finish, **infinite enemy reinforcements** keep marching as long as the Enemy Base still has HP!
- **Stage 1 Dog-Only Opening, Tier-3 Cap & Sell-Back Economy (`profile.ts`, `unlocks.ts`, `StoreScene.ts` — PR #54):**
  - New players start at **Storage `1/3`** with 1 Scout Hound (leaving 2 free slots so Stage 1 rewards are never discarded), and Stage 1 Store opens ONLY Dog (`boar` & `fox` unlock at Stage 2).
  - Capped hybrid upgrades at **Tier 3 MAX** (Blue → Purple → Red) and added **Sell-Back** buttons in Store (`60%` for base beasts, `+20%` profit for hybrids).

---

## v0.9.0 — Dec 12, 2026 (QA Report Fixes, Army Caps & Changelog)

- **Battle UX & Army Cap Visibility (PR #48):**
  - Added a live **`ARMY X / 20`** pill directly beneath the Player Fort bar (amber near cap, crimson **`CAP FULL!`** at cap).
  - Added live per-lane unit counts (**`0/6` .. `FULL`**) on each lane selector tab (`1`–`5`).
  - Visually spread out stacked units sieging a fort so multiple allies read as a pack instead of overlapping into 1 sprite.
  - Extended rejection popups (`LANE FULL`, `ARMY CAP REACHED`) from `1.4s` to **`2.6s`**.
  - Updated victory/defeat reward pill to honestly show **`STORAGE FULL (BEAST NOT KEPT)`** when storage has no free room.
- **Performance (PR #48):**
  - Lazy-loaded world backgrounds (`preloadStageBackground` / unlocked-only `preloadWorldBackgrounds` / on-demand `loadWorldBackgroundAsync`), cutting ~3.6 MB from a new player's first-visit download.
- **Changelog & SEO (PR #49):**
  - Added full project Changelog (`docs/agy/CHANGELOG.md`), live web timeline (`/changelog.html`), and in-game **UPDATES** changelog modal (`showChangelogCard`).
  - Added `public/robots.txt` and `public/sitemap.xml` for `https://fort-conquer-game.vercel.app/`.

---

## v0.8.0 — Dec 12, 2026 (Colossal Final Bosses & 10-Level Town Halls)

- **Menacing Final Boss Presentation (PR #47):**
  - Scaled Final Bosses to **`1.78×`** with a rotating 8-spike crimson-gold dread halo, pulsing fiery aura, **`☠ FINAL BOSS`** tag, and thicker gold-bordered HP bar.
  - Added **Enraged state (`<= 50%` HP)**: faster halo rotation, molten orange-red glow, and ember tint.
  - Added live top-of-battlefield **Final Boss HP Bar** with **`BREAK ENEMY FORT!`** warning and upgraded triple-shockwave Boss arrival VFX.
  - Filed blocking core spec for every-stage Final Bosses and infinite enemy spawns while Enemy Fort HP > 0.
- **Zero-404 10-Level Town Halls (PR #41, PR #45, PR #46):**
  - Replaced untracked local `/assets/bases/*.png` HTTP fetches (404 on Vercel) with synchronous 2× Canvas2D 2.5D illustrated **Player Town Halls (Lv 1–10)** and **Enemy Dark Citadels (Lv 1–10)** in `src/rendering/entities/fortArt.ts`.
  - Added live evolving Town Hall preview inside the Monster Store's `YOUR FORT` panel and siege damage cracks below 60% & 30% HP.
  - Configured Stage Select World 1 Enemy Town Hall at `2000` HP (+1000/world) and filed CC spec for Player Lv 1 `1000` HP vs Enemy Lv 1 `2000` HP.

---

## v0.7.0 — Dec 12, 2026 (Stage Select, Lab/Store Polish & Ranged Projectiles)

- **100-Stage Select Screen — Task 06 (PR #44):**
  - Built `StageSelectScene` (`'stages'`) covering all **10 Worlds × 10 Stages** with world background tabs, `INTRO BOSS` (Stage 1), `BOSS · TIER N` (`stage % 5 === 0`), win coin previews, and replayable cleared stages.
- **Monster Lab & Store Fixes (PR #44):**
  - Fixed negative Lab available counts (`× -1`) on `loadRecipe`, fixed duplicate anatomy labels (`HEAD`/`BODY`/`LIMBS`) on repeat recipes, made blocked `FUSE` clicks open explanatory `PopupCard` alerts, and passed `tierLevel` to `playFusionReveal`.
  - Upgraded `StoreScene.drawGenerator()` to dynamically switch into a 2×5 10-level pip grid as soon as `MAX_GENERATOR_LEVEL = 10` activates, and wired `playStorePurchaseVfx` & `playStorageUpgradeVfx`.
- **Battle Polish (PR #38, PR #43, PR #44):**
  - Added elemental ranged attack projectiles (`fire`, `wind`, `radiant`, `physical`) and victory/defeat coin reward pills.
  - Restricted `BattleScene` default deck to Scout Hound (`dog`) and upgraded HUD point gauge, 3-wave pills, and `DeckBar` hover/drag polish.

---

## v0.6.0 — Dec 12, 2026 (Complete 31-Monster Art Roster & PopupCard UI)

- **31 / 31 Custom Monster Sprites & Animated GIFs (PR #17, PR #19, PR #20, PR #40, PR #42):**
  - Created custom transparent 2D PNG sprites and 24-frame looping GIF previews for every base beast and hybrid across the full 31-monster roster.
- **Strength Tier Borders & PopupCard Display (PR #24, PR #31, PR #36):**
  - Added 3-level glowing strength borders (`Blue = Weak Lv 1`, `Purple = Medium Lv 2`, `Red = Strong Lv 3 MAX`) in `src/rendering/cardTier.ts`.
  - Created reusable `PopupCard` (`src/rendering/vfx/PopupCard.ts`) for errors, insufficient coins, storage-full alerts, and upgrade confirmations, plus custom `favicon.png`.

---

## v0.5.0 — Dec 11, 2026 (100-Stage Campaign, Store, Fort & Storage System)

- **Campaign & Progression (PR #26, PR #28, PR #29, PR #30, PR #33, PR #34, PR #35, PR #37):**
  - Expanded campaign to **10 Worlds × 10 Stages (100 stages)** with custom world backgrounds (`grass`, `normal`, `sand`, `smooth`, `glass`, `ice`, `crirm`, `moon`, `lava`, `sun`).
  - Added **Monster Store** (`StoreScene`), **Coins**, **Fort Lv 1–10** upgrades, and tied **Storage capacity** (`3 → 25` beasts).
  - Expanded roster with **12 new beasts** (Fox, Horse, Wolf, Unicorn, Hippo, Elephant, Wasp, Beetle, Mantis, Owl, Griffin, Wyvern) and **3 new hybrids** (Mammoth Titan, Hive Queen, Sky Tyrant).
  - Added shared monster card component (`addMonsterCard`), drag-to-lane summoning, and instant end-of-battle result saving.

---

## v0.4.0 — Dec 11, 2026 (Monster Lab, Pause Menu & Combat Rules)

- **Monster Lab & Home Menu (PR #16, PR #18, PR #23, PR #25, PR #27):**
  - Built Home Menu (`HomeScene`), Monster Lab (`LabScene`), monster stat tooltips, same-type (`WALK` vs `FLY`) fusion rules, and hybrid ★ tier upgrades.
- **Combat & Controls (PR #21, PR #22, PR #25):**
  - Enforced Walk units cannot attack Fly units; units siege the Enemy Fort until defeated; added in-battle Pause button & menu (`P` / `Esc`).

---

## v0.1.0 – v0.3.0 — Dec 11, 2026 (Foundation, Core Sim, Roster, Audio & HUD)

- **Block 1 — Headless Simulation & Wave Runner (PR #1–#6):**
  - Built deterministic 5-lane battle simulation, Walk/Fly layer separation, shared Fort HP, seeded RNG replays, and 3-wave stage/boss runner (`sim-check.ts`).
- **Block 2 — Roster, Store Economy, Renderer, VFX & Audio (PR #7–#15):**
  - Added base monster catalog, 3-part anatomy fusion matcher, store economy validator (`fusion-check.ts`), Phaser 5-lane renderer (`BattleScene`, `UnitView`, `FortView`), motion presets (`popUp`, `drop`, `reveal`, `shake`), battle/fusion VFX, procedural Web Audio SFX (`AudioManager`), and Task 05 Battle HUD (`BattleHud`, `DeckBar`, `LanePicker`).
