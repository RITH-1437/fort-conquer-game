import type { Side } from '@core/types.ts';

/**
 * Procedural 2.5D illustrated Town Hall / Citadel artwork (10 player levels +
 * 10 enemy levels) rendered onto crisp 2× Phaser CanvasTextures at runtime.
 *
 * Benefits:
 * - Zero 404 network failures on Vercel or offline builds (0 ms instant load).
 * - Distinct architectural evolution from Lv 1 Timber Outpost to Lv 10 Grand Citadel.
 * - Clear faction silhouettes: warm oak/sapphire/gold (Player) vs basalt/crimson/obsidian (Enemy).
 */

export const FORT_CANVAS_W = 240;
export const FORT_CANVAS_H = 260;

interface FortPalette {
  readonly baseTop: string;
  readonly baseRim: string;
  readonly wallLeft: string;
  readonly wallRight: string;
  readonly wallStroke: string;
  readonly roofMain: string;
  readonly roofShade: string;
  readonly roofTrim: string;
  readonly accent: string;
  readonly glow: string;
  readonly door: string;
  readonly banner: string;
  readonly stoneBlock: string;
}

const playerPalette = (level: number): FortPalette => {
  if (level <= 2) {
    // Lv 1–2: Timber & Golden Thatch / Terracotta Outpost
    return {
      baseTop: '#6b8e3d',
      baseRim: '#4a5d29',
      wallLeft: '#9a6b3e',
      wallRight: '#784e2a',
      wallStroke: '#3b2412',
      roofMain: level === 1 ? '#facc15' : '#ea580c',
      roofShade: level === 1 ? '#ca8a04' : '#9a3412',
      roofTrim: level === 1 ? '#fef08a' : '#fed7aa',
      accent: '#38bdf8',
      glow: '#7dd3fc',
      door: '#14532d',
      banner: '#0284c7',
      stoneBlock: '#a8a29e',
    };
  }
  if (level <= 5) {
    // Lv 3–5: Stone Keep & Royal Sapphire Slate
    return {
      baseTop: '#64748b',
      baseRim: '#334155',
      wallLeft: '#cbd5e1',
      wallRight: '#94a3b8',
      wallStroke: '#1e293b',
      roofMain: level === 3 ? '#2563eb' : level === 4 ? '#1d4ed8' : '#1e40af',
      roofShade: '#172554',
      roofTrim: '#f59e0b',
      accent: '#38bdf8',
      glow: '#bae6fd',
      door: '#1e293b',
      banner: '#2563eb',
      stoneBlock: '#e2e8f0',
    };
  }
  if (level <= 8) {
    // Lv 6–8: Arcane Bastion & Runic Sapphire/Violet
    return {
      baseTop: '#475569',
      baseRim: '#1e293b',
      wallLeft: '#a5b4fc',
      wallRight: '#6366f1',
      wallStroke: '#1e1b4b',
      roofMain: level === 6 ? '#6d28d9' : level === 7 ? '#5b21b6' : '#4c1d95',
      roofShade: '#2e1065',
      roofTrim: '#fbbf24',
      accent: '#38bdf8',
      glow: '#67e8f9',
      door: '#0f172a',
      banner: '#7c3aed',
      stoneBlock: '#c7d2fe',
    };
  }
  // Lv 9–10: Imperial & Celestial Grand Citadel (Ivory + Royal Gold + Radiant Cyan)
  return {
    baseTop: '#475569',
    baseRim: '#1e293b',
    wallLeft: '#f8fafc',
    wallRight: '#cbd5e1',
    wallStroke: '#1e293b',
    roofMain: level === 9 ? '#be123c' : '#0284c7',
    roofShade: level === 9 ? '#881337' : '#0c4a6e',
    roofTrim: '#facc15',
    accent: '#fde047',
    glow: '#38bdf8',
    door: '#0f172a',
    banner: '#f59e0b',
    stoneBlock: '#fef9c3',
  };
};

