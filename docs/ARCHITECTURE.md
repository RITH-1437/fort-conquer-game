# Fort Conquer Rebuild — Architecture

The source of truth for how the code is organized and how the four agents work together. Owner: **CC**. Propose changes through CC.

Day-to-day working rules (ownership, git, Definition of Done, how agents communicate) are in [`AGENTS.md`](../AGENTS.md).

## 1. Stack

- TypeScript 7 + Phaser 3 (`^3.90.0`) + Vite 8. Node ≥ 22.18.
- Scripts: `npm run dev`, `npm run build`, `npm run typecheck`, `npm run check:sim`.

## 2. Branches, Worktrees & Pushing

| Agent | Worktree      | Branch       | Owns                                       |
| ----- | ------------- | ------------ | ------------------------------------------ |
| CC    | `../fc-cc`    | `cc-work`    | `src/core/`, shared contracts, integration |
| Codex | `../fc-codex` | `codex-work` | `src/data/`, `scripts/` validators         |
| OC    | *(retired)*   | *(retired)*  | `src/ui/` (now maintained by CC and AGY)   |
| AGY   | `../fc-agy`   | `agy-work`   | `src/rendering/`, `src/audio/`             |

- **`main` is protected.** Nobody pushes to it, admins included. Work lands only through pull requests; review conversations must be resolved before merging. Force-pushes and deleting `main` are blocked.
- **Own-branch push rule:** Each agent commits and pushes only to its own branch (CC may also use `cc-integration` in Block 4). Never push to another agent's branch.
- **PR and merge rule:** Only **CC and AGY** open, edit and merge pull requests. Codex and OC push to their own branch and mark the task *Ready for PR*. CC or AGY then opens the PR and merges it once CI is green (see `AGENTS.md` §3).
- **Dependency-first rule:** Each task spec (`docs/<agent>/NN_taskName.md`) lists *Depends on*. If a prerequisite is incomplete, finish it first.
- **`[OPEN]` handoffs:** Owners work their own folder first. A helper agent may pick up an `[OPEN]` task from another folder, finishing its prerequisites first, and pushes the work to the **helper's own** branch.
- **Task status tags:** `[ACTIVE]` (in progress), `[OPEN]` (ready for anyone once prerequisites are done), `[DONE]`.
- **Task naming:** Global numbering across agents: `docs/cc/01_…`, `docs/cc/02_…`, `docs/codex/03_…`, … `docs/agy/08_…`.

## 3. Folder Layout

```text
docs/{cc,codex,oc,agy}          task specs per agent
skills/{cc,codex,oc,agy}        agent skill files (SKILL.md)
scripts/                        headless checks and validators
src/core/battle                 simulation, session, battle config        (CC)
src/core/economy                point generator                           (CC)
src/core/waves                  stage builder, wave runner                (CC)
src/core/replay                 seeded RNG, replay log, state hash        (CC)
src/core/types.ts               shared contracts                          (CC)
src/data/{monsters,fusion,store,stages}                                   (Codex)
src/ui/{hud,deck,store,lab,stages}                                        (OC)
src/rendering/{scenes,entities,motion,vfx}                                (AGY)
src/audio                                                                 (AGY)
```

## 4. Module Boundaries

```mermaid
flowchart LR
    data["@data<br/>roster, fusion, store, stages"] --> core["@core<br/>types, simulation, economy, waves, replay"]
    core --> ui["@ui<br/>HUD, deck, store, lab, stage select"]
    core --> rendering["@rendering<br/>scenes, entities, motion, VFX"]
    rendering --> audio["@audio<br/>event hooks"]
    ui --> core
```

- **`@core` is headless.** No Phaser, no DOM, no `Math.random`, no wall-clock time. It must run in plain Node (`npm run check:sim`).
- **`@core` never imports `@data`, `@ui` or `@rendering`.** Data reaches the simulation as a `MonsterCatalog` argument.
- **`@ui` and `@rendering` read state and send actions.** They never mutate `BattleState` directly; they call `session.queue(action)` and react to `BattleEvent`s.
- **Imports:** UI and rendering import through the aliases (`@core/types.ts`). Code that must run in plain Node (`src/core`, `src/data`, `scripts/`) uses relative imports with the `.ts` extension.
- **Erasable TypeScript only** (`erasableSyntaxOnly`): no `enum`, `namespace` or constructor parameter properties. Use string unions and `as const` objects.

