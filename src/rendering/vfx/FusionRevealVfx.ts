import Phaser from 'phaser';
import type { AudioManager } from '@audio/AudioManager.ts';
import type { AnatomyPart, FusionRecipe, MonsterCatalog, MonsterDef } from '@core/types.ts';
import type { FusionPreview } from '@data/fusion/matcher.ts';
import {
  addTierCardBorder,
  categorizeMonsterStrength,
  elementCss,
  elementHex,
} from '@rendering/constants.ts';
import { monsterTextureKey } from '@rendering/entities/monsterSprites.ts';
import { popUp, reveal } from '@rendering/motion/index.ts';

export interface FusionRevealOptions {
  readonly audio?: AudioManager;
  /** Optional explicit strength/upgrade level (1..3) for the forged hybrid's Blue/Purple/Red border. */
  readonly tierLevel?: number;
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
  limbs: { title: 'HAND & FOOT', color: '#34d399' },
};

const SLOT_OFFSETS: readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
] = [
  [-214, -122],
  [0, -142],
  [214, -122],
];

const ANATOMY_PARTS: readonly AnatomyPart[] = ['head', 'body', 'limbs'];

/**
 * Assign each anatomy part (Head / Body / Limbs) to a specific ingredient slot
 * index (0, 1, 2), preferring positional matches (slot 0 = head, 1 = body,
 * 2 = limbs) so order-sensitive and repeated-ingredient recipes display cleanly.
 */
