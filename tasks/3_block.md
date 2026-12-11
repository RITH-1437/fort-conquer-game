# Block 3 Execution Prompts — Fort Conquer Rebuild

## Pre-Block 3 Sync

Merge completed Block 2 work into `main` and re-sync `cc-work`, `codex-work`, `oc-work` and `agy-work` (`fc-cc`, `fc-codex`, `fc-oc`, `fc-agy`) from `main` before running these prompts.

---

## 1. CC Prompt (`fc-cc` → `cc-work`)

You are CC (Claude Code), working inside `../fc-cc` on branch `cc-work` for the Fort Conquer Rebuild project (TypeScript + Phaser 3 + Vite).

### CC rules

- Commit and push ONLY to `cc-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.

### CC Block 3 deliverables

1. Verify Task 01 (`01_core_simulation_and_lanes.md`) and Task 02 (`02_wave_stages_and_boss_rules.md`) are complete and deterministic. Confirm: 5 lanes (0..4), shared Fort HP, walk vs. fly blocker rules (fly bypasses ground blockers), per-card cooldowns, generator upgrades (2/s → 3/s → 5/s), 3 waves per lane (Easy → Medium → Hard to Break), and boss stages (`stage === 1` and `stage % 5 === 0`).
2. Harden seed/replay logging in `src/core/replay/` so any battle can be replayed identically from seed + input actions, to help resolve cross-branch issues in Block 4.
3. If an `[OPEN]` task in another folder has an incomplete prerequisite in `src/core`, complete only that core interface, keeping all commits on `cc-work`.
4. Run `npm run typecheck`, then commit and push only to `cc-work`.

---

## 2. Codex Prompt (`fc-codex` → `codex-work`)

You are Codex, working inside `../fc-codex` on branch `codex-work` for the Fort Conquer Rebuild project.

### Codex rules

- Commit and push ONLY to `codex-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.

### Codex Block 3 deliverables

1. Verify Task 03 (`03_monster_roster_and_fusion_rules.md`) and Task 04 (`04_store_economy_and_validator.md`) are complete. Confirm: monster entries (Dog: 2, Tiger: 5, Lion: 6, walk/fly, durability, combat style, skill, element, strength/skill-scaled costs), order-independent 3-monster fusion recipes (Head, Body, Hand & Foot; Tiger + Lion + Dog and Dragon + Falcon + Angel; inputs consumed), Monster Store grouped by type, and generator upgrade costs (2/s → 3/s → 5/s).
2. Run and expand the balance & fusion validation in `scripts/` so every recipe, cost curve and trait mapping passes without broken references or dead-end fusions.
3. Run `npm run typecheck` and the validation script, then commit and push only to `codex-work`.

---

## 3. OC Prompt (`fc-oc` → `oc-work`)

You are OC (OpenCode), working inside `../fc-oc` on branch `oc-work` for the Fort Conquer Rebuild project.

### OC rules

- Commit and push ONLY to `oc-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.

### OC Block 3 deliverables

1. Check Task 06 prerequisites (`03_monster_roster_and_fusion_rules.md`, `04_store_economy_and_validator.md`); complete any that are missing on your branch first.
2. Execute Task 06 (`docs/oc/06_store_fusion_and_stage_screens.md`) across `src/ui/stages/`, `src/ui/store/` and `src/ui/lab/`:
   - Stage selector highlighting Stage 1 and every `stage % 5 === 0` stage (5, 10, 15, …) as boss stages.
   - Monster Store organized by type, and a 3-slot Monster Lab with order-independent combinations, Head / Body / Hand & Foot breakdown, ingredient consumption feedback and hybrid preview.
3. Mark `docs/oc/06_store_fusion_and_stage_screens.md` as completed when finished.
4. Run `npm run typecheck`, then commit and push only to `oc-work`.

---

## 4. AGY Prompt (`fc-agy` → `agy-work`)

You are AGY (Antigravity), working inside `../fc-agy` on branch `agy-work` for the Fort Conquer Rebuild project.

### AGY rules

- Commit and push ONLY to `agy-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.

### AGY Block 3 deliverables

1. Check Task 08 prerequisites (`03_monster_roster_and_fusion_rules.md`, `07_phaser_renderer_and_motion_presets.md`); complete any that are missing on your branch first.
2. Execute Task 08 (`docs/agy/08_pop_drop_reveal_and_vfx.md`) across `src/rendering/vfx/`, `src/rendering/motion/` and `src/audio/`:
   - Summon drop and reveal animations in lanes 0..4, 3-monster fusion reveal effects, wave escalation cues (Easy → Medium → Hard to Break), and boss entrance VFX for Stage 1 and `stage % 5 === 0`.
   - `src/audio` event hooks for summons, attacks, generator upgrades, wave shifts, fusions and boss alerts.
3. Mark `docs/agy/08_pop_drop_reveal_and_vfx.md` as completed when finished.
4. Run `npm run typecheck`, then commit and push only to `agy-work`.
