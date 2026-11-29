import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadClipManifest } from './audio/clips';
import { App } from './App';
import './styles/global.css';

void loadClipManifest();

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element #root is missing.');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
