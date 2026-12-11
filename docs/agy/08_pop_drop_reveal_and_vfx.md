# 08 — Pop / Drop / Reveal VFX & Audio Hooks `[OPEN]`

- **Owner:** AGY (`agy-work`)
- **Depends on:** `03_monster_roster_and_fusion_rules.md`, `07_phaser_renderer_and_motion_presets.md`
- **Unblocks:** Block 4 integration & release verification

## Goal

Layer polished Phase 1 visual effects and event-driven audio hooks over the 5-lane renderer and 3-monster Lab fusion flow so every summon, wave escalation, boss entrance, attack, and fusion feels responsive and unmistakable.

## Scope

- **Battle VFX (`src/rendering/vfx/`):**
  - Summon drop dust rings (`walk`) and aerial dive trails (`fly`) across lanes `0..4`.
  - Elemental hit sparks & skill bursts driven by `MonsterDef.element` (`physical`, `fire`, `radiant`, `wind`) and future `skillUsed` events.
  - Wave escalation cues (`normal` Easy → `mid` Medium → `final` Hard to Break) with distinct color/motion intensity.
  - Boss entrance VFX for Stage 1 (Introductory Warden) and milestone stages (`stage % 5 === 0`): lane telegraph beam, camera shake, shockwave ring, and `reveal` flash.
- **Monster Lab 3-monster fusion reveal (`src/rendering/vfx/` + `src/rendering/motion/`):**
  - Reusable 3-ingredient convergence + Head / Body / Limbs burst + hybrid `reveal` sequence for Monster Lab fusions (e.g. Tiger + Lion + Dog → Apex Chimera, Dragon + Falcon + Angel → Seraphic Dragon).
- **Audio event hooks (`src/audio/`):**
  - Typed audio bus / hook interface listening to `BattleEvent`s and UI/Lab triggers: summon, attack, unit death, fort breach, generator upgrade, wave shift, boss alert, fusion success, victory/defeat.
  - Safe no-op / lightweight Web Audio placeholder implementation ready for future sound packs without runtime errors when audio context is locked.

## Planned Files

| File | Purpose |
| ---- | ------- |
| `src/rendering/vfx/BattleVfx.ts` | Summon, impact, wave escalation, and boss entrance VFX |
| `src/rendering/vfx/FusionRevealVfx.ts` | 3-monster Monster Lab fusion reveal animation |
| `src/audio/events.ts` | Audio cue types and `BattleEvent` → cue dispatcher |
| `src/audio/AudioManager.ts` | Pluggable audio hook registry (with mute/volume controls) |

## Acceptance Criteria

- [ ] Summon drop/reveal VFX play cleanly in all 5 lanes for `walk` and `fly` units.
- [ ] Wave escalation cues clearly differentiate Easy → Medium → Hard to Break.
- [ ] Boss entrance VFX fire cleanly on Stage 1 and `stage % 5 === 0` (`bossIncoming` / boss spawn).
- [ ] Monster Lab 3-monster fusion reveal handles any valid `FusionRecipe` from `@data/fusion/`.
- [ ] `src/audio/` hooks fire for all battle and fusion events with zero console warnings or errors.
- [ ] `npm run typecheck` and `npm run build` pass.
