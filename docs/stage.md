# Stage 1 & Milestone Boss Stage Scaling Rules

## 1. Critical / Final Boss Stage Trigger

- A stage is a Critical / Final Boss Stage when `stage === 1 || stage % 5 === 0` (stages 1, 5, 10, 15, 20, …).
- Other stages follow the standard 5-lane × 3-wave progression (normal = Easy, mid = Medium, final = Hard to Break).

## 2. Stage 1 — Introductory Boss Stage

**Purpose:** Introduce the 5-lane tug-of-war, the point generator (10 levels, 1/s → 10/s), summoning (Dog: 2, Tiger: 5, Lion: 6) and wave escalation without overwhelming a new player.

**Wave & boss scaling:**

- **normal (Easy)** and **mid (Medium)** waves stay approachable with clear lane pacing.
- **final (Hard to Break)** brings an Introductory Warden mini-boss with moderate durability and telegraphed attacks, so players learn lane defense and point upgrades.

## 3. Milestone Boss Stages (`stage % 5 === 0`)

**Milestone multiplier:** Boss strength, durability, skill frequency and wave pressure scale with each multiple of 5 (`tier = stage / 5`: Tier 1 at Stage 5, Tier 2 at Stage 10, Tier 3 at Stage 15, …).

**Across the 3 waves:**

- **normal (Easy, relative to tier):** Sets baseline lane pressure and tests generator investment.
- **mid (Medium, relative to tier):** Adds mixed walk and fly vanguard squads and multi-lane pressure.
- **final (Hard to Break):** Deploys the milestone boss with heavy escorts — high durability/armor, lane-affecting or anti-line skills, and strong fort breach damage that reward lane counters and Monster Lab hybrids.

**Telegraphing:** Banner boss stages at match start and before the final wave, so OC and AGY present unmistakable boss alerts and reveal motion.
