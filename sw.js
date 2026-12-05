// Shows the "results are posted" alert and opens the app when it's tapped.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || "Score Flight", {
    body: d.body || 'New results are posted.',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  // Leave a note for the app saying what to open (on iPhone the link itself does not always reach the app)
  const note = caches.open('ml-open').then(c => c.put('/__open', new Response(url))).catch(() => {});
  e.waitUntil(note.then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true })).then(wins => {
    for (const w of wins) { if ('focus' in w) { w.postMessage({ open: url }); return w.focus(); } }
    return self.clients.openWindow(url);
  }));
});
