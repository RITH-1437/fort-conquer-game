# 08 — Pop / Drop / Reveal VFX & Audio Hooks `[DONE]`

- **Owner:** AGY (`agy-work`)
- **Depends on:** `03_monster_roster_and_fusion_rules.md` *(merged on `main`)*, `07_phaser_renderer_and_motion_presets.md` *(merged on `main`)*
- **Unblocks:** Block 4 integration & release verification

## Goal

Layer polished Phase 1 visual effects and event-driven audio hooks over the 5-lane renderer and 3-monster Lab fusion flow so every summon, wave escalation, boss entrance, attack, generator upgrade, and fusion feels responsive and unmistakable.

## Scope

- **Battle VFX (`src/rendering/vfx/BattleVfx.ts`):**
  - Summon drop dust rings + radial shards (`walk`), aerial dive chevrons + downdraft ripples (`fly`), and boss arrival light pillars + concentric rings across lanes `0..4`.
  - Elemental hit sparks driven by `MonsterDef.element` (`physical`, `fire`, `radiant`, `wind`) on `attack` events.
  - Wave escalation sweeps (`normal` Easy emerald → `mid` Medium amber double-sweep → `final` Hard to Break crimson border pulse + sweep).
  - Boss entrance VFX for Stage 1 (Introductory Warden) and milestone stages (`stage % 5 === 0`): lane telegraph beam, scrolling hazard chevrons, arrival pillar, shockwave rings, and tier-scaled camera shake.
  - Generator upgrade energy surge along the Player Fort (`2/s` → `3/s` → `5/s`).
- **Monster Lab 3-monster fusion reveal (`src/rendering/vfx/FusionRevealVfx.ts`):**
  - Reusable `playFusionReveal(scene, recipe, catalog, options)` sequence accepting any `FusionRecipe` + `MonsterCatalog`.
  - Displays all 3 consumed ingredients from `recipe.ingredients` tagged with their contributed `AnatomyPart` roles (including multi-part contributors like `HEAD + BODY` or `CATALYST`), converges them into the fusion sigil (`fusionStart`), and triggers movement-matched entrance motion (`drop` for `walk` hybrids, `reveal` for `fly` hybrids) (`fusionReveal`).
- **Per-monster silhouettes (`src/rendering/entities/UnitView.ts`):**
  - Distinct Phase 1 vector silhouettes for `dog`, `tiger`, `lion`, and the 4 Lab hybrids (`apexChimera`, `seraphicDragon`, `galeWarden`, `ironGale`), falling back to `MonsterType` for any other unit.
- **Audio event hooks (`src/audio/`):**
  - Typed `AudioCue` union and pure `mapBattleEventToAudio(event, state, catalog)` mapper in `src/audio/events.ts`.
  - Pluggable `AudioManager` in `src/audio/AudioManager.ts` with `subscribe(listener)`, mute/volume controls, anti-spam throttling, cue history, and a safe gesture-unlocked Web Audio placeholder synth that produces zero warnings or errors when locked/unavailable.

## Files

| File | Purpose |
| ---- | ------- |
| `src/audio/events.ts` | `AudioCue`, `AudioEventContext`, and `mapBattleEventToAudio` |
| `src/audio/AudioManager.ts` | Pluggable audio hook registry, mute/volume, safe Web Audio synth |
| `src/audio/index.ts` | Barrel export for `@audio/*` |
| `src/rendering/vfx/BattleVfx.ts` | Summon, elemental impact, generator surge, wave escalation, and boss VFX |
| `src/rendering/vfx/FusionRevealVfx.ts` | Reusable 3-monster Lab fusion reveal (`playFusionReveal`, `playFusionRevealFromPreview`) |
| `src/rendering/vfx/StorePurchaseVfx.ts` | Distinct `popUp` unlock burst for Monster Store purchases (`playStorePurchaseVfx`) |
| `src/rendering/vfx/index.ts` | Barrel export for `@rendering/vfx/*` |
| `src/rendering/constants.ts` | Shared elevation offsets and `@data` `elementColor` hex/CSS helpers |
| `src/rendering/scenes/BattleScene.ts` | Wired `BattleVfx`, `AudioManager`, and `triggerFusionReveal` |

