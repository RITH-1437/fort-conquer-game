# Fort Conquer Rebuild — Game Proposal (CC)

> **Original planning doc (Dec 2026).** Kept for history. Where it differs from the shipped game (for example the 10-level generator and slot-ordered fusion), [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`rules.md`](rules.md) are the source of truth.

## 1. Summary & Vision

- **Title:** Fort Conquer Rebuild (TypeScript + Phaser 3 + Vite).
- **Core loop:** A 5-lane tug-of-war battle game with:
  - `walk` and `fly` units, and a shared Fort HP across all 5 lanes;
  - 3 escalating waves per lane (normal = Easy, mid = Medium, final = Hard to Break);
  - Critical / Final Boss stages (`stage === 1` and `stage % 5 === 0`);
  - a point generator upgrade path (Level 1: 2/s → Level 2: 3/s → Level 3: 5/s);
  - strength-and-skill-scaled summon costs (Dog: 2, Tiger: 5, Lion: 6);
  - a Monster Store by type and a Monster Lab combining 3 monsters via anatomy traits (Head, Body, Hand & Foot).
- **4–5x agent acceleration:** Instead of one developer working sequentially, four agents (CC, Codex, OC, AGY) work in isolated git worktrees (`cc-work`, `codex-work`, `oc-work`, `agy-work`) with `main` as the integration branch, dependency-first task execution (`docs/<agent>/N_taskName.md`), and non-blocking parallel workstreams.

## 2. End-to-End Timeline

```mermaid
flowchart LR
    P0["Phase 0: Repo & Worktrees<br/>main + cc/codex/oc/agy"] --> P1["Phase 1: Core & Data Contracts<br/>Task 01 (CC) & Task 03 (Codex)"]
    P1 --> P2["Phase 2: Waves, Economy, UI & Motion<br/>Task 02 (CC), Task 04 (Codex),<br/>Task 05 (OC) & Task 07 (AGY)"]
    P2 --> P3["Phase 3: Lab, Store, Stages & VFX<br/>Task 06 (OC) & Task 08 (AGY)"]
    P3 --> P4["Phase 4: Integration & Polish<br/>Merge to main, seed/balance & FX check"]
```

## 3. Parallel Schedule (4–5x vs. Solo)

- **Baseline:** A solo developer building the architecture, headless 5-lane combat + wave/boss rules, monster/fusion/store data + validation, battle/store/lab/stage UI, and Phaser walk/fly + popUp/drop/reveal rendering would need roughly 10–15 focused build sessions/days.
- **With 4 parallel agents:** Target ~2–3 build cycles/days by running independent tracks concurrently, respecting *Depends on* prerequisites, and pushing only to each agent's own branch.

| Block | CC (`cc-work`) | Codex (`codex-work`) | OC (`oc-work`) | AGY (`agy-work`) |
| ----- | -------------- | -------------------- | -------------- | ---------------- |
| **1. Foundation & Contracts** | Set up repo/worktrees, `ARCHITECTURE.md`, `src/core/types.ts`; start Task 01 (5 lanes, walk/fly, 2/s → 3/s → 5/s, seed log). | Start Task 03 (roster Dog: 2, Tiger: 5, Lion: 6, fly units, Head + Body + Hand/Foot fusions). | Prepare `skills/oc/SKILL.md` and 05/06 task docs; align HUD/Deck/Lab layout with `types.ts`. | Prepare `skills/agy/SKILL.md` and 07/08 task docs; start Task 07 motion presets (popUp, drop, reveal) and 5-lane layout. |
| **2. Combat Waves, Economy & Core UI** | Finish Task 01; do Task 02 (3 waves/lane Easy → Medium → Hard to Break; Stage 1 and `stage % 5 === 0` boss stages). | Finish Task 03; do Task 04 (Store by type, generator upgrade costs, recipe & cost validator). | Do Task 05 (Battle HUD, generator upgrade control, 5-lane picker, deck & wave status). | Continue Task 07 (walk vs. fly visuals, shared Fort HP rendering). |
| **3. Lab, Store, Stages & VFX** | Support integration; verify deterministic replay/seed stability. | Run balance & 3-monster fusion validation (Tiger + Lion + Dog, Dragon + Falcon + Angel, anatomy traits). | Do Task 06 (Stage selector with boss highlights, Store by type, 3-slot Monster Lab). | Do Task 08 (summon drop/reveal, fusion reveal, wave/boss cues, `src/audio` hooks). |
| **4. Integration & Release** | Merge all agent branches into `main`; resolve contract/merge conflicts. | Re-verify data & fusion validator on merged `main`. | Verify UI flow (Store → Lab → Stage Select → Battle) on merged `main`. | Verify motion, walk/fly clarity and boss/wave FX on merged `main`. |

## 4. Guardrails

- **No cross-branch pushes:** Every agent pushes only to its own branch.
- **Prerequisite gate:** If a task lists *Depends on*, finish the incomplete prerequisite first.
- **Batch merge discipline:** Merge clean increments into `main` and re-sync active worktrees so agents build on verified contracts.
