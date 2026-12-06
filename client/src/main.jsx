import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { AuthProvider } from './context/AuthContext';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const notifyIfUpdateWaiting = (registration) => {
      if (!registration.waiting || !navigator.serviceWorker.controller) return;
      window.dispatchEvent(new CustomEvent('campuspulse:pwa-update', { detail: registration }));
    };

    navigator.serviceWorker.register(`/sw.js?v=${__CAMPUSPULSE_BUILD_ID__}`, { updateViaCache: 'none' }).then((registration) => {
      notifyIfUpdateWaiting(registration);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => notifyIfUpdateWaiting(registration));
      });

      const checkForUpdate = () => {
        if (document.visibilityState !== 'visible') return;
        registration.update().catch((error) => {
          console.warn('CampusPulse could not check for an application update.', error);
        });
      };
      document.addEventListener('visibilitychange', checkForUpdate);
      window.addEventListener('online', checkForUpdate);
    }).catch((error) => {
      console.error('CampusPulse offline support could not be enabled.', error);
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
