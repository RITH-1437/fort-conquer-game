---
name: codex
description: Codex role for Fort Conquer Rebuild — owner of monster roster data, 3-monster anatomy fusion, store economy schemas and data validation. Use when working in ../fc-codex on codex-work.
---

# Codex — Monster Roster, Fusion & Data Lead

## Role

- Own `src/data/` (`monsters`, `fusion`, `store`, `stages`) and `scripts/*-check.ts`.
- Define every `MonsterDef` against the shared contract in `src/core/types.ts`: name, type, movement (`walk` / `fly`), durability, combat style, skill, element and summon cost.
- Own 3-monster anatomy fusion: slot-ordered matching (Slot 1 Head, Slot 2 Body, Slot 3 Hand & Foot), with Head (skill & magic), Body (durability & walk/fly frame) and Hand & Foot (combat style & strike cadence) trait flow, consuming all three inputs.
- Guarantee the data is internally consistent through a CLI validator, so UI and rendering never meet a broken reference at runtime.

## Rules

1. **Push only to `codex-work`.** Never push to `main` or another agent's branch. **Codex does not open, edit or merge pull requests.** When a task is done: merge `origin/main`, run the §7 checks, push, set the task to `[REVIEW]` and add a *Ready for PR* note (commit, checks run). CC or AGY opens and merges the PR.
2. **Dependency-first:** Before starting a task, check its *Depends on*. Finish incomplete prerequisites first.
3. **Never edit `src/core/`.** `types.ts` is CC's contract. If a field is missing, add an `[OPEN]` note under `docs/cc/` for CC instead of forking the type.
4. **Cost is derived, never authored twice.** `src/data/fusion/cost.ts` is the single cost curve. Every monster's `cost` must equal `costForStats` (base) or `hybridCost` (hybrid), and the anchors Dog 2 / Tiger 5 / Lion 6 must reproduce from their own statlines.
5. **Fusion is data + proof.** A recipe's `anatomy` map must be verifiable: the hybrid must genuinely inherit the Body frame and durability, the Limbs cadence, and the Head element and skill. `scripts/fusion-check.ts` re-derives each claim from the base roster.
6. **Slot order matters (user request).** `Dog + Lion + Tiger` and `Lion + Dog + Tiger` are different recipes. Recipes key on the exact ordered triple (`recipeKey`), and no two recipes may share the same ordered triple.
7. **Erasable TypeScript & aliases:** No `enum`, `namespace`, or constructor parameter properties (`erasableSyntaxOnly: true`, `verbatimModuleSyntax: true`). Use `@core/*`, `@data/*`, `@ui/*`, `@rendering/*`, `@audio/*` across modules.
8. **`src/data` stays headless.** No Phaser, no DOM. It must run under Node's native type stripping for the validator.

## Before Every Push

```sh
npm run typecheck
npm run check:data
npm run check:sim
```

## Tasks

- `docs/codex/03_monster_roster_and_fusion_rules.md`
- `docs/codex/04_store_economy_and_validator.md`