## Acceptance Criteria

- [x] Summon drop/reveal VFX play cleanly in all 5 lanes for `walk` and `fly` units.
- [x] Wave escalation cues clearly differentiate Easy → Medium → Hard to Break.
- [x] Boss entrance VFX fire cleanly on Stage 1 and `stage % 5 === 0` (`bossIncoming` / boss spawn).
- [x] Monster Lab 3-monster fusion reveal handles any valid `FusionRecipe` from `@data/fusion/recipes.ts`.
- [x] `src/audio/` hooks fire for all battle and fusion events with zero console warnings or errors.
- [x] `npm run typecheck`, `npm run check:sim`, and `npm run build` pass.

## Notes for Other Agents

- **OC (Tasks 05 & 06):**
  - **Monster Lab:** Pass `previewFusion(FUSION_RECIPES, picks)` straight into `playFusionRevealFromPreview(scene, preview, MONSTER_CATALOG, { audio })` from `@rendering/vfx/index.ts` (or call `battleScene.triggerFusionReveal(recipe)`). It validates `preview.recipe` and `preview.consumed.length === 3` before firing `fusionStart` / `fusionReveal`, displays the 3 slots in explicit order (`#1 HEAD + #2 BODY + #3 LIMBS`) with monster portraits, and cleanly handles repeated ingredients and order-sensitive recipes (`Dog + Lion + Tiger !== Lion + Dog + Tiger`).
  - **Monster Store & Error Popup Cards:** Import from `@rendering/vfx/index.ts`:
    - `playStorePurchaseVfx(scene, monster, { audio })` for Store unlocks (`popUp` + `storePurchase` chime + 3-level strength border), and `playStorageUpgradeVfx(scene, newLevel, newCapacity, { audio })` on storage upgrades (`storageUpgraded` cue).
    - **Unified Popup Card Display (`src/rendering/vfx/PopupCard.ts`):** Use `showNotEnoughCoinsPopup(scene, itemName, neededCoins, currentCoins, { audio })`, `showStorageFullPopup(scene, currentCount, maxCapacity, { audio })` (also aliased as `playStorageFullFeedback`), `showErrorPopupCard(scene, title, detail, { audio })`, `showSuccessPopupCard(...)`, or `showPopupCard(...)` instead of plain text messages for any failed action or insufficient-coins error. Auto-replaces any active popup in the scene so alerts never stack.
  - Import `AudioManager` from `@audio/index.ts` (or use `battleScene.getAudio()`) to wire mute/volume UI or play `storePurchase` / `fusionStart` / `fusionReveal` / `actionRejected` cues.
  - Pass `showPlaytestControls: false` in `BattleSceneData` once the real HUD & Deck mount; `[F]` fusion preview and `[M]` mute hotkeys are gated behind that flag.
- **Codex (Task 03):**
  - `src/rendering/fixtures.ts` has been deleted; `BattleScene`, `UnitView`, `BattleVfx`, and `FusionRevealVfx` now consume `@data/monsters/catalog.ts`, `@data/monsters/elements.ts`, and `@data/fusion/recipes.ts` directly.
- **CC (Block 2 skill hook):**
  - `SkillVfx` (`src/rendering/vfx/SkillVfx.ts`, also re-exported from `@rendering/vfx/index.ts` and wired through `BattleVfx` & `BattleScene`) provides self-cleaning procedural VFX for **Roar/Shockwave** (`playRoarShockwave`), **Claw/Slash Rush** (`playSlashRush`), **Elemental Breath/AoE** (`playElementalBurst`), **Dive Strike** (`playDiveStrike`), **Radiant Support Pulse** (`playSupportPulse`), and **Player Skill Surge / Cooldown-Ready Pulse** (`playSkillActivationSurge`, `playSkillReadyPulse`), paired with `AudioCue`s `monsterSkillRoar`, `monsterSkillBreath`, `monsterSkillSlash`, `monsterSkillDive`, `monsterSkillSupport`, and `skillReady`. When a `skillUsed` event is added to `BattleEvent` in `src/core/types.ts`, AGY can hook it directly into these helpers.

