import Phaser from 'phaser';
import type { Element, MonsterDef } from '@core/types.ts';
import { elementColor } from '@data/monsters/elements.ts';
import {
  hasHeroRankSprite,
  heroRankTextureKey,
  monsterTextureKey,
  resolveMonsterSprite,
} from '@rendering/entities/index.ts';
import { heroRankFor, wizardRankFor } from '@ui/profile/profile.ts';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const INTRO_SEEN_KEY = 'fort-conquer.archerIntroSeen';
const GOOGLE_FLOW_VIDEO_URL = (import.meta.env.VITE_ARCHER_INTRO_VIDEO_URL ?? '').trim();
const GOOGLE_FLOW_WIZARD_VIDEO_URL = (import.meta.env.VITE_WIZARD_INTRO_VIDEO_URL ?? '').trim();

/** True once per browser until the player has watched/skipped the short Archer Hero intro. */
export const shouldAutoPlayArcherIntro = (): boolean => {
  try {
    return globalThis.localStorage?.getItem(INTRO_SEEN_KEY) !== '1';
  } catch {
    return false;
  }
};

export const markArcherIntroSeen = (): void => {
  try {
    globalThis.localStorage?.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // Ignore storage block in private mode.
  }
};

const tryPlayVideoUrl = async (videoUrl: string, onComplete: () => void, markSeen = false): Promise<boolean> => {
  if (!videoUrl || typeof globalThis.document === 'undefined') return false;

  const host = globalThis.document.getElementById('game');
  if (!host) return false;

  const overlay = globalThis.document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '9999',
    background: '#050810',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });

  const video = globalThis.document.createElement('video');
  video.src = videoUrl;
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  Object.assign(video.style, {
    maxWidth: '100%',
    maxHeight: '100%',
    objectFit: 'contain',
  });

  const skipBtn = globalThis.document.createElement('button');
  skipBtn.textContent = 'SKIP INTRO (ESC)';
  Object.assign(skipBtn.style, {
    position: 'fixed',
    top: '20px',
    right: '24px',
    padding: '10px 18px',
    borderRadius: '999px',
    border: '1px solid rgba(252, 211, 77, 0.8)',
    background: 'rgba(11, 18, 32, 0.88)',
    color: '#fcd34d',
    fontFamily: FONT,
    fontSize: '13px',
    fontWeight: 'bold',
    cursor: 'pointer',
  });

  let done = false;
  const finish = (): void => {
    if (done) return;
    done = true;
    globalThis.window.removeEventListener('keydown', onKey);
    overlay.remove();
    if (markSeen) markArcherIntroSeen();
    onComplete();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') finish();
  };

  skipBtn.addEventListener('click', finish);
  video.addEventListener('ended', finish);
  video.addEventListener('error', finish);
  globalThis.window.addEventListener('keydown', onKey);

  overlay.append(video, skipBtn);
  host.appendChild(overlay);
  void video.play().catch(finish);
  return true;
};

/**
 * Plays a short, skippable Archer Hero intro cutscene:
 * - If a Google Flow MP4 video is configured via `VITE_ARCHER_INTRO_VIDEO_URL`, plays it full-screen.
 * - Otherwise plays a crisp 4.2-second animated Phaser spotlight intro of your Archer Hero.
 */
