# Fort Conquer Game

A 5-lane strategy game about capturing and defending forts, built with TypeScript + Phaser 3 + Vite by four AI agents working in parallel git worktrees.

**Agents:** read [AGENTS.md](AGENTS.md) first. It holds the working rules for all four agents.

## Project Structure

- `docs/` — design notes and documentation
- `tasks/` — per-block agent execution prompts and the task index
- `skills/` — agent skill definitions

## Documentation

| Doc | Contents |
| --- | -------- |
| [intro.md](docs/intro.md) | Overview of the project, architecture and mechanics |
| [proposal.md](docs/proposal.md) | Game proposal, timeline and parallel agent schedule |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture, agent rules, module boundaries, contracts |
| [config.md](docs/config.md) | Starter `package.json`, `tsconfig.json`, `vite.config.ts` notes |
| [mvp.md](docs/mvp.md) | MVP scope and definition of done |
| [checklist.md](docs/checklist.md) | Kickoff summary and checklist |
| [combat.md](docs/combat.md) | Cooldowns, walk/fly targeting, shared Fort HP |
| [stage.md](docs/stage.md) | Stage 1 and milestone boss scaling |
| [lab.md](docs/lab.md) | Monster Lab anatomy fusion (Head / Body / Hand & Foot) |
| [rules.md](docs/rules.md) | Fusion matching and point generator economy |
| [draft.md](docs/draft.md) | Monster roster draft and agent order |
| [session.md](docs/session.md) | Latest session sync and next steps |
| [Blueprint (PDF)](docs/Fort_Conquer_Rebuild_Blueprint.pdf) | Full rebuild blueprint |

Agent prompts: [task index](tasks/task.md) · [Block 1](tasks/1_block.md) · [Block 2](tasks/2_block.md) · [Block 3](tasks/3_block.md) · [Block 4](tasks/4_block.md)

## Status

Core simulation (Task 01) and waves/boss stages (Task 02) are on `main`. Codex, OC and AGY are on their Block 1 tasks.

```sh
npm install
npm run dev         # http://localhost:5173
npm run typecheck
npm run check:sim   # headless simulation checks
```
