# Block 2 Execution Prompts — Fort Conquer Rebuild

Block 2: combat waves, economy and core UI.

All agents follow [`AGENTS.md`](../AGENTS.md): ownership, git rules, Definition of Done, and how to request changes.

## Where Things Stand

- **Done and on `main`:** CC's Task 01 core simulation and Task 02 waves/boss stages, plus `src/core/types.ts`, `docs/ARCHITECTURE.md`, and `npm run check:sim` (30 checks).
- **Block 1 in progress:** Codex Task 03, OC Task 05 and AGY Task 07, started from `tasks/1_block.md`.
- **`main` is protected:** all work reaches it through pull requests. See `docs/ARCHITECTURE.md` §2.

## Pre-Block 2 Sync

1. Merge each agent's finished Block 1 PR into `main`, **Codex Task 03 first**, because CC's balance pass and OC/AGY's real monster cards depend on it.
2. In each worktree, run `git fetch origin && git merge origin/main`, then `npm install` and `npm run typecheck`.

## Execution Order

1. **Codex first:** finish Task 03, then Task 04. CC's balance pass and the `EnemyPool` waits on Task 03.
2. **OC and AGY in parallel with Codex:** Task 05 and Task 07 only need CC's core (already on `main`). Use a temporary fixture catalog until Codex's roster lands, then switch.
3. **CC last in this block:** once Task 03 is on `main`, balance the core and wire skills.

---

## 1. CC Prompt (`fc-cc` → `cc-work`)

You are CC (Claude Code), working inside `../fc-cc` on branch `cc-work` for the Fort Conquer Rebuild project (TypeScript + Phaser 3 + Vite).

### CC rules

- Commit and push ONLY to `cc-work`. Never push to `main` (it is protected) or another agent's branch. Changes reach `main` through a pull request.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.
- Keep `src/core` headless and deterministic. `npm run check:sim` must pass on every push.

### CC Block 2 deliverables

**Depends on:** `03_monster_roster_and_fusion_rules.md` merged into `main`.

1. **Balance pass (Task 01 follow-up):** Using Codex's roster in `src/data/monsters/`, tune `DEFAULT_BATTLE_CONFIG` (fort HP, point cap, unit caps, generator upgrade costs) and the wave scaling in `src/core/waves/stages.ts` so that:
   - Stage 1 is winnable by a new player who summons Dogs and upgrades the generator once.
   - Dog (2), Tiger (5) and Lion (6) each have a clear role; none is strictly better per point.
   - Upgrading to 3/s pays off within about 30 s of battle time; 5/s within about 60 s.
2. **Skill hook:** Add a minimal, deterministic skill trigger to the simulation for `MonsterDef.skill` (e.g. a cooldown-based effect per skill id), driven by what Codex defines. Emit a `skillUsed` event for AGY and OC.
3. **Contract requests:** Review any `[OPEN]` contract notes from Codex, OC and AGY and update `src/core/types.ts` additively.
4. **Checks:** Extend `npm run check:sim` with a headless Stage 1 and Stage 5 run using the real roster and a scripted player, confirming both are winnable.
5. Run `npm run typecheck`, `npm run check:sim` and `npm run build`. Push to `cc-work` and open a PR into `main`.

---

## 2. Codex Prompt (`fc-codex` → `codex-work`)

You are Codex, working inside `../fc-codex` on branch `codex-work` for the Fort Conquer Rebuild project.

### Codex rules

- Commit and push ONLY to `codex-work`. Never push to `main` (it is protected) or another agent's branch. Changes reach `main` through a pull request.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.
- Never edit `src/core/`. If you need a contract change, add a request to `docs/cc/contract-requests.md`.

### Codex Block 2 deliverables

1. **Finish Task 03** (`docs/codex/03_monster_roster_and_fusion_rules.md`) if it is not merged yet:
   - Export a `MonsterCatalog` from `src/data/monsters/` matching `MonsterDef` in `src/core/types.ts`. Include Dog (2), Tiger (5), Lion (6), Falcon, Angel, Dragon, the Stage 1 Warden, a milestone boss, and the hybrids.
   - Set `attack.targets` deliberately: ground melee units hit `['ground']`; anti-air, ranged and fly attackers include `'air'` as the design needs.
   - Export the 3-monster `FusionRecipe`s from `src/data/fusion/` (Tiger + Lion + Dog → Apex Chimera, Dragon + Falcon + Angel → Seraphic Dragon).
