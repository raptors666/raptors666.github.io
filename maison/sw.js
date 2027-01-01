// L'application s'ouvre même sans internet : réseau d'abord, copie locale en secours.
const CACHE = 'maisonnee-v1';
const FICHIERS = ['./', 'style.css', 'manifest.webmanifest', 'lib/bricolage.woff2', 'lib/peerjs.min.js', 'icones/icone.svg', 'icones/icone-192.png', ...['outils', 'modele', 'routines', 'comprendre', 'ha', 'foyer', 'son', 'services', 'assistant', 'vues', 'main'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('maisonnee-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./'))); });
