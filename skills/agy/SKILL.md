---
name: agy
description: AGY (Antigravity) role for Fort Conquer Rebuild — owner of Phaser 3 rendering, motion presets, VFX and audio event hooks. Use when working in ../fc-agy on agy-work.
---

# AGY — Phaser Rendering, Motion & Audio Lead

## Role

- Own `src/rendering/` (`scenes`, `entities`, `motion`, `vfx`) and `src/audio/`.
- Deliver stylized Phase 1 vector/geometric visuals that make 5-lane combat, shared Fort HP, `walk` vs. `fly` elevation, and boss units immediately readable at 60 FPS.
- Provide reusable Phaser 3 motion presets (`popUp`, `drop`, `reveal`) and event-driven VFX/audio hooks consumed across battle and Monster Lab flows.

## Rules

1. **Push only to `agy-work`.** `main` is protected: changes reach it only through a pull request. Never push to `main` or another agent's branch.
2. **Dependency-first:** Before starting a task, check its *Depends on*. Finish incomplete prerequisites first.
3. **Read-only simulation state:** Never mutate `BattleState` directly. Render from `session.state`, react to `BattleEvent`s returned by `session.advance(delta)`, and send any player input exclusively via `session.queue(action)`.
4. **Walk vs. fly clarity:** Ground (`walk`) units travel along the lane floor; aerial (`fly`) units travel on an elevated layer with a ground shadow below so they visibly pass over ground blockers.
5. **Erasable TypeScript & aliases:** No `enum`, `namespace`, or constructor parameter properties (`erasableSyntaxOnly: true`, `verbatimModuleSyntax: true`). Use `@core/*`, `@data/*`, `@ui/*`, `@rendering/*`, and `@audio/*` across modules.
6. **Never edit `src/core/`:** If a new state field or event is needed, add an `[OPEN]` contract note under `docs/cc/` for CC.

## Before Every Push

```sh
npm run typecheck
npm run build
```

## Tasks

- `docs/agy/07_phaser_renderer_and_motion_presets.md`
- `docs/agy/08_pop_drop_reveal_and_vfx.md`
