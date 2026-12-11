# Block 1 Execution Prompts — Fort Conquer Rebuild

## Execution Order

1. Run CC first (`../fc-cc` on `cc-work`) to set up the repo structure, starter config, `docs/ARCHITECTURE.md`, `skills/cc/SKILL.md`, `docs/cc/01_...` and `02_...`, `src/core/types.ts`, and begin Task 01.
2. Merge `cc-work` into `main` and sync `fc-codex`, `fc-oc` and `fc-agy`.
3. Run Codex (`codex-work`), OC (`oc-work`) and AGY (`agy-work`) in their own worktrees, each pushing only to its own branch.

---

## 1. CC Prompt (`fc-cc` → `cc-work`)

You are CC (Claude Code), working inside `../fc-cc` on branch `cc-work` for the Fort Conquer Rebuild project (TypeScript + Phaser 3 + Vite).

### CC rules

- Commit and push ONLY to `cc-work`. Never push to `main` or another agent's branch.
- Respect *Depends on* in task specs: if a task depends on an incomplete task, finish the prerequisite first.

### CC Block 1 deliverables

1. Track the folder skeleton in Git (`.gitkeep` in empty leaf directories):

   ```text
   docs/{cc,codex,oc,agy}, skills/{cc,codex,oc,agy}, scripts
   src/core/{battle,economy,waves,replay}, src/data/{monsters,fusion,store,stages}
   src/ui/{hud,deck,store,lab,stages}, src/rendering/{scenes,entities,motion,vfx}, src/audio
   ```

2. Set up the starter Vite + TypeScript + Phaser 3 config (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, minimal `src/main.ts`, `.gitignore`) with the `@core`, `@data`, `@ui`, `@rendering` and `@audio` aliases.
3. Write `docs/ARCHITECTURE.md` covering:
   - Default branch `main`; agent branches/worktrees (`cc-work` in `../fc-cc`, `codex-work` in `../fc-codex`, `oc-work` in `../fc-oc`, `agy-work` in `../fc-agy`); own-branch push rule; `[OPEN]` cross-agent handoff rule; dependency-first rule.
   - 5 lanes (0..4), shared Fort HP across all lanes, 3 waves per lane (normal = Easy, mid = Medium, final = Hard to Break), boss stages (`stage === 1 || stage % 5 === 0`), generator tiers (2/s, 3/s, 5/s), summon costs scaled to durability/combat/skills (Dog: 2, Tiger: 5, Lion: 6), walk vs. fly movement/blocking, Monster Store by type, and 3-monster anatomy fusion (Head, Body, Hand & Foot).
4. Write `skills/cc/SKILL.md`, `docs/cc/01_core_simulation_and_lanes.md` (`[ACTIVE]`) and `docs/cc/02_wave_stages_and_boss_rules.md` (`[OPEN]`, Depends on: `01_core_simulation_and_lanes.md`).
5. Define shared contract interfaces in `src/core/types.ts` and begin Task 01: headless pure-TypeScript simulation, card cooldowns/caps, walk/fly rules, 2/s → 3/s → 5/s generator upgrades, and deterministic seed/replay logging.
6. Run `npm run typecheck`, then commit and push only to `cc-work`.

---

## 2. Codex Prompt (`fc-codex` → `codex-work`)

You are Codex, working inside `../fc-codex` on branch `codex-work` for the Fort Conquer Rebuild project.

### Codex rules

- Commit and push ONLY to `codex-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.

### Codex Block 1 deliverables

1. Write `skills/codex/SKILL.md`, `docs/codex/03_monster_roster_and_fusion_rules.md` (`[ACTIVE]`, Depends on: None) and `docs/codex/04_store_economy_and_validator.md` (`[OPEN]`, Depends on: `03_monster_roster_and_fusion_rules.md`).
2. Start Task 03:
   - Define monster entries in `src/data/monsters/` with name, type, movement (`"walk" | "fly"`), durability, combat style, skill, element/magic, and summon cost scaled to strength and skills (baseline Dog: 2, Tiger: 5, Lion: 6, plus Falcon, Angel, Dragon and hybrids).
   - Define 3-monster fusion recipes in `src/data/fusion/` using order-independent matching and Head (skill/magic), Body (durability & walk/fly frame) and Hand & Foot (combat style & strike cadence) traits, including Tiger + Lion + Dog and Dragon + Falcon + Angel, consuming the 3 inputs on fusion.
3. Run `npm run typecheck`, then commit and push only to `codex-work`.

---

## 3. OC Prompt (`fc-oc` → `oc-work`)

You are OC (OpenCode), working inside `../fc-oc` on branch `oc-work` for the Fort Conquer Rebuild project.

### OC rules

- Commit and push ONLY to `oc-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.

### OC Block 1 deliverables

1. Write `skills/oc/SKILL.md`, `docs/oc/05_battle_hud_deck_and_lane_picker.md` (`[ACTIVE]`, Depends on: `01_core_simulation_and_lanes.md`) and `docs/oc/06_store_fusion_and_stage_screens.md` (`[OPEN]`, Depends on: `03_monster_roster_and_fusion_rules.md`, `04_store_economy_and_validator.md`).
2. Align the UI structure under `src/ui/{hud,deck,store,lab,stages}` with `docs/ARCHITECTURE.md` and `src/core/types.ts`. Plan/scaffold views for:
   - the 5-lane battle HUD (generator rate & upgrade control, lane picker 0..4, card cooldowns, Easy → Medium → Hard to Break wave status);
   - the Stage selector (boss markers for `stage === 1` and `stage % 5 === 0`);
   - the Monster Store by type;
   - the 3-slot Monster Lab (Head, Body, Hand & Foot).
3. If `01_core_simulation_and_lanes.md` is incomplete when implementing Task 05 logic, satisfy its prerequisite interface first on `oc-work`.
4. Run `npm run typecheck`, then commit and push only to `oc-work`.

---

## 4. AGY Prompt (`fc-agy` → `agy-work`)

You are AGY (Antigravity), working inside `../fc-agy` on branch `agy-work` for the Fort Conquer Rebuild project.

### AGY rules

- Commit and push ONLY to `agy-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.

### AGY Block 1 deliverables

1. Write `skills/agy/SKILL.md`, `docs/agy/07_phaser_renderer_and_motion_presets.md` (`[ACTIVE]`, Depends on: `01_core_simulation_and_lanes.md`) and `docs/agy/08_pop_drop_reveal_and_vfx.md` (`[OPEN]`, Depends on: `03_monster_roster_and_fusion_rules.md`, `07_phaser_renderer_and_motion_presets.md`).
2. Start Task 07:
   - Create reusable Phaser 3 motion presets (`popUp`, `drop`, `reveal`) in `src/rendering/motion/`.
   - Set up the 5-lane battlefield scene in `src/rendering/scenes/` and vector/geometric Phase 1 unit rendering in `src/rendering/entities/` that distinguishes walk ground units from fly aerial units.
3. If `01_core_simulation_and_lanes.md` is incomplete when binding simulation state, satisfy its prerequisite contract first on `agy-work`.
4. Run `npm run typecheck`, then commit and push only to `agy-work`.
