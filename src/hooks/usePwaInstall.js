import { useState, useEffect, useCallback } from 'react';

function detectIosDevice() {
  if (typeof navigator === 'undefined') return false;
  const userAgent = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(userAgent)) return true;
  return userAgent.includes('Mac') && navigator.maxTouchPoints > 1;
}

/**
 * Captures `beforeinstallprompt` to offer native PWA installation on Android/desktop
 * and exposes `isIosInstallable` for Safari iOS Add-to-Home-Screen guidance.
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos] = useState(detectIosDevice);

  useEffect(() => {
    const isRunningStandalone =
      Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;

    if (isRunningStandalone) {
      setIsInstalled(true);
      return undefined;
    }

    const handleBeforeInstallPrompt = (installEvent) => {
      installEvent.preventDefault();
      setDeferredPrompt(installEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  }, [deferredPrompt]);

  return {
    canInstall: Boolean(deferredPrompt) && !isInstalled,
    isIosInstallable: isIos && !isInstalled && !deferredPrompt,
    isInstalled,
    promptInstall,
  };
}
