import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { applyTheme, getInitialPreferences } from './lib/palettes.js';
import './styles/theme.css';

const prefs = getInitialPreferences();
applyTheme(prefs.palette, prefs.theme);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);