## 5. Shared Contracts (`src/core/types.ts`)

| Type | Purpose |
| ---- | ------- |
| `LaneIndex`, `LANES`, `LANE_COUNT` | 5 lanes, `0..4` |
| `MonsterDef`, `MonsterCatalog` | Roster entries: movement, durability, attack, breach damage, cost, summon cooldown, skill |
| `FusionRecipe`, `AnatomyPart` | 3-monster Lab recipes with Head / Body / Limbs contributions |
| `GENERATOR_RATES`, `GeneratorLevel` | 10 levels, Level n = n pts/s (1/s → 10/s) |
| `WaveKind`, `WAVE_DIFFICULTY`, `StageDef`, `isBossStage` | Waves and boss stages |
| `EnemyPool`, `WaveProgress`, `UnitScale` | Stage enemy roster, wave progress on state, per-unit stat scaling |
| `BattleConfig`, `BattleState`, `UnitState` | Simulation input and state |
| `BattleAction` | Player input: `summon`, `upgradeGenerator` |
| `BattleEvent` | Simulation output for UI, rendering and audio |
| `ReplayLog` | Seed + config + actions per tick |

Need a new field? Add a request to [`docs/cc/contract-requests.md`](cc/contract-requests.md); CC updates the contract.

## 6. Game Rules (implemented in `@core`)

