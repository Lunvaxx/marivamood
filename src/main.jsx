import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { applyCustomAppIcon, loadSavedAppIconConfig } from './lib/appIconCustomizer.js';
import './styles/theme.css';

applyCustomAppIcon(loadSavedAppIconConfig());

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);