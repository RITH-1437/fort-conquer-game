# Task Specs & Agent Skills

Task specs live at `docs/<agent>/N_taskName.md`; agent skills at `skills/<agent>/SKILL.md`.

## Task Files

| # | File | Status | Depends on | Scope | Branch |
| - | ---- | ------ | ---------- | ----- | ------ |
| 01 | `docs/cc/01_core_simulation_and_lanes.md` | `[ACTIVE]` | None | Headless 5-lane combat (walk & fly), point generator (2/s, 3/s, 5/s), summon point checks, deterministic seed/replay logging. | `cc-work` |
| 02 | `docs/cc/02_wave_stages_and_boss_rules.md` | `[OPEN]` | 01 | 3 waves per lane (Easy, Medium, Hard to Break) and boss rules for Stage 1 and `stage % 5 === 0`. | `cc-work` |
| 03 | `docs/codex/03_monster_roster_and_fusion_rules.md` | `[ACTIVE]` | None | Monster attributes (name, type, movement, durability, combat style, skill, element, cost incl. Dog: 2, Tiger: 5, Lion: 6) and 3-monster fusion recipes (Tiger + Lion + Dog, Dragon + Falcon + Angel, more hybrids). | `codex-work` |
| 04 | `docs/codex/04_store_economy_and_validator.md` | `[OPEN]` | 03 | Store grouped by type, generator upgrade costs, persistence schema, recipe/cost validation. | `codex-work` |
| 05 | `docs/oc/05_battle_hud_deck_and_lane_picker.md` | `[ACTIVE]` | 01 | Battle HUD (points, generator rate & upgrades), 5-lane picker, deck cards, wave indicator. | `oc-work` |
| 06 | `docs/oc/06_store_fusion_and_stage_screens.md` | `[OPEN]` | 03, 04 | Stage selector (boss highlights), Monster Store by type, 3-slot Monster Lab UI. | `oc-work` |
| 07 | `docs/agy/07_phaser_renderer_and_motion_presets.md` | `[ACTIVE]` | 01 | Phaser 5-lane renderer, vector/geometric Phase 1 visuals distinguishing walk vs. fly, popUp / drop / reveal presets. | `agy-work` |
| 08 | `docs/agy/08_pop_drop_reveal_and_vfx.md` | `[OPEN]` | 03, 07 | Summon drop/reveal, Lab fusion reveal, wave escalation cues, boss entrance VFX, `src/audio` hooks. | `agy-work` |

## Agent Skills

- **`skills/cc/SKILL.md`:** Pure TypeScript `src/core`, deterministic seeds, dependency-first execution, push only to `cc-work`.
- **`skills/codex/SKILL.md`:** Monster schemas, strength/skill cost alignment, 3-monster fusion validation, dependency-first execution, push only to `codex-work`.
- **`skills/oc/SKILL.md`:** Clear 5-lane/deck/wave/store/lab UI, dependency-first execution, push only to `oc-work`.
- **`skills/agy/SKILL.md`:** Vector/geometric Phase 1 visuals, walk/fly clarity, popUp/drop/reveal presets, wave/boss VFX, dependency-first execution, push only to `agy-work`.