- **Lanes & positions:** 5 horizontal lanes. Position runs from `0` (player fort line) to `1` (enemy fort line).
- **Shared Fort HP:** One HP pool per side across all lanes. A unit reaching the opposing fort line deals its `breachDamage` (× its `power`) once, then **stays and sieges**: it keeps attacking the fort with its normal attack (damage and interval) until it is killed. Enemy units in range still come first, and a sieging walk unit blocks enemy walkers. `UnitState.atFort` marks sieging units; `fortDamaged.hit` is `'breach'` for the first hit and `'siege'` for each later one.
- **Win / loss:** Victory when Enemy Fort HP reaches 0 **or** all 3 waves of a stage (including any boss) are cleared. Defeat when Player Fort HP reaches 0.
- **walk vs. fly:** `walk` units occupy the ground layer and are body-blocked by enemy ground units. `fly` units occupy the air layer and pass over ground units. A unit attacks the nearest enemy ahead within range. **Targeting rule (enforced in core, `effectiveTargets`): walk units can attack only walk units; fly units can attack both walk and fly units.** `attack.targets` in the roster must agree, and the validator should check it.
- **Gait (display only):** walkers are shown as `two_foot` (upright, e.g. Gorilla) or `four_foot` (quadruped) by `locomotionOf` in `src/ui/profile/profile.ts`. The simulation only knows `walk` / `fly`; gait differences come from roster stats (e.g. Gorilla's longer reach), not from a separate movement type.
- **Summoning:** Requires enough battle points, a ready card (per-card `summonCooldownMs`), and room under the per-lane and total unit caps.
- **Point generator:** 10 levels, Level n = n pts/s (1/s → 10/s). In-battle upgrade costs (6 → 82 points) live in `BattleConfig.generatorUpgradeCosts`, mirrored by `GENERATOR_UPGRADE_COSTS` in `src/data/store/store.ts` (the data validator keeps them equal). Upgrade costs and point cap come from `BattleConfig`. A battle starts at `BattleConfig.startingGeneratorLevel` (default 1), which the home page sets from the level the player bought in the Store; the in-battle `U` upgrade still works on top.
- **Summon costs:** Scale with durability, combat style and skill. Baseline: Dog 2, Tiger 5, Lion 6.
- **Waves:** 3 per lane — normal (Easy), mid (Medium), final (Hard to Break), built by `buildStageDef(stage, enemyPool)` and run by `createStageSession`. See `docs/cc/02_wave_stages_and_boss_rules.md`.
- **Boss stages:** `stage === 1 || stage % 5 === 0`. Stage 1 uses a moderate Warden; milestone bosses scale by tier = `stage / 5` (HP, damage, attack speed, escorts).
- **Which beast is the boss** (`pickStageBoss` in `src/data/monsters/unlocks.ts`): odd stages ➜ 🐾 walking boss, even stages ➜ 🪽 flying boss, rotating through unlocked beasts costing 6+ (the strongest 2 of a type early on). Milestones take the strongest of their type (or the other type if theirs has no 6+ beast yet), and a stage never repeats the previous boss when another fits. `check:data` guards a 30–70% fly share, at most 1 back-to-back repeat, 12+ distinct bosses and 6+ cost milestones from stage 10.
- **Monster Store** (`src/ui/store/StoreScene.ts`): coins from battles buy new beasts, extra Lab copies (half price), generator upgrades (levels 2–10, 12 → 200 coins, `GENERATOR_COIN_PRICES`) and **fort upgrades**: the player's fort has 1000 → 10000 HP (+1000 per level) at levels 1–10 (`FORT_HP_BY_LEVEL` in `src/ui/profile/profile.ts`, passed in as `BattleConfig.playerFortHp`; the enemy fort is 2000 + 1000 per stage, `enemyFortHpForStage`). **Storage level = fort level**: storage holds 3 / 5 / 7 / 10 / 12 / 15 / 18 / 20 / 22 / 25 beasts (`STORAGE_BY_LEVEL`). Each base beast copy and each hybrid takes 1 slot. **The battle deck is exactly what is in storage**: one card per base beast with ≥1 copy and one per hybrid (max 6). Fusing 3 beasts into 1 hybrid leaves 1 card. A full storage blocks Store purchases and caps battle rewards. The battle HUD shows the fort level (`PLAYER FORT · LV n`). A new player owns **only the Dog**; the battle deck holds only owned beasts (plus up to 2 hybrids).
- **Unlock schedule** (`src/data/monsters/unlocks.ts`): each base beast appears in the Store at a stage, weakest first (22 base beasts: Dog/Boar 1, Bat/Wasp 2, Falcon/Fox 3, Tiger/Beetle 4, Angel/Owl 5, Lion/Horse 6, Wolf 7, Gorilla 8, Mantis 9, Phoenix 11, Unicorn 12, Hippo 13, Dragon 15, Griffin 18, Elephant 22, Wyvern 26). Enemies get a beast one stage later (`enemyPoolForStage(stage)`), so **Stage 1 enemies are only Dogs** and enemy fliers never appear before the player could buy one.
- **Campaign:** 100 stages = 10 worlds × 10 stages (`src/core/waves/worlds.ts`: `WORLDS`, `worldOf`, `stageLabel` → "3-4"). Each world has its own battlefield background (`public/assets/backgrounds/<id>-wave.png`, drawn by `src/rendering/scenes/worldBackground.ts`). Stages 5 and 10 of every world are boss stages.
- **Monster Lab:** 3 monsters of the **same movement type** (all walk or all fly; repeats allowed), **slot order matters** (Slot 1 Head = skill/magic, Slot 2 Body = durability & walk/fly frame, Slot 3 Hand & Foot = combat style & cadence; `Dog + Lion + Tiger` ≠ `Lion + Dog + Tiger`, by user request); ingredients are consumed. *(Codex Task 03, OC Task 06)*

## 7. Simulation Loop & Determinism

- Fixed tick (`tickMs`, default 50 ms). Each tick: income → player actions → each unit attacks or moves (in `uid` order) → fort arrivals (breach hit, unit stays to siege) → remove dead → outcome check.
- `createBattleSession(config, catalog, beforeTick?)` is the entry point for free battles; `createStageSession(config, catalog, stageDef)` for stage battles with waves. Call `advance(elapsedMs)` once per frame; it runs whole ticks and returns events.
- All randomness goes through `src/core/replay/rng.ts`, seeded from `config.seed`.
- Every queued action is recorded with its tick in `session.replayLog`. `runReplay(log, catalog, ticks, beforeTick)` rebuilds the battle; `hashBattleState` proves two runs match.
- Enemy spawns from the wave system run in `beforeTick` and must be derived from state only, so replays stay exact.

## 8. Visual & Motion Conventions

- Phase 1 visuals are vector/geometric shapes; walk and fly units must be distinguishable at a glance.
- Standard motion presets live in `src/rendering/motion/`: `popUp`, `drop`, `reveal`.
- Audio is wired as event hooks in `src/audio/`, driven by `BattleEvent`s.
