# Block 4 Integration & Release Prompts — Fort Conquer Rebuild

## Execution Order

1. Run CC first as integration lead (`fort-conquer-rebuild` on `main` and `../fc-cc` on `cc-work`) to merge `cc-work`, `codex-work`, `oc-work` and `agy-work` into `main` and resolve contract or merge conflicts.
2. Sync `main` into `codex-work`, `oc-work` and `agy-work`, then run Codex, OC and AGY to verify their subsystems against the integrated `main`, pushing any fixes only to their own branches.

---

## 1. CC Integration Prompt (`main` & `../fc-cc` on `cc-work`) — Run First

You are CC (Claude Code), the integration lead for the Fort Conquer Rebuild project (TypeScript + Phaser 3 + Vite).

### CC merge cadence & conflict protocol

1. Fetch the latest `cc-work`, `codex-work`, `oc-work` and `agy-work`.
2. In the main repository (`fort-conquer-rebuild` on `main`), merge all four branches into `main`.
3. If a merge conflicts in shared contracts (`src/core/types.ts`), `docs/ARCHITECTURE.md` or cross-module interfaces, resolve it on `main` as architectural authority. If a rebase/merge in a worktree gets messy, abort to a known good commit, sync `main`, and re-apply only that agent's commits on its own branch.

### CC Block 4 deliverables

1. Integrate Tasks 01–08 into `main` and verify all mechanics work together without contract mismatches: 5 lanes (0..4), shared Fort HP, walk vs. fly blocker behavior, per-card cooldowns, generator upgrades (2/s → 3/s → 5/s), scaled summon costs (Dog: 2, Tiger: 5, Lion: 6), 3 waves per lane (Easy → Medium → Hard to Break), boss stages (`stage === 1` and `stage % 5 === 0`), Monster Store by type, and 3-monster fusion (Head, Body, Hand & Foot; Tiger + Lion + Dog, Dragon + Falcon + Angel).
2. Run `npm run typecheck` and `npm run build` on `main`; re-sync `cc-work` from `main` if integration fixes were needed.

---

## 2. Codex Verification Prompt (`fc-codex` → `codex-work`)

You are Codex, working inside `../fc-codex` on branch `codex-work` for the Fort Conquer Rebuild project.

### Codex rules

- Commit and push ONLY to `codex-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before any task edits; finish incomplete prerequisites first.

### Codex Block 4 deliverables

1. Merge the latest `main` into `codex-work`.
2. Re-run `npm run typecheck` and the data/fusion validation script in `scripts/` to verify:
   - All monster entries (walk/fly, durability, combat style, skill, element, costs incl. Dog: 2, Tiger: 5, Lion: 6) are valid.
   - All 3-monster fusion recipes match order-independently, map Head / Body / Hand & Foot cleanly, consume their inputs, and pass balance checks.
   - Store grouping by type and generator upgrade rules (2/s → 3/s → 5/s) align with core types.
3. Commit and push any data or validation fixes only to `codex-work`.

---

## 3. OC Verification Prompt (`fc-oc` → `oc-work`)

You are OC (OpenCode), working inside `../fc-oc` on branch `oc-work` for the Fort Conquer Rebuild project.

### OC rules

- Commit and push ONLY to `oc-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before any task edits; finish incomplete prerequisites first.

### OC Block 4 deliverables

1. Merge the latest `main` into `oc-work`.
2. Verify the end-to-end UI flow across `src/ui/` (stages, store, lab, hud, deck) against `docs/ARCHITECTURE.md` and `src/core/types.ts`:
   - Stage selector highlights Stage 1 and every `stage % 5 === 0` stage as boss stages.
   - Monster Store groups units by type and shows costs/stats clearly.
   - The 3-slot Monster Lab supports order-independent combinations, clear Head / Body / Hand & Foot traits, ingredient consumption feedback and hybrid preview.
   - Battle HUD and deck show points, generator upgrades (2/s → 3/s → 5/s), 5-lane summon selection (0..4), card cooldowns and wave status.
3. Run `npm run typecheck`; commit and push any UI or type fixes only to `oc-work`.

---

## 4. AGY Verification Prompt (`fc-agy` → `agy-work`)

You are AGY (Antigravity), working inside `../fc-agy` on branch `agy-work` for the Fort Conquer Rebuild project.

### AGY rules

- Commit and push ONLY to `agy-work`. Never push to `main` or another agent's branch.
- Check *Depends on* before any task edits; finish incomplete prerequisites first.

### AGY Block 4 deliverables

1. Merge the latest `main` into `agy-work`.
2. Verify rendering, motion, VFX and audio across `src/rendering/` (scenes, entities, motion, vfx) and `src/audio/`:
   - The 5-lane battlefield, shared Fort HP visuals and vector/geometric Phase 1 units clearly distinguish walk from fly units (including fly units bypassing ground blockers).
   - `popUp`, `drop` and `reveal` presets play cleanly for summons, fusions, wave escalations and boss entrances.
   - `src/audio` event hooks fire without errors or runtime warnings.
3. Run `npm run typecheck`; commit and push any rendering, motion or audio fixes only to `agy-work`.
