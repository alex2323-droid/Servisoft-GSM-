import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { CANONICAL_WEB_ORIGIN, isTemporaryVercelPreviewHost } from './firebase';

// Redirect temporary Vercel preview deployment URLs to the permanently authorized production domain
// so Google Sign-In never stalls on an unauthorized preview host.
if (typeof window !== 'undefined' && isTemporaryVercelPreviewHost(window.location.hostname)) {
  const targetUrl = `${CANONICAL_WEB_ORIGIN}${window.location.pathname}${window.location.search}${window.location.hash}`;
  window.location.replace(targetUrl);
} else {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Service worker registration optional in dev preview
      });
    });
  }

  createRoot(document.getElementById('root')!).render(<App />);
}
