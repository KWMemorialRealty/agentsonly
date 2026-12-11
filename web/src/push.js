// Web push helpers: turn notifications on or off for this device, and read what this device supports.
const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))) }
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const fnUrl = (sb) => `${sb.supabaseUrl}/functions/v1/push-send`

export async function status(sb) {
  if (!supported()) return isIos() && !isStandalone() ? 'ios-install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) return 'on' } catch { /* ignore */ }
  return 'off'
}
export async function enable(sb) {
  try { localStorage.removeItem('pushAsk') } catch { /* private mode */ }
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Notifications were not allowed. You can change this in your browser or phone settings.')
  const { publicKey } = await (await fetch(fnUrl(sb))).json()
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) })
  const j = sub.toJSON()
  const { error } = await sb.rpc('push_register', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent })
  if (error) throw error
}
export async function disable(sb) {
  try { localStorage.setItem('pushAsk', JSON.stringify({ never: true })) } catch { /* private mode */ }
  const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription()
  if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
}
export const kick = (sb) => fetch(fnUrl(sb), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {})
