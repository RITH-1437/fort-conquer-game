---
name: monster-sprites
description: How AGY adds or updates custom monster PNGs, multi-frame sprite sheets, event-driven combat animations, and looping preview GIFs in public/assets/monsters/ and src/rendering/entities/.
---

# Custom Monster Sprites, Animations & Preview GIFs

Use this guide whenever adding or replacing character art in Fort Conquer Rebuild.

## Approval Rule (`AGENTS.md` §6)

Every new image asset in `public/assets/monsters/` requires explicit user approval, noted in the PR description. Any monster omitted from `MONSTER_SPRITES` automatically falls back to its Phase 1 geometric silhouette in `UnitView.ts`.

## Art Conventions

- **Directory:** `public/assets/monsters/<monsterId>.png` (served by Vite at `/assets/monsters/<monsterId>.png`).
- **Facing:** Draw characters facing **RIGHT** (player attack direction). `UnitView` flips `scaleX = -1` automatically for enemy units and bosses.
- **Transparency:** Use crisp 32-bit RGBA PNGs with zero background fringe and zero enclosed chroma pockets between limbs/wings; crop tightly with ~8px padding and scale to ~256px max dimension so repo size stays small.
- **Preview GIFs (optional):** Place looping preview GIFs in `public/assets/monsters/gifs/<monsterId>.gif` (`320×240`, 24 frames, 60ms/frame, GIF89a infinite loop) so they stay separate from runtime PNG textures.

## Registering Sprites (`src/rendering/entities/monsterSprites.ts`)

Add or edit the entry under `MONSTER_SPRITES`:

- **Single PNG (`kind: 'image'`):**
  - Specify `path`, `displayHeight`, and optional `offsetY` (nudge ground `walk` units so paws sit cleanly on the ground shadow; keep `fly` units centered at `-FLY_ELEVATION_PX`).
  - Automatically receives procedural animations in `UnitView.ts`: `walk` bounding stride or `fly` wing-beat hover, event-driven attack lunge + elemental slash arc, hit recoil + white flash, braced `blocked` stance, and knockback dissolve on death.
- **Frame-by-frame sprite sheet (`kind: 'spritesheet'`):**
  - Specify `path`, `frameWidth`, `frameHeight`, `displayHeight`, and `anims: { advancing, attacking, blocked }`.
  - `BattleScene.preload()` loads the sheet via `preloadMonsterSprites(this)` and `BattleScene.create()` registers all clips via `registerMonsterSpriteAnims(this)`.

## Automatic Downstream Consumers

Once registered and preloaded via `preloadMonsterSprites(scene)`, textures are keyed by `monsterTextureKey(monsterId)` and automatically appear in:
- `src/rendering/entities/UnitView.ts` (battlefield units & bosses)
- `src/ui/deck/DeckBar.ts` (battle deck card portraits)
- `src/rendering/vfx/FusionRevealVfx.ts` (forged hybrid reveal card)

## Verification

1. Visually inspect every new transparent PNG (and any GIF frames) to verify clean edges and zero background artifacts.
2. Run `npm run typecheck`, `npm run check:sim`, `npm run check:data`, `npm run check:profile`, and `npm run build`.
3. Commit and push strictly to `agy-work` via `skills/agy/push-own-branch/SKILL.md`.
