self.addEventListener('fetch', () => {})
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data.json() } catch { /* plain text */ }
  e.waitUntil(self.registration.showNotification(d.title || 'KW Memorial', { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', data: { url: d.url || '/' } }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const u = (e.notification.data && e.notification.data.url) || '/'
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ('focus' in c) { if ('navigate' in c) c.navigate(u).catch(() => {}); return c.focus() } }
    return clients.openWindow(u)
  }))
})
