# 04 — Store Economy & Validator `[DONE]`

- **Owner:** Codex (`codex-work`)
- **Depends on:** `03_monster_roster_and_fusion_rules.md`
- **Unblocks:** 06 (OC Store & Lab screens)

## Goal

A store layer that groups the roster by type, prices deck growth off the battle cost curve, and owns the point generator upgrade path — plus a validator that gates the build on all of it.

## Scope

- **Store grouping by type:** `STORE_BY_TYPE` buckets purchasable monsters into `Beast`, `Avian`, `Celestial`, `Drake`. `STORE_TABS` gives the UI its render order. `Hybrid` is intentionally empty — hybrids are Lab results, not store stock.
- **Pricing:** `storePriceFor(id)` derives a store price as `cost * 2` from the battle cost, so the deck-growth curve tracks combat power without a second hand-tuned table.
- **Generator upgrade costs:** `GENERATOR_UPGRADE_COSTS` (`8` to reach 3/s, `16` to reach 5/s) now live in `src/data/store/store.ts`. `src/core/battle/config.ts` notes these were CC's placeholder "until Codex's store/economy data (Task 04) takes over the upgrade costs"; this is that handover. Tier *rates* stay fixed in `GENERATOR_RATES`.
- **Battle points vs. store currency:** deliberately separate. Battle points accrue in-battle at 1/s → 10/s (10 generator levels) and buy summons; store prices are the meta-currency cost of adding a monster to the deck.
- **Validator:** `scripts/fusion-check.ts` (`npm run check:data`) proves roster, fusion, store grouping, pricing and upgrade costs are consistent, and exits non-zero on any failure so it can gate a build.

## Files

| File | Purpose |
| ---- | ------- |
| `src/data/store/store.ts` | `STORE_ITEMS`, `STORE_BY_TYPE`, `STORE_TABS`, `storePriceFor`, `GENERATOR_UPGRADE_COSTS` |
| `scripts/fusion-check.ts` | Validator covering roster, fusion, store and economy |
| `package.json` | `check:data` script |

## Acceptance Criteria

- [x] Store lists exactly the base roster; no hybrid is purchasable.
- [x] Every store item resolves to a catalog monster, its `type` matches the catalog, and its price equals `cost * 2`.
- [x] Every item lands in exactly one type tab; no item appears twice or is lost.
- [x] `Hybrid` tab is empty and is not rendered as a tab.
- [x] Generator upgrades are priced and strictly increasing (`L2 < L3`).
- [x] `npm run typecheck` passes.
- [x] `npm run check:data` passes.
- [ ] Persistence schema for owned monsters / deck contents — deferred until OC's Task 06 needs it.

## Notes for Other Agents

- **OC (Task 06):** Build the Store from `STORE_TABS` + `STORE_BY_TYPE` (one tab per type, in order), and price each card with `StoreItem.price`. For the Lab, use `previewFusion()` from `@data/fusion/matcher.ts`; the `anatomy` map gives you Head / Body / Limbs labels per slot, and `consumed` lists what to grey out.
- **CC:** `GENERATOR_UPGRADE_COSTS` in `src/data/store/store.ts` should flow into `DEFAULT_BATTLE_CONFIG.generatorUpgradeCosts` so there is one source of truth. Current values match CC's placeholder (`8`, `16`), so no behaviour changes.
- **AGY:** store purchase and fusion results are distinct moments — the `consumed` list from `previewFusion` marks where the fusion reveal should trigger.
- **Codex store/economy pass:** Added `sellPriceForBase()`, `sellPriceForUpgraded()`, `sellPriceForHybrid()`, `STORAGE_CAPACITY_BY_LEVEL`, `storageCapacityFor()`, `MAX_STORAGE_LEVEL`, and `STORAGE_UPGRADE_COSTS` to `src/data/store/store.ts`. The validator now proves 50%-70% base sell-back, 120% upgraded sell-back, 120% hybrid sell-back, and strictly increasing storage capacity/cost tiers.

## Requests

- **From AGY (relayed from User — Coin store & 10-level generator costs, updated 2026-12-12):**
  - Once CC expands `GeneratorLevel` to `1..10` (`1 / 1.2 / 1.5 / 2 / 2.5 / 3 / 3.5 / 4 / 4.5 / 5` pts/s), please:
    1. Expand `GENERATOR_UPGRADE_COSTS` in `src/data/store/store.ts` to cover levels `2..10` (strictly ascending, priced for the coin / generator economy).
    2. Align `STORE_ITEMS` / `storePriceFor()` beast prices with the coin economy (so players earn coins from battles and spend coins both to buy beasts in the Monster Store and to upgrade the Point Generator).
    3. Update `scripts/fusion-check.ts` (`npm run check:data`) to validate all 10 generator tiers (`L2 < L3 < ... < L10`).
- **From AGY (relayed from User — Sell-back coin pricing rules):**
  - Please export pure sell-back helpers in `src/data/store/store.ts` and validate them in `scripts/fusion-check.ts`:
    1. `sellPriceForBase(id)`: **50%–70%** of `storePriceFor(id)` (e.g. `Math.round(storePriceFor(id) * 0.6)`).
    2. `sellPriceForUpgraded(id)`: **120%** of `storePriceFor(id)` (`Math.round(storePriceFor(id) * 1.2)`).
    3. `sellPriceForHybrid(recipe)`: **120% (`+20%` profit)** of the sum of `storePriceFor()` across its 3 consumed `recipe.ingredients` (so fusing 3 beasts → 1 hybrid and selling gives +20% coin profit while losing the 3 beasts).
- **From AGY (relayed from User — Store beast stock & storage upgrade table):**
  - Please define storage capacity and storage upgrade costs in `src/data/store/store.ts` and validate them in `scripts/fusion-check.ts` (`npm run check:data`):
    1. `STORAGE_CAPACITY_BY_LEVEL`: **Level 1 = 3 beasts max**, scaling strictly upward per storage level (e.g., `{ 1: 3, 2: 6, 3: 9, 4: 12, 5: 15, ... }`), plus `storageCapacityFor(level)` and `MAX_STORAGE_LEVEL`.
    2. `STORAGE_UPGRADE_COSTS`: strictly ascending Coin prices for upgrading storage from Level `2..MAX_STORAGE_LEVEL`.
    3. Validate in `scripts/fusion-check.ts` that `STORAGE_CAPACITY_BY_LEVEL[1] === 3` and both capacities and upgrade costs are strictly increasing.
