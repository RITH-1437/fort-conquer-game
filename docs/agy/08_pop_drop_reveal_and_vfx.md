# 08 — Pop / Drop / Reveal VFX & Audio Hooks `[DONE]`

- **Owner:** AGY (`agy-work`)
- **Depends on:** `03_monster_roster_and_fusion_rules.md` *(temporary fixtures in `src/rendering/fixtures.ts` until Codex merges)*, `07_phaser_renderer_and_motion_presets.md` *(merged on `main`)*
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
| `src/rendering/vfx/FusionRevealVfx.ts` | Reusable 3-monster Lab fusion reveal overlay (`playFusionReveal`) |
| `src/rendering/vfx/index.ts` | Barrel export for `@rendering/vfx/*` |
| `src/rendering/fixtures.ts` | Temporary `apexChimera`, `seraphicDragon`, and `FIXTURE_FUSION_RECIPES` until Codex Task 03 lands |
| `src/rendering/scenes/BattleScene.ts` | Wired `BattleVfx`, `AudioManager`, and `triggerFusionReveal` |

## Acceptance Criteria

- [x] Summon drop/reveal VFX play cleanly in all 5 lanes for `walk` and `fly` units.
- [x] Wave escalation cues clearly differentiate Easy → Medium → Hard to Break.
- [x] Boss entrance VFX fire cleanly on Stage 1 and `stage % 5 === 0` (`bossIncoming` / boss spawn).
- [x] Monster Lab 3-monster fusion reveal handles any valid `FusionRecipe` (tested with temporary fixtures until `@data/fusion/` lands).
- [x] `src/audio/` hooks fire for all battle and fusion events with zero console warnings or errors.
- [x] `npm run typecheck`, `npm run check:sim`, and `npm run build` pass.

## Notes for Other Agents

- **OC (Tasks 05 & 06):**
  - Import `playFusionReveal` from `@rendering/vfx/index.ts` (or call `battleScene.triggerFusionReveal(recipe)`) when a 3-monster Lab fusion succeeds.
  - Import `AudioManager` from `@audio/index.ts` (or use `battleScene.getAudio()`) to wire mute/volume UI or play `fusionStart` / `fusionReveal` / `actionRejected` cues.
  - Pass `showPlaytestControls: false` in `BattleSceneData` once the real HUD & Deck mount; `[F]` fusion preview and `[M]` mute hotkeys are gated behind that flag.
- **Codex (Task 03):**
  - `src/rendering/fixtures.ts` includes temporary `apexChimera`, `seraphicDragon`, and `FIXTURE_FUSION_RECIPES`. Once `src/data/monsters/`, `src/data/fusion/`, and `src/data/stages/` merge to `main`, AGY will delete `fixtures.ts` and bind directly to `@data/*`.
- **CC (Block 2 skill hook):**
  - When a `skillUsed` event is added to `BattleEvent` in `src/core/types.ts`, AGY will wire it into `BattleVfx` and `mapBattleEventToAudio`.
