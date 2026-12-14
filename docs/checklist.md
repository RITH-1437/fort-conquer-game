# Fort Conquer Rebuild — MVP Kickoff Summary & Checklist

> **Original planning doc (Dec 2026).** Kept for history. Where it differs from the shipped game (for example the 10-level generator and slot-ordered fusion), [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`rules.md`](rules.md) are the source of truth.

## Kickoff Summary

- **Stack & speedup model:** TypeScript + Phaser 3 + Vite across four parallel agents (CC, Codex, OC, AGY) in isolated git worktree branches (`cc-work`, `codex-work`, `oc-work`, `agy-work`) that integrate into `main`, for roughly 4–5x build speed over sequential solo work.
- **Battlefield & fort rules:** 5 horizontal lanes (0..4) with shared Player and Enemy Fort HP pools across all lanes; `walk` units engage ground blockers/targets; `fly` units travel on an elevated layer that bypasses ground blockers; per-card summon cooldowns, unit caps, and strength/skill-scaled summon costs (Dog: 2, Tiger: 5, Lion: 6, plus aerial/base roster entries).
- **Economy, waves & bosses:** Point generator upgrades from Level 1 (2/s) → Level 2 (3/s) → Level 3 (5/s); 3 escalating waves per lane (normal Easy → mid Medium → final Hard to Break); Critical / Final Boss stages on Stage 1 and every `stage % 5 === 0` (5, 10, 15, …).
- **Monster Store & Anatomy Lab:** Monster Store grouped by type; Stage selector highlighting boss stages; 3-slot Monster Lab combining 3 monsters (order-independent) across Head (skill/magic), Body (durability & walk/fly frame), and Hand & Foot (combat style & strike cadence), consuming the 3 ingredients to unlock/upgrade hybrids (Tiger + Lion + Dog, Dragon + Falcon + Angel).
- **Rendering, tooling & guardrails:** Phaser 3 vector/geometric Phase 1 visuals with popUp / drop / reveal presets, `src/audio` event hooks, deterministic seed/replay logging, a data/fusion balance validator in `scripts/`, dependency-first execution (`docs/<agent>/N_taskName.md`), and own-branch pushing only.

## Kickoff Checklist

### Repo & Worktree Setup

- [ ] Create `main` and agent worktrees (`fc-cc`, `fc-codex`, `fc-oc`, `fc-agy`) on branches `main`, `cc-work`, `codex-work`, `oc-work`, `agy-work`.
- [ ] Commit starter Vite + TypeScript + Phaser 3 config and folder skeleton; verify the `@core`, `@data`, `@ui`, `@rendering` and `@audio` aliases.

### Block 1 — Foundation & Contracts

- [ ] Run CC first to write `ARCHITECTURE.md`, `types.ts`, and start Task 01; merge `cc-work` into `main` and sync `codex-work`, `oc-work`, `agy-work`.
- [ ] Run Codex, OC and AGY in parallel on Block 1 tasks (03, 05, 07), each pushing only to its own branch and respecting *Depends on*.

### Block 2 — Waves, Economy & Core UI

- [ ] Complete headless 5-lane combat, 2/s → 3/s → 5/s generator, and 3-wave/boss rules (CC Tasks 01 & 02).
- [ ] Complete monster roster, Head + Body + Hand/Foot 3-fusion, and store/validator (Codex Tasks 03 & 04).
- [ ] Deliver Battle HUD/Deck (OC Task 05) and Phaser 5-lane/motion presets (AGY Task 07).

### Block 3 — Lab, Store, Stages & VFX

- [ ] Deliver Stage/Store/3-slot Lab UI (OC Task 06) and summon/fusion/boss VFX + audio hooks (AGY Task 08).
- [ ] Harden deterministic seed/replay logging (CC, `src/core/replay/`) and expand the fusion/balance validator (Codex, `scripts/`).

### Block 4 — Integration & Release Gate

- [ ] CC merges all agent branches into `main`, resolves contract conflicts, and syncs `main` back into the agent worktrees.
- [ ] Pass `npm run typecheck`, `npm run build`, the validation script, and a full match playthrough (Stage 1 and a `stage % 5 === 0` boss stage, 3-monster fusion, win/defeat resolution).
