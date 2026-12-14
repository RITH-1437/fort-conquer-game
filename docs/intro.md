# Fort Conquer Rebuild — Introduction

> **Original planning doc (Dec 2026).** Kept for history. Where it differs from the shipped game (for example the 10-level generator and slot-ordered fusion), [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`rules.md`](rules.md) are the source of truth.

What if you could condense fifteen days of game architecture, combat simulation, dynamic UI and rendering into two to three days of build cycles without a single merge conflict? By orchestrating four specialized AI agents in isolated Git worktrees, the Fort Conquer Rebuild project aims to speed up production 4x to 5x while keeping strict architectural discipline.

This lesson covers the principles behind this multi-agent game engineering setup: its git workflow and the core mechanics of the 5-lane tug-of-war battle engine.

## Learning Goals

- Master the 4-agent parallel git worktree architecture.
- Analyze 5-lane combat: ground `walk` units vs. aerial `fly` units, and shared Fort HP.
- Work out generator upgrade paths and stage wave escalation.
- Implement 3-monster anatomy fusion based on Head, Body and Hand & Foot traits.
- Follow the 4-block execution pipeline from foundational contracts to release integration.

![Multi-agent architecture and git workflow](images/Multi-Agent_Architecture_Git_Workflow.png)

## Multi-Agent Architecture and Worktree Isolation

Building a full strategy game in TypeScript, Phaser 3 and Vite needs clear boundaries. Rather than one developer or agent stepping through core logic, data schemas, UI and rendering in sequence, Fort Conquer Rebuild splits ownership among four agents: **CC** (Claude Code), **Codex**, **OC** (OpenCode) and **AGY** (Antigravity).

To avoid overwriting each other's work, each agent works only inside its own Git worktree:

| Agent | Worktree      | Branch       |
| ----- | ------------- | ------------ |
| CC    | `../fc-cc`    | `cc-work`    |
| Codex | `../fc-codex` | `codex-work` |
| OC    | `../fc-oc`    | `oc-work`    |
| AGY   | `../fc-agy`   | `agy-work`   |

The `main` branch serves only as the integration target. Four rules keep order:

1. **Own-branch pushing:** Every agent commits and pushes only to its assigned branch. Direct pushes to `main` or another agent's branch are forbidden.
2. **Architectural lead:** CC is the integration authority. It sets up shared TypeScript contracts in `src/core/types.ts` and resolves contract mismatches on `main` during merges.
3. **Dependency-first execution:** Tasks in `docs/<agent>/N_taskName.md` declare prerequisites. If a prerequisite is incomplete, the agent finishes it first.
4. **Path alias standardization:** Modules talk across decoupled boundaries through the `@core`, `@data`, `@ui`, `@rendering` and `@audio` aliases.

## Core Game Engine and 5-Lane Combat

At the heart of the game is a headless, pure-TypeScript combat engine in `src/core/battle`. With no DOM or Phaser dependencies, battle state calculations stay fast and fully testable.

The battlefield has five horizontal lanes, indexed 0 to 4. Unlike single-lane tower defense games where losing a lane forfeits the match, both player and enemy have a **shared Fort HP pool** spanning all five lanes. When an enemy unit reaches the player's fort line in any lane, it damages the shared Player Fort HP. The match is won when Enemy Fort HP hits zero and lost when Player Fort HP does.

Units have one of two movement types:

- **Ground (`walk`) units** such as the Scout Hound (Dog, cost 2), Iron Fang Tiger (Tiger, cost 5) and Sunmane Lion (Lion, cost 6) march along the ground. When they meet an opposing ground unit, they stop, block and fight.
- **Aerial (`fly`) units** such as the Gale Falcon, Dawn Angel and Cinder Dragon fly on an elevated layer. They bypass ground blockers entirely, heading for the enemy fort unless intercepted by anti-air attacks or opposing fly units.

To prevent single-frame spam, the engine enforces per-card summon cooldowns scaled to unit power, plus per-lane active unit caps, keeping performance at 60 FPS. Every action is logged through a deterministic seed engine in `src/core/replay/`, enabling exact replays for debugging.

### Planned diagrams

1. Overview of combat systems, unit mappings, economy metrics and system comparison.
2. Flowchart of the 4-step core loop: Economy → Deployment → Combat → Objective.
3. Five isolated horizontal lanes between Shared Player Fort HP and Shared Enemy Fort HP.
4. Line graph of point generation levels across the three escalating waves.
5. Unit deployment cards with cooldown meters and the active unit cap rule.
6. Ground units colliding horizontally along a lane floor.
7. 3D view of an aerial dragon flying on an elevated plane over ground units in combat.
8. Matrix of Walk and Fly attackers vs. ground and aerial targets.
9. Damage from five lane breaches feeding one shared Fort HP bar.
10. How economy, cooldowns, aerial units and HP damage combine in a boss breach.

