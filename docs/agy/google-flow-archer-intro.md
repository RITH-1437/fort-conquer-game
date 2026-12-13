# Archer Hero Intro Video (Google Flow)

Fort Conquer includes a short, skippable **Archer Hero Intro** (`src/rendering/vfx/HeroIntroOverlay.ts`) that plays automatically on first visit and can be replayed anytime from **Store → Heroes → ▶ INTRO**.

## Using a Google Flow Video

1. Open [Google Flow](https://labs.google/fx/tools/flow) and generate a short **5–8 second** 16:9 clip using the prompt below.
2. Download the exported MP4 and save it to:
   ```text
   public/assets/videos/archer-intro.mp4
   ```
3. The game automatically detects `/assets/videos/archer-intro.mp4` and plays it full-screen with a **SKIP INTRO (ESC)** button (falling back to the built-in animated Phaser Archer intro when the file is absent).

## Ready-to-Paste Google Flow Prompt

> Dramatic 2D dark-fantasy anime game cinematic, 6 seconds, 16:9 widescreen. Camera sweeps up a medieval fortress battlement at dusk to reveal a heroic hooded archer guardian drawing a glowing cyan-and-gold recurve warbow. Energy sparks spiral around the arrowhead as the archer releases a blazing golden arrow straight toward the camera with a crisp shockwave flash. Stylized painterly game art, bold ink lighting, deep navy and gold color palette, no text or watermarks.
