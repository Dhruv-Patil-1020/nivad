import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadClipManifest } from './audio/clips';
import { App } from './App';
import './styles/global.css';
import './styles/home.css';

void loadClipManifest();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
    scope: import.meta.env.BASE_URL,
    updateViaCache: 'none',
  }).catch((error: unknown) => {
    console.warn('Nivad service worker was not registered.', error);
  });
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element #root is missing.');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
