import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';

const OfflineContext = createContext(null);

export function OfflineProvider({ children }) {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() =>
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
  );
  const [swUpdateWaiting, setSwUpdateWaiting] = useState(null);

  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(1);

  const addToast = useCallback((message, type = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      addToast('Señal recuperada. Sincronizando tus cambios…', 'success');
    };
    const handleOffline = () => {
      setIsOnline(false);
      addToast('Modo sin conexión activo. Tus cambios se guardarán en este dispositivo.', 'warning');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [addToast]);

  useEffect(() => {
    const onBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      addToast('MiMandado se instaló en tu dispositivo.', 'success');
    };
    const onSwUpdate = (e) => {
      setSwUpdateWaiting(e.detail?.registration || null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('mimandado-sw-update', onSwUpdate);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('mimandado-sw-update', onSwUpdate);
    };
  }, [addToast]);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  }, [deferredPrompt]);

  const applySwUpdate = useCallback(() => {
    if (swUpdateWaiting?.waiting) {
      swUpdateWaiting.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  }, [swUpdateWaiting]);

  const effectivelyOnline = isOnline && !simulatedOffline;

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline((prev) => {
      const next = !prev;
      addToast(
        next
          ? 'Modo Súper (Offline simulado) activado. Prueba agregar y marcar productos.'
          : 'Modo en línea restaurado.',
        next ? 'warning' : 'success'
      );
      return next;
    });
  }, [addToast]);

  return (
    <OfflineContext.Provider
      value={{
        isOnline: effectivelyOnline,
        realOnline: isOnline,
        simulatedOffline,
        toggleSimulatedOffline,
        pendingCount,
        setPendingCount,
        isSyncing,
        setIsSyncing,
        lastSyncedAt,
        setLastSyncedAt,
        canInstall: Boolean(deferredPrompt) && !isInstalled,
        isInstalled,
        promptInstall,
        swUpdateAvailable: Boolean(swUpdateWaiting),
        applySwUpdate,
        toasts,
        addToast,
        dismissToast,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline debe usarse dentro de OfflineProvider');
  return ctx;
}
