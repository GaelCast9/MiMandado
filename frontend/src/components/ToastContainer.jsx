import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useOffline } from '../context/OfflineContext.jsx';

export function ToastContainer() {
  const { toasts, dismissToast } = useOffline();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          <span className="toast-icon">
            {toast.type === 'success' && <CheckCircle2 size={18} />}
            {(toast.type === 'warning' || toast.type === 'error') && <AlertTriangle size={18} />}
            {toast.type === 'info' && <Info size={18} />}
          </span>
          <span className="toast-text">{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Cerrar aviso"
            onClick={() => dismissToast(toast.id)}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
