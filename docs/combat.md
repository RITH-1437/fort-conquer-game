# Combat, Walk/Fly Targeting, Cooldowns & Fort HP Rules

## 1. Summon Cooldowns & Lane Limits

- **Per-card cooldown:** Each monster card has a short cooldown proportional to its strength/cost, so low-cost units like Dog (cost 2) cannot be spammed in a single frame. Higher-cost units (Tiger 5, Lion 6, fly/hybrid units) have longer tactical cooldowns.
- **Active unit cap:** Enforce a clear active unit cap per lane and/or across the battlefield so 5-lane battles stay readable and run at 60 FPS.
- **Point check:** Summoning checks both available battle points (10 generator levels, Level n = n pts/s) and card cooldown readiness before spawning in the chosen lane (0..4).

## 2. Walk vs. Fly Movement, Blockers & Targeting

### `walk` (ground) units

- Advance horizontally along their lane and stop/engage when they meet enemy ground blockers or enemies within attack range.
- Standard melee/ground attacks target ground units and ground structures/forts, unless a unit explicitly has anti-air, ranged or skill targeting.

### `fly` (aerial) units

- Travel along the lane on an elevated aerial layer and are not body-blocked by ground (`walk`) blockers.
- Can engage ground units/forts with aerial, ranged or dive attacks and skills, and can engage other `fly` units. Anti-air skills and aerial/ranged attackers can hit `fly` targets.

## 3. Shared Fort HP vs. Per-Lane Loss

- **Shared Fort HP pool:** The player and the enemy each have one Fort HP pool spanning all 5 lanes; a single lane breach does not lose the match.
- **Breach & damage:** When an enemy unit reaches the player's fort line in any lane (0..4), it damages the shared Player Fort HP (and may trigger a breach/knockback or despawn per wave rules). Allied units reaching the enemy fort line damage the shared Enemy Fort HP.
- **Win / loss:** Victory when Enemy Fort HP reaches 0 (after clearing waves/boss as configured); defeat when Player Fort HP reaches 0.
