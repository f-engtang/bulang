import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/smiley-sans/index.css';
import './styles.css';
import App from './App';

// 仅 http(s) 环境注册 Service Worker；Electron 的 file:// 与 Capacitor 原生壳不需要它
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
