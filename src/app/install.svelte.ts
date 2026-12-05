/**
 * PWA install. Chrome/Edge/Android fire `beforeinstallprompt`; we keep it and show our own
 * Install button. iOS Safari has no prompt, so we show the Share → Add to Home Screen steps.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const standalone = (): boolean =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const install = $state<{ canPrompt: boolean; installed: boolean; ios: boolean; showIosHelp: boolean }>({
  canPrompt: false,
  installed: standalone(),
  ios,
  showIosHelp: false,
});

let deferred: BeforeInstallPromptEvent | null = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as BeforeInstallPromptEvent;
  install.canPrompt = true;
});

window.addEventListener('appinstalled', () => {
  install.installed = true;
  install.canPrompt = false;
  deferred = null;
});

/** True when we can offer installing: a prompt is waiting, or it's iOS and not yet installed. */
export function installAvailable(): boolean {
  return !install.installed && (install.canPrompt || install.ios);
}

export async function promptInstall(): Promise<void> {
  if (deferred) {
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === 'accepted') install.installed = true;
    deferred = null;
    install.canPrompt = false;
  } else if (install.ios) {
    install.showIosHelp = true;
  }
}