const enemyPalette = (level: number): FortPalette => {
  if (level <= 2) {
    // Lv 1–2: Raider Iron & Dark Timber Stronghold
    return {
      baseTop: '#57534e',
      baseRim: '#292524',
      wallLeft: '#57534e',
      wallRight: '#44403c',
      wallStroke: '#1c1917',
      roofMain: '#b91c1c',
      roofShade: '#7f1d1d',
      roofTrim: '#fb923c',
      accent: '#f97316',
      glow: '#fbbf24',
      door: '#1c1917',
      banner: '#dc2626',
      stoneBlock: '#78716c',
    };
  }
  if (level <= 5) {
    // Lv 3–5: Bloodstone Siege Keep
    return {
      baseTop: '#44403c',
      baseRim: '#1c1917',
      wallLeft: '#4b5563',
      wallRight: '#374151',
      wallStroke: '#111827',
      roofMain: '#9f1239',
      roofShade: '#4c0519',
      roofTrim: '#f59e0b',
      accent: '#fb7185',
      glow: '#fda4af',
      door: '#090d14',
      banner: '#e11d48',
      stoneBlock: '#6b7280',
    };
  }
  if (level <= 8) {
    // Lv 6–8: Obsidian Hellforge Citadel
    return {
      baseTop: '#27272a',
      baseRim: '#09090b',
      wallLeft: '#3f3f46',
      wallRight: '#27272a',
      wallStroke: '#09090b',
      roofMain: '#881337',
      roofShade: '#4c0519',
      roofTrim: '#f97316',
      accent: '#f43f5e',
      glow: '#fb923c',
      door: '#09090b',
      banner: '#be123c',
      stoneBlock: '#52525b',
    };
  }
  // Lv 9–10: Abyssal Overlord Obsidian & Molten Gold Citadel
  return {
    baseTop: '#18181b',
    baseRim: '#09090b',
    wallLeft: '#27272a',
    wallRight: '#18181b',
    wallStroke: '#09090b',
    roofMain: '#991b1b',
    roofShade: '#450a0a',
    roofTrim: '#facc15',
    accent: '#fb923c',
    glow: '#fde047',
    door: '#09090b',
    banner: '#f97316',
    stoneBlock: '#3f3f46',
  };
};

const fillPoly = (ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], fill: string | CanvasGradient, stroke?: string, lineWidth = 2): void => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
};

const roundRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void => {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
};

const drawSideTurret = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  roofH: number,
  p: FortPalette,
  spiked: boolean,
): void => {
  const half = w / 2;
  // Left & right cylindrical shaded halves
  const grad = ctx.createLinearGradient(cx - half, baseY, cx + half, baseY);
  grad.addColorStop(0, p.wallLeft);
  grad.addColorStop(0.55, p.wallRight);
  grad.addColorStop(1, p.wallStroke);
  ctx.fillStyle = grad;
  ctx.strokeStyle = p.wallStroke;
  ctx.lineWidth = 2;
  roundRectPath(ctx, cx - half, baseY - h, w, h, 4);
  ctx.fill();
  ctx.stroke();

  // Battlement collar
  ctx.fillStyle = p.roofTrim;
  ctx.fillRect(cx - half - 2, baseY - h - 3, w + 4, 5);
  ctx.strokeRect(cx - half - 2, baseY - h - 3, w + 4, 5);

  // Slit window with warm glow
  ctx.fillStyle = p.glow;
  ctx.fillRect(cx - 3, baseY - h * 0.62, 6, 11);
  ctx.strokeStyle = p.wallStroke;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cx - 3, baseY - h * 0.62, 6, 11);

  // Conical turret roof
  const rGrad = ctx.createLinearGradient(cx - half, baseY - h, cx + half, baseY - h);
  rGrad.addColorStop(0, p.roofMain);
  rGrad.addColorStop(1, p.roofShade);
  fillPoly(
    ctx,
    [
      [cx - half - 5, baseY - h - 2],
      [cx, baseY - h - roofH],
      [cx + half + 5, baseY - h - 2],
    ],
    rGrad,
    p.wallStroke,
    2,
  );

  // Finial spike or gold orb
  if (spiked) {
    ctx.strokeStyle = p.roofTrim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - h - roofH);
    ctx.lineTo(cx, baseY - h - roofH - 10);
    ctx.stroke();
  } else {
    ctx.fillStyle = p.roofTrim;
    ctx.beginPath();
    ctx.arc(cx, baseY - h - roofH - 3, 4, 0, Math.PI * 2);
    ctx.fill();
  }
};

/**
 * Draws a rich 2.5D illustrated Town Hall (Player) or Dark Citadel (Enemy)
 * for levels 1..10 onto a `240 × 260` 2D canvas context.
 */
