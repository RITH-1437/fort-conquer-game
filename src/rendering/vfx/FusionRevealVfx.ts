import Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { AnatomyPart, FusionRecipe, MonsterCatalog, MonsterDef } from '@core/types.ts';
import type { FusionPreview } from '@data/fusion/matcher.ts';
import { elementCss, elementHex } from '@rendering/constants.ts';
import { monsterTextureKey } from '@rendering/entities/monsterSprites.ts';
import { drop, popUp, reveal } from '@rendering/motion/index.ts';

export interface FusionRevealOptions {
  readonly audio?: AudioManager;
  /** Automatically dismiss after the reveal settles (ms). Set 0 to stay until clicked. */
  readonly autoDismissMs?: number;
  readonly onComplete?: () => void;
}

export interface FusionRevealHandle {
  readonly dismiss: (immediate?: boolean) => void;
}

const PART_META: Readonly<Record<AnatomyPart, { readonly title: string; readonly color: string }>> = {
  head: { title: 'HEAD', color: '#fde047' },
  body: { title: 'BODY', color: '#38bdf8' },
  limbs: { title: 'LIMBS', color: '#34d399' },
};

const ORBIT_ANGLES: readonly [number, number, number] = [
  -Math.PI / 2,
  (Math.PI * 5) / 6,
  Math.PI / 6,
];

const ANATOMY_PARTS: readonly AnatomyPart[] = ['head', 'body', 'limbs'];

const contributedPartsOf = (recipe: FusionRecipe, ingredientId: string): AnatomyPart[] =>
  ANATOMY_PARTS.filter((part) => recipe.anatomy[part] === ingredientId);

const drawHybridCrest = (g: Phaser.GameObjects.Graphics, def: MonsterDef, accent: number): void => {
  g.clear();
  g.lineStyle(3, accent, 0.95);
  g.fillStyle(0x16243a, 0.95);

  if (def.movement === 'fly') {
    // Swept aerial wings behind hexagonal hybrid core.
    g.fillStyle(0x1d4ed8, 0.85);
    g.fillTriangle(-54, -20, -10, -8, -42, 16);
    g.fillTriangle(54, -20, 10, -8, 42, 16);
  } else {
    // Heavy vanguard shoulder plates for ground hybrids.
    g.fillStyle(0x0f766e, 0.85);
    g.fillRoundedRect(-44, -10, 88, 28, 8);
  }

  g.fillStyle(0x1e293b, 1);
  g.fillPoints(
    [
      new Phaser.Geom.Point(0, -34),
      new Phaser.Geom.Point(30, -16),
      new Phaser.Geom.Point(30, 16),
      new Phaser.Geom.Point(0, 34),
      new Phaser.Geom.Point(-30, 16),
      new Phaser.Geom.Point(-30, -16),
    ],
    true,
  );
  g.strokePath();

  // Inner elemental prism core.
  g.fillStyle(accent, 0.92);
  g.fillPoints(
    [
      new Phaser.Geom.Point(0, -16),
      new Phaser.Geom.Point(14, 0),
      new Phaser.Geom.Point(0, 16),
      new Phaser.Geom.Point(-14, 0),
    ],
    true,
  );
};

/**
 * Reusable 3-Monster Lab Fusion Reveal animation (Task 08).
 *
 * Works with any valid `FusionRecipe` + `MonsterCatalog`:
 * 1. Displays the 3 consumed ingredients labeled by Head / Body / Limbs.
 * 2. Converges all 3 anatomy nodes into a central fusion core (`fusionStart` cue).
 * 3. Triggers a dramatic `reveal` of the resulting hybrid with movement, cost
 *    and trait breakdown (`fusionReveal` cue).
 */
