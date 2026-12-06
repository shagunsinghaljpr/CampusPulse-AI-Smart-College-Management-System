import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';

function isStandaloneApp() {
  return Boolean(window.campusPulseDesktop) ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
}

export default function PwaExperience() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [installError, setInstallError] = useState('');
  const [isInstalled, setIsInstalled] = useState(isStandaloneApp);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [connectionRestored, setConnectionRestored] = useState(false);
  const [updateRegistration, setUpdateRegistration] = useState(null);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const reloadAfterUpdate = useRef(false);

  useEffect(() => {
    let wasOffline = !navigator.onLine;
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const handleInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setInstallHelpOpen(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      if (wasOffline) {
        wasOffline = false;
        setConnectionRestored(true);
      }
    };
    const handleOffline = () => {
      wasOffline = true;
      setIsOnline(false);
      setConnectionRestored(false);
    };
    const handleUpdateReady = (event) => {
      const registration = event.detail;
      if (registration?.waiting) setUpdateRegistration(registration);
    };
    const handleControllerChange = () => {
      if (!reloadAfterUpdate.current) return;
      reloadAfterUpdate.current = false;
      window.location.reload();
    };
    const handleDisplayMode = () => {
      if (displayMode.matches || window.navigator.standalone === true) setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('campuspulse:pwa-update', handleUpdateReady);
    navigator.serviceWorker?.addEventListener('controllerchange', handleControllerChange);
    displayMode.addEventListener('change', handleDisplayMode);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('campuspulse:pwa-update', handleUpdateReady);
      navigator.serviceWorker?.removeEventListener('controllerchange', handleControllerChange);
      displayMode.removeEventListener('change', handleDisplayMode);
    };
  }, []);

  useEffect(() => {
    if (!installHelpOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setInstallHelpOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [installHelpOpen]);

  const startInstall = async () => {
    setInstallError('');
    if (!installPrompt) {
      setInstallHelpOpen(true);
      return;
    }

    const prompt = installPrompt;
    setInstallPrompt(null);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') setIsInstalled(true);
    } catch (error) {
      console.error('CampusPulse installation prompt failed.', error);
      setInstallError('The browser could not start installation. Use its menu to install CampusPulse.');
    }
  };

  const applyUpdate = () => {
    if (!updateRegistration?.waiting) {
      setUpdateRegistration(null);
      return;
    }
    reloadAfterUpdate.current = true;
    setApplyingUpdate(true);
    updateRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
  };

  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  const isAndroid = /android/i.test(window.navigator.userAgent);

  return (
    <div className="pwa-experience">
      {!isOnline && (
        <div className="pwa-status-card" role="status">
          <WifiOff size={17} />
          <span>You are offline. CampusPulse will reconnect when internet access returns.</span>
          <button type="button" onClick={() => window.location.reload()} disabled={!navigator.onLine}>
            Retry
          </button>
        </div>
      )}
      {isOnline && connectionRestored && (
        <div className="pwa-status-card is-online" role="status">
          <span>Connection restored.</span>
          <button type="button" onClick={() => window.location.reload()}>Retry CampusPulse</button>
          <button type="button" className="pwa-dismiss" aria-label="Dismiss connection message" onClick={() => setConnectionRestored(false)}>
            <X size={15} />
          </button>
        </div>
      )}
      {updateRegistration && (
        <div className="pwa-status-card is-update" role="status">
          <span>A CampusPulse update is ready.</span>
          <button type="button" onClick={applyUpdate} disabled={applyingUpdate}>
            <RefreshCw size={14} /> {applyingUpdate ? 'Updating…' : 'Update now'}
          </button>
        </div>
      )}
      {installError && <p className="pwa-install-error" role="alert">{installError}</p>}
      {!isInstalled && (
        <button type="button" className="pwa-install-button" onClick={startInstall}>
          <Download size={16} /> Install App
        </button>
      )}

      {installHelpOpen && (
        <div className="pwa-help-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setInstallHelpOpen(false);
        }}>
          <section className="pwa-help-dialog" role="dialog" aria-modal="true" aria-labelledby="pwa-help-title">
            <button type="button" className="pwa-help-close" aria-label="Close install instructions" onClick={() => setInstallHelpOpen(false)}>
              <X size={18} />
            </button>
            <img src="/campuspulse-logo.jpeg" alt="" width="56" height="56" />
            <h2 id="pwa-help-title">Install CampusPulse</h2>
            <p>
              {isIOS
                ? 'In Safari, tap Share, then choose Add to Home Screen.'
                : isAndroid
                  ? 'In Chrome, open the menu and choose Install app or Add to Home screen.'
                  : 'In Chrome or Edge, open the browser menu and choose Install CampusPulse AI.'}
            </p>
            <p className="pwa-help-note">Installation is available when this site is served securely over HTTPS or from localhost.</p>
            <button type="button" className="primary-btn" onClick={() => setInstallHelpOpen(false)}>Got it</button>
          </section>
        </div>
      )}
    </div>
  );
}
