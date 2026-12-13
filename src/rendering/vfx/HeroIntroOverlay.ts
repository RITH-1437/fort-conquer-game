import Phaser from 'phaser';
import { hasHeroRankSprite, heroRankTextureKey } from '@rendering/entities/index.ts';
import { heroRankFor } from '@ui/profile/profile.ts';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const INTRO_SEEN_KEY = 'fort-conquer.archerIntroSeen';
const GOOGLE_FLOW_VIDEO_URL = '/assets/videos/archer-intro.mp4';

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

const tryPlayGoogleFlowVideo = async (onComplete: () => void): Promise<boolean> => {
  if (typeof globalThis.document === 'undefined' || typeof globalThis.fetch !== 'function') return false;
  try {
    const res = await fetch(GOOGLE_FLOW_VIDEO_URL, { method: 'HEAD' });
    const ct = res.headers.get('content-type') ?? '';
    if (!res.ok || !ct.toLowerCase().includes('video')) return false;
  } catch {
    return false;
  }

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
  video.src = GOOGLE_FLOW_VIDEO_URL;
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
    markArcherIntroSeen();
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
 * - If a Google Flow MP4 video exists at `public/assets/videos/archer-intro.mp4`, plays it full-screen.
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

  void tryPlayGoogleFlowVideo(doneCb).then((playedVideo) => {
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