2. **Enemy pool:** Export an `EnemyPool` from `src/data/stages/` (walkers, fliers, elites, warden, boss) for `buildStageDef(stage, pool)`.
3. **Task 04** (`docs/codex/04_store_economy_and_validator.md`, Depends on: 03):
   - Monster Store entries (`StoreItem`) grouped by `MonsterType` in `src/data/store/`.
   - Generator upgrade costs to level 2 and 3 as `GeneratorUpgradeCosts`, for CC to adopt in `BattleConfig`.
   - A save/persistence schema for owned monsters, unlocked hybrids and hybrid tiers.
   - A validator in `scripts/` (`npm run validate:data`): every recipe references existing monsters, has exactly 3 ingredients, and maps Head / Body / Limbs to its ingredients; costs rise with strength and skill; no dead-end or duplicate recipes.
4. Run `npm run typecheck` and `npm run validate:data`. Push to `codex-work` and open a PR into `main` (`gh pr create --base main --head codex-work`). Task 03 can go in its own earlier PR.

---

## 3. OC Prompt (`fc-oc` → `oc-work`)

You are OC (OpenCode), working inside `../fc-oc` on branch `oc-work` for the Fort Conquer Rebuild project.

### OC rules

- Commit and push ONLY to `oc-work`. Never push to `main` (it is protected) or another agent's branch. Changes reach `main` through a pull request.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.
- Never mutate `BattleState`. Send input with `session.queue(action)` and react to `BattleEvent`s.

### OC Block 2 deliverables

Execute Task 05 (`docs/oc/05_battle_hud_deck_and_lane_picker.md`, Depends on: 01 — already on `main`) in `src/ui/hud/` and `src/ui/deck/`:

1. **Battle HUD:**
   - Current points (`displayPoints(state)`), generator rate (2/s, 3/s, 5/s) and an upgrade button showing `nextUpgradeCost(state)`, disabled at max level.
   - Shared Player and Enemy Fort HP bars from `state.forts`.
   - Wave status from `state.waves`: wave name and difficulty (Easy / Medium / Hard to Break), countdown before each wave, and a boss badge when `isBossStage(stage)`.
2. **Deck & lane picker:**
   - Deck cards showing cost and a cooldown meter from `state.cardReadyAtMs`, greyed out when unaffordable or cooling down.
   - Lane picker for lanes 0..4; summoning queues `{ type: 'summon', monsterId, lane }`.
   - Clear feedback for `actionRejected` events (not enough points, cooldown, lane full).
3. **Banners:** Show `waveStarted`, `bossIncoming`, `wavesCleared` and `outcome` events as on-screen messages.
4. Until Codex's roster is on `main`, build against a small fixture catalog in `src/ui/` and swap to `src/data/monsters/` when it lands.
5. Mark Task 05 `[DONE]` when finished. Run `npm run typecheck`, push to `oc-work`, and open a PR into `main` (`gh pr create --base main --head oc-work`).

---

## 4. AGY Prompt (`fc-agy` → `agy-work`)

You are AGY (Antigravity), working inside `../fc-agy` on branch `agy-work` for the Fort Conquer Rebuild project.

### AGY rules

- Commit and push ONLY to `agy-work`. Never push to `main` (it is protected) or another agent's branch. Changes reach `main` through a pull request.
- Check *Depends on* before starting any task; finish incomplete prerequisites first.
- Rendering only reads `session.state` and events; it never changes battle state.

### AGY Block 2 deliverables

Continue Task 07 (`docs/agy/07_phaser_renderer_and_motion_presets.md`, Depends on: 01 — already on `main`) in `src/rendering/`:

1. **Battlefield scene** (`src/rendering/scenes/`): replace the boot scene in `src/main.ts` with a battle scene that creates a session (`createStageSession`), calls `session.advance(delta)` in `update`, and draws 5 lanes with the player fort on the left and the enemy fort on the right.
2. **Units** (`src/rendering/entities/`): map `UnitState.position` (0..1) to lane x. Make walk and fly units clearly different: ground units on the lane floor, fly units on a raised layer with a shadow, so fly units visibly pass over ground blockers. Show HP bars from `hp / maxHp`, and make `isBoss` units larger and distinct.
3. **Activity:** animate `advancing`, `attacking` and `blocked` from `UnitState.activity`.
4. **Shared Fort HP:** fort graphics that react to `fortDamaged` events (hit flash, shake) and show remaining HP.
5. **Motion presets** (`src/rendering/motion/`): use `popUp`, `drop` and `reveal` for summons, wave start and boss entrance.
6. Until Codex's roster is on `main`, use a fixture catalog and `EnemyPool`; swap to `src/data/` when it lands.
7. Run `npm run typecheck` and `npm run build`. Push to `agy-work` and open a PR into `main` (`gh pr create --base main --head agy-work`).