export const assignPartsBySlot = (
  recipe: FusionRecipe,
): [AnatomyPart[], AnatomyPart[], AnatomyPart[]] => {
  const slots: [AnatomyPart[], AnatomyPart[], AnatomyPart[]] = [[], [], []];
  const remaining: AnatomyPart[] = [];

  // Pass 1: exact positional slot matches (Slot 1 = Head, Slot 2 = Body, Slot 3 = Limbs).
  ANATOMY_PARTS.forEach((part, idx) => {
    if (recipe.ingredients[idx] === recipe.anatomy[part]) {
      slots[idx]?.push(part);
    } else {
      remaining.push(part);
    }
  });

  // Pass 2: assign remaining parts to an unoccupied matching slot first, then any matching slot.
  for (const part of remaining) {
    const targetId = recipe.anatomy[part];
    const freeIdx = recipe.ingredients.findIndex(
      (id, idx) => id === targetId && (slots[idx]?.length ?? 0) === 0,
    );
    const matchIdx =
      freeIdx >= 0 ? freeIdx : recipe.ingredients.findIndex((id) => id === targetId);
    if (matchIdx >= 0) {
      slots[matchIdx]?.push(part);
    }
  }

  return slots;
};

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
  let convergeTimer: Phaser.Time.TimerEvent | null = null;
  let revealTimer: Phaser.Time.TimerEvent | null = null;
  let dismissTimer: Phaser.Time.TimerEvent | null = null;

  const onShutdown = (): void => dismiss(true);

  const dismiss = (immediate = false): void => {
    if (dismissed) return;
    dismissed = true;
    scene.events.off('shutdown', onShutdown);
    convergeTimer?.remove(false);
    convergeTimer = null;
    revealTimer?.remove(false);
    revealTimer = null;
    dismissTimer?.remove(false);
    dismissTimer = null;
    if (immediate) {
      scene.tweens.killTweensOf(root);
      if (root.active) {
        for (const child of root.list) {
          scene.tweens.killTweensOf(child);
        }
        root.destroy(true);
      }
      options.onComplete?.();
      return;
    }
    scene.tweens.add({
      targets: root,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (root.active) {
          for (const child of root.list) {
            scene.tweens.killTweensOf(child);
          }
          root.destroy(true);
        }
        options.onComplete?.();
      },
    });
  };

  scene.events.once('shutdown', onShutdown);

  // Interactive dimmed modal backdrop.
  const backdrop = scene.add
    .rectangle(cx, cy, width, height, 0x05080f, 0.78)
    .setInteractive({ useHandCursor: true });
  backdrop.on('pointerdown', () => dismiss(false));
  root.add(backdrop);

  // Geometric alchemy circle + core charge glow behind the convergence.
  const sigil = scene.add.graphics().setPosition(cx, cy);
  sigil.lineStyle(2.5, accentHex, 0.55);
  sigil.strokeCircle(0, 0, 128);
  sigil.lineStyle(1.5, 0x38bdf8, 0.4);
  sigil.strokeCircle(0, 0, 82);
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    sigil.lineStyle(1.5, 0xfde047, 0.35);
    sigil.lineBetween(Math.cos(a) * 62, Math.sin(a) * 62, Math.cos(a) * 128, Math.sin(a) * 128);
  }
  const coreGlow = scene.add.circle(cx, cy, 26, accentHex, 0.16).setStrokeStyle(2, 0xfef08a, 0.6);
  const tethers = scene.add.graphics();
  root.add([sigil, coreGlow, tethers]);

  const header = scene.add
    .text(cx, cy - 220, 'MONSTER LAB — HEAD + BODY + HAND & FOOT FUSION', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#e2e8f0',
      letterSpacing: 1.5,
    })
    .setOrigin(0.5);
  root.add(header);
  popUp(scene, header, { durationMs: 220, liftY: 8 });

  // 1. Create and popUp all 3 consumed ingredients in slot order (#1 -> #2 -> #3).
  const slotParts = assignPartsBySlot(recipe);
  const nodes: Phaser.GameObjects.Container[] = [];
  const nodeColors: number[] = [];
  const orderArrows: Phaser.GameObjects.Text[] = [];

  recipe.ingredients.forEach((ingId, idx) => {
    const ingDef = catalog[ingId];
    const parts = slotParts[idx] ?? [];
    const primaryPart = parts[0];
    const color = primaryPart ? PART_META[primaryPart].color : '#c084fc';
    const colorHex = Phaser.Display.Color.HexStringToColor(color).color;
    const roleText =
      parts.length > 0
        ? parts.map((p) => PART_META[p].title).join(' + ')
        : 'CATALYST';
    const [dx, dy] = SLOT_OFFSETS[idx] ?? [0, -130];
    const nx = cx + dx;
    const ny = cy + dy;

    tethers.lineStyle(2.5, colorHex, 0.45);
    tethers.lineBetween(nx, ny + 34, cx, cy);

    const node = scene.add.container(nx, ny);
    const cardBg = scene.add
      .rectangle(0, 0, 186, 74, 0x0f172a, 0.96)
      .setStrokeStyle(2, colorHex, 0.95);

    const ingTex = monsterTextureKey(ingId);
    const hasThumb = scene.textures.exists(ingTex);
    const textX = hasThumb ? 22 : 0;

    const roleLabel = scene.add
      .text(textX, -21, `#${idx + 1} ${roleText}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color,
      })
      .setOrigin(0.5);
    const nameLabel = scene.add
      .text(textX, 2, ingDef?.name ?? ingId, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);
    const traitLabel = scene.add
      .text(textX, 21, ingDef ? `${ingDef.movement.toUpperCase()} • ${ingDef.element}` : '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    node.add([cardBg, roleLabel, nameLabel, traitLabel]);

    if (hasThumb) {
      const thumb = scene.add.image(-64, 0, ingTex);
      const scale = Math.min(44 / Math.max(1, thumb.width), 48 / Math.max(1, thumb.height));
      thumb.setScale(scale);
      node.add(thumb);
    }

    root.add(node);
    nodes.push(node);
    nodeColors.push(colorHex);

    popUp(scene, node, { durationMs: 240, delayMs: idx * 90, liftY: 12 });

    if (idx < 2) {
      const [nextDx, nextDy] = SLOT_OFFSETS[idx + 1] ?? [0, -130];
      const arrow = scene.add
        .text(cx + (dx + nextDx) / 2, cy + (dy + nextDy) / 2, '+', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#64748b',
        })
        .setOrigin(0.5);
      root.add(arrow);
      orderArrows.push(arrow);
    }
  });

  // 2. Converge the 3 ingredient nodes into the center fusion core.
  convergeTimer = scene.time.delayedCall(620, () => {
    if (dismissed || !root.active) return;
    options.audio?.play('fusionStart', {
      element: resultDef?.element,
      movement: resultDef?.movement,
    });

    for (const arrow of orderArrows) {
      scene.tweens.add({
        targets: arrow,
        alpha: 0,
        duration: 180,
        onComplete: () => {
          if (arrow.active) arrow.destroy();
        },
      });
    }

    scene.tweens.add({
      targets: tethers,
      alpha: 0,
      duration: 380,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (tethers.active) tethers.destroy();
      },
    });

    scene.tweens.add({
      targets: sigil,
      angle: 160,
      scale: 0.38,
      duration: 460,
      ease: 'Cubic.easeIn',
    });

    scene.tweens.add({
      targets: coreGlow,
      scale: 2.2,
      alpha: 0.85,
      duration: 450,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        if (coreGlow.active) coreGlow.destroy();
      },
    });

    nodes.forEach((node, idx) => {
      const orb = scene.add
        .circle(node.x, node.y, 8, nodeColors[idx] ?? accentHex, 0.92)
        .setStrokeStyle(2, 0xffffff, 0.9);
      root.add(orb);
      scene.tweens.add({
        targets: orb,
        x: cx,
        y: cy,
        scale: 0.4,
        alpha: 0,
        duration: 450,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (orb.active) orb.destroy();
        },
      });

      scene.tweens.add({
        targets: node,
        x: cx,
        y: cy,
        scaleX: 0.2,
        scaleY: 0.2,
        alpha: 0,
        duration: 450,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (node.active) node.destroy();
        },
      });
    });
  });

  // 3. Flash + concentric shockwaves + hybrid `reveal`.
  revealTimer = scene.time.delayedCall(1080, () => {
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
    const frame = scene.add.rectangle(0, 0, 448, 268, 0x0b1220, 0.96);
    const strength = resultDef
      ? categorizeMonsterStrength(resultDef, options.tierLevel)
      : null;
    const tierFrame = strength
      ? addTierCardBorder(scene, 0, 0, 448, 268, strength.tier)
      : null;
    if (!tierFrame) {
      frame.setStrokeStyle(2.5, accentHex, 1);
    }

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

    const badgeLabel = strength
      ? `HYBRID FORGED • ${strength.style.label} (${strength.categoryName.toUpperCase()})`
      : 'HYBRID FORGED';
    const badge = scene.add
      .text(0, -108, badgeLabel, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: strength ? strength.style.css : accentCss,
        letterSpacing: 1.8,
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

    const orderLine = recipe.ingredients
      .map((id, idx) => `#${idx + 1} ${catalog[id]?.name ?? id}`)
      .join(' + ');
    const headName = catalog[recipe.anatomy.head]?.name ?? recipe.anatomy.head;
    const bodyName = catalog[recipe.anatomy.body]?.name ?? recipe.anatomy.body;
    const limbsName = catalog[recipe.anatomy.limbs]?.name ?? recipe.anatomy.limbs;

    const anatomyText = scene.add
      .text(
        0,
        74,
        `${orderLine}\nHead: ${headName}  •  Body: ${bodyName}  •  Hand & Foot: ${limbsName}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          color: '#94a3b8',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const dismissHint = scene.add
      .text(0, 108, 'Ingredients consumed • Click anywhere to continue', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        color: '#64748b',
      })
      .setOrigin(0.5);

    const panelItems: Phaser.GameObjects.GameObject[] = [];
    if (tierFrame) panelItems.push(tierFrame.outerGlow);
    panelItems.push(frame, artObj, badge, hybridName, statsText, anatomyText, dismissHint);
    if (tierFrame) panelItems.push(tierFrame.border);
    resultPanel.add(panelItems);
    root.add(resultPanel);

    reveal(scene, resultPanel, {
      fromScale: 0.42,
      toScale: 1,
      durationMs: 400,
      slideY: resultDef?.movement === 'walk' ? -24 : 18,
      ease: 'Back.easeOut',
    });

    popUp(scene, badge, {
      durationMs: 260,
      delayMs: 140,
      fromScale: 0.6,
      liftY: 6,
    });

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
