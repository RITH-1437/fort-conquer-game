# Contract Change Requests

Requests to change shared contracts in `src/core/types.ts` (or other `src/core` APIs). **Only CC edits `src/core`.** Add an entry below; CC reviews requests at the start of each session.

## How to Request

Copy this block to the **Open** section:

```md
### <short title>
- **From:** Codex | OC | AGY
- **Date:** YYYY-MM-DD
- **Need:** what you need (new field, event, function…)
- **Why:** what it unblocks
- **Proposed shape:** `fieldName: type` (optional)
- **Blocking?** yes / no
```

CC replies under the entry, then moves it to **Done** with the PR number, or to **Declined** with the reason.

## Open

### 10-level generator rate curve & coin meta-currency
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:**
  1. Expand `GeneratorLevel` from `1 | 2 | 3` to `1..10` (`MAX_GENERATOR_LEVEL = 10`) with exact rates:
     `{ 1: 0.4, 2: 0.8, 3: 1.2, 4: 1.6, 5: 2, 6: 2.5, 7: 3, 8: 4, 9: 5, 10: 7 }` points/sec.
  2. Add a persistent **Coin** meta-currency (`coins: number`) to `PlayerProfile` (`src/ui/profile/profile.ts`) earned from battles, spent in the Monster Store to buy new beasts **and** spent to upgrade the Point Generator (plus optional `startingGeneratorLevel?: GeneratorLevel` in `BattleConfig` if coins permanently upgrade the player's generator level in addition to / instead of in-battle upgrades).
- **Why:** User requested a slower, deeper 10-tier generator progression (`0.4/s` up to `7/s`) and a unified Coin currency for buying beasts from the Store and upgrading the Point Generator.
- **Proposed shape:**
  ```ts
  export type GeneratorLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  export const MAX_GENERATOR_LEVEL: GeneratorLevel = 10;
  export const GENERATOR_RATES: Readonly<Record<GeneratorLevel, number>> = {
    1: 0.4, 2: 0.8, 3: 1.2, 4: 1.6, 5: 2, 6: 2.5, 7: 3, 8: 4, 9: 5, 10: 7,
  };
  export type GeneratorUpgradeLevel = Exclude<GeneratorLevel, 1>;
  export type GeneratorUpgradeCosts = Readonly<Record<GeneratorUpgradeLevel, number>>;
  ```
- **Blocking?** yes (blocks Codex's 10-tier cost table in `src/data/store/store.ts`, Store/Generator coin UI, and AGY's live coin/10-tier display).

### Wave 1/2/3 enemy speed & boss horde pacing
- **From:** AGY (relayed from User request)
- **Date:** 2026-12-12
- **Need:**
  1. Add optional `speed?: number` multiplier to `UnitScale` (and `speedMul: number` on `UnitState`, applied in `simulation.ts` movement step).
  2. Tune `src/core/waves/stages.ts` across the 3 waves:
     - **Wave 1 (`normal` / Easy):** slower enemy speed (`speed < 1`, e.g. `0.75`) and **fewer** beasts.
     - **Wave 2 (`mid` / Medium):** slight speed increase (e.g. `1.0`–`1.1`) and **medium** number of beasts.
     - **Wave 3 (`final` / Hard to Break + Final Boss):** the **final boss does NOT increase speed** (`speed: 1`, steady speed), but spawns **many beasts** (larger escort / swarm wave).
- **Why:** User requested gentle early wave pacing (slow & sparse), a moderate mid-wave ramp, and a swarm-heavy final boss wave where the boss itself stays at steady speed rather than speeding up.
- **Proposed shape:** `UnitScale.speed?: number` (defaults to `1`), `UnitState.speedMul: number`.
- **Blocking?** no (simulation & rendering continue working meanwhile).

## Done

_None._

## Declined

_None._
