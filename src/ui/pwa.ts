/// <reference types="vite/client" />

/**
 * PWA install prompt & automatic update handling (browser-only, so it lives
 * in src/ui rather than the headless src/core).
 * - Registers `/sw.js` and checks for updates on launch and when returning to the window.
 * - Automatically reloads once when a newly deployed service worker takes control,
 *   so installed desktop/mobile PWAs stay up to date without reinstalling.
 */
declare global {
  interface Window {
    deferredInstallPrompt: BeforeInstallPromptEvent | null;
  }
}

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
  prompt(): Promise<void>;
}

/**
 * Registers the service worker, wires automatic updates, and captures the install prompt.
 * Call once on app start (e.g. from `src/main.ts`).
 */
export function registerPwa(): void {
  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        // Check for a fresh deploy immediately and whenever the player returns to the app.
        void reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {
        // SW registration failed (offline, private mode, etc.) — app still works.
      });
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    const promptEvent = e as BeforeInstallPromptEvent;
    promptEvent.preventDefault();
    window.deferredInstallPrompt = promptEvent;
    window.dispatchEvent(new CustomEvent('pwa-installable'));
  });

  window.addEventListener('appinstalled', () => {
    window.deferredInstallPrompt = null;
    window.dispatchEvent(new CustomEvent('pwa-installed'));
  });
}

/**
 * Triggers the native browser install prompt. Returns true if the prompt
 * was shown (whether accepted or dismissed).
 */
export async function triggerPwaInstall(): Promise<boolean> {
  const event = window.deferredInstallPrompt;
  if (!event) return false;
  window.deferredInstallPrompt = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === 'accepted';
}

/** True if a PWA install is available (user hasn't installed yet and prompt was captured). */
export function isPwaInstallable(): boolean {
  return window.deferredInstallPrompt !== null;
}