export const drawFortIllustration = (
  ctx: CanvasRenderingContext2D,
  side: Side,
  level: number,
): void => {
  const lv = Math.max(1, Math.min(10, Math.round(level)));
  const isPlayer = side === 'player';
  const p = isPlayer ? playerPalette(lv) : enemyPalette(lv);
  const cx = FORT_CANVAS_W / 2;
  const baseY = 204;

  ctx.clearRect(0, 0, FORT_CANVAS_W, FORT_CANVAS_H);

  // 1. Ambient aura glow behind high-level keeps (Lv 6+)
  if (lv >= 6) {
    const aura = ctx.createRadialGradient(cx, baseY - 68, 14, cx, baseY - 68, 92 + lv * 2);
    aura.addColorStop(0, isPlayer ? 'rgba(56, 189, 248, 0.38)' : 'rgba(249, 115, 22, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, FORT_CANVAS_W, FORT_CANVAS_H);
  }

  // 2. Soft ground drop shadow
  ctx.fillStyle = 'rgba(2, 6, 14, 0.58)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 14, 92, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Isometric courtyard foundation diamond (stone / grass / lava rim)
  const platW = 92 + Math.min(10, lv);
  const platH = 34;
  // Energy moat glow on Lv 7+
  if (lv >= 7) {
    ctx.save();
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 16;
    fillPoly(
      ctx,
      [
        [cx, baseY - platH + 4],
        [cx + platW + 4, baseY + 4],
        [cx, baseY + platH + 8],
        [cx - platW - 4, baseY + 4],
      ],
      p.glow,
    );
    ctx.restore();
  }
  // 3D plinth thickness
  fillPoly(
    ctx,
    [
      [cx - platW, baseY],
      [cx, baseY + platH],
      [cx, baseY + platH + 10],
      [cx - platW, baseY + 10],
    ],
    p.baseRim,
    p.wallStroke,
    1.8,
  );
  fillPoly(
    ctx,
    [
      [cx, baseY + platH],
      [cx + platW, baseY],
      [cx + platW, baseY + 10],
      [cx, baseY + platH + 10],
    ],
    p.wallStroke,
    p.wallStroke,
    1.8,
  );
  // Top terrace
  fillPoly(
    ctx,
    [
      [cx, baseY - platH],
      [cx + platW, baseY],
      [cx, baseY + platH],
      [cx - platW, baseY],
    ],
    p.baseTop,
    p.wallStroke,
    2,
  );

  // Paving stone lines on terrace
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - platW * 0.5, baseY - platH * 0.5);
  ctx.lineTo(cx + platW * 0.5, baseY + platH * 0.5);
  ctx.moveTo(cx + platW * 0.5, baseY - platH * 0.5);
  ctx.lineTo(cx - platW * 0.5, baseY + platH * 0.5);
  ctx.stroke();

  // 4. Rear flanking towers (Lv 6+)
  if (lv >= 6) {
    drawSideTurret(ctx, cx - 54, baseY - 12, 24, 62 + lv * 3, 28, p, !isPlayer);
    drawSideTurret(ctx, cx + 54, baseY - 12, 24, 62 + lv * 3, 28, p, !isPlayer);
  }

  // 5. Main Keep 3D isometric walls
  const bodyW = 62 + Math.min(10, lv);
  const bodyH = 56 + lv * 4.5;
  const frontY = baseY + 16;
  const sideY = baseY - 6;

  // Left wall (lit face)
  const leftGrad = ctx.createLinearGradient(cx - bodyW, sideY - bodyH, cx, frontY);
  leftGrad.addColorStop(0, p.wallLeft);
  leftGrad.addColorStop(1, p.wallRight);
  fillPoly(
    ctx,
    [
      [cx - bodyW, sideY - bodyH],
      [cx, frontY - bodyH],
      [cx, frontY],
      [cx - bodyW, sideY],
    ],
    leftGrad,
    p.wallStroke,
    2.2,
  );

  // Right wall (shaded face)
  const rightGrad = ctx.createLinearGradient(cx, frontY - bodyH, cx + bodyW, sideY);
  rightGrad.addColorStop(0, p.wallRight);
  rightGrad.addColorStop(1, p.wallStroke);
  fillPoly(
    ctx,
    [
      [cx, frontY - bodyH],
      [cx + bodyW, sideY - bodyH],
      [cx + bodyW, sideY],
      [cx, frontY],
    ],
    rightGrad,
    p.wallStroke,
    2.2,
  );

  // Masonry / timber ribs & corner buttresses
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = 1.6;
  const courses = lv <= 2 ? 3 : 4;
  for (let i = 1; i < courses; i++) {
    const t = i / courses;
    const ly = sideY - bodyH * t;
    const fy = frontY - bodyH * t;
    ctx.beginPath();
    ctx.moveTo(cx - bodyW + 3, ly);
    ctx.lineTo(cx - 2, fy);
    ctx.lineTo(cx + bodyW - 3, ly);
    ctx.stroke();
  }

  // Glowing arcane/magma veins on Lv 7+
  if (lv >= 7) {
    ctx.strokeStyle = p.glow;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - bodyW + 10, sideY - 12);
    ctx.lineTo(cx - bodyW * 0.45, frontY - bodyH * 0.45);
    ctx.lineTo(cx - 10, frontY - bodyH * 0.25);
    ctx.stroke();
  }

  // Corner stone/timber buttress pillars
  const buttressW = 12;
  fillPoly(
    ctx,
    [
      [cx - bodyW - 4, sideY - bodyH * 0.72],
      [cx - bodyW + buttressW, sideY - bodyH * 0.66],
      [cx - bodyW + buttressW, sideY + 4],
      [cx - bodyW - 4, sideY - 2],
    ],
    p.wallLeft,
    p.wallStroke,
    1.8,
  );
  fillPoly(
    ctx,
    [
      [cx + bodyW - buttressW, sideY - bodyH * 0.66],
      [cx + bodyW + 4, sideY - bodyH * 0.72],
      [cx + bodyW + 4, sideY - 2],
      [cx + bodyW - buttressW, sideY + 4],
    ],
    p.wallRight,
    p.wallStroke,
    1.8,
  );

  // 6. Grand Arched Gatehouse + Drawbridge / Steps on the front-left face
  const gateCx = cx - bodyW * 0.45;
  const gateBaseY = frontY - 8;
  // Stone steps / wooden drawbridge
  fillPoly(
    ctx,
    [
      [gateCx - 16, gateBaseY + 2],
      [gateCx + 12, gateBaseY + 12],
      [gateCx + 2, gateBaseY + 22],
      [gateCx - 26, gateBaseY + 11],
    ],
    lv >= 5 ? '#78350f' : p.stoneBlock,
    p.wallStroke,
    1.8,
  );
  // Arched doorway frame
  ctx.fillStyle = p.door;
  ctx.strokeStyle = p.roofTrim;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(gateCx - 13, gateBaseY + 2);
  ctx.lineTo(gateCx - 13, gateBaseY - 20);
  ctx.quadraticCurveTo(gateCx - 1, gateBaseY - 34, gateCx + 11, gateBaseY - 14);
  ctx.lineTo(gateCx + 11, gateBaseY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner door glow or iron portcullis bars
  if (lv >= 5) {
    ctx.strokeStyle = p.glow;
    ctx.lineWidth = 1.6;
    for (let bx = -7; bx <= 5; bx += 6) {
      ctx.beginPath();
      ctx.moveTo(gateCx + bx, gateBaseY - 22);
      ctx.lineTo(gateCx + bx, gateBaseY + 4);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(gateCx - 1, gateBaseY - 24);
    ctx.lineTo(gateCx - 1, gateBaseY + 5);
    ctx.stroke();
  }

  // 7. Lit windows on right face
  const winCount = lv >= 4 ? 3 : 2;
  for (let i = 0; i < winCount; i++) {
    const t = (i + 1) / (winCount + 1);
    const wx = cx + bodyW * t;
    const wy = frontY - bodyH * 0.48 - (frontY - sideY) * t;
    ctx.fillStyle = p.glow;
    ctx.strokeStyle = p.wallStroke;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, wx - 4.5, wy - 7, 9, 13, 3);
    ctx.fill();
    ctx.stroke();
  }

  // 8. Crenellations / Battlements along wall rim (Lv 3+)
  if (lv >= 3) {
    const merlons = 4;
    for (let i = 0; i < merlons; i++) {
      const t = (i + 0.3) / merlons;
      const lx = cx - bodyW + bodyW * t;
      const ly = sideY - bodyH + (frontY - sideY) * t;
      ctx.fillStyle = p.stoneBlock;
      ctx.strokeStyle = p.wallStroke;
      ctx.lineWidth = 1.4;
      ctx.fillRect(lx - 5, ly - 8, 10, 9);
      ctx.strokeRect(lx - 5, ly - 8, 10, 9);
    }
  }

  // 9. Pitched Roof / Tiered Spire Crown
  const roofPeakY = frontY - bodyH - (42 + lv * 3.8);
  const eaveL = cx - bodyW - 10;
  const eaveR = cx + bodyW + 10;
  const eaveSideY = sideY - bodyH + 4;
  const eaveFrontY = frontY - bodyH + 6;

  // Left roof slope (lit)
  const rLeft = ctx.createLinearGradient(eaveL, roofPeakY, cx, eaveFrontY);
  rLeft.addColorStop(0, p.roofTrim);
  rLeft.addColorStop(0.28, p.roofMain);
  rLeft.addColorStop(1, p.roofShade);
  fillPoly(
    ctx,
    [
      [cx, roofPeakY],
      [eaveL, eaveSideY],
      [cx, eaveFrontY],
    ],
    rLeft,
    p.wallStroke,
    2.4,
  );

  // Right roof slope (shaded)
  const rRight = ctx.createLinearGradient(cx, roofPeakY, eaveR, eaveSideY);
  rRight.addColorStop(0, p.roofMain);
  rRight.addColorStop(1, p.roofShade);
  fillPoly(
    ctx,
    [
      [cx, roofPeakY],
      [cx, eaveFrontY],
      [eaveR, eaveSideY],
    ],
    rRight,
    p.wallStroke,
    2.4,
  );

  // Gold/iron ridge highlight down roof spine
  ctx.strokeStyle = p.roofTrim;
  ctx.lineWidth = lv >= 5 ? 3.2 : 2.2;
  ctx.beginPath();
  ctx.moveTo(cx, roofPeakY + 2);
  ctx.lineTo(cx, eaveFrontY - 2);
  ctx.stroke();

  // Shingle / thatch texture lines on roof
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 1.4;
  for (let row = 1; row <= 3; row++) {
    const f = row / 4;
    ctx.beginPath();
    ctx.moveTo(cx + (eaveL - cx) * f, roofPeakY + (eaveSideY - roofPeakY) * f);
    ctx.lineTo(cx, roofPeakY + (eaveFrontY - roofPeakY) * f);
    ctx.lineTo(cx + (eaveR - cx) * f, roofPeakY + (eaveSideY - roofPeakY) * f);
    ctx.stroke();
  }

  // 10. Front corner watchtowers (Lv 4+)
  if (lv >= 4) {
    drawSideTurret(ctx, cx - bodyW + 4, sideY + 6, 22, 46 + lv * 2, 24, p, !isPlayer);
    drawSideTurret(ctx, cx + bodyW - 4, sideY + 6, 22, 46 + lv * 2, 24, p, !isPlayer);
  }

  // 11. Central Spire / Chimney / Arcane Crystal Crown
  if (lv <= 2) {
    // Twin wooden/stone chimneys for Lv 1–2 Town Hall
    ctx.fillStyle = p.wallRight;
    ctx.strokeStyle = p.wallStroke;
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 28, roofPeakY + 4, 13, 22);
    ctx.strokeRect(cx - 28, roofPeakY + 4, 13, 22);
    ctx.fillRect(cx + 15, roofPeakY + 12, 13, 18);
    ctx.strokeRect(cx + 15, roofPeakY + 12, 13, 18);
  } else {
    // Central heraldic spire mast + fluttering banner
    const spireTop = roofPeakY - (18 + lv * 2.2);
    ctx.strokeStyle = p.roofTrim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, roofPeakY + 2);
    ctx.lineTo(cx, spireTop);
    ctx.stroke();

    // Banner pennant
    const flagDir = isPlayer ? 1 : -1;
    fillPoly(
      ctx,
      [
        [cx, spireTop + 2],
        [cx + flagDir * 24, spireTop + 8],
        [cx, spireTop + 16],
      ],
      p.banner,
      p.roofTrim,
      1.4,
    );

    // Glowing arcane orb / sun crystal crown on Lv 8+
    if (lv >= 8) {
      ctx.save();
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = p.glow;
      ctx.beginPath();
      ctx.moveTo(cx, spireTop - 13);
      ctx.lineTo(cx + 8, spireTop - 2);
      ctx.lineTo(cx, spireTop + 8);
      ctx.lineTo(cx - 8, spireTop - 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = p.roofTrim;
      ctx.beginPath();
      ctx.arc(cx, spireTop, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 12. Heraldic emblem shield mounted at front roof gable (Lv 3+)
  if (lv >= 3) {
    const sy = eaveFrontY - 4;
    fillPoly(
      ctx,
      [
        [cx - 10, sy - 8],
        [cx + 10, sy - 8],
        [cx + 8, sy + 4],
        [cx, sy + 12],
        [cx - 8, sy + 4],
      ],
      p.banner,
      p.roofTrim,
      2,
    );
    ctx.fillStyle = p.roofTrim;
    ctx.beginPath();
    ctx.arc(cx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
};
