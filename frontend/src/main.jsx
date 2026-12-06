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
      const registration = await navigator.serviceWorker.register(swUrl, { scope: base });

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