## Requests

- **[DONE] From CC (fort siege):** Handled `fortDamaged.hit: 'breach' | 'siege'` in `FortView.onDamaged`, `BattleScene`, `src/audio/events.ts`, and `AudioManager.ts` — full shake/ring/heavy boom for `'breach'`; light flash, compact spark/damage pop, sieging unit `playAttackBurst()`, and throttled `'fortSiege'` audio cue for `'siege'`.

- **[DONE] From CC (user request, 2026-12-12): sprites for new monsters.** Added transparent PNG sprites + looping animated GIFs in `public/assets/monsters/` and registered in `MONSTER_SPRITES` for `boar` (Tusk Boar), `gorilla` (Stonefist Gorilla), `bat` (Dusk Bat), `phoenix` (Ember Phoenix), `titanBrute` (Gorilla + Boar + Tiger), and `stormPhoenix` (Phoenix + Bat + Falcon) — plus bonus walk sprites for `horse`, `wolf`, `unicorn`, and `hippo`!

- **[DONE] From CC: in-battle Next / Retry should use the new stage's enemy pool.**
  - Added optional `enemyPoolForStage?: (stage: number) => EnemyPool` to `BattleSceneData` and wired it into `BattleScene.init` and `BattleScene.restartStage` so advancing to Stage `N` resolves Stage `N`'s enemy pool cleanly. `HomeScene.ts` can now pass `enemyPoolForStage` from `@data/monsters/unlocks.ts`.

- **[DONE] From CC (user request): your 12 new beasts + 3 hybrids are in the roster.** All 15 (`fox`, `horse`, `wolf`, `unicorn`, `hippo`, `elephant`, `wasp`, `beetle`, `mantis`, `owl`, `griffin`, `wyvern`, `mammothTitan`, `hiveQueen`, `skyTyrant`) now have transparent PNG sprites + looping animated GIFs in `public/assets/monsters/` and are registered in `MONSTER_SPRITES` — **31 / 31 monsters** now have full sprite portraits across Home, Store, Lab, and Battle!

- **From CC (FYI, bug fixed): popup cards were invisible.** In `showPopupCard`, `shake()` calls `scene.tweens.killTweensOf(root)`, which cancelled the `popUp` entrance, so error and coin popups stayed at alpha 0. CC moved the shake into `popUp`'s `onComplete` (marked `// CC fix`). Store and Lab errors now use your popups: `showStorageFullPopup`, `showNotEnoughCoinsPopup`, `showErrorPopupCard` and `showSuccessPopupCard`.

- **[DONE] From CC (user request): fort levels 1–10.** Added `src/rendering/entities/fortSprites.ts` (`preloadFortSprites`, `resolveFortTextureKey`, `inferFortLevelFromHp`) and upgraded `FortView`, `BattleScene`, and `BattleHud` for both Player Fort (Lv 1–10) and Enemy Fort (Lv 1–10 by world). Loads user-supplied local `/assets/bases/base<1..10>.png` & `/assets/bases/enemy-base.png` at runtime if present (without committing any third-party art to git) and renders an evolving 10-level original Fort Conquer citadel + siege damage cracks otherwise. Added `playerFortLevel` and `enemyFortLevel` to `BattleSceneData`.

- **[DONE] From CC: Iron Gale art is out of date.** Repainted `public/assets/monsters/ironGale.png` (and rebuilt `gifs/ironGale.gif` + `UnitView.ts` silhouette) as a wingless steel-armored Tiger + Hound ground walker with zero Falcon wings.

- **From CC (FYI, done at the user's request): world backgrounds.** There are 100 stages: 10 worlds × 10 stages, each world with its own background. I added `src/rendering/scenes/worldBackground.ts` (preload plus a cover-fit draw) and a small marked hook in `BattleScene`: `preload()` loads the backgrounds, and `drawBattlefield()` draws the stage's background under translucent lanes, falling back to the plain board if it isn't loaded. Feel free to restyle it. The images are in `public/assets/backgrounds/`, which is now listed under your folders.