export const playFusionReveal = (
  scene: Phaser.Scene,
  recipe: FusionRecipe,
  catalog: MonsterCatalog,
  options: FusionRevealOptions = {},
): FusionRevealHandle => {
  const { width, height } = scene.scale;
  const cx = width / 2;
  const cy = height / 2;
  const autoDismissMs = options.autoDismissMs ?? 3600;

  const resultDef = catalog[recipe.result];
  const accentHex = resultDef ? elementHex(resultDef.element) : 0xfacc15;
  const accentCss = resultDef ? elementCss(resultDef.element) : '#facc15';

  const root = scene.add.container(0, 0).setDepth(400);
  let dismissed = false;
  let dismissTimer: Phaser.Time.TimerEvent | null = null;

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    dismissTimer?.remove(false);
    dismissTimer = null;
    if (immediate) {
      if (root.active) root.destroy(true);
      options.onComplete?.();
      return;
    }
    scene.tweens.add({
      targets: root,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (root.active) root.destroy(true);
        options.onComplete?.();
      },
    });
  };

  // Interactive dimmed modal backdrop.
  const backdrop = scene.add
    .rectangle(cx, cy, width, height, 0x05080f, 0.78)
    .setInteractive({ useHandCursor: true });
  backdrop.on('pointerdown', () => dismiss(false));
  root.add(backdrop);

  // Geometric alchemy circle behind the convergence.
  const sigil = scene.add.graphics().setPosition(cx, cy);
  sigil.lineStyle(2, accentHex, 0.45);
  sigil.strokeCircle(0, 0, 128);
  sigil.lineStyle(1.5, 0x38bdf8, 0.35);
  sigil.strokeCircle(0, 0, 82);
  root.add(sigil);

  const header = scene.add
    .text(cx, cy - 220, 'MONSTER LAB — 3-PART ANATOMY FUSION', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#e2e8f0',
      letterSpacing: 1.5,
    })
    .setOrigin(0.5);
  root.add(header);
  popUp(scene, header, { durationMs: 220, liftY: 8 });

  // 1. Create and popUp all 3 consumed ingredients, tagging each with its contributed anatomy part(s).
  const orbitRadius = 152;
  const nodes: Phaser.GameObjects.Container[] = [];

  recipe.ingredients.forEach((ingId, idx) => {
    const ingDef = catalog[ingId];
    const parts = contributedPartsOf(recipe, ingId);
    const primaryPart = parts[0];
    const color = primaryPart ? PART_META[primaryPart].color : '#c084fc';
    const roleText =
      parts.length > 0
        ? parts.map((p) => PART_META[p].title).join(' + ')
        : 'CATALYST';
    const angleRad = ORBIT_ANGLES[idx] ?? -Math.PI / 2;
    const nx = cx + Math.cos(angleRad) * orbitRadius;
    const ny = cy + Math.sin(angleRad) * orbitRadius;

    const node = scene.add.container(nx, ny);
    const cardBg = scene.add
      .rectangle(0, 0, 174, 66, 0x0f172a, 0.96)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(color).color, 0.95);
    const roleLabel = scene.add
      .text(0, -18, `${roleText} • CONSUMED`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color,
      })
      .setOrigin(0.5);
    const nameLabel = scene.add
      .text(0, 4, ingDef?.name ?? ingId, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);
    const traitLabel = scene.add
      .text(0, 21, ingDef ? `${ingDef.movement.toUpperCase()} • ${ingDef.element}` : '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    node.add([cardBg, roleLabel, nameLabel, traitLabel]);
    root.add(node);
    nodes.push(node);

    popUp(scene, node, { durationMs: 240, delayMs: idx * 90, liftY: 12 });
  });

  // 2. Converge the 3 ingredient nodes into the center fusion core.
  scene.time.delayedCall(620, () => {
    if (dismissed || !root.active) return;
    options.audio?.play('fusionStart', {
      element: resultDef?.element,
      movement: resultDef?.movement,
    });

    scene.tweens.add({
      targets: sigil,
      angle: 120,
      scale: 0.45,
      duration: 460,
      ease: 'Cubic.easeIn',
    });

    nodes.forEach((node) => {
      scene.tweens.add({
        targets: node,
        x: cx,
        y: cy,
        scaleX: 0.25,
        scaleY: 0.25,
        alpha: 0,
        duration: 450,
        ease: 'Cubic.easeIn',
        onComplete: () => node.destroy(),
      });
    });
  });

  // 3. Flash + concentric shockwaves + hybrid `reveal`.
  scene.time.delayedCall(1080, () => {
    if (dismissed || !root.active) return;
    options.audio?.play('fusionReveal', {
      element: resultDef?.element,
      movement: resultDef?.movement,
    });

    const flash = scene.add.circle(cx, cy, 24, 0xffffff, 0.9);
    root.add(flash);
    scene.tweens.add({
      targets: flash,
      scale: 6.2,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => flash.destroy(),
    });

    for (let i = 0; i < 3; i++) {
      const ring = scene.add
        .circle(cx, cy, 28, accentHex, 0)
        .setStrokeStyle(3 - i * 0.6, i === 1 ? 0xffffff : accentHex, 0.95);
      root.add(ring);
      scene.tweens.add({
        targets: ring,
        scale: 4.5 + i * 1.1,
        alpha: 0,
        delay: i * 85,
        duration: 560,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    const resultPanel = scene.add.container(cx, cy);
    const frame = scene.add
      .rectangle(0, 0, 440, 260, 0x0b1220, 0.96)
      .setStrokeStyle(2.5, accentHex, 1);

    const texKey = monsterTextureKey(recipe.result);
    let artObj: Phaser.GameObjects.GameObject;
    if (scene.textures.exists(texKey)) {
      const img = scene.add.image(0, -48, texKey);
      const scale = Math.min(110 / Math.max(1, img.width), 78 / Math.max(1, img.height));
      img.setScale(scale);
      artObj = img;
    } else {
      const crest = scene.add.graphics().setPosition(0, -48);
      if (resultDef) {
        drawHybridCrest(crest, resultDef, accentHex);
      }
      artObj = crest;
    }

    const badge = scene.add
      .text(0, -108, 'HYBRID FORGED', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: accentCss,
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    const hybridName = scene.add
      .text(0, 14, (resultDef?.name ?? recipe.result).toUpperCase(), {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const statsLine = resultDef
      ? `${resultDef.type} • ${resultDef.role} • ${resultDef.movement.toUpperCase()} • Cost ${resultDef.cost} • HP ${resultDef.durability}`
      : 'Hybrid Unlocked';
    const statsText = scene.add
      .text(0, 44, statsLine, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    const headName = catalog[recipe.anatomy.head]?.name ?? recipe.anatomy.head;
    const bodyName = catalog[recipe.anatomy.body]?.name ?? recipe.anatomy.body;
    const limbsName = catalog[recipe.anatomy.limbs]?.name ?? recipe.anatomy.limbs;

    const anatomyText = scene.add
      .text(0, 74, `Head: ${headName}  •  Body: ${bodyName}  •  Limbs: ${limbsName}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    const dismissHint = scene.add
      .text(0, 108, 'Ingredients consumed • Click anywhere to continue', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        color: '#64748b',
      })
      .setOrigin(0.5);

    resultPanel.add([frame, artObj, badge, hybridName, statsText, anatomyText, dismissHint]);
    root.add(resultPanel);

    if (resultDef?.movement === 'walk') {
      drop(scene, resultPanel, {
        dropHeight: 68,
        toScale: 1,
        durationMs: 360,
        squash: true,
      });
    } else {
      reveal(scene, resultPanel, {
        fromScale: 0.48,
        toScale: 1,
        durationMs: 420,
        slideY: -22,
      });
    }

    if (autoDismissMs > 0) {
      dismissTimer = scene.time.delayedCall(autoDismissMs, dismiss);
    }
  });

  return { dismiss };
};

/**
 * Convenience adapter for OC's Monster Lab (Task 06): triggers the 3-monster
 * fusion reveal directly from a `FusionPreview` returned by `previewFusion()`.
 * Returns `null` without playing VFX when the preview has no valid recipe or
 * fewer than 3 consumed ingredients.
 */
export const playFusionRevealFromPreview = (
  scene: Phaser.Scene,
  preview: FusionPreview,
  catalog: MonsterCatalog,
  options: FusionRevealOptions = {},
): FusionRevealHandle | null => {
  if (!preview.recipe || preview.consumed.length !== 3) return null;
  return playFusionReveal(scene, preview.recipe, catalog, options);
};
