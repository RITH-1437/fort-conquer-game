# Monster Lab Anatomy Fusion Rules (Head + Body + Hand/Foot)

## 1. 3-Part Anatomy Fusion

In the Monster Lab, combining 3 monsters maps onto 3 anatomy roles:

- **Head (skill / magic / active ability):** The signature skill, elemental/magic affinity, or special attack effect (roar, breath, beam, dive strike, tactical status).
- **Body (durability / core frame / movement mode):** Base durability/HP, core mass, and primary movement mode (`walk` or `fly`).
- **Hand & Foot / Limbs (combat style / strike cadence / mobility):** Combat style (melee strike, claw/limb rush, agile dash, aerial wing/talon strike), attack cadence, and speed/reach weight.

## 2. Example Mappings

- **Tiger + Lion + Dog → Hybrid Beast (e.g., Apex Chimera):** Blends the Head (skill/roar/strike effect), Body (durability & walk core) and Hand & Foot (fast claw/paw strike & mobility) into one hybrid unit.
- **Dragon + Falcon + Angel → Hybrid Drake/Celestial (e.g., Seraphic Dragon):** Blends the Head (draconic/celestial skill & magic), Body (heavy aerial frame & durability) and Hand & Foot (talons/wings/strike cadence) into one hybrid unit.

## 3. Rules & Balance

- **Order-independent assignment:** Players pick 3 monsters without worrying about slot order. The data and UI layers still show which monster contributes Head, Body and Hand & Foot, so players understand the hybrid's skill, durability, walk/fly trait and summon cost.
- **Cost & validation:** The hybrid's summon cost reflects its combined strength, durability, movement and skill power, and is checked by the fusion validator.

See also [rules.md](rules.md) for ingredient consumption and recipe matching.
