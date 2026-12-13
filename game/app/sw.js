// (S02 12/12) service worker mínimo: solo para que el navegador ofrezca "Agregar a la pantalla de inicio" (PWA).
// No guarda nada ni toca los pedidos (no llama a respondWith): el juego se baja igual que siempre.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
