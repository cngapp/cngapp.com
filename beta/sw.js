// Ancienne version bêta (supprimée le 15/12/2026) : ce service worker remplace l'ancien sur les
// téléphones des testeurs, efface le cache de la bêta (seulement le sien), se désinstalle et ouvre l'appli.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  const scope = self.registration.scope;
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.endsWith(':' + scope)).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((cs) => Promise.all(cs.map((c) => c.navigate('/').catch(() => null)))),
  );
});
