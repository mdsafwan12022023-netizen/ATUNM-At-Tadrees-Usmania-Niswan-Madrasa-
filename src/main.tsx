import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ERP_BUILD_TAG } from './buildInfo';
import App from './App.tsx';
import './index.css';

let reloadingForSwUpdate = false;

async function clearOutdatedCachesAndReload(targetTag: string) {
  try {
    if (sessionStorage.getItem('erp_reloaded_for_tag') === targetTag) return;
    sessionStorage.setItem('erp_reloaded_for_tag', targetTag);
    // Clear HTTP/Workbox caches only — NEVER touch IndexedDB so Firebase offline auth & local DB stay intact
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch {
    // ignore cleanup failures
  }
  window.location.reload();
}

async function checkServerVersionMismatch() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  try {
    const res = await fetch(`/api/version?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as { buildTag?: string };
    if (data.buildTag && data.buildTag !== ERP_BUILD_TAG) {
      await clearOutdatedCachesAndReload(data.buildTag);
    }
  } catch {
    // Ignore offline/network errors
  }
}

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForSwUpdate) return;
    reloadingForSwUpdate = true;
    window.location.reload();
  });
}

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateSW(true);
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    registration.update().catch(() => {});
    checkServerVersionMismatch();
    const checkUpdate = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        registration.update().catch(() => {});
        checkServerVersionMismatch();
      }
    };
    document.addEventListener('visibilitychange', checkUpdate);
    window.setInterval(() => {
      if (navigator.onLine) {
        registration.update().catch(() => {});
        checkServerVersionMismatch();
      }
    }, 60_000);
  },
});

checkServerVersionMismatch();

createRoot(document.getElementById('root')!).render(<App />);
