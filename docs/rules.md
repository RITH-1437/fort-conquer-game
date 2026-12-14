# Monster Lab Fusion & Point Generator Economy Rules

## 1. Monster Lab 3-Monster Fusion

- **Slot order matters (user request, 2026-12-12):** Slot 1 = Head, Slot 2 = Body, Slot 3 = Hand & Foot, so `Dog + Lion + Tiger` and `Lion + Dog + Tiger` are different recipes and produce different hybrids. Repeats are allowed (`Dog + Dog + Tiger`). See `matchRecipe` in `src/data/fusion/matcher.ts`.
- **Ingredient consumption & hybrid unlock:**
  - A valid fusion consumes the 3 input monsters (or copies/units from owned inventory) to forge the hybrid.
  - It unlocks/adds the hybrid to the player's roster/deck. If already unlocked, it raises the hybrid's tier/rank or grants a duplicate/upgrade copy, per data rules.
  - Invalid or incomplete combinations consume nothing and show clear recipe feedback.

See [lab.md](lab.md) for the Head / Body / Hand & Foot trait mapping.

## 2. Point Generator Economy (1/s → 10/s)

### Tiers

10 levels; Level n earns n points/sec (`GENERATOR_RATES` in `src/core/types.ts`). Level 1 is the starting rate, Level 10 the maximum.

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| ----- | - | - | - | - | - | - | - | - | - | -- |
| Points/sec | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| In-battle upgrade cost (points) | — | 6 | 10 | 15 | 22 | 30 | 40 | 52 | 66 | 82 |
| Store upgrade price (coins) | — | 12 | 22 | 35 | 50 | 70 | 95 | 125 | 160 | 200 |

### Upgrade currency & costs

- Upgrades use battle points (or stage-allocated generator points), defined consistently in `src/core/types.ts` and `src/data/store/`.
- Costs rise with every level, so players balance early summoning (Dog: 2, Tiger: 5, Lion: 6) against mid-battle income.
- Include a starting point balance and an optional point cap to keep matches tense.
