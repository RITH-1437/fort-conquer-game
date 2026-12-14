# Monster Roster Draft, 3-Monster Fusion & Agent Order

> **Original planning doc (Dec 2026).** Kept for history. Where it differs from the shipped game (for example the 10-level generator and slot-ordered fusion), [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`rules.md`](rules.md) are the source of truth.

## Monster Roster

| Monster                 | Type / Role         | Movement | Durability | Attack                            | Cost |
| ----------------------- | ------------------- | -------- | ---------- | --------------------------------- | ---- |
| Scout Hound (Dog)       | Beast / Skirmisher  | walk     | Low        | Quick nip attacks                 | 2    |
| Iron Fang Tiger (Tiger) | Beast / Strike      | walk     | Medium     | Fast melee pounce/slash           | 5    |
| Sunmane Lion (Lion)     | Beast / Vanguard    | walk     | High       | Front-line charge, roar stun-push | 6    |
| Gale Falcon             | Avian / Striker     | fly      | Low        | Fast dive strike                  | TBD  |
| Dawn Angel              | Celestial / Support | fly      | Medium     | Ally support, radiant pulse       | TBD  |
| Cinder Dragon           | Drake / Siege       | fly      | Very high  | Aerial flame breath / AoE         | TBD  |

## 3-Monster Lab Fusion Examples

- Tiger + Lion + Dog → **Apex Chimera** / Warlord Beast hybrid.
- Dragon + Falcon + Angel → **Seraphic Dragon** hybrid.

## Agent Execution Order

1. Run CC in `fc-cc` (`cc-work`) to set up folders, starter Vite + TypeScript + Phaser 3 config, `ARCHITECTURE.md`, `skills/cc/SKILL.md`, `docs/cc/01_...` and `02_...`, and the initial `src/core/types.ts`.
2. Merge `cc-work` into `main` and sync `fc-codex`, `fc-oc` and `fc-agy`.
3. Run Codex (`codex-work`), OC (`oc-work`) and AGY (`agy-work`) in their own worktrees, each pushing only to its own branch.
4. CC integrates completed branches into `main`.
