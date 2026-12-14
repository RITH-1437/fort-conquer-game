# Fort Conquer Rebuild — MVP Scope & Playable Slice

> **Original planning doc (Dec 2026).** Kept for history. Where it differs from the shipped game (for example the 10-level generator and slot-ordered fusion), [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`rules.md`](rules.md) are the source of truth.

## 1. MVP Goal

Deliver a complete, playable vertical slice of Fort Conquer Rebuild in TypeScript + Phaser 3 + Vite that proves:

- the 5-lane tug-of-war loop and walk vs. fly lane dynamics;
- point generator upgrades (2/s → 3/s → 5/s);
- 3-wave escalation (normal Easy → mid Medium → final Hard to Break);
- Critical / Final Boss stages (`stage === 1` and `stage % 5 === 0`);
- the Monster Store by type and 3-monster Head + Body + Hand/Foot fusion in the Monster Lab.

## 2. In Scope (Must-Have)

### 5-lane battlefield & shared Fort HP

- 5 horizontal lanes (0..4) with shared Player and Enemy Fort HP pools across all lanes.
- Win when Enemy Fort HP reaches 0 (with waves/boss cleared as configured); lose when Player Fort HP reaches 0.

### Walk vs. fly & summon cooldowns

- `walk` units stop at ground blockers/targets; `fly` units travel on an elevated layer and bypass ground blockers.
- Per-card summon cooldowns and unit caps prevent single-frame spam (Dog: 2, Tiger: 5, Lion: 6, plus initial aerial/base roster entries).

### Point generator (2/s → 3/s → 5/s)

- Upgradeable from Level 1 (2/s) → Level 2 (3/s) → Level 3 (5/s) with clear costs and HUD feedback.

### 3 waves per lane & boss stages

- Wave escalation per lane: normal (Easy), mid (Medium), final (Hard to Break).
- Stage 1 (introductory boss showcase) and `stage % 5 === 0` (5, 10, 15, …) milestone boss stages with clear alerts/badges.

### Monster Store, 3-monster Lab & core UI/FX

- Monster Store grouped by type; Stage selector highlighting Stage 1 and `stage % 5 === 0`.
- 3-slot Monster Lab combining 3 monsters (order-independent) across Head (skill/magic), Body (durability & walk/fly frame) and Hand & Foot (combat style & strike cadence), consuming the 3 ingredients to unlock/upgrade the hybrid (Tiger + Lion + Dog, Dragon + Falcon + Angel).
- Phaser 3 vector/geometric Phase 1 visuals, popUp / drop / reveal motion presets, `src/audio` event hooks, deterministic seed/replay logging, and a CLI balance/fusion validation script.

## 3. Deferred (Post-MVP)

- Hand-painted character/environment art (Phase 1 uses stylized vector/geometric shapes).
- A full synthesized or recorded sound pack (MVP wires the `src/audio` event hooks first).
- Deep progression trees, achievements, cloud saves, PvP/online leaderboards.

## 4. Definition of Done

- `npm run typecheck` and `npm run build` pass with zero errors on `main`.
- The data/fusion validation script passes with zero recipe, cost or anatomy trait errors.
- A player can select a stage (including Stage 1 and a `stage % 5 === 0` boss stage), buy or fuse 3 monsters in the Monster Lab, upgrade the generator from 2/s to 3/s to 5/s, summon walk and fly units across 5 lanes through normal → mid → final waves, and finish a match with win/defeat resolution.