## Point Generator Economy and Stage Escalation

Battles force a choice between deploying units now and investing in point generation. The Point Generator has three tiers:

| Level | Role        | Rate         |
| ----- | ----------- | ------------ |
| 1     | Baseline    | 2 points/sec |
| 2     | Mid upgrade | 3 points/sec |
| 3     | Max upgrade | 5 points/sec |

Players spend battle points on generator upgrades or on summons. A Dog costs only 2 points, making it a fast response unit, while a front-line Lion costs 6. Choosing between reinvesting early points and holding off enemy pushes creates constant strategic tension.

Each lane runs three sequential enemy waves: **normal** (Easy), **mid** (Medium) and **final** (Hard to Break).

Some stages are **Critical / Final Boss Stages**, triggered when `stage === 1 || stage % 5 === 0`. Stage 1 is an introductory boss stage with a moderate mini-boss warden. Milestone stages (5, 10, 15, …) scale boss durability, skill frequency and escort density by a tier multiplier of `stage / 5`.

## Monster Lab Anatomy Fusion and Data Validation

In the Monster Lab, players combine three monsters into a hybrid. Fusion uses order-independent multiset matching: a Tiger, Lion and Dog yield the Apex Chimera in any slot order.

The three monsters map onto three anatomy traits:

- **Head (skill, magic & ability):** The signature active skill, elemental affinity (fire, radiant, physical) or special attack effect.
- **Body (durability & movement frame):** Base health, armor, core mass, and whether the hybrid is a `walk` or `fly` unit.
- **Hand & Foot / Limbs (combat style & strike cadence):** Attack reach, limb mobility, claw/talon strike speed and movement speed weighting.

For example, Cinder Dragon + Gale Falcon + Dawn Angel merges draconic skill (Head), a heavy aerial frame (Body) and agile winged strikes (Hand & Foot) into the **Seraphic Dragon**.

To keep the economy balanced, Codex builds a CLI validation script in `scripts/`. It parses every recipe in `src/data/fusion/`, confirms ingredients are consumed on fusion, checks that anatomy traits resolve without broken links, and ensures hybrid summon costs match their combined strength and skill power.

## Four-Block Execution Pipeline

The project follows a 4-block pipeline across all four worktrees:

1. **Block 1 — Foundation & Contracts:** CC runs first in `../fc-cc` to set up folders, path aliases, starter Vite/Phaser config, `docs/ARCHITECTURE.md`, and shared contracts in `src/core/types.ts`. Once `npm run typecheck` passes and CC merges into `main`, Codex, OC and AGY pull `main` and start Tasks 03, 05 and 07 in parallel.
2. **Block 2 — Combat Waves, Economy & Core UI:** CC finishes the headless combat simulation (Task 01) and wave/boss rules (Task 02). Codex builds the monster roster and store schemas (Tasks 03 & 04). OC builds the 5-lane battle HUD and deck cards (Task 05). AGY delivers Phaser 5-lane entity rendering and motion presets (`popUp`, `drop`, `reveal`) in `src/rendering/motion/` (Task 07).
3. **Block 3 — Lab, Store, Stages & VFX:** Codex hardens the fusion balance validator. OC builds the Stage selector (highlighting Stage 1 and `stage % 5 === 0`), Monster Store and 3-slot Monster Lab UI (Task 06). AGY wires wave cues, fusion reveal animations and sound hooks in `src/audio` (Task 08).
4. **Block 4 — Integration & Release:** CC merges all four branches into `main` and resolves cross-contract conflicts. Codex, OC and AGY re-sync from `main` and run `npm run typecheck`, `npm run build` and the fusion scripts to confirm a clean build.

## Summary

Isolated Git worktrees, clear contract ownership and modular TypeScript design make Fort Conquer Rebuild a blueprint for multi-agent game engineering that compresses weeks of work into days.

### Key takeaways

- **Worktree isolation:** Separate worktrees (`../fc-cc`, `../fc-codex`, …) with own-branch pushing prevent conflicts during parallel work.
- **Decoupled combat engine:** A pure-TypeScript, headless battle core gives deterministic simulation, replays and easy testing independent of Phaser.
- **Lane tactics:** 5 lanes with a shared Fort HP pool create strategic depth, together with the walk vs. fly distinction.
- **Resource & wave scaling:** Generators (2/s → 3/s → 5/s), 3-wave lane escalation and milestone boss stages (`stage === 1 || stage % 5 === 0`) drive tension and pacing.
- **3-part anatomy fusion:** Order-independent fusion maps creatures onto Head (skill), Body (frame/durability) and Hand & Foot (strike cadence), backed by CLI balance validation.
