// "Add to Home Screen" banner for phones
let ev = null
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; show() })
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent)
const dismissed = () => { try { return localStorage.getItem('a2hs') === '1' } catch { return false } }
function show() {
  if (standalone() || dismissed() || document.getElementById('a2hs')) return
  if (!(ev || ios())) return
  const b = document.createElement('div'); b.id = 'a2hs'
  b.innerHTML = `<img src="/icon-192.png" alt=""><div><b>Add Agents Only to your home screen</b><span>${ev ? 'One tap, opens like an app.' : 'Tap the Share button, then “Add to Home Screen”.'}</span></div>${ev ? '<button id="a2add">Add</button>' : ''}<button class="x" id="a2x" aria-label="Dismiss">×</button>`
  document.body.appendChild(b)
  const off = () => { b.remove(); try { localStorage.setItem('a2hs', '1') } catch {} }
  document.getElementById('a2x').onclick = off
  const a = document.getElementById('a2add'); if (a) a.onclick = async () => { ev.prompt(); await ev.userChoice; off() }
}
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
if (matchMedia('(max-width: 900px)').matches) setTimeout(show, 2500)
