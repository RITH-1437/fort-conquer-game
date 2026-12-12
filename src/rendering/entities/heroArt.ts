import type Phaser from 'phaser';

/**
 * Illustrated 2D Archer Guardian Hero avatar rendered onto 2× crisp Phaser
 * CanvasTextures (`idle` and `shoot` poses). Zero external HTTP requests
 * (0 ms load, zero 404s on Vercel).
 */

export const HERO_CANVAS_W = 160;
export const HERO_CANVAS_H = 180;
export const HERO_IDLE_KEY = 'defender-hero-archer-idle';
export const HERO_SHOOT_KEY = 'defender-hero-archer-shoot';

const drawArcherHero = (ctx: CanvasRenderingContext2D, shooting: boolean): void => {
  ctx.clearRect(0, 0, HERO_CANVAS_W, HERO_CANVAS_H);
  const cx = 74;
  const baseY = 156;

  // 1. Soft heroic cyan-gold ground aura beneath boots
  const aura = ctx.createRadialGradient(cx, baseY - 2, 6, cx, baseY - 2, 42);
  aura.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
  aura.addColorStop(0.6, 'rgba(250, 204, 21, 0.22)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 2, 44, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Quiver strapped diagonally across back with feathered arrows
  ctx.save();
  ctx.translate(cx - 22, baseY - 76);
  ctx.rotate(-0.32);
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.rect(-7, -20, 14, 42);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-8, -14, 16, 4);
  // 3 arrow fletchings peeking out
  for (let i = -1; i <= 1; i++) {
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i * 4, -20);
    ctx.lineTo(i * 4 - 2, -34);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(i * 4 - 2, -34);
    ctx.lineTo(i * 4 - 7, -30);
    ctx.lineTo(i * 4 + 2, -28);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Flowing emerald-azure ranger cape behind body
  const capeGrad = ctx.createLinearGradient(cx - 42, baseY - 102, cx - 10, baseY - 10);
  capeGrad.addColorStop(0, '#0284c7');
  capeGrad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = capeGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 10, baseY - 98);
  ctx.quadraticCurveTo(cx - 44, baseY - 68, cx - 40 - (shooting ? 6 : 0), baseY - 14);
  ctx.lineTo(cx - 14, baseY - 22);
  ctx.lineTo(cx + 2, baseY - 90);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold cape hem trim
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 38 - (shooting ? 6 : 0), baseY - 18);
  ctx.lineTo(cx - 15, baseY - 25);
  ctx.stroke();

  // 4. Boots & ranger greaves
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 2.2;
  // Back leg
  ctx.beginPath();
  ctx.moveTo(cx - 16, baseY - 40);
  ctx.lineTo(cx - 24, baseY - 4);
  ctx.lineTo(cx - 10, baseY - 4);
  ctx.lineTo(cx - 4, baseY - 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Front leg
  ctx.beginPath();
  ctx.moveTo(cx + 2, baseY - 40);
  ctx.lineTo(cx + 12, baseY - 4);
  ctx.lineTo(cx + 26, baseY - 4);
  ctx.lineTo(cx + 14, baseY - 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gold boot cuffs
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(cx - 23, baseY - 18, 13, 4);
  ctx.fillRect(cx + 10, baseY - 18, 13, 4);

  // 5. Armored tunic torso + golden chest emblem
  const tunicGrad = ctx.createLinearGradient(cx - 18, baseY - 98, cx + 18, baseY - 36);
  tunicGrad.addColorStop(0, '#0ea5e9');
  tunicGrad.addColorStop(0.6, '#1d4ed8');
  tunicGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = tunicGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 18, baseY - 96);
  ctx.lineTo(cx + 16, baseY - 96);
  ctx.lineTo(cx + 14, baseY - 38);
  ctx.lineTo(cx - 18, baseY - 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Belt & gold buckle
  ctx.fillStyle = '#78350f';
  ctx.fillRect(cx - 18, baseY - 54, 34, 8);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(cx - 3, baseY - 55, 10, 10);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(cx - 3, baseY - 55, 10, 10);

  // Plated gold-trimmed shoulder pauldron
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(cx - 10, baseY - 92, 14, 10, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 10, baseY - 92, 9, -2.5, -0.2);
  ctx.stroke();

  // 6. Hooded Hero Head with glowing cyan eyes & gold brow crest
  // Shadowed face inside hood
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx + 3, baseY - 114, 15, 0, Math.PI * 2);
  ctx.fill();
  // Hood silhouette
  const hoodGrad = ctx.createLinearGradient(cx - 18, baseY - 138, cx + 18, baseY - 96);
  hoodGrad.addColorStop(0, '#38bdf8');
  hoodGrad.addColorStop(0.5, '#0369a1');
  hoodGrad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = hoodGrad;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 18, baseY - 100);
  ctx.quadraticCurveTo(cx - 26, baseY - 132, cx + 2, baseY - 138);
  ctx.quadraticCurveTo(cx + 22, baseY - 134, cx + 20, baseY - 114);
  ctx.quadraticCurveTo(cx + 8, baseY - 124, cx - 2, baseY - 116);
  ctx.quadraticCurveTo(cx - 6, baseY - 104, cx + 12, baseY - 100);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold hood crown trim
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx + 19, baseY - 116);
  ctx.quadraticCurveTo(cx + 10, baseY - 132, cx - 8, baseY - 130);
  ctx.stroke();

  // Luminous heroic archer eyes
  ctx.save();
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.ellipse(cx + 10, baseY - 113, 3.6, 2.2, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 7. Arms + Ornate Recurve Warbow + Nocked Glowing Arrow
  const bowX = cx + 36;
  const bowY = baseY - 82;
  const pullX = shooting ? cx + 6 : cx + 20;

  // Extended bow arm
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 6, baseY - 86);
  ctx.lineTo(bowX - 2, bowY);
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Drawing arm pulling bowstring
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 8, baseY - 86);
  ctx.lineTo(pullX, bowY + 2);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Bowstring (drawn taut on shoot frame)
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bowX - 8, bowY - 40);
  ctx.lineTo(pullX, bowY + 1);
  ctx.lineTo(bowX - 8, bowY + 40);
  ctx.stroke();

  // Ornate golden-trimmed recurve bow limbs
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(bowX - 8, bowY - 42);
  ctx.quadraticCurveTo(bowX + 18, bowY, bowX - 8, bowY + 42);
  ctx.stroke();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Nocked Glowing Arrow (blazing cyan-gold tip ready to fire!)
  const arrowTipX = shooting ? bowX + 34 : bowX + 24;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(pullX, bowY + 1);
  ctx.lineTo(arrowTipX, bowY + 1);
  ctx.stroke();

  // Arrow fletching feathers
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(pullX, bowY + 1);
  ctx.lineTo(pullX - 8, bowY - 5);
  ctx.lineTo(pullX - 3, bowY + 1);
  ctx.lineTo(pullX - 8, bowY + 7);
  ctx.closePath();
  ctx.fill();

  // Blazing arrowhead flare
  ctx.save();
  ctx.shadowColor = shooting ? '#facc15' : '#38bdf8';
  ctx.shadowBlur = shooting ? 16 : 8;
  ctx.fillStyle = shooting ? '#fef08a' : '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(arrowTipX + 12, bowY + 1);
  ctx.lineTo(arrowTipX - 3, bowY - 6);
  ctx.lineTo(arrowTipX, bowY + 1);
  ctx.lineTo(arrowTipX - 3, bowY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

/** Synchronously generates & caches both Archer Hero textures (`idle` and `shoot`). */
export const ensureHeroTextures = (scene: Phaser.Scene): void => {
  const specs: readonly [string, boolean][] = [
    [HERO_IDLE_KEY, false],
    [HERO_SHOOT_KEY, true],
  ];
  for (const [key, shooting] of specs) {
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, HERO_CANVAS_W, HERO_CANVAS_H);
    const ctx = tex?.getContext();
    if (!tex || !ctx) continue;
    drawArcherHero(ctx, shooting);
    tex.refresh();
  }
};
