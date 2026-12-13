/// <reference types="vite/client" />

/**
 * PWA install prompt handling. The browser fires `beforeinstallprompt`
 * when the site meets installability criteria (HTTPS, manifest, SW).
 * We cache the event and show our own install button.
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
 * Registers the service worker and sets up the install prompt handler.
 * Call once on app start (e.g. from `src/main.ts`).
 */
export function registerPwa(): void {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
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
