# Monster Lab Fusion & Point Generator Economy Rules

## 1. Monster Lab 3-Monster Fusion

- **Order independence (multiset matching):** A recipe matches its 3 monsters in any slot order (e.g., Tiger + Lion + Dog or Dragon + Falcon + Angel in any arrangement).
- **Ingredient consumption & hybrid unlock:**
  - A valid fusion consumes the 3 input monsters (or copies/units from owned inventory) to forge the hybrid.
  - It unlocks/adds the hybrid to the player's roster/deck. If already unlocked, it raises the hybrid's tier/rank or grants a duplicate/upgrade copy, per data rules.
  - Invalid or incomplete combinations consume nothing and show clear recipe feedback.

See [lab.md](lab.md) for the Head / Body / Hand & Foot trait mapping.

## 2. Point Generator Economy (2/s → 3/s → 5/s)

### Tiers

| Level | Rate         | Notes          |
| ----- | ------------ | -------------- |
| 1     | 2 points/sec | Starting rate  |
| 2     | 3 points/sec |                |
| 3     | 5 points/sec | Maximum tier   |

### Upgrade currency & costs

- Upgrades use battle points (or stage-allocated generator points), defined consistently in `src/core/types.ts` and `src/data/store/`.
- Costs ascend from Level 1 → 2, with a higher cost from Level 2 → 3, so players balance early summoning (Dog: 2, Tiger: 5, Lion: 6) against mid-battle income.
- Include a starting point balance and an optional point cap to keep matches tense.