export const showArcherHeroIntro = (
  scene: Phaser.Scene,
  heroLevel: number,
  onComplete?: () => void,
): void => {
  const doneCb = (): void => {
    markArcherIntroSeen();
    onComplete?.();
  };

  void tryPlayVideoUrl(GOOGLE_FLOW_VIDEO_URL, doneCb, true).then((playedVideo) => {
    if (playedVideo || !scene.scene.isActive()) return;

    const { width, height } = scene.scale;
    const rank = heroRankFor(heroLevel);
    const root = scene.add.container(0, 0).setDepth(500);

    const bg = scene.add.rectangle(width / 2, height / 2, width, height, 0x050912, 0.96).setInteractive();
    const topBar = scene.add.rectangle(width / 2, 34, width, 68, 0x020408, 1);
    const botBar = scene.add.rectangle(width / 2, height - 34, width, 68, 0x020408, 1);

    // Glowing radial spotlight behind the Archer Hero
    const glowOuter = scene.add.circle(width / 2 - 170, height / 2 + 8, 190, rank.auraHex, 0.14);
    const glowInner = scene.add
      .circle(width / 2 - 170, height / 2 + 8, 128, rank.auraHex, 0.22)
      .setStrokeStyle(2, rank.auraHex, 0.65);

    const children: Phaser.GameObjects.GameObject[] = [bg, topBar, botBar, glowOuter, glowInner];

    if (hasHeroRankSprite(scene, rank.level, 'archer')) {
      const spr = scene.add.image(width / 2 - 260, height / 2 + 12, heroRankTextureKey(rank.level, 'archer')).setAlpha(0);
      const scale = Math.min(320 / Math.max(1, spr.width), 340 / Math.max(1, spr.height));
      spr.setScale(scale * 0.84);
      children.push(spr);
      scene.tweens.add({
        targets: spr,
        x: width / 2 - 170,
        alpha: 1,
        scale: scale,
        duration: 580,
        ease: 'Back.Out',
      });
    }

    // Glowing arrow streak slicing across the screen
    const streak = scene.add.graphics();
    streak.lineStyle(4, rank.arrowHex, 0.9);
    streak.lineBetween(width / 2 - 40, height / 2 - 18, width - 80, height / 2 - 18);
    streak.setAlpha(0);
    children.push(streak);
    scene.tweens.add({
      targets: streak,
      alpha: 0.95,
      delay: 420,
      duration: 200,
      yoyo: true,
      hold: 180,
    });

    const eyebrow = scene.add
      .text(width / 2 + 30, height / 2 - 92, 'FORT GUARDIAN INTRO', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: rank.color,
        letterSpacing: 3,
      })
      .setAlpha(0);
    const heading = scene.add
      .text(width / 2 + 30, height / 2 - 60, 'THE ARCHER HERO', {
        fontFamily: FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setAlpha(0);
    const sub = scene.add
      .text(
        width / 2 + 30,
        height / 2 + 2,
        `${rank.label.toUpperCase()} · ${rank.title}\nDefends your Fort across all 5 lanes — ascend from E-Rank to Monarch!`,
        {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#cbd5e1',
          lineSpacing: 8,
          wordWrap: { width: 520 },
        },
      )
      .setAlpha(0);
    const skipHint = scene.add
      .text(width - 28, height - 34, 'CLICK OR PRESS ESC TO SKIP  ▶', {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
      .setOrigin(1, 0.5);

    children.push(eyebrow, heading, sub, skipHint);
    root.add(children);

    scene.tweens.add({ targets: [eyebrow, heading], alpha: 1, delay: 220, duration: 420, ease: 'Quad.Out' });
    scene.tweens.add({ targets: sub, alpha: 1, delay: 480, duration: 420, ease: 'Quad.Out' });
    scene.tweens.add({ targets: glowOuter, scale: 1.09, duration: 1100, yoyo: true, repeat: -1 });

    let closed = false;
    const finish = (): void => {
      if (closed) return;
      closed = true;
      autoTimer.remove(false);
      scene.input.keyboard?.off('keydown-ESC', finish);
      scene.input.keyboard?.off('keydown-SPACE', finish);
      scene.input.keyboard?.off('keydown-ENTER', finish);
      if (root.active) {
        scene.tweens.add({
          targets: root,
          alpha: 0,
          duration: 240,
          onComplete: () => {
            if (root.active) root.destroy(true);
            doneCb();
          },
        });
      } else {
        doneCb();
      }
    };

    const autoTimer = scene.time.delayedCall(4200, finish);
    bg.on('pointerdown', finish);
    scene.input.keyboard?.on('keydown-ESC', finish);
    scene.input.keyboard?.on('keydown-SPACE', finish);
    scene.input.keyboard?.on('keydown-ENTER', finish);
  });
};

/**
 * Plays a short, skippable Wizard / Mage Hero intro animation:
 * - Rotating arcane rune circle, orbiting energy orbs, magic shockwave burst,
 *   and your Wizard's rank artwork (or Google Flow video via `VITE_WIZARD_INTRO_VIDEO_URL`).
 */
export const showWizardHeroIntro = (
  scene: Phaser.Scene,
  wizardLevel: number,
  onComplete?: () => void,
): void => {
  const doneCb = (): void => {
    onComplete?.();
  };

  void tryPlayVideoUrl(GOOGLE_FLOW_WIZARD_VIDEO_URL, doneCb, false).then((playedVideo) => {
    if (playedVideo || !scene.scene.isActive()) return;

    const { width, height } = scene.scale;
    const rank = wizardRankFor(Math.max(1, wizardLevel));
    const centerX = width / 2 - 175;
    const centerY = height / 2 + 8;
    const root = scene.add.container(0, 0).setDepth(500);

    const bg = scene.add.rectangle(width / 2, height / 2, width, height, 0x070514, 0.96).setInteractive();
    const topBar = scene.add.rectangle(width / 2, 34, width, 68, 0x03020a, 1);
    const botBar = scene.add.rectangle(width / 2, height - 34, width, 68, 0x03020a, 1);

    // Rotating arcane rune ring behind the Wizard
    const runeRing = scene.add.graphics().setPosition(centerX, centerY);
    runeRing.lineStyle(2.5, rank.auraHex, 0.8);
    runeRing.strokeCircle(0, 0, 152);
    runeRing.lineStyle(1.5, rank.arrowHex, 0.55);
    runeRing.strokeCircle(0, 0, 122);
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      runeRing.lineStyle(2, rank.arrowHex, 0.75);
      runeRing.lineBetween(Math.cos(a) * 122, Math.sin(a) * 122, Math.cos(a) * 158, Math.sin(a) * 158);
    }

    const auraCore = scene.add.circle(centerX, centerY, 118, rank.auraHex, 0.22);
    const shockwave = scene.add
      .circle(centerX, centerY, 36, rank.arrowHex, 0.35)
      .setStrokeStyle(3, 0xffffff, 0.9)
      .setAlpha(0);

    // 4 orbiting arcane energy sparks
    const orbs: Phaser.GameObjects.Arc[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * 2 * i) / 4;
      const orb = scene.add
        .circle(centerX + Math.cos(a) * 140, centerY + Math.sin(a) * 140, 7, i % 2 === 0 ? rank.arrowHex : 0xfde047, 0.92)
        .setStrokeStyle(1.5, 0xffffff, 0.9);
      orbs.push(orb);
      scene.tweens.add({
        targets: orb,
        scale: 1.45,
        alpha: 0.45,
        duration: 550 + i * 90,
        yoyo: true,
        repeat: -1,
      });
    }

    const children: Phaser.GameObjects.GameObject[] = [bg, topBar, botBar, auraCore, runeRing, shockwave, ...orbs];

    if (hasHeroRankSprite(scene, rank.level, 'wizard')) {
      const spr = scene.add.image(centerX - 60, centerY + 12, heroRankTextureKey(rank.level, 'wizard')).setAlpha(0);
      const scale = Math.min(320 / Math.max(1, spr.width), 340 / Math.max(1, spr.height));
      spr.setScale(scale * 0.8);
      children.push(spr);
      scene.tweens.add({
        targets: spr,
        x: centerX,
        alpha: 1,
        scale,
        duration: 620,
        ease: 'Back.Out',
      });
    }

    // Arcane burst shockwave
    scene.tweens.add({
      targets: shockwave,
      alpha: 0.85,
      scale: 4.8,
      delay: 320,
      duration: 520,
      ease: 'Quad.Out',
      onComplete: () => {
        if (shockwave.active) shockwave.setAlpha(0);
      },
    });
    scene.tweens.add({
      targets: runeRing,
      angle: 360,
      duration: 6800,
      repeat: -1,
    });
    scene.tweens.add({
      targets: auraCore,
      scale: 1.12,
      duration: 950,
      yoyo: true,
      repeat: -1,
    });

    const eyebrow = scene.add
      .text(width / 2 + 30, height / 2 - 96, 'ARCANE GUARDIAN INTRO', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: rank.color,
        letterSpacing: 3,
      })
      .setAlpha(0);
    const heading = scene.add
      .text(width / 2 + 30, height / 2 - 64, 'THE WIZARD HERO', {
        fontFamily: FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#f5f3ff',
      })
      .setAlpha(0);
    const sub = scene.add
      .text(
        width / 2 + 30,
        height / 2 - 2,
        `${rank.label.toUpperCase()} · ${rank.title}\nUnleashes devastating arcane magic bursts across all 5 lanes — ascend from E-Rank to Monarch!`,
        {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#ddd6fe',
          lineSpacing: 8,
          wordWrap: { width: 520 },
        },
      )
      .setAlpha(0);
    const skipHint = scene.add
      .text(width - 28, height - 34, 'CLICK OR PRESS ESC TO SKIP  ▶', {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
      .setOrigin(1, 0.5);

    children.push(eyebrow, heading, sub, skipHint);
    root.add(children);

    scene.tweens.add({ targets: [eyebrow, heading], alpha: 1, delay: 200, duration: 420, ease: 'Quad.Out' });
    scene.tweens.add({ targets: sub, alpha: 1, delay: 460, duration: 420, ease: 'Quad.Out' });

    let closed = false;
    const finish = (): void => {
      if (closed) return;
      closed = true;
      autoTimer.remove(false);
      scene.input.keyboard?.off('keydown-ESC', finish);
      scene.input.keyboard?.off('keydown-SPACE', finish);
      scene.input.keyboard?.off('keydown-ENTER', finish);
      if (root.active) {
        scene.tweens.add({
          targets: root,
          alpha: 0,
          duration: 240,
          onComplete: () => {
            if (root.active) root.destroy(true);
            doneCb();
          },
        });
      } else {
        doneCb();
      }
    };

    const autoTimer = scene.time.delayedCall(4400, finish);
    bg.on('pointerdown', finish);
    scene.input.keyboard?.on('keydown-ESC', finish);
    scene.input.keyboard?.on('keydown-SPACE', finish);
    scene.input.keyboard?.on('keydown-ENTER', finish);
  });
};

const ELEMENT_HEX: Readonly<Record<Element, { readonly primary: number; readonly bg: number; readonly text: string }>> = {
  fire: { primary: 0xf97316, bg: 0x160705, text: '#fdba74' },
  wind: { primary: 0x38bdf8, bg: 0x05111a, text: '#7dd3fc' },
  radiant: { primary: 0xfacc15, bg: 0x161205, text: '#fef08a' },
  physical: { primary: 0x94a3b8, bg: 0x090d14, text: '#cbd5e1' },
};

/**
 * Plays a short, skippable element-themed animated intro cutscene for ANY
 * monster (all 22 base beasts, all 30 hybrids, and evolved ★2/★3 forms).
 */
export const showMonsterIntro = (
  scene: Phaser.Scene,
  def: MonsterDef,
  onComplete?: () => void,
): void => {
  if (!scene.scene.isActive()) return;

  const { width, height } = scene.scale;
  const palette = ELEMENT_HEX[def.element] ?? ELEMENT_HEX.physical;
  const accentCss = elementColor(def.element);
  const centerX = width / 2 - 175;
  const centerY = height / 2 + 8;
  const isFly = def.movement === 'fly';
  const root = scene.add.container(0, 0).setDepth(500);

  const bg = scene.add.rectangle(width / 2, height / 2, width, height, palette.bg, 0.96).setInteractive();
  const topBar = scene.add.rectangle(width / 2, 34, width, 68, 0x020408, 1);
  const botBar = scene.add.rectangle(width / 2, height - 34, width, 68, 0x020408, 1);

  // Rotating elemental crest ring behind the monster
  const ring = scene.add.graphics().setPosition(centerX, centerY);
  ring.lineStyle(2.5, palette.primary, 0.78);
  ring.strokeCircle(0, 0, 146);
  ring.lineStyle(1.5, 0xffffff, 0.25);
  ring.strokeCircle(0, 0, 114);
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    ring.lineStyle(2, palette.primary, 0.7);
    ring.lineBetween(Math.cos(a) * 114, Math.sin(a) * 114, Math.cos(a) * 154, Math.sin(a) * 154);
  }

  const auraCore = scene.add.circle(centerX, centerY, 110, palette.primary, 0.22);
  const shockwave = scene.add
    .circle(centerX, centerY, 34, palette.primary, 0.36)
    .setStrokeStyle(3, 0xffffff, 0.85)
    .setAlpha(0);

  // Elemental slash / energy streaks slicing across the canvas
  const slash = scene.add.graphics();
  slash.lineStyle(4, palette.primary, 0.88);
  slash.lineBetween(centerX - 30, centerY - 22, width - 70, centerY - 22);
  slash.lineStyle(2, 0xffffff, 0.75);
  slash.lineBetween(centerX, centerY + 18, width - 110, centerY + 18);
  slash.setAlpha(0);

  const children: Phaser.GameObjects.GameObject[] = [bg, topBar, botBar, auraCore, ring, shockwave, slash];

  // Monster sprite (supports base, hybrid, and evolved ★2/★3 sprites)
  const resolved = resolveMonsterSprite(def.id);
  const texKey = monsterTextureKey(resolved?.spriteId ?? def.id);
  if (scene.textures.exists(texKey)) {
    const startX = isFly ? centerX - 110 : centerX - 140;
    const startY = isFly ? centerY - 90 : centerY + 24;
    const spr = scene.add.image(startX, startY, texKey).setAlpha(0);
    const scale = Math.min(310 / Math.max(1, spr.width), 310 / Math.max(1, spr.height));
    spr.setScale(scale * 0.78);
    children.push(spr);
    scene.tweens.add({
      targets: spr,
      x: centerX,
      y: centerY,
      alpha: 1,
      scale,
      duration: 580,
      ease: 'Back.Out',
      onComplete: () => {
        if (spr.active && isFly) {
          scene.tweens.add({
            targets: spr,
            y: centerY - 10,
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.InOut',
          });
        }
      },
    });
  }

  scene.tweens.add({
    targets: shockwave,
    alpha: 0.85,
    scale: 4.5,
    delay: 280,
    duration: 480,
    ease: 'Quad.Out',
    onComplete: () => {
      if (shockwave.active) shockwave.setAlpha(0);
    },
  });
  scene.tweens.add({
    targets: slash,
    alpha: 0.9,
    delay: 360,
    duration: 180,
    yoyo: true,
    hold: 150,
  });
  scene.tweens.add({
    targets: ring,
    angle: isFly ? -360 : 360,
    duration: 6400,
    repeat: -1,
  });
  scene.tweens.add({
    targets: auraCore,
    scale: 1.12,
    duration: 900,
    yoyo: true,
    repeat: -1,
  });

  const eyebrow = scene.add
    .text(width / 2 + 30, height / 2 - 100, `${def.type.toUpperCase()}  ·  ${def.movement.toUpperCase()}  ·  ${def.element.toUpperCase()}`, {
      fontFamily: FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: accentCss,
      letterSpacing: 2.5,
    })
    .setAlpha(0);

  const heading = scene.add
    .text(width / 2 + 30, height / 2 - 68, def.name.toUpperCase(), {
      fontFamily: FONT,
      fontSize: def.name.length > 16 ? '36px' : '44px',
      fontStyle: 'bold',
      color: '#f8fafc',
      wordWrap: { width: 540 },
    })
    .setAlpha(0);

  const skillLine = def.skill ? `Skill: ${def.skill.name} — ${def.skill.description}` : def.role;
  const statsLine = `HP ${def.durability}  ·  DMG ${def.attack.damage}  ·  Cost ${def.cost} pts`;
  const sub = scene.add
    .text(width / 2 + 30, height / 2 + 2, `${def.role}\n${skillLine}\n${statsLine}`, {
      fontFamily: FONT,
      fontSize: '15px',
      color: palette.text,
      lineSpacing: 8,
      wordWrap: { width: 520 },
    })
    .setAlpha(0);

  const skipHint = scene.add
    .text(width - 28, height - 34, 'CLICK OR PRESS ESC TO SKIP  ▶', {
      fontFamily: FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fcd34d',
    })
    .setOrigin(1, 0.5);

  children.push(eyebrow, heading, sub, skipHint);
  root.add(children);

  scene.tweens.add({ targets: [eyebrow, heading], alpha: 1, delay: 180, duration: 400, ease: 'Quad.Out' });
  scene.tweens.add({ targets: sub, alpha: 1, delay: 420, duration: 400, ease: 'Quad.Out' });

  let closed = false;
  const finish = (): void => {
    if (closed) return;
    closed = true;
    autoTimer.remove(false);
    scene.input.keyboard?.off('keydown-ESC', finish);
    scene.input.keyboard?.off('keydown-SPACE', finish);
    scene.input.keyboard?.off('keydown-ENTER', finish);
    if (root.active) {
      scene.tweens.add({
        targets: root,
        alpha: 0,
        duration: 220,
        onComplete: () => {
          if (root.active) root.destroy(true);
          onComplete?.();
        },
      });
    } else {
      onComplete?.();
    }
  };

  const autoTimer = scene.time.delayedCall(3800, finish);
  bg.on('pointerdown', finish);
  scene.input.keyboard?.on('keydown-ESC', finish);
  scene.input.keyboard?.on('keydown-SPACE', finish);
  scene.input.keyboard?.on('keydown-ENTER', finish);
};

/**
 * Dramatic, skippable Final Boss entrance cutscene triggered when the Final Boss
 * enters the battlefield on any stage. Auto-dismisses after ~2.4s or immediately
 * on click / ESC / SPACE / ENTER.
 */
export const showBossIntro = (
  scene: Phaser.Scene,
  def: MonsterDef | undefined,
  stage: number,
  tier: number,
  lane: number,
  onComplete?: () => void,
): void => {
  const { width, height } = scene.scale;
  const root = scene.add.container(0, 0).setDepth(2100);
  const isMilestone = tier > 0;

  // Crimson-black battle backdrop
  const bg = scene.add
    .rectangle(width / 2, height / 2, width, height, 0x110408, 0.84)
    .setInteractive({ useHandCursor: true });

  // Top & bottom crimson warning bars with gold danger trim
  const topBar = scene.add.rectangle(width / 2, 42, width, 84, 0x450a0a, 0.96);
  const topTrim = scene.add.rectangle(width / 2, 84, width, 4, 0xfbbf24, 0.95);
  const botBar = scene.add.rectangle(width / 2, height - 42, width, 84, 0x450a0a, 0.96);
  const botTrim = scene.add.rectangle(width / 2, height - 84, width, 4, 0xfbbf24, 0.95);

  const centerX = width * 0.72;
  const centerY = height * 0.5;

  // Pulsing crimson boss aura & rotating crest ring
  const auraCore = scene.add.circle(centerX, centerY, 150, 0xdc2626, 0.24);
  const ring = scene.add.graphics({ x: centerX, y: centerY });
  ring.lineStyle(3, 0xfbbf24, 0.9);
  ring.strokeCircle(0, 0, 140);
  ring.lineStyle(2, 0xef4444, 0.7);
  ring.strokeCircle(0, 0, 162);
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8;
    ring.lineStyle(2, 0xfde047, 0.8);
    ring.lineBetween(Math.cos(a) * 124, Math.sin(a) * 124, Math.cos(a) * 168, Math.sin(a) * 168);
  }

  const shockwave = scene.add.circle(centerX, centerY, 44, 0xef4444, 0).setStrokeStyle(5, 0xfbbf24, 0.95).setAlpha(0);

  // Diagonal crimson slash across the screen
  const slash = scene.add.graphics();
  slash.lineStyle(7, 0xef4444, 0.85);
  slash.lineBetween(width - 80, centerY - 90, 90, centerY + 70);
  slash.lineStyle(2.5, 0xfef08a, 0.9);
  slash.lineBetween(width - 80, centerY - 90, 90, centerY + 70);
  slash.setAlpha(0);

  const children: Phaser.GameObjects.GameObject[] = [
    bg,
    topBar,
    topTrim,
    botBar,
    botTrim,
    auraCore,
    ring,
    shockwave,
    slash,
  ];

  // Boss sprite enters aggressively from the right, facing left toward Player Fort
  if (def) {
    const resolved = resolveMonsterSprite(def.id);
    const texKey = monsterTextureKey(resolved?.spriteId ?? def.id);
    if (scene.textures.exists(texKey)) {
      const spr = scene.add.image(centerX + 180, centerY + 12, texKey).setFlipX(true).setAlpha(0);
      const scale = Math.min(340 / Math.max(1, spr.width), 340 / Math.max(1, spr.height));
      spr.setScale(scale * 0.82);
      children.push(spr);
      scene.tweens.add({
        targets: spr,
        x: centerX,
        y: centerY,
        alpha: 1,
        scale,
        duration: 460,
        ease: 'Back.Out',
      });
    }
  }

  scene.cameras.main.shake(220, 0.008);

  scene.tweens.add({
    targets: shockwave,
    alpha: 0.92,
    scale: 5.2,
    delay: 180,
    duration: 440,
    ease: 'Quad.Out',
    onComplete: () => {
      if (shockwave.active) shockwave.setAlpha(0);
    },
  });
  scene.tweens.add({
    targets: slash,
    alpha: 0.95,
    delay: 240,
    duration: 160,
    yoyo: true,
    hold: 140,
  });
  scene.tweens.add({
    targets: ring,
    angle: -360,
    duration: 5200,
    repeat: -1,
  });
  scene.tweens.add({
    targets: auraCore,
    scale: 1.18,
    duration: 640,
    yoyo: true,
    repeat: -1,
  });

  const dangerTag = scene.add
    .text(width / 2, 42, isMilestone ? `⚠  STAGE ${stage} MILESTONE BOSS  ·  TIER ${tier}  ⚠` : `⚠  STAGE ${stage} FINAL BOSS INCOMING  ⚠`, {
      fontFamily: FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#fde047',
      letterSpacing: 3,
    })
    .setOrigin(0.5);

  const eyebrow = scene.add
    .text(72, height / 2 - 96, isMilestone ? `☠ MILESTONE BOSS · TIER ${tier}` : `☠ STAGE ${stage} FINAL BOSS`, {
      fontFamily: FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fca5a5',
      letterSpacing: 2.5,
    })
    .setAlpha(0);

  const bossName = (def?.name ?? 'FINAL BOSS').toUpperCase();
  const heading = scene.add
    .text(72, height / 2 - 60, bossName, {
      fontFamily: FONT,
      fontSize: bossName.length > 16 ? '40px' : '50px',
      fontStyle: 'bold',
      color: '#fff1f2',
      stroke: '#7f1d1d',
      strokeThickness: 6,
      wordWrap: { width: 560 },
    })
    .setAlpha(0);

  const statsPart = def
    ? `HP ${def.durability}  ·  DMG ${def.attack.damage}  ·  ${def.movement.toUpperCase()}  ·  ${def.element.toUpperCase()}`
    : 'HEAVY BOSS UNIT';
  const sub = scene.add
    .text(72, height / 2 + 18, `LANE ${lane + 1} ASSAULT  ·  ${statsPart}\nBreak the Enemy Fort to stop reinforcements!`, {
      fontFamily: FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fde68a',
      lineSpacing: 8,
      wordWrap: { width: 540 },
    })
    .setAlpha(0);

  const skipHint = scene.add
    .text(width - 28, height - 42, 'CLICK OR PRESS ESC TO FIGHT  ▶', {
      fontFamily: FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#fde047',
    })
    .setOrigin(1, 0.5);

  children.push(dangerTag, eyebrow, heading, sub, skipHint);
  root.add(children);

  scene.tweens.add({ targets: [eyebrow, heading], alpha: 1, delay: 120, duration: 320, ease: 'Quad.Out' });
  scene.tweens.add({ targets: sub, alpha: 1, delay: 300, duration: 320, ease: 'Quad.Out' });

  let closed = false;
  const finish = (): void => {
    if (closed) return;
    closed = true;
    autoTimer.remove(false);
    scene.input.keyboard?.off('keydown-ESC', finish);
    scene.input.keyboard?.off('keydown-SPACE', finish);
    scene.input.keyboard?.off('keydown-ENTER', finish);
    if (root.active) {
      scene.tweens.killTweensOf(root);
      for (const child of root.list) {
        scene.tweens.killTweensOf(child);
      }
      scene.tweens.add({
        targets: root,
        alpha: 0,
        duration: 200,
        onComplete: () => {
          if (root.active) root.destroy(true);
          onComplete?.();
        },
      });
    } else {
      onComplete?.();
    }
  };

  const autoTimer = scene.time.delayedCall(2400, finish);
  bg.on('pointerdown', finish);
  scene.input.keyboard?.on('keydown-ESC', finish);
  scene.input.keyboard?.on('keydown-SPACE', finish);
  scene.input.keyboard?.on('keydown-ENTER', finish);
};
