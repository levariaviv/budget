import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

if (!window.crypto?.subtle || !window.indexedDB) {
  document.getElementById('root').textContent = 'This browser cannot store encrypted data. Open the app in Safari on iOS 16 or later.';
} else {
  createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});
}
