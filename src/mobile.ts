import Phaser from 'phaser';

/**
 * Phone and tablet support for the browser shell.
 *
 * The game is a fixed 1280x720 landscape canvas. On touch devices held upright,
 * index.html shows a "Rotate your device" screen (pure CSS, so it works before
 * JavaScript loads). This module keeps the game in step with it:
 * - pauses the game loop while the rotate screen is up and resumes it after,
 * - re-fits the canvas after rotation (mobile browsers report sizes late),
 * - on the first tap, asks for fullscreen and locks to landscape where the
 *   browser allows it (Android Chrome; iOS ignores both, the overlay still works),
 * - blocks long-press menus and pinch/double-tap zoom over the game.
 */

const PORTRAIT_TOUCH = '(orientation: portrait) and (pointer: coarse)';
const TOUCH = '(pointer: coarse)';

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

export function isTouchDevice(): boolean {
  return window.matchMedia(TOUCH).matches;
}

export function setupMobile(game: Phaser.Game): void {
  const portrait = window.matchMedia(PORTRAIT_TOUCH);
  let pausedForRotate = false;

  const refit = (): void => {
    // Run now and again once the browser has settled the new viewport size.
    game.scale.refresh();
    window.setTimeout(() => game.scale.refresh(), 150);
    window.setTimeout(() => game.scale.refresh(), 500);
  };

  const sync = (): void => {
    if (portrait.matches) {
      if (!game.isPaused) {
        game.pause();
        pausedForRotate = true;
      }
    } else {
      if (pausedForRotate) {
        game.resume();
        pausedForRotate = false;
      }
      refit();
    }
  };

  game.events.once(Phaser.Core.Events.READY, sync);
  portrait.addEventListener('change', sync);
  window.addEventListener('orientationchange', refit);
  window.visualViewport?.addEventListener('resize', refit);

  if (!isTouchDevice()) return;

  const parent = document.getElementById('game');
  const blockMenu = (e: Event): void => e.preventDefault();
  parent?.addEventListener('contextmenu', blockMenu);
  // iOS Safari pinch-zoom ignores user-scalable=no; cancel its gesture events.
  document.addEventListener('gesturestart', blockMenu);
  document.addEventListener('dblclick', blockMenu);

  const enterFullscreen = (): void => {
    const root = document.documentElement;
    if (!document.fullscreenElement && document.fullscreenEnabled && root.requestFullscreen) {
      root
        .requestFullscreen({ navigationUI: 'hide' })
        .then(() => (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape'))
        .then(refit)
        .catch(() => undefined);
    }
  };
  // Fullscreen needs a user gesture: take the first tap.
  document.addEventListener('pointerup', enterFullscreen, { once: true });
}
