// Service worker : met l'application en cache pour qu'elle s'ouvre sans réseau.
// Les données ne passent jamais par ici : elles restent dans IndexedDB sur l'appareil.
const SCOPE = self.registration.scope;
// un cache par version publiée (principale et bêta partagent le même site)
const CACHE = 'vpa-v8:' + SCOPE;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([SCOPE, SCOPE + 'manifest.webmanifest', SCOPE + 'icon.svg'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && (k.endsWith(':' + SCOPE) || !k.includes(':'))).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // serveur de l'appli (annonce IA, avis, notifications) : jamais mis en cache
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return;
  // la version bêta (sous-dossier beta/) a son propre service worker
  if (url.href.startsWith(SCOPE + 'beta/')) return;
  // Pages publiques (présentation, guides, pages légales) : toujours le réseau, jamais mises en cache
  // à la place de l'appli
  const isApp = url.pathname === new URL(SCOPE).pathname || url.pathname === new URL(SCOPE).pathname + 'index.html';
  if (req.mode === 'navigate' && !isApp) return;
  // Appli : réseau d'abord (pour recevoir les mises à jour), cache si hors ligne
  if (req.mode === 'navigate') {
    e.respondWith(
      // « no-cache » : on revalide toujours auprès du serveur, jamais d'ancienne page en cache HTTP
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          caches.open(CACHE).then((c) => c.put(SCOPE, res.clone()));
          return res;
        })
        .catch(() => caches.match(SCOPE)),
    );
    return;
  }
  // la page elle-même (index.html) n'est jamais servie depuis le cache quand le réseau répond
  if (url.href === SCOPE || url.href === SCOPE + 'index.html') {
    e.respondWith(fetch(req, { cache: 'no-cache' }).catch(() => caches.match(SCOPE)));
    return;
  }
  // Fichiers versionnés et polices : cache d'abord
  if (url.href.startsWith(SCOPE) || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok || res.type === 'opaque') {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// Rapport du matin, appli fermée : le serveur réveille le téléphone (message sans aucune donnée) ; le rapport
// est calculé ICI, sur l'appareil, par le module de l'appli (construit par scripts/build-sw.mjs).
try { importScripts(SCOPE + 'jarvis-rapport.js?v=c63d7be7386c'); } catch (err) { /* absent (développement) : message du serveur */ }

const LANGS = { GB: 'en', ES: 'es', IT: 'it', DE: 'de' };
// réglages recopiés par l'appli dans le pont (IndexedDB « cng-jarvis-pont ») : pays, surveillance, rapport
function bridgeSettings() {
  return new Promise((resolve) => {
    let r;
    try { r = indexedDB.open('cng-jarvis-pont', 1); } catch (err) { resolve(null); return; }
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
    r.onerror = () => resolve(null);
    r.onsuccess = () => {
      const db = r.result;
      try {
        const g = db.transaction('kv').objectStore('kv').get('reglages');
        g.onsuccess = () => { db.close(); resolve(g.result || null); };
        g.onerror = () => { db.close(); resolve(null); };
      } catch (err) { db.close(); resolve(null); }
    };
  });
}
async function morningReport(m) {
  if (!self.cngRapportFactory) return m;
  const settings = await bridgeSettings();
  const pays = settings && settings.pays;
  self.__CNG_PAYS__ = pays || undefined;
  self.__CNG_DICT__ = undefined;
  if (LANGS[pays]) {
    try { self.__CNG_DICT__ = await (await fetch(SCOPE + 'jarvis-langues/' + LANGS[pays] + '.json')).json(); } catch (err) { /* français */ }
  }
  // le module est évalué maintenant, avec le bon pays et la bonne langue
  return self.cngRapportFactory().morningNotification(settings);
}

// Notifications (« Nouvelle tendance », bilan du dimanche, ventes, rapport du matin) envoyées par le serveur de cngapp.com
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { body: e.data && e.data.text() }; }
  const ready = m.type === 'rapport' ? morningReport(m).catch(() => m) : Promise.resolve(m);
  e.waitUntil(ready.then((n) => self.registration.showNotification(n.title || m.title || 'CNG Vinted', {
    body: n.body || '',
    icon: SCOPE + 'icon-192.png',
    badge: SCOPE + 'icon-192.png',
    tag: n.tag || m.tag || undefined,
    data: { url: SCOPE + (n.url || m.url || '') },
  })));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || SCOPE;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const open = cs.find((c) => c.url.startsWith(SCOPE));
    if (open) return open.focus().then(() => open.navigate(target)).catch(() => self.clients.openWindow(target));
    return self.clients.openWindow(target);
  }));
});
