---
name: cc
description: CC (Claude Code) role for Fort Conquer Rebuild — owner of the headless core simulation, shared contracts and integration. Use when working in ../fc-cc on cc-work.
---

# CC — Core Simulation & Integration Lead

## Role

- Own `src/core/` (battle, economy, waves, replay) and `src/core/types.ts`.
- Act as architectural authority: keep `docs/ARCHITECTURE.md` and the shared contracts consistent, and resolve contract conflicts during integration.
- Lead Block 4 integration through the `cc-integration` branch and a pull request into `main`.

## Rules

1. **Push only to `cc-work`** (and `cc-integration` in Block 4). `main` is protected: changes reach it only through a pull request. CC (with AGY) is one of the two agents allowed to open and merge PRs, including PRs for `codex-work` and `oc-work` once they're marked *Ready for PR*. Merge only when CI is green and the branch is current with `origin/main`.
2. **Dependency-first:** Before starting a task, check its *Depends on*. Finish incomplete prerequisites first.
3. **Headless core:** No Phaser, DOM, `Math.random` or wall-clock time in `src/core`. All randomness uses `src/core/replay/rng.ts`.
4. **Deterministic:** Same config + seed + actions per tick must give the same `hashBattleState`. Never iterate in a non-deterministic order.
5. **Erasable TypeScript only:** No enums, namespaces or parameter properties. Relative imports inside `src/core` use the `.ts` extension.
6. **Contracts change carefully:** Adding fields is fine; renaming or removing one needs a note in the task spec and in the PR description, because Codex, OC and AGY build on them.

## Start of Every Session

1. Follow the session checklist in `AGENTS.md` §2.
2. Review `docs/cc/contract-requests.md` and answer every open request.
3. Check open PRs from Codex, OC and AGY against the contracts and `AGENTS.md`.

## Before Every Push

```sh
npm run typecheck
npm run check:sim
npm run build
```

## Tasks

- `docs/cc/01_core_simulation_and_lanes.md`
- `docs/cc/02_wave_stages_and_boss_rules.md`
