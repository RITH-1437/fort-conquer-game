# Fort Conquer Rebuild — Architecture & Multi-Agent Workflow Brief

## Stack & Mode

- **Tech stack:** TypeScript + Phaser 3 + Vite (Option A).
- **Current phase:** Briefing and planning only; agents run via prompts in isolated worktrees.

## Git & Worktree Rules

- **Default branch:** `main`
- **Agent branches:** `cc-work`, `codex-work`, `oc-work`, `agy-work`
- **Worktree isolation:** Each agent works in its own git worktree folder (`../fc-cc`, `../fc-codex`, `../fc-oc`, `../fc-agy`) and pushes only to its own branch.
- **Dependency-first rule:** If a task (`docs/<agent>/N_taskName.md`) depends on another incomplete task, finish the prerequisite first.
- **`[OPEN]` handoffs:** Owners handle their own folder first. Helper agents may pick up `[OPEN]` tasks from another folder, finish prerequisites first, and push only to the executing agent's own branch.
- **Task naming:** Global sequence numbering (`01_...`, `02_...`, …) inside each owning agent's `docs/<agent>/N_taskName.md` path.
- **Extras:** Deterministic seed/replay log, config/fusion balance validation, and standard popUp / drop / reveal motion presets.

## Game Mechanics & Economy

- **Battlefield:** 5 horizontal lanes; each lane runs 3 waves (normal = Easy, mid = Medium, final = Hard to Break).
- **Critical / Final Boss stages:** Stage 1 and every stage where `stage % 5 === 0` (5, 10, 15, …).
- **Point generator levels:** Level 1 = 2 points/sec, Level 2 = 3 points/sec, Level 3 = 5 points/sec.
- **Summon costs:** Scaled to durability, combat style and skill power (baseline: Dog = 2, Tiger = 5, Lion = 6).
- **Movement types:** `walk` and `fly` units.
- **Monster Store & Lab:** Store organized by monster type; the Monster Lab combines 3 monsters into a hybrid (e.g., Tiger + Lion + Dog, Dragon + Falcon + Angel).

## Folder Skeleton

```text
docs/{cc,codex,oc,agy}
skills/{cc,codex,oc,agy}
scripts
src/core/{battle,economy,waves,replay}
src/data/{monsters,fusion,store,stages}
src/ui/{hud,deck,store,lab,stages}
src/rendering/{scenes,entities,motion,vfx}
src/audio
```
