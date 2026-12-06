import { WifiOff, RefreshCw, CloudUpload, Sparkles } from 'lucide-react';
import { useOffline } from '../context/OfflineContext.jsx';

export function OfflineBanner({ onSyncNow }) {
  const {
    isOnline,
    simulatedOffline,
    toggleSimulatedOffline,
    pendingCount,
    isSyncing,
    swUpdateAvailable,
    applySwUpdate,
  } = useOffline();

  return (
    <div className="banner-stack">
      {swUpdateAvailable && (
        <div className="status-banner banner-info" role="status">
          <div className="banner-content">
            <Sparkles size={18} />
            <span>Hay una nueva versión de MiMandado disponible.</span>
          </div>
          <button type="button" className="btn-banner" onClick={applySwUpdate}>
            Actualizar ahora
          </button>
        </div>
      )}

      {!isOnline && (
        <div className="status-banner banner-offline" role="alert">
          <div className="banner-content">
            <WifiOff size={18} />
            <div>
              <strong>
                {simulatedOffline ? 'Modo sin conexión (simulado)' : 'Estás sin conexión a internet'}
              </strong>
              <span className="banner-sub">
                {' '}
                — Puedes agregar y marcar productos; se guardarán localmente
                {pendingCount > 0 ? ` (${pendingCount} ${pendingCount === 1 ? 'cambio pendiente' : 'cambios pendientes'})` : ''}.
              </span>
            </div>
          </div>
          {simulatedOffline && (
            <button type="button" className="btn-banner" onClick={toggleSimulatedOffline}>
              Reconectar
            </button>
          )}
        </div>
      )}

      {isOnline && pendingCount > 0 && (
        <div className="status-banner banner-sync" role="status">
          <div className="banner-content">
            <CloudUpload size={18} />
            <span>
              Tienes <strong>{pendingCount}</strong>{' '}
              {pendingCount === 1 ? 'cambio pendiente' : 'cambios pendientes'} por sincronizar con el servidor.
            </span>
          </div>
          {onSyncNow && (
            <button
              type="button"
              className="btn-banner"
              onClick={onSyncNow}
              disabled={isSyncing}
            >
              <RefreshCw size={14} className={isSyncing ? 'spin' : ''} />
              {isSyncing ? 'Sincronizando…' : 'Sincronizar'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
