import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/main.css';

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', async () => {
    try {
      const base = import.meta.env.BASE_URL || '/';
      const swUrl = `${base}sw.js`;
      const hadController = Boolean(navigator.serviceWorker.controller);

      const registration = await navigator.serviceWorker.register(swUrl, {
        scope: base,
        updateViaCache: 'none',
      });

      // Recarga una sola vez cuando entra en control un SW nuevo (ideal para iOS PWA)
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            window.dispatchEvent(
              new CustomEvent('mimandado-sw-update', { detail: { registration } })
            );
          }
        });
      });

      // Al volver a abrir la PWA desde segundo plano (iOS) o recuperar señal, busca updates
      const checkForUpdates = () => {
        if (navigator.onLine) {
          registration.update().catch(() => {});
        }
      };

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdates();
        }
      });
      window.addEventListener('online', checkForUpdates);
    } catch (err) {
      console.warn('[pwa] Error registrando Service Worker:', err);
    }
  });
}

registerServiceWorker();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
