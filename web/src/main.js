import { createClient } from '@supabase/supabase-js'
import './install.js'

const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
const app = document.getElementById('app')
const TZ = 'America/Chicago'
const esc = (s = '') => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '#')
const d = (x, o) => new Date(x).toLocaleString('en-US', { timeZone: TZ, ...o })
const fDay = x => d(x, { weekday: 'short', month: 'short', day: 'numeric' })
const fTime = x => d(x, { hour: 'numeric', minute: '2-digit' })
const fFull = x => `${fDay(x)} · ${fTime(x)}`
const dayKey = x => d(x, { year: 'numeric', month: '2-digit', day: '2-digit' })

const PREVIEW = import.meta.env.VITE_PREVIEW === 'true'
let session = null, me = null // me = contact row once signed in and claimed

const ICON = {
  agents: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6"/><path d="M16 5a3.5 3.5 0 010 7M18 14c2.5.7 3.5 2.7 3.5 6"/>',
  reserve: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 14l3 3 5-6"/>',
  office: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2"/>',
  resources: '<path d="M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  command: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 21h8M12 16v5"/>',
  exclusives: '<path d="M3 11l9-8 9 8v10H3z"/><path d="M9 21v-6h6v6M12 8v3"/>',
  oh: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
  events: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  pay: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  tech: '<path d="M14.7 6.3a4 4 0 00-5 5L3 18l3 3 6.7-6.7a4 4 0 005-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  group: '<path d="M4 5h16v11H9l-5 4z"/>',
  handshake: '<path d="M2 12l5-5 4 2 4-2 7 6-4 5-4 1-3-2-3 1z"/>',
  school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 .5c0 1.7-2.5 2-2.5 3.5M12 17v.5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  star: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
  megaphone: '<path d="M3 11v3a1 1 0 001 1h2l4 4V6L6 10H4a1 1 0 00-1 1z"/><path d="M14 8a5 5 0 010 8M17 5a9 9 0 010 14"/>',
  print: '<path d="M7 9V3h10v6M7 17H5a2 2 0 01-2-2v-4a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2h-2"/><rect x="7" y="14" width="10" height="7"/>',
}
const sic = (k, c = '') => `<span class="sic ${c}">${ic(k)}</span>`
const ic = k => `<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`

// One menu drives the desktop dropdowns, the phone drawer and the page links. [label, href, sub-label?]
const MENU = [
  ['Departments', null, [
    ['Divisions', null, 'Specialty areas with their own team and tools'],
    ['Luxury', '#/dept/luxury', 'High-end clients, photography and marketing'],
    ['Commercial', '#/dept/commercial', 'Office, retail, industrial, land and investment'],
    ['International', '#/dept/international', 'Relocation and agents who speak your language'],
    ['Departments', null, 'Who to ask, and what each team offers'],
    ['Accounting', '#/dept/accounting', 'Commission, transaction and billing questions'],
    ['Agent Success', '#/dept/agent-success', 'Orientation, Meet & Greet, Road Map and courses'],
    ['Marketing, Events & Operations', '#/dept/marketing', 'Branding, events and office operations'],
    ['Risk & Compliance', '#/dept/compliance', 'Contracts, compliance and legal help'],
    ['Technology', '#/dept/technology', 'KW Command, tools and tech support'],
    ['Leadership', null, 'The people who guide the market center'],
    ['Leadership Team', '#/page/leadership', 'Our leaders and support team, and who to call'],
    ['Agent Leadership Council', '#/page/alc', 'Peer leaders, their committees and meetings'],
    ['More', null, ''],
    ['All departments and divisions', '#/dept', 'Everything in one place'],
    ['Preferred Partners', '#/partners', 'Our vetted partners and any agent offers']]],
  ['Calendar', null, [['Calendar', '#/calendar', 'What is happening now and next: list, month, print'], ['Events', '#/events', 'Register for classes and events']]],
  ['Reserve', '#/reserve', null],
  ['Documents', '#/documents', null],
  ['Directory', '#/agents', null],
  ['Office Information', null, [
    ['The office', null, ''],
    ['Office Information', '#/page/office', 'Address, hours, Wi-Fi and building access'],
    ['Brokerage Information', '#/page/brokerage', 'License numbers, broker of record and boards'],
    ['Who we are', null, ''],
    ['Culture', '#/page/culture', 'What we stand for and how we show up'],
    ['MVVBP', '#/page/mvvbp', 'Mission, vision, values, beliefs, perspective'],
    ['KW MAC', '#/page/kwmac', 'KW Memorial Assisting Communities: giving back']]],
  ['Resources', null, [
    ['Find anything', null, ''],
    ['All resources', '#/help', 'Every link and form, by what you need to do'],
    ['KW Logos', '#/documents?f=cb802a5e-7214-4d5f-9081-236d8837769b', 'Logo files for every division'],
    ['Safety', '#/page/safety', 'Emergency help and safe-showing habits'],
    ['Work with other agents', null, ''],
    ['Open House Exchange', '#/openhouses', 'Host or find open houses'],
    ['Showing Agents', '#/showing', 'Find, rate or become a showing agent'],
    ['Memorial Exclusives', '#/offmarket', 'Off-market listings, agents only'],
    ['Learn', null, ''],
    ['Road Map', '#/page/roadmap', 'New agent checklist, team and first 90 days'],
    ['Courses', '#/courses', 'Required and optional training'],
    ['Training Videos', '#/videos', 'Watch on your schedule']]],
  ['Command', 'https://agent.kw.com', null],
]
const PAGES = { leadership: 'Leadership', culture: 'Culture', kwmac: 'KW MAC', mvvbp: 'MVVBP', roadmap: 'Road Map', matterport: '3D Tours', 'marketing-services': 'Marketing + Branding', safety: 'Safety', alc: 'Agent Leadership Council', brokerage: 'Brokerage Information', documents: 'Documents', office: 'Office Information' }
const isExt = h => /^(https?:|tel:|mailto:)/i.test(h)
const lk = (t, h, sub) => `<a href="${esc(h)}" ${/^https?:/i.test(h) ? 'target="_blank" rel="noopener"' : ''}>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</a>`

const TILES = [
  ['Calendar', '#/calendar', 'calendar'], ['Reserve', '#/reserve', 'reserve'], ['Directory', '#/agents', 'agents'], ['Showing Agents', '#/showing', 'agents'], ['Documents', '#/documents', 'doc'],
  ['Departments', '#/dept', 'office'], ['Office Information', '#/page/office', 'resources'], ['Open Houses', '#/openhouses', 'oh'], ['Memorial Exclusives', '#/offmarket', 'exclusives'], ['Courses', '#/courses', 'school'], ['Resources', '#/help', 'help'],
  ['Events', '#/events', 'events'], ['Command', 'https://agent.kw.com', 'command'], ['Preferred Partners', '#/partners', 'handshake'], ['Training Videos', '#/videos', 'play'],
  ['Get Paid', '#/dept/accounting', 'pay'], ['Compliance', '#/dept/compliance', 'shield'], ['Tech Help', '#/dept/technology', 'tech'],
  ['Community', '#/help/Community and social', 'group'],
]

// Turns a division's stored text into cards and numbered steps.
function divBody(html) {
  const t = document.createElement('div'); t.innerHTML = html; const out = []
  ;[...t.childNodes].forEach(n => {
    if (n.nodeType !== 1) return
    const tag = n.tagName
    if (tag === 'H3') { out.push({ h: n.textContent, items: null, kind: '' }); return }
    const last = out[out.length - 1]
    if ((tag === 'UL' || tag === 'OL') && last && last.h && !last.items) { last.items = [...n.children].map(li => li.innerHTML); last.kind = tag; return }
    out.push({ raw: n.outerHTML })
  })
  return out.map(x => x.raw ? (x.raw.startsWith('<p') && out.indexOf(x) === 0 ? x.raw.replace('<p', '<p class="dv-lead"') : x.raw)
    : x.kind === 'OL' ? `<h3>${x.h}</h3><ol class="dv-steps">${x.items.map(i => `<li><span>${i}</span></li>`).join('')}</ol>`
    : x.items ? `<h3>${x.h}</h3><div class="dv-cards">${x.items.map(i => `<div class="dv-card">${i}</div>`).join('')}</div>` : `<h3>${x.h}</h3>`).join('')
}

const c0 = { isAdmin: false }
document.addEventListener('click', async e => { const t = e.target.closest('[data-msgmc]'); if (!t) return; e.preventDefault(); const mod = await import('./messages.js'); mod.openCompose(ctx()) })
const ctx = () => ({ get isAdmin() { return c0.isAdmin }, sb, app, esc, safeUrl, d, fDay, fTime, fFull, dayKey, ic, me, PREVIEW, need, lockedNote, empty, refresh, route })

async function refresh() {
  const { data } = await sb.auth.getSession()
  session = data.session; me = null
  if (session) {
    const { data: id, error } = await sb.rpc('claim_contact')
    if (!error && id) { const { data: c } = await sb.from('contacts').select('id,first_name,last_name,email,phone,photo_url,job_title').eq('id', id).maybeSingle(); me = c }
    if (me) await prefsLoad()
  }
  const open = me || PREVIEW
  document.getElementById('menu').innerHTML = open ? MENU.map(([t, h, kids]) => kids
    ? `<div class="mi"><button type="button" aria-haspopup="true">${t}</button><div class="dd">${kids.map(([a, b, c]) => b ? lk(a, b, c) : `<div class="ddh">${a}</div>`).join('')}</div></div>`
    : `<div class="mi">${lk(t, h)}</div>`).join('') : `<div class="mi"><a href="#/calendar">Calendar</a></div><div class="mi"><a href="#/events">Events</a></div>`
  const init = me ? ((me.first_name || '?')[0] + (me.last_name || '')[0]).toUpperCase() : ''
  document.getElementById('tools').innerHTML = `<button class="ibtn" id="sbtn" aria-label="Search">${ic('search')}<span class="sl">Search everything…</span><kbd class="sk">/</kbd></button><div class="trt">` + (me ? `<div class="helpwrap"><button class="ibtn" id="hlp" aria-label="Need help?" aria-haspopup="true">${ic('help')}<span class="hl">Help</span></button><div class="helpdd" id="hlpd" hidden><b>How can we help?</b><input id="hq" type="search" placeholder="Search everything: logos, forms, people, classes…" autocomplete="off" aria-label="Search help"><div id="hr" class="hres"></div><div id="hmain"><div class="hh">Common tasks</div><div class="htasks">${HELP_TASKS.slice(0, 8).map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</div><div class="hh">Talk to a person</div><a href="tel:+12814080214">Contract hotline<small>Call 281-408-0214 for contract questions</small></a><a href="tel:+17134619393">Front desk<small>713-461-9393 · Mon to Fri, 8:30 am to 5:30 pm</small></a><a href="mailto:it-admin@kwmemorial.com?subject=KW%20Memorial%20Support%20Request">Tech support<small>Computer, printer, logins · it-admin@kwmemorial.com</small></a><a href="mailto:compliance@kwmemorial.com">Compliance<small>Contracts and risk · compliance@kwmemorial.com</small></a><a href="mailto:legal@kwmemorial.com">Legal<small>legal@kwmemorial.com</small></a><a href="mailto:agentservices@kwmemorial.com">Agent services<small>agentservices@kwmemorial.com</small></a><a href="https://calendar.google.com/calendar/u/0/appointments/schedules/AcZssZ2zzVYmXf2nTgqdRmQYOIgjWyE8TE8E6gXoPZk-Ebpj3j3A1wYb-8BXYpPZR4x_8uSxQS91FXtW" target="_blank" rel="noopener">Marketing help with Vanessa<small>Schedule a call with our Virtual Marketing Assistant</small></a><div class="hh">Something not working on this site?</div><a href="#" id="hrep">Report a problem<small>Opens an email to tech support with this page filled in</small></a><a href="#/help" class="all">All resources</a></div></div></div>` : '') + (me
    ? `<div class="acct"><button class="av" aria-label="Account" aria-haspopup="true">${me.photo_url ? `<img src="${esc(me.photo_url)}" alt="">` : esc(init)}</button><div class="dd"><a href="#/me">My Profile<small>${esc(me.first_name || '')} ${esc(me.last_name || '')}</small></a><a href="#/" data-msgmc>Message the Market Center<small>Email all agents · 2 per week</small></a><a href="#/myevents">My Events</a><a href="#/reserve">Reservations</a><a href="#/settings">Settings</a><a href="#/" id="out">Sign out</a></div></div>`
    : '<a class="btn" href="#/login">Sign in</a>') + '</div>'
  { const h = document.getElementById('hlp'), p = document.getElementById('hlpd')
    if (h) {
      h.onclick = e => { e.stopPropagation(); p.hidden = !p.hidden; if (!p.hidden && window.innerWidth > 900) document.getElementById('hq')?.focus() }
      p.addEventListener('click', e => { if (e.target.closest('a') && e.target.id !== 'hrep') p.hidden = true })
      const q = document.getElementById('hq'), r = document.getElementById('hr'), mn = document.getElementById('hmain')
      let ht; q.oninput = () => { clearTimeout(ht); const s = q.value.trim(); if (!s) { r.innerHTML = ''; mn.hidden = false; return } mn.hidden = true; ht = setTimeout(async () => { const html = await runSearch(s); if (q.value.trim() === s) r.innerHTML = html }, 200) }
      document.getElementById('hrep').onclick = e => { e.preventDefault(); location.href = 'mailto:it-admin@kwmemorial.com?subject=' + encodeURIComponent('Agents Only problem') + '&body=' + encodeURIComponent('What were you trying to do?\n\n\nWhat happened?\n\n\nPage: ' + location.href + '\nDevice: ' + navigator.userAgent) }
    } }
  document.getElementById('drawerpn').innerHTML = `<p><a href="#/"><img src="/logo.png" alt="" style="height:44px"></a></p>` + (open ? MENU.map(([t, h, kids]) => kids ? `<details><summary>${t}</summary>${kids.map(([a, b]) => b ? lk(a, b) : `<div class="ddh">${a}</div>`).join('')}</details>` : `<details open><summary style="list-style:none">${lk(t, h)}</summary></details>`).join('') : '') + (me ? '<details open><summary style="list-style:none"><a href="#/me">My Profile</a></summary></details>' : '<p><a class="btn" href="#/login">Sign in</a></p>')
  const tab = (h, l, i) => `<a href="${h}">${ic(i)}${l}</a>`
  document.getElementById('tabbar').innerHTML = tab('#/', 'Home', 'home') + tab('#/calendar', 'Calendar', 'calendar') + tab('#/agents', 'Directory', 'agents') + tab('#/reserve', 'Reserve', 'reserve') + (open ? '<a href="#/more" id="moretab">' + ic('more') + 'More</a>' : tab('#/login', 'Sign in', 'user'))
  document.getElementById('moretab')?.addEventListener('click', e => { e.preventDefault(); drawer.classList.add('open') })
  document.getElementById('out')?.addEventListener('click', async e => { e.preventDefault(); await sb.auth.signOut(); location.hash = '#/' })
  document.getElementById('sbtn')?.addEventListener('click', openSearch)
  if (me) sb.rpc('is_admin').then(({ data: ok }) => { if (ok && !document.querySelector('#menu a[href="#/admin"]')) document.getElementById('menu').insertAdjacentHTML('beforeend', '<div class="mi"><a href="#/admin">Admin</a></div>'); const dp = document.getElementById('drawerpn'); if (dp && !dp.querySelector('a[href="#/admin"]')) { const mp = dp.querySelector('a[href="#/me"]')?.closest('details'); const h = '<details open><summary style="list-style:none"><a href="#/admin">Admin</a></summary></details>'; mp ? mp.insertAdjacentHTML('beforebegin', h) : dp.insertAdjacentHTML('beforeend', h) } const dd = document.querySelector('.acct .dd'); if (dd && !dd.querySelector('a[href="#/admin"]')) dd.insertAdjacentHTML('afterbegin', '<a href="#/admin">Admin<small>Manage the site</small></a>') })
}
const drawer = document.getElementById('drawer')
document.getElementById('burger').onclick = () => drawer.classList.add('open')
drawer.addEventListener('click', e => { if (e.target === drawer || e.target.closest('a')) drawer.classList.remove('open') })

const lockedNote = t => `<div class="card"><b>Preview mode.</b> ${t} Sign-in is not switched on yet.</div>`
const need = () => {
  if (me || PREVIEW) return true
  app.innerHTML = `<div class="empty"><img src="/logo.png" alt=""><h2 style="display:block">Members only</h2><p class="muted">This section is for KW Memorial agents.</p><a class="btn" href="#/login">Sign in</a></div>`
  return false
}
const greet = () => { const h = +d(new Date(), { hour: 'numeric', hour12: false }); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }
const empty = t => `<p class="muted">${t}</p>`

async function upcoming(limit = 40) {
  const now = new Date().toISOString()
  const [{ data: ev }, { data: cal }] = await Promise.all([
    sb.from('events').select('id,slug,title,starts_at,ends_at,location,image_url').gte('ends_at', now).order('starts_at').limit(limit),
    (me || PREVIEW) ? sb.from('calendar_events').select('id,title,starts_at,ends_at,location,url,category').gte('ends_at', now).order('starts_at').limit(limit) : Promise.resolve({ data: [] }),
  ])
  const evKeys = new Set((ev || []).map(e => new Date(e.starts_at).getTime() + '|' + (e.location || '').toLowerCase()))
  const tidy = (cal || []).filter(c => !evKeys.has(new Date(c.starts_at).getTime() + '|' + (c.location || '').toLowerCase()))
    .map(c => (/^private event/i.test(c.title) ? { ...c, title: 'Private event (room reserved)' } : c))
  return { ev: ev || [], cal: tidy }
}

const DEFAULT_TILES = ['Calendar', 'Reserve', 'Directory', 'Documents', 'Departments', 'Office Information', 'Open Houses', 'Memorial Exclusives', 'Courses', 'Resources']
const tilesGet = () => { try { const v = JSON.parse(localStorage.getItem('tiles') || 'null'); return Array.isArray(v) ? v.map(x => x === 'Agents' ? 'Directory' : x === 'Office' ? 'Office Information' : x === 'Help & resources' ? 'Resources' : x === 'Exclusives' ? 'Memorial Exclusives' : x) : DEFAULT_TILES } catch { return DEFAULT_TILES } }
const tilesSet = a => { try { localStorage.setItem('tiles', JSON.stringify(a)) } catch { /* private mode */ } prefsSave() }
let tileEdit = false
const welcomed = () => { try { return localStorage.getItem('welcomed') === '1' } catch { return true } }
const pinsGet = () => { try { return JSON.parse(localStorage.getItem('pins') || '[]').map(x => x === 'Help & resources' ? 'Resources' : x) } catch { return [] } }
const pinsSet = a => { try { localStorage.setItem('pins', JSON.stringify(a)) } catch { /* private mode */ } prefsSave() }
const PREF_KEYS = ['tiles', 'pins', 'welcomed', 'annDone', 'annAck']
let prefTimer = null
function prefsSave() {
  if (!me) return
  clearTimeout(prefTimer)
  prefTimer = setTimeout(() => {
    const data = {}; try { PREF_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) data[k] = v }) } catch { return }
    sb.from('user_prefs').upsert({ contact_id: me.id, data, updated_at: new Date().toISOString() }).then(() => {})
  }, 400)
}
async function prefsLoad() {
  if (!me) return
  const { data: row } = await sb.from('user_prefs').select('data').eq('contact_id', me.id).maybeSingle()
  if (row?.data) { try { PREF_KEYS.forEach(k => { if (row.data[k] != null) localStorage.setItem(k, row.data[k]) }) } catch { /* private mode */ } }
  const have = row?.data || {}; let missing = false; try { PREF_KEYS.forEach(k => { if (have[k] == null && localStorage.getItem(k) != null) missing = true }) } catch { /* private mode */ }
  if (!row || missing) prefsSave()
}
const tileHtml = ([t, h, i], pinned) => `<div class="tilewrap"><a class="tile" href="${esc(h)}" ${/^https?:/i.test(h) ? 'target="_blank" rel="noopener"' : ''}>${ic(i)}<span>${t}</span></a><button class="pin ${pinned ? 'on' : ''}" data-pin="${t}" title="${pinned ? 'Unpin' : 'Pin to top'}" aria-label="Pin ${t}">★</button></div>`

const annDismissed = () => { try { return JSON.parse(localStorage.getItem('annDone') || '[]') } catch { return [] } }
async function announcementBar(isAdmin) {
  const nowIso = new Date().toISOString()
  const { data } = await sb.from('announcements').select('*').lte('starts_at', nowIso).or(`ends_at.is.null,ends_at.gt.${nowIso}`).order('created_at', { ascending: false }).limit(5)
  const gone = annDismissed()
  const rows = (data || []).filter(x => !gone.includes(x.id))
  const add = isAdmin ? `<a class="annadd" href="#/admin/announcements">+ Post an announcement</a>` : ''
  return rows.map(x => `<div class="annc ${x.tone === 'urgent' ? 'urgent' : ''}" data-ann="${x.id}">${sic('megaphone', x.tone === 'urgent' ? 'cal' : 'lst')}<div class="at"><b>${esc(x.title)}</b>${x.body ? `<span>${esc(x.body)}</span>` : ''}</div>${x.link_url ? `<a class="btn ghost" href="${esc(x.link_url)}" ${/^https?:/i.test(x.link_url) ? 'target="_blank" rel="noopener"' : ''}>${esc(x.link_label || 'Read more')}</a>` : ''}<button type="button" class="x" data-annx="${x.id}" aria-label="Dismiss">✕</button></div>`).join('') + add
}

async function myStuff() {
  if (!me) return ''
  const now = Date.now(), nowIso = new Date().toISOString()
  const parse = s => { const q = /[\[(]"?([^,"]+)"?,"?([^,")\]]+)/.exec(s); return q ? [q[1], q[2]] : [] }
  const [rs, oh, bk, rm, ca] = await Promise.all([
    sb.from('event_rsvps').select('status,events(title,slug,starts_at)').eq('contact_id', me.id).neq('status', 'canceled').limit(30),
    sb.from('oh_requests').select('status,oh_slots(starts_at,oh_listings(address))').eq('contact_id', me.id).in('status', ['pending', 'approved']).limit(30),
    sb.from('bookings').select('title,during,room_id').eq('contact_id', me.id).eq('status', 'confirmed').order('created_at', { ascending: false }).limit(40),
    sb.from('rooms').select('id,name'),
    sb.from('calendar_attendance').select('title,starts_at,status').eq('contact_id', me.id).eq('status', 'going').gt('starts_at', nowIso).order('starts_at').limit(20),
  ])
  const rn = Object.fromEntries((rm.data || []).map(r => [r.id, r.name]))
  const items = []
  for (const r of rs.data || []) if (r.events && new Date(r.events.starts_at) > now) items.push({ t: r.events.starts_at, k: 'Class', n: r.events.title, s: r.status.replace('_', ' '), h: '#/event/' + r.events.slug })
  for (const r of oh.data || []) { const s = r.oh_slots; if (s && new Date(s.starts_at) > now) items.push({ t: s.starts_at, k: 'Open house', n: s.oh_listings?.address || 'Open house', s: r.status === 'approved' ? 'confirmed' : 'waiting for approval', h: '#/openhouses/mine' }) }
  for (const r of ca.data || []) items.push({ t: r.starts_at, k: 'Calendar', n: r.title, s: "you're going", h: '#/calendar' })
  for (const b of bk.data || []) { const [s, e] = parse(b.during); if (s && new Date(e) > now) items.push({ t: s, k: 'Room', n: rn[b.room_id] || 'Room', s: fTime(s) + ' – ' + fTime(e), h: '#/reserve' }) }
  items.sort((a, b) => new Date(a.t) - new Date(b.t))
  const rows = items.slice(0, 5).map(x => `<a class="grow" href="${x.h}"><span class="gt">${esc(fDay(x.t))}<small>${esc(fTime(x.t))}</small></span><span class="gm"><b>${esc(x.n)}</b><small>${esc(x.k)} · ${esc(x.s)}</small></span></a>`).join('')
  return `<section class="card glance"><h3><span class="sh">${sic('user', 'cal')}My upcoming</span> <a href="#/myevents">My events</a></h3>${rows || '<p class="muted small" style="margin:4px 0 0">Nothing coming up. Book a room or sign up for a class.</p>'}</section>`
}

async function quickBook() {
  if (!me) return ''
  const { data: rooms } = await sb.from('rooms').select('id,name,default_minutes').eq('active', true).order('name')
  if (!rooms?.length) return ''
  const t = new Date(); t.setSeconds(0, 0); t.setMinutes(t.getMinutes() < 30 ? 30 : 60)
  const slots = Array.from({ length: 16 }, (_, i) => new Date(t.getTime() + i * 30 * 6e4))
  const lens = [[30, '30 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours']]
  return `<section class="card glance qb"><h3><span class="sh">${sic('reserve', 'cal')}Book a room, today</span> <a href="#/reserve">Other days</a></h3>
    <form id="qbf"><div class="qbrow"><label>Room<select name="room">${rooms.map(r => `<option value="${r.id}" data-m="${r.default_minutes}">${esc(r.name)}</option>`).join('')}</select></label>
    <label>Start<select name="start">${slots.map(s => `<option value="${s.toISOString()}">${esc(fTime(s))}</option>`).join('')}</select></label>
    <label>Length<select name="len">${lens.map(([m, l]) => `<option value="${m}" ${m === 60 ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <button>Book it</button> <span id="qbm" class="small"></span></form></section>`
}

function importantPopup() {
  let acked = []; try { acked = JSON.parse(localStorage.getItem('annAck') || '[]') } catch { /* private mode */ }
  const el = document.querySelector('.annc.urgent'); if (!el || acked.includes(el.dataset.ann) || document.getElementById('annpop')) return
  const id = el.dataset.ann, title = el.querySelector('b').textContent, body = el.querySelector('.at span')?.textContent || '', a = el.querySelector('a.btn')
  const dlg = document.createElement('dialog'); dlg.id = 'annpop'; dlg.className = 'annpop'
  dlg.innerHTML = `<div class="annpopin"><span class="pill">Important</span><h2 style="display:block;margin:10px 0 8px">${esc(title)}</h2>${body ? `<p style="margin:0 0 14px">${esc(body)}</p>` : ''}<p style="display:flex;gap:10px;flex-wrap:wrap;margin:0">${a ? `<a class="btn ghost" href="${esc(a.getAttribute('href'))}" ${a.target ? 'target="_blank" rel="noopener"' : ''}>${esc(a.textContent)}</a>` : ''}<button type="button" id="annok">Got it</button></p></div>`
  document.body.appendChild(dlg)
  const done = () => { try { localStorage.setItem('annAck', JSON.stringify([...acked, id])) } catch { /* private mode */ } prefsSave(); dlg.close(); dlg.remove() }
  dlg.querySelector('#annok').onclick = done; dlg.querySelector('a.btn')?.addEventListener('click', done); dlg.addEventListener('cancel', done)
  dlg.showModal()
}

async function pushPrompt(tries = 0) {
  if (!me || document.getElementById('pushask')) return
  let ask = {}; try { ask = JSON.parse(localStorage.getItem('pushAsk') || '{}') } catch { /* private mode */ }
  if (ask.never || (ask.until && Date.now() < ask.until)) return
  const pm = await import('./push.js'); const st = await pm.status(sb)
  if (st !== 'off') return
  if (document.querySelector('dialog[open]')) { if (tries < 6) setTimeout(() => pushPrompt(tries + 1), 5000); return }
  const dlg = document.createElement('dialog'); dlg.id = 'pushask'; dlg.className = 'annpop'
  dlg.innerHTML = `<div class="annpopin"><span class="pill">Stay in the loop</span><h2 style="display:block;margin:10px 0 8px">Turn on notifications?</h2><p style="margin:0 0 14px">Get a quick alert on this device for important office news and your open house approvals. You can change it any time in Settings.</p><p style="display:flex;gap:10px;flex-wrap:wrap;margin:0"><button type="button" id="pyes">Turn on notifications</button><button type="button" class="ghost" id="plater">Not now</button><button type="button" class="linkbtn" id="pnever">Don't ask again</button></p><p class="small" id="pmsg2" style="margin:10px 0 0"></p></div>`
  document.body.appendChild(dlg)
  const set = o => { try { localStorage.setItem('pushAsk', JSON.stringify(o)) } catch { /* private mode */ } }
  const close = () => { dlg.close(); dlg.remove() }
  dlg.querySelector('#plater').onclick = () => { set({ until: Date.now() + 3 * 864e5 }); close() }
  dlg.querySelector('#pnever').onclick = () => { set({ never: true }); close() }
  dlg.addEventListener('cancel', () => set({ until: Date.now() + 3 * 864e5 }))
  dlg.querySelector('#pyes').onclick = async () => { const m = dlg.querySelector('#pmsg2'); try { m.textContent = 'One moment…'; await pm.enable(sb); m.className = 'small ok'; m.textContent = "You're all set."; setTimeout(close, 1200) } catch (e) { m.className = 'small err'; m.textContent = e.message || String(e); set({ until: Date.now() + 3 * 864e5 }) } }
  dlg.showModal()
}

function wireHome() {
  importantPopup()
  setTimeout(pushPrompt, 2500)
  document.querySelectorAll('[data-annx]').forEach(b => b.addEventListener('click', () => { const g = annDismissed(); g.push(b.dataset.annx); try { localStorage.setItem('annDone', JSON.stringify(g)) } catch { /* private mode */ } prefsSave(); b.closest('.annc').remove() }))
  const f = document.getElementById('qbf'); if (!f) return
  const sel = f.room, len = f.len; const sync = () => { const m = +sel.selectedOptions[0].dataset.m; if ([...len.options].some(o => +o.value === m)) len.value = String(m) }; sel.onchange = sync; sync()
  f.onsubmit = async ev => {
    ev.preventDefault(); const m = document.getElementById('qbm'); const s = new Date(f.start.value), e = new Date(s.getTime() + f.len.value * 6e4)
    m.className = 'small'; m.textContent = 'Booking…'
    const { error } = await sb.from('bookings').insert({ room_id: f.room.value, contact_id: me.id, title: `${me.first_name} ${me.last_name}`, during: `[${s.toISOString()},${e.toISOString()})`, status: 'confirmed' })
    if (error) { m.className = 'small err'; m.textContent = /overlap|exclusion/i.test(error.message) ? 'That room is already booked for part of that time. Try another time or room.' : error.message }
    else { m.className = 'small ok'; m.textContent = `Booked: ${f.room.selectedOptions[0].text}, ${fTime(s)} to ${fTime(e)}.`; setTimeout(() => routes.home(), 1800) }
  }
}

async function glances() {
  const nowIso = new Date().toISOString(), week = new Date(Date.now() + 7 * 864e5).toISOString()
  const [sl, om] = await Promise.all([
    sb.from('oh_slots').select('id,starts_at,ends_at,host_contact_id,host_name,oh_listings(address,city,asking_price,is_rental)').neq('status', 'canceled').gte('ends_at', nowIso).lte('starts_at', week).order('starts_at').limit(5),
    sb.from('om_posts').select('id,kind,neighborhood,neighborhoods,zip,price_low,price_high,old_price,new_price,beds,expires_at,created_at').neq('status', 'removed').gt('expires_at', nowIso).order('created_at', { ascending: false }).limit(4),
  ])
  const KL = { off_market: 'Off-market', coming_soon: 'Coming soon', new_listing: 'New listing', price_reduction: 'Price reduction', needs_push: 'Needs a push', buyer: 'Buyer need', event: 'Event' }
  const short = n => n == null || n === '' ? '' : n >= 1e6 ? '$' + +(n / 1e6).toFixed(2) + 'M' : n >= 1000 ? '$' + Math.round(n / 1000) + 'K' : '$' + n
  const slots = (sl.data || []).filter(s => s.oh_listings)
  const ohRows = slots.map(s => `<a class="grow" href="#/openhouses"><span class="gt">${esc(fDay(s.starts_at))}<small>${esc(fTime(s.starts_at))}</small></span><span class="gm"><b>${esc(s.oh_listings.address)}</b><small>${esc(s.oh_listings.city || '')}${s.oh_listings.asking_price ? ' · ' + short(s.oh_listings.asking_price) + (s.oh_listings.is_rental ? '/mo' : '') : ''}</small></span>${s.host_contact_id ? '<span class="tag ok">Hosted</span>' : '<span class="tag need">Needs host</span>'}</a>`).join('')
  const omRows = (om.data || []).map(x => { const loc = x.neighborhood || (x.neighborhoods || []).join(', ') || x.zip || ''; const pr = x.new_price ? `${short(x.old_price)} → ${short(x.new_price)}` : x.price_low ? short(x.price_low) + (x.price_high ? '–' + short(x.price_high) : '') : ''; return `<a class="grow" href="#/offmarket"><span class="gm"><b>${esc(KL[x.kind] || x.kind)}</b><small>${esc([loc, pr, x.beds ? x.beds + ' bd' : ''].filter(Boolean).join(' · '))}</small></span></a>` }).join('')
  const box = (t, link, rows, none, icon) => `<section class="card glance"><h3><span class="sh">${sic(icon, 'lst')}${t}</span> <a href="${link}">See all</a></h3>${rows || `<p class="muted small" style="margin:4px 0 0">${none}</p>`}</section>`
  return `<div class="glances">${box('Open houses this week', '#/openhouses', ohRows, 'No open houses scheduled yet. Add one from the Open House Exchange.', 'oh')}${box('Newest exclusives', '#/offmarket', omRows, 'Nothing posted right now.', 'exclusives')}</div>`
}

let NICKS = null
async function nicknames() {
  if (NICKS) return NICKS
  const { data } = await sb.from('search_nicknames').select('word,target').limit(500)
  return (NICKS = data || [])
}
const normT = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/s\b/g, '').trim()
function scoreOf(title, q) {
  const t = String(title || '').toLowerCase(), w = q.toLowerCase()
  if (t === w) return 100
  if (t.startsWith(w)) return 80
  if (t.split(/\W+/).some(x => x.startsWith(w))) return 60
  if (t.includes(w)) return 40
  return 20
}
async function searchOne(q, bonus) {
  const like = `%${q.replace(/[%,]/g, ' ')}%`
  const [ev, cal, vid, par, wov, docs, pg, dit, crs, ppl] = await Promise.all([
    sb.from('events').select('slug,title,starts_at').ilike('title', like).gte('ends_at', new Date().toISOString()).limit(5),
    sb.from('calendar_events').select('title,starts_at,url').ilike('title', like).gte('ends_at', new Date().toISOString()).order('starts_at').limit(5),
    sb.from('training_videos').select('title,youtube_url,category').ilike('title', like).limit(6),
    sb.from('partners').select('name,category,website').or(`name.ilike.${like},category.ilike.${like},offer.ilike.${like}`).limit(5),
    sb.from('wall_of_value_links').select('title,url,description').or(`title.ilike.${like},description.ilike.${like}`).eq('active', true).limit(6),
    sb.from('documents').select('id,title,description').or(`title.ilike.${like},description.ilike.${like}`).limit(6),
    sb.from('site_pages').select('slug,title').ilike('title', like).limit(5),
    sb.from('department_items').select('title,url,description').or(`title.ilike.${like},description.ilike.${like}`).limit(6),
    sb.from('courses').select('slug,title').eq('published', true).ilike('title', like).limit(4),
    sb.from('contacts').select('first_name,last_name,job_title,staff_title').eq('show_in_directory', true).or(`first_name.ilike.${like},last_name.ilike.${like}`).limit(5),
  ])
  const ql = q.toLowerCase()
  const tools = HELP_TASKS.filter(([l, , k]) => `${l} ${k}`.toLowerCase().split(/\W+/).some(w => w.startsWith(ql)) || `${l} ${k}`.toLowerCase().includes(ql)).slice(0, 5)
  const web = h => /^https?:/i.test(h || '')
  const it = (g, t, sub, h, ext, sc) => ({ g, t, sub: sub || '', h, ext: !!ext, sc: (sc ?? scoreOf(t, q)) + (bonus || 0) + (/^tel:/i.test(h) ? 15 : 0) + (g === 'Where to go' ? 25 : 0) - (/^(Events|Calendar|Training videos)$/.test(g) ? 30 : 0) })
  return [
    ...tools.map(([l, h, k]) => it('Where to go', l, '', h, false, l.toLowerCase().includes(ql) ? scoreOf(l, q) : 30)),
    ...(ppl.data || []).map(p => it('Agents', p.first_name + ' ' + p.last_name, p.staff_title || p.job_title, '#/agents?q=' + encodeURIComponent(p.first_name + ' ' + p.last_name), false)),
    ...(docs.data || []).map(x => it('Documents', x.title, x.description, '#/doc/' + x.id, false)),
    ...(pg.data || []).map(x => it('Pages', x.title, '', '#/page/' + x.slug, false)),
    ...(crs.data || []).map(x => it('Courses', x.title, '', '#/courses', false)),
    ...(dit.data || []).map(x => it('Help and department links', x.title, x.description, web(x.url) || /^(tel|mailto):/i.test(x.url || '') ? x.url : (x.url || '#/'), web(x.url))),
    ...(ev.data || []).map(e => it('Events', e.title, fDay(e.starts_at), '#/event/' + e.slug, false)),
    ...(cal.data || []).map(c => it('Calendar', c.title, fFull(c.starts_at), c.url && safeUrl(c.url) !== '#' ? c.url : '#/calendar', !!c.url)),
    ...(vid.data || []).map(v => it('Training videos', v.title, v.category, safeUrl(v.youtube_url), true)),
    ...(par.data || []).map(x => it('Preferred partners', x.name, x.category, x.website && safeUrl(x.website) !== '#' ? x.website : '#/partners', !!x.website)),
    ...(wov.data || []).map(l => it('Resources', l.title, l.description, web(l.url) || /^(tel|mailto):/i.test(l.url || '') ? l.url : '#/help', web(l.url))),
  ]
}
function actionLabel(x) {
  if (/^tel:/i.test(x.h)) { let n = x.h.replace(/\D/g, ''); if (n.length === 11 && n[0] === '1') n = n.slice(1); return 'Call ' + (n.length === 10 ? `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}` : n) }
  if (/^mailto:/i.test(x.h)) return 'Email'
  if (x.h.startsWith('#/doc/')) return 'View'
  return x.ext ? 'Open ↗' : 'Open'
}
async function runSearch(q) {
  const ql = q.toLowerCase(), nk = await nicknames()
  const targets = [...new Set(nk.filter(n => n.word.toLowerCase() === ql).map(n => n.target))]
  const lists = await Promise.all([searchOne(q, 0), ...targets.map(t => searchOne(t, 50))])
  const seen = new Set(), all = []
  for (const x of lists.flat().sort((a, b) => b.sc - a.sc)) { const k = x.g + '|' + x.h + '|' + normT(x.t); if (!seen.has(k)) { seen.add(k); all.push(x) } }
  if (!all.length) {
    if (q.length >= 3) sb.rpc('log_search_miss', { t: q }).then(() => {}, () => {})
    return `<div class="sr nomatch"><b>Nothing for “${esc(q)}”.</b><p class="muted small" style="margin:6px 0">Try a shorter word, or browse by what you need to do.</p><p style="margin:0"><a href="#/help"><b>Browse Resources</b></a> · <a href="#/documents">Documents</a> · <a href="#/agents">Directory</a></p><p class="muted small" style="margin:8px 0 0">We note what people look for and add missing words.</p></div>`
  }
  const best = all[0], bn = normT(best.t)
  const rest = all.slice(1).filter(x => normT(x.t) !== bn || x.g !== best.g)
  const order = ['Where to go', 'Agents', 'Documents', 'Pages', 'Courses', 'Help and department links', 'Events', 'Calendar', 'Training videos', 'Preferred partners', 'Resources']
  const a = x => `<a href="${esc(x.h)}" ${x.ext ? 'target="_blank" rel="noopener"' : ''}><b>${esc(x.t)}</b><span class="muted small"> ${esc(x.sub)}</span></a>`
  const bestHtml = `<div class="sr bestm"><div class="lbl2">Best match</div><a class="bm" href="${esc(best.h)}" ${best.ext ? 'target="_blank" rel="noopener"' : ''}><span><b>${esc(best.t)}</b><small class="muted"> ${esc(best.sub || best.g)}</small></span><span class="bmgo">${esc(actionLabel(best))}</span></a></div>`
  return bestHtml + order.map(g => { const items = rest.filter(x => x.g === g); return items.length ? `<div class="sr"><div class="lbl2">${g}</div>${items.map(a).join('')}</div>` : '' }).join('')
}

function openSearch() {
  if (!(me || PREVIEW)) { location.hash = '#/login'; return }
  let dlg = document.getElementById('gsd')
  if (!dlg) {
    document.body.insertAdjacentHTML('beforeend', `<dialog id="gsd" class="gsd"><div class="gsh">${ic('search')}<input id="gsq" type="search" placeholder="Search events, documents, agents, courses, links…" autocomplete="off" aria-label="Search everything"><button type="button" class="ghost" id="gsx" aria-label="Close">Esc</button></div><div id="gso" class="gso"><p class="muted small" style="padding:14px">Type two letters to start. Try a person, a form, a class, or a tool.</p></div></dialog>`)
    dlg = document.getElementById('gsd'); let t
    const q = document.getElementById('gsq'), out = document.getElementById('gso')
    q.addEventListener('input', () => { clearTimeout(t); const v = q.value.trim(); if (v.length < 2) { out.innerHTML = '<p class="muted small" style="padding:14px">Type two letters to start.</p>'; return } t = setTimeout(async () => { const html = await runSearch(v); if (q.value.trim() === v) out.innerHTML = html }, 200) })
    document.getElementById('gsx').onclick = () => dlg.close()
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('a')) dlg.close() })
  }
  if (!dlg.open) dlg.showModal()
  document.getElementById('gsq').focus(); document.getElementById('gsq').select()
}
document.addEventListener('click', e => { const p = document.getElementById('hlpd'); if (p && !p.hidden && !e.target.closest('.helpwrap')) p.hidden = true })
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch() }
  else if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) { e.preventDefault(); openSearch() }
})

function wireHub() {
  document.getElementById('gsopen')?.addEventListener('click', openSearch)
  document.getElementById('wdone')?.addEventListener('click', () => { try { localStorage.setItem('welcomed', '1') } catch { /* private mode */ } prefsSave(); routes.home() })
  document.getElementById('tcust')?.addEventListener('click', () => { tileEdit = !tileEdit; routes.home() })
  document.querySelectorAll('[data-vis]').forEach(b => b.addEventListener('click', () => { const n = b.dataset.vis; const v = tilesGet(); tilesSet(v.includes(n) ? v.filter(x => x !== n) : [...v, n]); routes.home() }))
  document.querySelectorAll('[data-pin]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault(); const n = b.dataset.pin; const p = pinsGet(); pinsSet(p.includes(n) ? p.filter(x => x !== n) : [...p, n]); routes.home()
  }))
}

async function todayStrip(hero) {
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const end = new Date(start.getTime() + 864e5)
  const [cal, ev, bk] = await Promise.all([
    sb.from('calendar_events').select('title,starts_at,ends_at,location').lt('starts_at', end.toISOString()).gt('ends_at', start.toISOString()).order('starts_at').limit(30),
    sb.from('events').select('title,starts_at,ends_at,location,slug').lt('starts_at', end.toISOString()).gt('ends_at', start.toISOString()).order('starts_at').limit(10),
    me ? sb.from('bookings').select('title,during,room_id').eq('status', 'confirmed').limit(200) : Promise.resolve({ data: [] }),
  ])
  const seen = new Set(); const items = []
  for (const x of [...(ev.data || []).map(e => ({ ...e, href: '#/event/' + e.slug })), ...(cal.data || []).map(c => (/^private event/i.test(c.title) ? { ...c, title: 'Private event (room reserved)' } : c))]) { if (!x.href && (ev.data || []).some(e => new Date(e.starts_at).getTime() === new Date(x.starts_at).getTime() && (e.location || '') === (x.location || ''))) continue; const k = x.title.toLowerCase().slice(0, 18) + new Date(x.starts_at).getTime(); if (seen.has(k)) continue; seen.add(k); items.push(x) }
  items.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
  { const keep = items.filter(x => new Date(x.ends_at) > Date.now()); const more = keep.length - 4; items.length = 0; items.push(...keep.slice(0, 4)); items.more = more }
  if (!items.length) return hero ? '<div class="today"><p class="muted" style="padding:14px 0">Nothing else on the calendar today.</p></div>' : ''
  const now = Date.now()
  return `<div class="today"><div class="lbl2 sh" style="margin-left:0">${sic('calendar', 'cal')}Today in the office</div>${items.map(x => { const live = new Date(x.starts_at) <= now && new Date(x.ends_at) > now, done = new Date(x.ends_at) <= now
    return `<div class="trow ${done ? 'done' : ''}"><time>${fTime(x.starts_at)}</time><div><b>${x.href ? `<a href="${esc(x.href)}">${esc(x.title)}</a>` : esc(x.title)}</b>${live ? ' <span class="pill">Now</span>' : ''}<br><span class="muted small">${esc(x.location || '')}</span></div></div>` }).join('')}<p style="margin:8px 0 10px"><a href="#/calendar" class="seeall">${items.more > 0 ? `+${items.more} more today · ` : ''}Open the calendar</a></p></div>`
}


const evCard = e => { const dt = new Date(e.starts_at); return `<a class="ev" href="#/event/${esc(e.slug)}"><div class="im"><span class="dt"><small>${d(dt, { month: 'short' }).toUpperCase()}</small>${d(dt, { day: 'numeric' })}</span>${e.image_url ? `<img src="${esc(e.image_url)}" alt="" loading="lazy">` : 'KW MEMORIAL'}</div><div class="bd"><b>${esc(e.title)}</b><span class="muted small">${fTime(e.starts_at)}${e.location ? ' · ' + esc(e.location) : ''}</span><br><span class="pill soft">Register</span></div></a>` }

const cleanHtml = html => {
  const ok = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'A', 'DIV', 'SPAN'])
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html')
  const walk = n => { [...n.childNodes].forEach(c => {
    if (c.nodeType === 3) return
    if (c.nodeType !== 1) return c.remove()
    if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(c.tagName)) return c.remove()
    walk(c)
    if (!ok.has(c.tagName)) { c.replaceWith(...c.childNodes); return }
    const href = c.tagName === 'A' ? c.getAttribute('href') : null;
    [...c.attributes].forEach(at => c.removeAttribute(at.name))
    if (c.tagName === 'A') { if (href && /^(https?:|mailto:|tel:)/i.test(href)) { c.setAttribute('href', href); c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener') } else c.replaceWith(...c.childNodes) }
    if (c.tagName.startsWith('H')) { const b = document.createElement('b'); b.append(...c.childNodes); c.replaceWith(b, document.createElement('br')) }
  }) }
  walk(doc.body)
  return doc.body.innerHTML
}
const showEvent = i => {
  let dlg = document.getElementById('evd')
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'evd'; document.body.appendChild(dlg); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() }) }
  const same = dayKey(i.starts_at) === dayKey(i.ends_at)
  const when = same ? `${d(i.starts_at, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}<br>${fTime(i.starts_at)} – ${fTime(i.ends_at)}` : `${d(i.starts_at, { weekday: 'long', month: 'long', day: 'numeric' })}, ${fTime(i.starts_at)}<br>to ${d(i.ends_at, { weekday: 'long', month: 'long', day: 'numeric' })}, ${fTime(i.ends_at)}`
  const desc = cleanHtml(i.description)
  const ext = i.href && /^https?:/i.test(i.href) ? i.href : null
  dlg.innerHTML = `<div class="evdl"><button class="ghost dayx" id="evx" aria-label="Close">✕</button><span class="tag">${esc(i.kind || '')}</span><h2 style="display:block;margin:8px 0 10px">${esc(i.title)}</h2><p style="margin:0 0 6px"><b>${when}</b></p>${i.location ? `<p style="margin:0 0 12px">📍 ${esc(i.location)}</p>` : ''}${desc.trim() ? `<div class="prose evdesc">${desc}</div>` : '<p class="muted">No further details were added for this event.</p>'}<p style="margin:16px 0 0;display:flex;gap:10px;flex-wrap:wrap">${i.slug ? `<a class="btn" href="#/event/${esc(i.slug)}">Details and sign-up</a>` : ''}${ext ? `<a class="btn ghost" href="${esc(ext)}" target="_blank" rel="noopener">More information</a>` : ''}</p></div>`
  dlg.querySelector('#evx').onclick = () => dlg.close()
  dlg.querySelectorAll('a[href^="#/"]').forEach(a => a.addEventListener('click', () => dlg.close()))
  dlg.showModal()
  if (me && i.src === 'Calendar' && i.google_event_id && !/^private event/i.test(i.title)) attendBox(dlg, i)
}
async function attendBox(dlg, i) {
  const box = document.createElement('div'); box.className = 'attend'; dlg.querySelector('.evdl').appendChild(box)
  const draw = async () => {
    const { data: row } = await sb.from('calendar_attendance').select('id,status,confirmed').eq('contact_id', me.id).eq('google_event_id', i.google_event_id).maybeSingle()
    const started = new Date(i.starts_at) <= Date.now()
    const base = { contact_id: me.id, google_event_id: i.google_event_id, title: i.title, starts_at: i.starts_at }
    const set = async status => { const { error } = row ? await sb.from('calendar_attendance').update({ status, updated_at: new Date().toISOString() }).eq('id', row.id) : await sb.from('calendar_attendance').insert({ ...base, status }); if (error) alert(error.message); else draw() }
    const clear = async () => { await sb.from('calendar_attendance').delete().eq('id', row.id); draw() }
    if (row?.confirmed) box.innerHTML = `<span class="ok">✓ You attended this.</span>`
    else if (row && !started) box.innerHTML = `<span class="ok">✓ You're going.</span> <button type="button" class="ghost" id="atu">Undo</button>`
    else if (row) box.innerHTML = `<span class="ok">✓ ${row.status === 'attended' ? 'You marked that you attended.' : 'You said you were going.'}</span> <span class="muted small">The office keeps the official attendance record.</span> <button type="button" class="ghost" id="atu">I didn't go</button>`
    else box.innerHTML = started ? `<button type="button" id="ata">I attended this</button>` : `<button type="button" id="atg">I'm going</button>`
    box.querySelector('#atg')?.addEventListener('click', () => set('going'))
    box.querySelector('#ata')?.addEventListener('click', () => set('attended'))
    box.querySelector('#atu')?.addEventListener('click', clear)
  }
  draw()
}
const calState = { view: 'list', y: null, m: null, f: '', q: '', sel: null }
const CLS = /class|training|workshop|orientation|clinic|risk management|breakthrough|📌|mastermind|compliance|contract|lunch|certification|coaching|webinar|course/i
const classify = i => i.kind === 'Event' ? 'Classes' : (CLS.test(i.title) || (/tuthill training/i.test(i.location || '') && !/^private event/i.test(i.title))) ? 'Classes' : /committee|connect|council/i.test(i.title) ? 'Committees' : /social|party|wine|happy|holiday|potluck|closed|closure/i.test(i.title) ? 'Social & office' : 'Other'

const HELP_TASKS = [
  ['Book a conference room', '#/reserve', 'reserve room boardroom podcast property desk booking'],
  ['See what is on the calendar', '#/calendar', 'calendar class event schedule'],
  ['Register for an event or class', '#/events', 'rsvp register event class'],
  ['Find a contract or form', '#/documents', 'contract form document checklist addendum license logo'],
  ['Find an agent or staff member', '#/agents', 'directory agent staff phone email find'],
  ['Find a showing agent', '#/showing', 'showing agent show property'],
  ['Post or host an open house', '#/openhouses', 'open house host exchange post'],
  ['See off-market listings (Memorial Exclusives)', '#/offmarket', 'exclusive off market listing'],
  ['Take a course', '#/courses', 'course training learn road map 30-60-90 orientation'],
  ['Watch training videos', '#/videos', 'video training recorded class'],
  ['Get paid / commission questions', '#/dept/accounting', 'pay commission accounting dues invoice'],
  ['Compliance and risk', '#/dept/compliance', 'compliance risk legal contract hotline'],
  ['Fix a tech problem', '#/dept/technology', 'tech printer computer wifi password email command'],
  ['Marketing and branding', '#/page/marketing-services', 'marketing branding content lab photographer headshot vanessa'],
  ['3D tours (Matterport)', '#/page/matterport', 'matterport 3d tour'],
  ['Preferred partners', '#/partners', 'lender title inspector warranty insurance partner'],
  ['Office information (wifi, hours, door code)', '#/page/office', 'wifi door code hours office address'],
  ['Safety resources', '#/page/safety', 'safety'],
  ['KW logos and brand files', '#/documents?q=logo', 'logo logos brand kw red black white png vector'],
  ['Update my profile', '#/me', 'profile photo bio disc languages']]
const routes = {
  async home() {
    const { ev, cal } = await upcoming(12)
    const now = Date.now()
    const all = [...cal.map(c => ({ ...c, href: c.url || '#/calendar' })), ...ev.map(e => ({ ...e, href: `#/event/${e.slug}` }))].filter(x => x.ends_at).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
    const pub = all.filter(x => !/^private event/i.test(x.title))
    const live = pub.filter(x => new Date(x.starts_at) <= now)
    const next = pub.filter(x => new Date(x.starts_at) > now)
    const lead = live[0] || next[0]
    const card = lead ? `<div class="now"><span class="pill">${live[0] ? 'Happening now' : 'Up next'}</span><h2>${esc(lead.title)}</h2>
      <div class="meta">${fFull(lead.starts_at)} – ${fTime(lead.ends_at)}<br>${esc(lead.location || '')}</div><a class="btn" href="${esc(lead.href)}" ${/^https?:/i.test(lead.href) ? 'target="_blank" rel="noopener"' : ''}>View details</a>
      ${live.length > 1 ? `<hr><div class="lbl">Also on now</div>${live.slice(1, 4).map(x => `<div class="row"><b>${esc(x.title)}</b><span class="meta small">${esc(x.location || '')} · until ${fTime(x.ends_at)}</span></div>`).join('')}` : ''}
      ${live[0] && next[0] ? `<hr><div class="meta">Up next: <b>${esc(next[0].title)}</b> · ${fTime(next[0].starts_at)}</div>` : ''}</div>` : `<div class="now"><span class="pill">All clear</span><h2>No events right now</h2><div class="meta">Check the calendar for what's coming.</div><a class="btn" href="#/calendar">Open calendar</a></div>`
    const feat = ev.filter(e => new Date(e.starts_at) > now).slice(0, 4)
    const open = me || PREVIEW
    const isAdm = me ? !!(await sb.rpc('is_admin')).data : false
    const [glance, ann, mine, qb] = open ? await Promise.all([glances(), announcementBar(isAdm), myStuff(), quickBook()]) : ['', '', '', '']
    const p = pinsGet(); const vis = tilesGet()
    const starred = TILES.filter(t => p.includes(t[0]))
    const shown = TILES.filter(t => tileEdit ? true : (vis.includes(t[0]) && !p.includes(t[0])))
    const editTile = ([t, h, i]) => `<div class="tilewrap"><button type="button" class="tile tsel ${vis.includes(t) ? 'on' : ''}" data-vis="${esc(t)}" aria-pressed="${vis.includes(t)}">${ic(i)}<span>${t}</span><b class="chk">${vis.includes(t) ? '✓' : ''}</b></button></div>`
    app.innerHTML = `<div class="hello"><div class="date">${d(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}</div><h1>${greet()}${me?.first_name ? ', ' + esc(me.first_name) : ''}!</h1></div>
      ${me || PREVIEW ? `<button type="button" id="gsopen" class="fakesearch" style="margin:2px 0 8px">${ic('search')}<span>Search anything: forms, hotline, logos, people</span><kbd>/</kbd></button><p style="margin:0 0 16px"><button type="button" class="ghost" data-msgmc>Message the Market Center</button></p>` : ''}
      ${me && !welcomed() ? `<div class="card welcome"><b>Welcome to Agents Only.</b> Three quick things to try:<ol><li><b>Search</b> for anything from the top of any page, or press <b>/</b>.</li><li>Tap the <b>★</b> on a shortcut to pin it right under the search bar.</li><li>Tap <b>Customize</b> to pick the shortcuts you use.</li></ol><button type="button" id="wdone">Got it</button></div>` : ''}
      ${open ? (me ? '' : '<div class="card"><b>Preview.</b> This is a look at the new agent hub. Real sign-in and personal data are switched on later.</div>') : '<div class="card"><b>Agents:</b> <a href="#/login"><u>sign in</u></a> to open the whole hub. Events below are open to everyone.</div>'}
      ${ann ? `<div class="annwrap">${ann}</div>` : ''}
      <div class="starwide">${open && !tileEdit ? (starred.length ? `<div class="starbar"><div class="lbl2 sh" style="margin-left:0">${sic('star', 'gold')}Your starred</div><div class="tiles small">${starred.map(t => tileHtml(t, true)).join('')}</div></div>` : '<p class="muted small starhint">Tap the ★ on any shortcut below to pin it here.</p>') : ''}</div>
      <div class="dash">
        <div class="dcol dcal">
          <div class="hero compact">${card}${open ? await todayStrip(true) : '<div></div>'}</div>
          ${feat.length ? `<h2 class="sh">${sic('reserve', 'cal')}Upcoming events <a href="#/events">See all</a></h2><div class="evcards">${feat.map(evCard).join('')}</div>` : ''}
        </div>
        <div class="dcol drest">
          <div class="mineW">${mine}</div>
          ${qb}
          ${glance}
          ${open ? `<h2 class="sh">${sic('grid', 'lst')}<span>${tileEdit ? 'Choose your shortcuts' : 'Shortcuts'}</span><button type="button" class="linkbtn" id="tcust">${tileEdit ? 'Done' : 'Customize'}</button></h2><p class="muted small" style="margin:-6px 0 12px">${tileEdit ? 'Tap a shortcut to show or hide it.' : 'Tap the ★ on any shortcut to pin it to the top of this side.'}</p><div class="tiles small" style="margin-bottom:26px">${shown.map(t => tileEdit ? editTile(t) : tileHtml(t, false)).join('')}</div>` : ''}
        </div>
      </div>
`
    wireHub(); wireHome()
  },

  async help(name) {
    if (!need()) return
    const G = [
      ['Get paid', 'doc', [['Commission and transaction forms', '#/dept/accounting'], ['Accounting team', '#/dept/accounting']]],
      ['Find a contract or form', 'doc', [['All documents', '#/documents'], ['Contract hotline', 'tel:+12814080214', '281-408-0214'], ['KW logos', '#/documents']]],
      ['Market a listing', 'exclusives', [['Marketing + Branding', '#/page/marketing-services'], ['3D tours (Matterport)', '#/page/matterport'], ['Canva', 'https://canva.kw.com']]],
      ['Ask compliance or legal', 'shield', [['Risk and compliance', '#/dept/compliance'], ['Email legal', 'mailto:legal@kwmemorial.com', 'legal@kwmemorial.com']]],
      ['Fix a tech problem', 'tech', [['Technology help', '#/dept/technology'], ['Printer and computer support', '#/page/itsupport'], ['KW Command help', 'https://answers.kw.com/hc/en-us']]],
      ['Stay safe', 'shield', [['Safety resources', '#/page/safety']]],
      ['Grow your business', 'school', [['Courses', '#/courses'], ['Training videos', '#/videos'], ['Preferred partners', '#/partners']]],
      ['Meet the team', 'agents', [['Agent directory', '#/agents'], ['Showing agents', '#/showing'], ['Divisions', '#/divisions'], ['Leadership', '#/page/leadership'], ['Agent Leadership Council', '#/page/alc'], ['All departments', '#/dept']]],
      ['About the office', 'office', [['Office information', '#/page/office'], ['Brokerage information', '#/page/brokerage'], ['Culture', '#/page/culture'], ['KW MAC', '#/page/kwmac']]],
    ]
    const [{ data: cats }, { data: links }] = await Promise.all([sb.from('wall_of_value_categories').select('id,name,sort_order').order('sort_order'), sb.from('wall_of_value_links').select('category_id,title,url,description').eq('active', true).order('sort_order')])
    const href = u => /^https?:|^tel:|^mailto:/i.test(u || '') ? [esc(u), 'target="_blank" rel="noopener"'] : /^#\//.test(u || '') ? [esc(u), ''] : ['#', '']
    const only = name ? decodeURIComponent(name) : ''
    const wallHtml = (cats || []).map(c => { const ls = (links || []).filter(l => l.category_id === c.id); if (!ls.length) return ''
      return `<section class="wsec" data-c="${esc(c.name)}" ${only && c.name !== only ? 'hidden' : ''}><h2>${esc(c.name)}</h2><div class="grid">${ls.map(l => { const [h, t] = href(l.url); return `<a class="card wl" href="${h}" ${t} data-s="${esc((l.title + ' ' + (l.description || '') + ' ' + c.name).toLowerCase())}"><b>${esc(l.title)}</b><br><span class="muted small">${esc(l.description || '')}</span></a>` }).join('')}</div></section>` }).join('')
    app.innerHTML = `<div class="ph"><div><h1>Resources</h1><p class="sub">Everything in one place: pick what you need to do, or search every link and form.</p></div>${c0.isAdmin ? '<a class="btn ghost" href="#/admin/links">Edit links</a>' : ''}</div>
      <div class="bar"><input id="hq" type="search" placeholder="Search every resource" autocomplete="off" aria-label="Search resources"></div><p class="muted small" id="hn"></p>
      <div id="hg"><h2>What do you need to do?</h2><div class="helpgrid">${G.map(([t, i, links]) => `<section class="card help"><h3>${ic(i)}${t}</h3>${links.map(([a, h, s]) => lk(a, h, s)).join('')}</section>`).join('')}</div></div>
      <div class="chips" style="margin-top:22px" id="wch"><button class="chip ${only ? '' : 'on'}" data-w="">All links</button>${(cats || []).filter(c => (links || []).some(l => l.category_id === c.id)).map(c => `<button class="chip ${only === c.name ? 'on' : ''}" data-w="${esc(c.name)}">${esc(c.name)}</button>`).join('')}</div>
      <div id="wl">${wallHtml}</div>`
    const hq = document.getElementById('hq')
    const filter = () => { const q = hq.value.trim().toLowerCase(), on = document.querySelector('#wch .on')?.dataset.w || ''; let n = 0
      document.getElementById('hg').hidden = !!q || !!on
      document.querySelectorAll('.wsec').forEach(sec => { let any = false; sec.querySelectorAll('.wl').forEach(a => { const ok = !q || a.dataset.s.includes(q); a.hidden = !ok; if (ok) { any = true; n++ } }); sec.hidden = !any || (!!on && sec.dataset.c !== on) })
      document.getElementById('hn').textContent = q ? `${n} result${n === 1 ? '' : 's'}` : '' }
    hq.oninput = filter
    document.querySelectorAll('#wch [data-w]').forEach(b => b.onclick = () => { document.querySelectorAll('#wch .chip').forEach(x => x.classList.toggle('on', x === b)); filter() })
    filter()
  },

  async calendar() {
    const since = new Date(Date.now() - 62 * 864e5).toISOString()
    const [{ data: ev }, { data: cal }] = await Promise.all([
      sb.from('events').select('id,slug,title,description,starts_at,ends_at,location').gte('ends_at', since).order('starts_at').limit(500),
      (me || PREVIEW) ? sb.from('calendar_events').select('id,google_event_id,title,description,starts_at,ends_at,location,url').gte('ends_at', since).order('starts_at').limit(1000) : Promise.resolve({ data: [] }),
    ])
    const evKeys = new Set((ev || []).map(e => new Date(e.starts_at).getTime() + '|' + (e.location || '').toLowerCase()))
    const items = [...(ev || []).map(e => ({ ...e, href: `#/event/${e.slug}`, kind: 'Event' })),
      ...(cal || []).filter(c => !evKeys.has(new Date(c.starts_at).getTime() + '|' + (c.location || '').toLowerCase())).map(c => ({ ...c, title: /^private event/i.test(c.title) ? 'Private event (room reserved)' : c.title, href: c.url, kind: 'Calendar' }))]
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
    items.forEach((i, n) => { i.src = i.kind; i.kind = classify(i); i.n = n })
    const cats = ['Classes', 'Committees', 'Social & office', 'Other'].filter(c => items.some(i => i.kind === c))
    const nowD = new Date(); if (calState.y == null) { calState.y = +d(nowD, { year: 'numeric' }); calState.m = +d(nowD, { month: 'numeric' }) - 1 }
    const link = i => `<a href="#/calendar" data-ev="${i.n}">`
    const endLink = () => '</a>'
    const drawList = list => {
      const nowMs = Date.now(); let last = ''
      return list.filter(i => new Date(i.ends_at) >= nowMs).map(i => {
        const k = dayKey(i.starts_at); const h = k !== last ? `<div class="day">${d(i.starts_at, { weekday: 'long', month: 'long', day: 'numeric' })}</div>` : ''; last = k
        return `${h}<div class="tl"><time>${fTime(i.starts_at)}${i.ends_at ? ' – ' + fTime(i.ends_at) : ''}</time><div>${link(i)}<b>${esc(i.title)}</b>${endLink(i)}<br><span class="muted small">${esc(i.location || '')} <span class="tag">${esc(i.kind)}</span></span></div></div>`
      }).join('') || empty('Nothing scheduled.')
    }
    const drawDay = (list, k) => {
      const es = list.filter(i => dayKey(i.starts_at) === k)
      const [mm, dd, yy] = k.split('/'); const lab = d(new Date(Date.UTC(+yy, +mm - 1, +dd, 12)), { weekday: 'long', month: 'long', day: 'numeric' })
      return `<h3 style="margin:0 0 8px">${lab}</h3><p class="muted small" style="margin:0 0 10px">${es.length} ${es.length === 1 ? 'event' : 'events'}</p>` + (es.map(i => `<div class="dayev"><time>${fTime(i.starts_at)}${i.ends_at ? ' – ' + fTime(i.ends_at) : ''}</time><div>${link(i)}<b>${esc(i.title)}</b>${endLink(i)}<br><span class="muted small">${esc(i.location || '')} <span class="tag">${esc(i.kind)}</span></span></div></div>`).join('') || '<p class="muted">Nothing scheduled this day.</p>')
    }
    const drawResults = (list, q) => {
      const t = q.toLowerCase().split(/\s+/).filter(Boolean)
      const hit = list.filter(i => { const h = `${i.title} ${i.location || ''} ${i.kind}`.toLowerCase(); return t.every(w => h.includes(w)) })
      let last = ''
      return `<p class="muted small">${hit.length} ${hit.length === 1 ? 'match' : 'matches'} for “${esc(q)}”</p>` + (hit.map(i => { const k = dayKey(i.starts_at); const h = k !== last ? `<div class="day">${d(i.starts_at, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>` : ''; last = k
        return `${h}<div class="tl"><time>${fTime(i.starts_at)}</time><div>${link(i)}<b>${esc(i.title)}</b>${endLink(i)}<br><span class="muted small">${esc(i.location || '')} <span class="tag">${esc(i.kind)}</span></span></div></div>` }).join('') || empty('No events match.'))
    }
    const drawMonth = list => {
      const { y, m } = calState; const first = new Date(Date.UTC(y, m, 1)); const lead = first.getUTCDay(); const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
      const by = {}; list.forEach(i => { const k = dayKey(i.starts_at); (by[k] ||= []).push(i) })
      const todayK = dayKey(new Date()); const cells = []
      for (let n = 0; n < Math.ceil((lead + dim) / 7) * 7; n++) {
        const day = n - lead + 1; const dt = new Date(Date.UTC(y, m, day)); const out = day < 1 || day > dim
        const k = `${String(dt.getUTCMonth() + 1).padStart(2, '0')}/${String(dt.getUTCDate()).padStart(2, '0')}/${dt.getUTCFullYear()}`
        const es = by[k] || []
        cells.push(`<div class="c ${out ? 'out' : ''} ${k === todayK ? 'today' : ''} ${k === calState.sel ? 'sel' : ''}" data-day="${k}" tabindex="0" role="button" aria-label="${es.length} events on ${k}"><span class="n">${dt.getUTCDate()}</span>${es.slice(0, 4).map(i => `<span class="e ${i.kind === 'Classes' ? 'cl' : ''}">${fTime(i.starts_at).replace(':00', '').replace(' ', '').toLowerCase()} ${esc(i.title)}</span>`).join('')}${es.length > 4 ? `<div class="more">+${es.length - 4} more</div>` : ''}</div>`)
      }
      return `<div class="mhead"><button class="ghost" id="pm" aria-label="Previous month">‹</button><h3>${first.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h3><button class="ghost" id="nm" aria-label="Next month">›</button><button class="ghost" id="tm">Today</button></div>
        <div class="month">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(x => `<div class="dow">${x}</div>`).join('')}${cells.join('')}</div>`
    }
    const paint = () => {
      const list = items.filter(i => !calState.f || i.kind === calState.f)
      if (calState.q.trim()) document.getElementById('cal').innerHTML = drawResults(list, calState.q)
      else if (calState.view === 'month') {
        document.getElementById('cal').innerHTML = `${drawMonth(list)}<aside class="dayp ${calState.sel ? 'open' : ''}" id="dayp"><button class="ghost dayx" id="dayx" aria-label="Close">✕</button>${calState.sel ? drawDay(list, calState.sel) : ''}</aside>`
        document.getElementById('dayx').onclick = () => { calState.sel = null; paint() }
        document.querySelectorAll('[data-day]').forEach(c => { const pick = () => { calState.sel = c.dataset.day; paint() }; c.onclick = pick; c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick() } } })
      } else document.getElementById('cal').innerHTML = drawList(list)
      document.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === calState.view))
      document.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', b.dataset.f === calState.f))
      const step = n => { calState.m += n; if (calState.m < 0) { calState.m = 11; calState.y-- } if (calState.m > 11) { calState.m = 0; calState.y++ } paint() }
      document.getElementById('pm')?.addEventListener('click', () => step(-1)); document.getElementById('nm')?.addEventListener('click', () => step(1))
      document.getElementById('tm')?.addEventListener('click', () => { calState.y = +d(new Date(), { year: 'numeric' }); calState.m = +d(new Date(), { month: 'numeric' }) - 1; paint() })
    }
    const nowMs0 = Date.now(), live = items.filter(i => new Date(i.starts_at) <= nowMs0 && new Date(i.ends_at) >= nowMs0), upAll = items.filter(i => new Date(i.starts_at) > nowMs0), upn = live.length ? upAll.filter(i => dayKey(i.starts_at) === dayKey(new Date())).slice(0, 3) : []
    const nowBox = `<div class="now noprint" style="margin:0 0 14px;padding:16px 18px"><span class="pill">${live.length ? 'Happening now' : 'Nothing right now · coming up'}</span>${live.length ? '' : upAll.slice(0, 3).map(i => `<div class="dayev" style="border:0;padding:8px 0 0"><time>${d(i.starts_at, { weekday: 'short', month: 'short', day: 'numeric' })}<br>${fTime(i.starts_at)}</time><div>${link(i)}<b>${esc(i.title)}</b>${endLink(i)}<br><span class="muted small">${esc(i.location || '')}</span></div></div>`).join('')}${live.map(i => `<div class="dayev" style="border:0;padding:8px 0 0"><time>until ${fTime(i.ends_at)}</time><div>${link(i)}<b>${esc(i.title)}</b>${endLink(i)}<br><span class="muted small">${esc(i.location || '')}</span></div></div>`).join('')}${upn.length ? `<div class="muted small" style="margin-top:10px">Later today: ${upn.map(i => `${fTime(i.starts_at)} ${esc(i.title)}`).join(' · ')}</div>` : ''}</div>`
    app.innerHTML = `<div class="ph"><div><h1>Calendar</h1><p class="sub">Classes, committees, social and office events.</p></div><div class="noprint" style="display:flex;gap:10px;flex-wrap:wrap"><div class="seg"><button data-v="list">List</button><button data-v="month">Month</button></div><button class="ghost" id="pr">Print</button></div></div>
      ${nowBox}<div class="noprint" style="margin:0 0 10px"><input id="cq" type="search" placeholder="Search the calendar (title, place, type)" value="${esc(calState.q)}" aria-label="Search the calendar" style="max-width:420px;width:100%"></div>
      <div class="chips noprint"><button class="chip" data-f="">All</button>${cats.map(c => `<button class="chip" data-f="${esc(c)}">${esc(c)}</button>`).join('')}</div><div id="cal"></div>`
    document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { calState.view = b.dataset.v; paint() })
    document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { calState.f = b.dataset.f; paint() })
    document.getElementById('pr').onclick = () => window.print()
    app.onclick = e => { const a = e.target.closest('[data-ev]'); if (!a) return; e.preventDefault(); showEvent(items[+a.dataset.ev]) }
    let qt; document.getElementById('cq').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { calState.q = e.target.value; paint() }, 150) }
    paint()
  },

  async events() {
    const now = new Date().toISOString()
    const [{ data: up }, { data: past }] = await Promise.all([
      sb.from('events').select('slug,title,starts_at,location,image_url').gte('ends_at', now).order('starts_at').limit(60),
      sb.from('events').select('slug,title,starts_at,location,image_url').lt('ends_at', now).order('starts_at', { ascending: false }).limit(12),
    ])
    app.innerHTML = `<div class="ph"><div><h1>Events</h1><p class="sub">Register for classes, workshops and office events.</p></div><a class="btn ghost" href="#/calendar">Full calendar</a></div>
      ${(up || []).length ? `<div class="evcards">${up.map(evCard).join('')}</div>` : empty('New events are posted here as soon as they are scheduled.')}
      ${(past || []).length ? `<h2>Past events</h2><div class="evcards" style="opacity:.75">${past.map(evCard).join('')}</div>` : ''}`
  },

  async event(slug) {
    const { data: e } = await sb.from('events').select('*').eq('slug', slug).maybeSingle()
    if (!e) { app.innerHTML = '<p>Event not found.</p>'; return }
    app.innerHTML = `<p><a href="#/calendar">← Calendar</a></p><div class="card">${e.image_url ? `<img class="th" src="${esc(e.image_url)}" alt="">` : ''}<h1>${esc(e.title)}</h1>
      <p class="muted">${fFull(e.starts_at)}${e.ends_at ? ' – ' + fTime(e.ends_at) : ''}<br>${esc(e.location || '')}${e.price_cents ? `<br>$${(e.price_cents / 100).toFixed(2)}` : ''}</p>
      <div>${esc(e.description || '').replace(/\n/g, '<br>')}</div>
      ${e.rsvp_open ? (me ? '<p><button id="rsvp">RSVP</button> <button class="ghost" id="cancel">Cancel RSVP</button></p>' : '<p><a class="btn" href="#/login">Sign in to RSVP</a></p>') : '<p class="muted">RSVP is closed.</p>'}
      <p id="msg"></p></div>`
    const msg = (t, bad) => { const m = document.getElementById('msg'); m.textContent = t; m.className = bad ? 'err' : 'ok' }
    document.getElementById('rsvp')?.addEventListener('click', async () => { const { data, error } = await sb.rpc('rsvp_to_event', { p_event: e.id }); error ? msg(error.message, 1) : msg(data === 'waitlist' ? 'You are on the waitlist.' : data === 'pending_payment' ? 'Payment needed to confirm your spot.' : "You're going! See you there.") })
    document.getElementById('cancel')?.addEventListener('click', async () => { const { error } = await sb.rpc('cancel_rsvp', { p_event: e.id }); error ? msg(error.message, 1) : msg('RSVP canceled.') })
  },


  async login() {
    app.innerHTML = `<div class="empty" style="max-width:420px;margin:0 auto"><img src="/logo.png" alt=""><h2 style="display:block;margin-bottom:4px">Welcome back</h2><p class="muted">Agents only. Use the email the office has on file.</p>
      <p><button id="g" style="width:100%">Continue with Google</button></p><p class="muted small">or get a one-time link by email</p>
      <p><input id="em" type="email" placeholder="you@kw.com"></p><p><button class="ghost" id="ml" style="width:100%">Email me a link</button></p><p id="msg"></p></div>`
    const msg = (t, bad) => { const m = document.getElementById('msg'); m.textContent = t; m.className = bad ? 'err' : 'ok' }
    document.getElementById('g').onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })
    document.getElementById('ml').onclick = async () => {
      const email = document.getElementById('em').value.trim().toLowerCase()
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin } })
      error ? msg('That email is not on the active agent list. Please contact the front desk.', 1) : msg('Check your email for your sign-in link.')
    }
  },

  async doc(id) { const m = await import('./documents.js'); return m.renderDoc(ctx(), id) },
  async docview(id) { const m = await import('./documents.js'); return m.renderDocView(ctx(), id) },
  async documents() { const m = await import('./documents.js'); return m.renderDocuments(ctx()) },
  async courses() { const m = await import('./courses.js'); return m.renderCourses(ctx()) },
  async course(id) { const m = await import('./courses.js'); return m.renderCourse(ctx(), id) },

  async agents() { const m = await import('./people.js'); return m.renderAgents(ctx()) },
  async me() { const m = await import('./people.js'); return m.renderMe(ctx()) },
  async myevents() { const m = await import('./people.js'); return m.renderMyEvents(ctx()) },
  async board(t) { const m = await import('./roomscreen.js'); return m.renderBoard(app, t) },
  async room(t) { const m = await import('./roomscreen.js'); return m.renderRoom(app, t) },
  async unsubscribe() {
    const qs = new URLSearchParams((location.hash.split('?')[1] || '')), t = qs.get('t') || '', cat = qs.get('c') || ''
    app.innerHTML = `<div class="card" style="max-width:520px;margin:40px auto;text-align:center"><h1 style="margin-top:0">Unsubscribe</h1><p id="um">${t ? (cat === 'agent' ? 'Stop messages sent by other agents? You will still get the daily emails and leadership messages.' : cat === 'leader' ? 'Stop messages from leadership? You will still get the daily emails and agent messages.' : 'Stop the daily emails from KW Memorial Agents Only?') : 'This unsubscribe link is not complete. Open it again from the email.'}</p>${t ? '<p><button id="ub">Yes, unsubscribe me</button></p>' : ''}<p class="muted small">You can turn email back on any time in Settings after you sign in.</p></div>`
    const b = document.getElementById('ub'); if (!b) return
    b.onclick = async () => { b.disabled = true; const { data, error } = await sb.functions.invoke('email-send', { body: { action: 'unsubscribe', token: t, cat } }); document.getElementById('um').textContent = !error && data?.ok ? 'You are unsubscribed. No more emails will be sent.' : 'We could not find that link. Please use the unsubscribe link in your most recent email.'; b.remove() }
  },
  async settings() { const m = await import('./people.js'); return m.renderSettings(ctx()) },

  async page(slug) {
    if (!need()) return
    if (slug === 'leadership') {
      const [{ STAFF_GROUPS }, { data: st }] = await Promise.all([import('./crm.js'), sb.from('staff_roles').select('staff_group,staff_title,staff_blurb,supports,staff_order,contacts!inner(first_name,last_name,photo_url,show_in_directory)').eq('contacts.show_in_directory', true).order('staff_order')])
      const fig = (a, lead) => `<figure class="pfig">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="${esc(a.first_name + ' ' + a.last_name)}" loading="lazy">` : `<div class="ph">${esc((a.first_name || '?')[0] + (a.last_name || '')[0])}</div>`}<figcaption><b>${esc(a.first_name)} ${esc(a.last_name)}</b><span>${esc(a.staff_title || '')}</span>${a.supports ? `<span>Supports ${esc(a.supports)}</span>` : ''}${lead && a.staff_blurb ? `<i>${esc(a.staff_blurb)}</i>` : ''}</figcaption></figure>`
      const grp = g => (st || []).filter(a => a.staff_group === g).map(a => ({ ...a.contacts, staff_title: a.staff_title, staff_blurb: a.staff_blurb, supports: a.supports }))
      const [lg, ...rest] = STAFF_GROUPS
      app.innerHTML = `<div class="ph"><div><h1>Leadership &amp; Support Team</h1></div></div><div class="prose"><h2>Our Leadership</h2><p>${esc(lg[1])}</p><div class="org"><div class="org-row solo"><div class="org-figs">${grp(lg[0]).map(a => fig(a, 1)).join('')}</div></div></div>
        <h2>Our Support Team</h2><p>Behind every successful agent is a team committed to making their business easier.</p><div class="org">${rest.filter(([g]) => grp(g).length).map(([g, d]) => `<div class="org-row"><div class="org-h"><b>${esc(g)}</b><p>${esc(d)}</p></div><div class="org-figs">${grp(g).map(a => fig(a)).join('')}</div></div>`).join('')}</div></div>`
      return
    }
    const { data: pg } = await sb.from('site_pages').select('slug,title,body').eq('slug', slug).maybeSingle()
    const isAdm = me ? (await sb.rpc('is_admin')).data : false
    if (!pg && !isAdm) { app.innerHTML = `<div class="ph"><div><h1>${esc(PAGES[slug] || 'Page')}</h1></div></div><div class="card"><b>Nothing here yet.</b><p class="muted">Check back soon or <a href="#/"><u>go to the home page</u></a>.</p></div>`; return }
    const title = pg?.title || PAGES[slug] || slug
    const pgm = await import('./pages.js')
    if (slug === 'roadmap') return pgm.renderRoadmap(ctx())
    const pbody = pg?.body ? await pgm.fillPage(slug, pg.body, ctx()) : pg?.body
    app.innerHTML = `<div class="ph"><div><h1>${esc(title)}</h1></div></div><div class="prose" id="pb">${pbody || '<p class="muted">Nothing here yet.</p>'}</div>
`
    pgm.enhancePage(slug, ctx())
  },


  async reserve() {
    if (!need()) return
    const rstat = me ? Object.fromEntries(((await sb.rpc('room_status')).data || []).map(x => [x.room_id, x])) : {}
    const stat = id => { const x = rstat[id]; if (!x) return ''; const t = v => fTime(v); return x.busy ? `<span class="rs busy">● In use${x.busy_until ? ' until ' + t(x.busy_until) : ''}</span>` : `<span class="rs free">● Available now${x.next_start ? ' · next booking ' + t(x.next_start) : ''}</span>` }
    const [{ data: rooms }, { data: bk }] = await Promise.all([sb.from('rooms').select('id,name,notes,image_url,default_minutes').eq('active', true).order('name'), sb.from('bookings').select('id,room_id,contact_id,title,during,status').eq('status', 'confirmed').order('created_at', { ascending: false }).limit(300)])
    const rn = Object.fromEntries((rooms || []).map(r => [r.id, r.name]))
    const parse = s => { const m = /[\[(]"?([^,"]+)"?,"?([^,")\]]+)/.exec(s); return m ? [m[1], m[2]] : [] }
    const mine = (bk || []).map(b => ({ b, r: parse(b.during) })).filter(({ r }) => r[1] && new Date(r[1]) > new Date()).sort((x, y) => new Date(x.r[0]) - new Date(y.r[0]))
    const today = d(new Date(), { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2')
    app.innerHTML = `<div class="ph"><div><h1>Reserve</h1><p class="sub">Pick a room, choose a time, done. Book any day, any time.</p></div></div>${!me ? lockedNote('You can browse the rooms here; booking opens after sign-in.') : ''}
      <div class="evcards">${(rooms || []).map(r => `<div class="ev"><div class="im">${r.image_url ? `<img src="${esc(r.image_url)}" alt="" loading="lazy">` : ''}</div><div class="bd"><b>${esc(r.name)}</b>${stat(r.id)}<span class="muted small">${r.default_minutes >= 60 ? r.default_minutes / 60 + ' hr' : r.default_minutes + ' min'} booking</span>${me ? `<br><button data-book="${r.id}" style="margin-top:8px">Book</button>` : ''}</div></div>`).join('') || empty('Rooms will be added soon.')}</div>
      <dialog id="dlg"><form class="pm" id="f" style="text-align:left"><h2 id="rt" style="display:block;margin:0 0 8px"></h2><input type="hidden" name="room"><p class="small" id="bas" style="background:#f6f6f6;border-radius:8px;padding:8px 10px;margin:0 0 8px"></p><div id="forwrap" hidden><label>Book for (team member)</label><input id="who" list="whol" placeholder="Start typing a name, or leave blank for yourself" autocomplete="off"><datalist id="whol"></datalist></div><label>Date</label><input type="date" name="day" required min="${today}" value="${today}">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><label>Start</label><div style="display:flex;gap:6px"><select name="h" required aria-label="Hour">${[12,1,2,3,4,5,6,7,8,9,10,11].map(h => `<option ${h === 9 ? 'selected' : ''}>${h}</option>`).join('')}</select><select name="mi" aria-label="Minute">${['00','15','30','45'].map(m => `<option>${m}</option>`).join('')}</select><select name="ap" aria-label="AM or PM"><option>AM</option><option>PM</option></select></div></div><div><label>Length</label><select name="len">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours']].map(([m, l]) => `<option value="${m}">${l}</option>`).join('')}</select></div></div>
        <p><button>Book it</button> <button type="button" class="ghost" id="cl">Cancel</button></p><p id="msg"></p></form></dialog>
      <h2>Upcoming bookings</h2>${mine.map(({ b, r: [s, e] }) => `<div class="tl"><time>${fFull(s)}<br>to ${fTime(e)}</time><div><b>${esc(b.title)}</b><br><span class="muted small">${esc(rn[b.room_id] || '')}${me && b.contact_id === me.id ? ' · yours' : ''}</span>${me ? ` <button class="ghost" data-x="${b.id}" ${b.contact_id === me.id ? '' : 'hidden'}>Cancel</button>` : ''}</div></div>`).join('') || empty('No bookings yet.')}`
    const dlg = document.getElementById('dlg'), f = document.getElementById('f')
    let people = []
    if (me) sb.rpc('is_admin').then(async ({ data: ok }) => { if (!ok) return; const { data } = await sb.from('contacts').select('id,first_name,last_name,email,phone').eq('label', 'active_agent').order('last_name').limit(2000); people = data || []; showAs(); document.getElementById('whol').innerHTML = people.map(p => `<option value="${esc(p.first_name + ' ' + p.last_name)}"></option>`).join(''); document.getElementById('forwrap').hidden = false; document.querySelectorAll('[data-x]').forEach(x => { x.hidden = false }) })
    const showAs = () => { const w = (document.getElementById('who')?.value || '').trim().toLowerCase(); const o = (w && people.find(p => `${p.first_name} ${p.last_name}`.toLowerCase() === w)) || me; document.getElementById('bas').innerHTML = o ? `Booking as <b>${esc(o.first_name + ' ' + o.last_name)}</b>${o.phone ? ' · ' + esc(o.phone) : ''}${o.email ? ' · ' + esc(o.email) : ''}` : '' }
    document.getElementById('who')?.addEventListener('input', showAs); showAs()
    document.querySelectorAll('[data-book]').forEach(b => b.onclick = () => { showAs(); const r = rooms.find(x => x.id === b.dataset.book); f.room.value = r.id; document.getElementById('rt').textContent = r.name; f.len.value = String(r.default_minutes); document.getElementById('msg').textContent = ''; dlg.showModal() })
    document.getElementById('cl').onclick = () => dlg.close()
    document.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { if (!confirm('Cancel this booking?')) return; await sb.from('bookings').update({ status: 'canceled' }).eq('id', b.dataset.x); routes.reserve() })
    f.onsubmit = async ev => {
      ev.preventDefault(); const v = Object.fromEntries(new FormData(f)); const m = document.getElementById('msg')
      const hh = (+v.h % 12) + (v.ap === 'PM' ? 12 : 0), s = new Date(`${v.day}T${String(hh).padStart(2, '0')}:${v.mi}`), e = new Date(s.getTime() + v.len * 60000)
      if (s < new Date()) { m.className = 'err'; m.textContent = 'That time has already passed.'; return }
      const who = (document.getElementById('who')?.value || '').trim().toLowerCase(); let owner = me
      if (who) { owner = people.find(p => `${p.first_name} ${p.last_name}`.toLowerCase() === who); if (!owner) { m.className = 'err'; m.textContent = 'Pick a name from the list.'; return } }
      const { error } = await sb.from('bookings').insert({ room_id: v.room, contact_id: owner.id, title: `${owner.first_name} ${owner.last_name}`, during: `[${s.toISOString()},${e.toISOString()})`, status: 'confirmed' })
      if (error) { m.className = 'err'; m.textContent = /overlap|exclusion/i.test(error.message) ? 'That room is already booked for part of that time.' : error.message } else {
        dlg.close(); const rm = rooms.find(x => x.id === v.room)
        const cf = document.createElement('dialog'); cf.className = 'cfm'; cf.style.cssText = 'border:0;border-radius:16px;padding:20px;text-align:center;width:min(92vw,380px)'
        cf.innerHTML = `<div style="text-align:center"><div style="width:72px;height:72px;border-radius:50%;background:#1a8f3c;color:#fff;font-size:44px;line-height:72px;margin:0 auto 12px">✓</div><h2 style="display:block;margin:0 0 6px;text-align:center">You're booked!</h2><p style="font-size:18px;margin:6px 0"><b>${esc(rm?.name || 'Room')}</b></p><p style="margin:4px 0">${esc(fFull(s.toISOString()))}<br>to ${esc(fTime(e.toISOString()))}</p><p class="muted small">Booked for ${esc(owner.first_name + ' ' + owner.last_name)}</p><p><button id="cfok">Done</button></p></div>`
        document.body.appendChild(cf); cf.showModal(); document.getElementById('cfok').onclick = () => { cf.remove(); routes.reserve() }; cf.addEventListener('close', () => { cf.remove(); routes.reserve() })
      }
    }
  },

  async admin(tab) { const { renderAdmin } = await import('./admin.js'); return renderAdmin({ sb, app, esc, me, fFull }, tab || 'home') },

  async openhouses(tab) { if (me) c0.isAdmin = (await sb.rpc('is_admin')).data; const m = await import('./exchange.js'); return m.renderExchange(ctx(), tab === 'people' ? 'people' : 'board') },
  async showing(tab) { const m = await import('./showing.js'); return m.renderShowing(ctx(), tab) },
  async offmarket(tab) { const m = await import('./offmarket.js'); return m.renderOffMarket(ctx(), tab === 'mine' ? 'mine' : 'posts') },

  async partners() {
    if (!need()) return
    const { data } = await sb.from('partners').select('name,category,contact_name,email,phone,website,offer,description,logo_url').eq('active', true).order('sort_order').order('name')
    const cats = [...new Set((data || []).map(p => p.category).filter(Boolean))].sort()
    const draw = () => { const c = document.getElementById('c').value, q = document.getElementById('q').value.toLowerCase()
      const r = (data || []).filter(p => (!c || p.category === c) && (!q || `${p.name} ${p.category || ''} ${p.offer || ''} ${p.description || ''}`.toLowerCase().includes(q)))
      document.getElementById('list').innerHTML = r.map((p, i) => `<button class="ptile" data-p="${(data || []).indexOf(p)}"><span class="pl">${p.logo_url ? `<img src="${esc(p.logo_url)}" alt="" loading="lazy">` : `<span class="pn">${esc((p.name || '?')[0])}</span>`}</span><b>${esc(p.name)}</b><span class="tag">${esc(p.category || '')}</span><span class="po">${esc(p.offer || p.description || '')}</span><span class="pm2">Tap for details</span></button>`).join('') || empty('No match.')
      document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = data[+b.dataset.p]; const dlg = document.getElementById('pd')
        dlg.innerHTML = `<div class="vh"><b>${esc(p.name)}</b><button class="ghost" id="px" aria-label="Close">✕</button></div>${p.logo_url ? `<img src="${esc(p.logo_url)}" alt="" style="max-height:90px;max-width:100%;object-fit:contain;margin:6px 0">` : ''}<p><span class="tag">${esc(p.category || '')}</span></p>${p.offer ? `<h3 style="margin:8px 0 2px">Offer for our agents</h3><p style="white-space:pre-wrap">${esc(p.offer)}</p>` : ''}${p.description ? `<p style="white-space:pre-wrap">${esc(p.description)}</p>` : ''}${p.contact_name ? `<p><b>${esc(p.contact_name)}</b></p>` : ''}<p>${p.phone ? `<a class="btn ghost" href="tel:${esc(p.phone)}">Call ${esc(p.phone)}</a> ` : ''}${p.email ? `<a class="btn ghost" href="mailto:${esc(p.email)}">Email</a> ` : ''}${p.website ? `<a class="btn" href="${esc(safeUrl(p.website))}" target="_blank" rel="noopener">Website</a>` : ''}</p>`
        dlg.showModal(); document.getElementById('px').onclick = () => dlg.close() }) }
    app.innerHTML = `<div class="ph"><div><h1>Preferred Partners</h1><p class="sub">Trusted lenders, title companies, inspectors and vendors for our agents.</p></div></div><div class="bar"><input id="q" type="search" placeholder="Search partners"><select id="c"><option value="">All categories</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select></div><div id="list" class="ptiles"></div><dialog id="pd" class="vd" style="width:min(520px,94vw)"></dialog>`
    document.getElementById('pd').addEventListener('click', e => { if (e.target.id === 'pd') e.target.close() })
    document.getElementById('q').oninput = draw; document.getElementById('c').onchange = draw; draw()
  },

  async videos() {
    if (!need()) return
    const { data } = await sb.from('training_videos').select('title,description,youtube_id,youtube_url,thumbnail_url,category,tags,published_at,materials').eq('active', true).order('published_at', { ascending: false }).limit(500)
    const cats = [...new Set((data || []).map(v => v.category).filter(Boolean))].sort()
    const DATE = /\s*[-–,]?\s*(\(?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? \d{4}\)?|\d{1,2}\/\d{1,2}\/\d{2,4})\s*$/i
    const baseOf = t => (t || '').replace(DATE, '').trim()
    const cnt = {}, pre = {}; (data || []).forEach(v => { const b = baseOf(v.title); cnt[b] = (cnt[b] || 0) + 1; const p = b.split(':')[0].trim(); pre[p] = (pre[p] || 0) + 1 })
    ;(data || []).forEach(v => { const b = baseOf(v.title), p = b.split(':')[0].trim(); v.series = pre[p] >= 3 ? p : cnt[b] >= 2 ? b : '' ; v.year = new Date(v.published_at).getFullYear() })
    const series = Object.entries((data || []).reduce((m, v) => (v.series && (m[v.series] = (m[v.series] || 0) + 1), m), {})).sort((x, y) => y[1] - x[1])
    const years = [...new Set((data || []).map(v => v.year))].sort((x, y) => y - x)
    const draw = () => {
      const q = document.getElementById('q').value.toLowerCase(), c = document.getElementById('c').value, sr = document.getElementById('sr').value, yr = document.getElementById('yr').value, so = document.getElementById('so').value
      const r = (data || []).filter(v => (!c || v.category === c) && (!sr || v.series === sr) && (!yr || String(v.year) === yr) && (!q || `${v.title} ${v.description || ''} ${(v.tags || []).join(' ')}`.toLowerCase().includes(q)))
      r.sort((x, y) => so === 'old' ? new Date(x.published_at) - new Date(y.published_at) : so === 'az' ? x.title.localeCompare(y.title) : new Date(y.published_at) - new Date(x.published_at))
      document.querySelectorAll('[data-sc]').forEach(b => b.classList.toggle('on', b.dataset.sc === sr))
      document.getElementById('list').innerHTML = r.slice(0, 120).map(v => `<a class="card" href="#" data-v="${esc(v.youtube_id || '')}"><img class="th" loading="lazy" src="${esc(v.thumbnail_url)}" alt=""><b>${esc(v.title)}</b><br><span class="tag">${esc(v.category || '')}</span>${(v.materials || []).length ? ' <span class="tag">Class materials</span>' : ''} <span class="muted small">${fDay(v.published_at)}</span></a>`).join('') || empty('No videos match. Try clearing a filter.')
      document.getElementById('n').textContent = `${r.length} video${r.length === 1 ? '' : 's'}${r.length > 120 ? ' (showing the newest 120, narrow it down)' : ''}`
      document.querySelectorAll('[data-v]').forEach(a => a.onclick = e => { e.preventDefault(); play((data || []).find(v => v.youtube_id === a.dataset.v)) })
    }
    app.innerHTML = `<h1>Training videos</h1><div class="chips" style="margin-bottom:8px"><button class="chip on" data-sc="">All</button>${series.slice(0, 6).map(([k, n]) => `<button class="chip" data-sc="${esc(k)}">${esc(k)} · ${n}</button>`).join('')}</div><div class="bar"><input id="q" type="search" placeholder="Search titles, trainers, descriptions"><select id="c" aria-label="Topic"><option value="">All topics</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select><select id="sr" aria-label="Series"><option value="">All series</option>${series.map(([k, n]) => `<option value="${esc(k)}">${esc(k)} (${n})</option>`).join('')}</select><select id="yr" aria-label="Year"><option value="">Any year</option>${years.map(y => `<option>${y}</option>`).join('')}</select><select id="so" aria-label="Sort"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="az">A to Z</option></select></div><p class="muted small" id="n"></p><div id="list" class="grid"></div><dialog id="vd" class="vd"><div class="vh"><b id="vt"></b><button class="ghost" id="vx" aria-label="Close">✕</button></div><div class="vf" id="vf"></div><p id="vdesc" style="white-space:pre-wrap"></p><div id="vmat"></div><p><a class="btn" id="vyt" target="_blank" rel="noopener">▶ Watch on YouTube</a></p></dialog>`
    const vd = document.getElementById('vd')
    const play = v => { if (!v) return; document.getElementById('vt').textContent = v.title; document.getElementById('vdesc').textContent = v.description || ''; document.getElementById('vmat').innerHTML = (v.materials || []).length ? `<h4 style="margin:12px 0 6px">Class materials</h4><div class="vmat">${v.materials.map(m => `<a class="btn ghost" href="${esc(safeUrl(m.url))}" target="_blank" rel="noopener">${esc(m.label || 'Open')} ↗</a>`).join('')}</div>` : ''; document.getElementById('vyt').href = safeUrl(v.youtube_url); document.getElementById('vf').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="${esc(v.title)}"></iframe>`; vd.showModal() }
    const stop = () => { document.getElementById('vf').innerHTML = '' }
    document.getElementById('vx').onclick = () => vd.close(); vd.addEventListener('close', stop); vd.addEventListener('click', e => { if (e.target === vd) vd.close() })
    document.getElementById('q').oninput = draw; ;['c', 'sr', 'yr', 'so'].forEach(i => { document.getElementById(i).onchange = draw })
    document.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { document.getElementById('sr').value = b.dataset.sc; draw() })
    draw()
  },


  async cardform() { (await import('./cards.js')).renderCardForm(ctx()) },
  async cards() { (await import('./cards.js')).renderCardInbox(ctx()) },

  async divisions() {
    if (!need()) return
    const { data } = await sb.from('departments').select('slug,name,blurb').eq('active', true).eq('kind', 'division').order('sort_order')
    app.innerHTML = `<div class="ph"><div><h1>Divisions</h1><p class="sub">Specialty areas of our market center, each with its own team, tools and training.</p></div></div><div class="grid">${(data || []).map(x => `<a class="card" href="#/dept/${esc(x.slug)}"><b>${esc(x.name)}</b><br><span class="muted small">${esc(x.blurb || '')}</span></a>`).join('')}</div>`
  },

  async dept(slug) {
    if (!need()) return
    const href = u => /^https?:|^tel:|^mailto:/i.test(u || '') ? [esc(u), 'target="_blank" rel="noopener"'] : /^#\//.test(u || '') ? [esc(u), ''] : ['#', '']
    const card = l => { const [h, t] = href(l.url); return `<a class="card" href="${h}" ${t}><b>${esc(l.title)}</b><br><span class="muted small">${esc(l.description || '')}</span></a>` }
    if (!slug) {
      const { data: all } = await sb.from('departments').select('slug,name,blurb,kind').eq('active', true).order('sort_order')
      const data = (all || []).filter(x => x.kind !== 'division'), divs = (all || []).filter(x => x.kind === 'division')
      const dc = x => `<a class="card" href="#/dept/${esc(x.slug)}"><b>${esc(x.name)}</b><br><span class="muted small">${esc(x.blurb || '')}</span></a>`
      app.innerHTML = `<div class="ph"><div><h1>Departments and Divisions</h1><p class="sub">Departments are who to ask and everything they offer. Divisions are specialty areas with their own team, tools and logos.</p></div></div><h2 style="font-size:18px;margin:14px 0 8px">Divisions</h2><div class="grid">${divs.map(dc).join('')}</div><h2 style="font-size:18px;margin:18px 0 8px">Departments</h2><div class="grid">${data.map(dc).join('')}<a class="card" href="#/partners"><b>Preferred Partners</b><br><span class="muted small">Lenders, title, inspectors and more</span></a></div><h2 style="font-size:18px;margin:18px 0 8px">Leadership</h2><div class="grid"><a class="card" href="#/page/leadership"><b>Leadership Team</b><br><span class="muted small">Our leaders and support team, and who to call</span></a><a class="card" href="#/page/alc"><b>Agent Leadership Council</b><br><span class="muted small">Peer leaders, their committees and meetings</span></a></div>`
      return
    }
    const { data: dp } = await sb.from('departments').select('*').eq('slug', slug).maybeSingle()
    if (!dp) { app.innerHTML = `<h1>Department</h1>${empty('We could not find that department.')}`; return }
    const leads = (dp.leads || []).length ? ((await sb.from('contacts').select('id,first_name,last_name,photo_url,phone,email').in('id', dp.leads.map(l => l.id))).data || []) : []
    const mem = dp.kind === 'division' ? ((await sb.from('contacts').select('first_name,last_name,photo_url,phone,email,job_title,languages').contains('divisions', [slug]).eq('show_in_directory', true).order('last_name')).data || []) : []
    const [{ data: staff }, { data: items }, { data: cats }, { data: links }] = await Promise.all([
      dp.staff_group ? sb.from('staff_roles').select('staff_group,staff_title,staff_ask,staff_order,contacts!inner(first_name,last_name,photo_url,phone,email,staff_email,show_in_directory)').eq('staff_group', dp.staff_group).eq('contacts.show_in_directory', true).order('staff_order') : { data: [] },
      sb.from('department_items').select('title,url,description').eq('dept_slug', slug).order('sort_order'),
      (dp.wall_categories || []).length ? sb.from('wall_of_value_categories').select('id,name,sort_order').in('name', dp.wall_categories).order('sort_order') : { data: [] },
      (dp.wall_categories || []).length ? sb.from('wall_of_value_links').select('category_id,title,url,description').eq('active', true).order('sort_order') : { data: [] }])
    const person = a => `<div class="dperson">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" loading="lazy">` : `<div class="ph">${esc((a.first_name || '?')[0] + (a.last_name || '')[0])}</div>`}<div><b>${esc(a.first_name)} ${esc(a.last_name)}</b><br><span class="muted small">${esc(a.staff_title || '')}</span>${a.staff_ask ? `<p class="small" style="margin:4px 0 0"><b>Ask about:</b> ${esc(a.staff_ask)}</p>` : ''}<p class="dact">${a.phone ? `<a class="btn ghost" href="tel:${esc(a.phone)}">Call</a>` : ''}${/\.invalid$/.test(a.staff_email || a.email || '.invalid') ? '' : `<a class="btn ghost" href="mailto:${esc(a.staff_email || a.email)}">Email</a>`}</p></div></div>`
    const ckw = (dp.course_keywords || []).map(k => k.replace(/[,()*]/g, ' ').trim()).filter(Boolean)
    const dcourses = ckw.length ? ((await sb.from('courses').select('id,title,description').eq('published', true).or(ckw.map(k => `title.ilike.*${k}*`).join(',')).order('sort_order').limit(8)).data || []) : []
    const chairs = (await sb.from('contacts').select('first_name,last_name,photo_url,phone,email,alc_committee').eq('alc_chair', true).eq('show_in_directory', true).ilike('alc_committee', dp.name.replace(/[%_,()]/g, ' '))).data || []
    const topics = dp.video_topics || [], kws = (dp.video_keywords || []).map(k => k.replace(/[,()]/g, ' ').trim()).filter(Boolean)
    let vids = []
    if (topics.length || kws.length) { const flt = [...topics.map(t => `category.eq."${t.replace(/"/g, '')}"`), ...kws.map(k => `title.ilike.*${k}*`)].join(','); const { data: vv } = await sb.from('training_videos').select('title,description,youtube_id,youtube_url,thumbnail_url,category,published_at').eq('active', true).or(flt).order('published_at', { ascending: false }).limit(12); vids = vv || [] }
    const ekw = (dp.event_keywords || []).map(k => k.replace(/[,()*]/g, ' ').trim()).filter(Boolean)
    let devs = []
    const etl = (dp.event_titles || []).filter(Boolean)
    if (ekw.length || etl.length) { const { data: ee } = await sb.from('calendar_events').select('google_event_id,title,description,starts_at,ends_at,location,url').gte('ends_at', new Date().toISOString()).or([...ekw.map(k => `title.ilike.*${k}*`), ...etl.map(t => `title.eq."${t.replace(/"/g, '')}"`)].join(',')).order('starts_at').limit(150)
      const seen = new Set(); devs = (ee || []).filter(e => { const k = e.title.trim().toLowerCase(); if (seen.has(k) || /^private event/i.test(e.title)) return false; seen.add(k); return true }).slice(0, 12).map(e => ({ ...e, src: 'Calendar', kind: 'Event', href: e.url })) }
    const wallSecs = [...(cats || [])].sort((x, y) => dp.wall_categories.indexOf(x.name) - dp.wall_categories.indexOf(y.name)).map(c => ({ c, ls: (links || []).filter(l => l.category_id === c.id) })).filter(x => x.ls.length)
    app.innerHTML = `<div class="ph"><div><h1>${esc(dp.name)}</h1>${dp.blurb ? `<p class="sub">${esc(dp.blurb)}</p>` : ''}</div></div>
      ${slug === 'accounting' && me && (await sb.rpc('can_view_cards')).data ? '<p><a class="btn" href="#/cards">Open the card forms inbox</a></p>' : ''}
      ${dp.body ? `<div class="prose ${dp.kind === 'division' || dp.slug === 'agent-success' ? 'dv' : ''}">${dp.kind === 'division' || dp.slug === 'agent-success' ? divBody(dp.body) : dp.body}</div>` : ''}
      ${leads.length ? `<h2>Who to contact</h2><div class="dstaff">${dp.leads.map(l => { const a = leads.find(z => z.id === l.id); return a ? `<div class="dperson">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" loading="lazy">` : `<div class="ph">${esc((a.first_name || '?')[0] + (a.last_name || '')[0])}</div>`}<div><b>${esc(a.first_name)} ${esc(a.last_name || '')}</b><br><span class="muted small">${esc(l.role)}</span><p class="small" style="margin:4px 0 0">${a.phone ? `<a href="tel:${esc(a.phone)}"><u>${esc(a.phone)}</u></a>` : ''}${a.phone && a.email ? ' · ' : ''}${a.email ? `<a href="mailto:${esc(a.email)}"><u>${esc(a.email)}</u></a>` : ''}</p></div></div>` : '' }).join('')}</div>` : ''}
      ${leads.length ? '' : '<h2>Who to contact</h2>'}${dp.email || dp.phone ? `<p>Department line: ${dp.email ? `<a href="mailto:${esc(dp.email)}"><u>${esc(dp.email)}</u></a>` : ''}${dp.email && dp.phone ? ' · ' : ''}${dp.phone ? `<a href="tel:${esc(dp.phone)}"><u>${esc(dp.phone)}</u></a>` : ''}</p>` : ''}
      ${leads.length && (staff || []).length + chairs.length ? '<h3>Also</h3>' : ''}<div class="dstaff">${[...(staff || []).map(r => ({ ...r.contacts, staff_title: r.staff_title, staff_ask: r.staff_ask })), ...chairs.map(c => ({ ...c, staff_title: dp.name + ' Chair', staff_ask: '' }))].map(person).join('') || leads.length ? '' : '<p class="muted">Contacts will be listed here soon.</p>'}</div>
      <h2>Leadership</h2><div class="grid"><a class="card" href="#/page/leadership"><b>Leadership Team</b><br><span class="muted small">All leaders and the support team</span></a><a class="card" href="#/page/alc"><b>Agent Leadership Council</b><br><span class="muted small">Peer leaders and their committees${dp.kind === 'division' || dp.slug ? '' : ''}</span></a></div>
      ${dp.kind === 'division' ? `<div class="dvag"><h2>Agents in this division (${mem.length})</h2><div class="dstaff">${mem.map(a => `<a class="dperson" href="#/agents?q=${encodeURIComponent(a.first_name + ' ' + a.last_name)}" style="color:inherit;text-decoration:none">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" loading="lazy">` : `<div class="ph">${esc((a.first_name || '?')[0] + (a.last_name || '')[0])}</div>`}<div><b>${esc(a.first_name)} ${esc(a.last_name)}</b><br><span class="muted small">${esc((a.languages || []).join(', '))}</span></div></a>`).join('') || '<p class="muted">No agents have been added to this division yet.</p>'}</div></div>` : ''}
      ${(items || []).length ? `<h2>Quick links</h2><div class="grid">${items.map(card).join('')}</div>` : ''}
      ${devs.length ? `<h2>Upcoming events</h2>${devs.map((e, i) => `<button class="grow dev" data-dev="${i}" style="text-align:left;width:100%"><span class="gt">${esc(fDay(e.starts_at))}<small>${esc(fTime(e.starts_at))}</small></span><span class="gm"><b>${esc(e.title)}</b>${e.location ? `<small>${esc(e.location)}</small>` : ''}</span></button>`).join('')}<p><a href="#/calendar"><u>See the full calendar</u></a></p>` : ''}
      ${wallSecs.map(({ c, ls }) => `<h2>${esc(c.name)}</h2><div class="grid">${ls.map(card).join('')}</div>`).join('')}
      ${dcourses.length ? `<h2>Courses</h2><div class="grid">${dcourses.map(x => `<a class="card" href="#/course/${esc(x.id)}"><b>${esc(x.title)}</b>${x.description ? `<br><span class="muted small">${esc(x.description.slice(0, 120))}</span>` : ''}</a>`).join('')}</div>` : ''}
      ${vids.length ? `<h2>Training videos</h2><div class="evcards">${vids.map((v, i) => `<button class="ev vcard" data-v="${i}" style="text-align:left"><div class="im"><img src="${esc(v.thumbnail_url || `https://img.youtube.com/vi/${v.youtube_id}/hqdefault.jpg`)}" alt="" loading="lazy"></div><div class="bd"><b>${esc(v.title)}</b><span class="muted small">${esc(v.category || '')}</span></div></button>`).join('')}</div><p><a href="#/videos"><u>See the full training library</u></a></p><dialog id="dvd" class="vd"><button class="ibtn x ghost" id="dvx" aria-label="Close">✕</button><div class="vf" id="dvf"></div><h3 id="dvt"></h3></dialog>` : ''}`
    document.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => showEvent(devs[+b.dataset.dev]))
    const dv = document.getElementById('dvd')
    if (dv) { document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const v = vids[+b.dataset.v]; document.getElementById('dvt').textContent = v.title; document.getElementById('dvf').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="${esc(v.title)}"></iframe>`; dv.showModal() })
      const st = () => { document.getElementById('dvf').innerHTML = '' }; document.getElementById('dvx').onclick = () => dv.close(); dv.addEventListener('close', st); dv.addEventListener('click', e => { if (e.target === dv) dv.close() }) }
  },

  async wall(name) { return routes.help(name) },

}

async function postBoard(table, title, dateCol, fields, hasDate) {
  if (!need()) return
  const { data } = await sb.from(table).select('*').eq('status', 'active').order(hasDate ? 'open_date' : 'posted_at', { ascending: !!hasDate }).limit(100)
  const rows = (data || []).filter(r => !hasDate || r.open_date >= new Date().toISOString().slice(0, 10))
  app.innerHTML = `<h1>${title}</h1>${me ? '' : lockedNote('Posts are visible to signed-in agents only.')}${me ? `<form class="card" id="f">${hasDate ? '<label>Date</label><input type="date" name="__date" required>' : '<label>I have / I want</label><select name="__kind"><option value="have">I have an off-market listing</option><option value="want">I have a buyer looking</option></select>'}
    ${fields.map(([k, l]) => `<label>${l}</label><input name="${k}" ${k === 'address' || k === 'summary' ? 'required' : ''}>`).join('')}<p><button>Post</button></p><p id="msg"></p></form>` : ''}
    <h2>Current posts</h2><div class="grid">${rows.map(r => { const p = r.payload || {}; return `<div class="card"><b>${esc(p.address || p.summary || '')}</b><br><span class="muted small">${hasDate ? d(r.open_date + 'T12:00:00Z', { weekday: 'short', month: 'short', day: 'numeric' }) + (p.time ? ' · ' + esc(p.time) : '') : esc(r.kind === 'want' ? 'Buyer looking' : 'Available')}${p.price ? ' · ' + esc(p.price) : ''}</span>${p.contact ? `<br><span class="small">${esc(p.contact)}</span>` : ''}${p.link ? `<br><a href="${esc(safeUrl(p.link))}" target="_blank" rel="noopener"><u>Listing</u></a>` : ''}</div>` }).join('') || empty('Nothing posted yet.')}</div>`
  document.getElementById('f')?.addEventListener('submit', async ev => {
    ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); const payload = {}
    fields.forEach(([k]) => { if (f[k]) payload[k] = f[k] })
    const row = { contact_id: me.id, status: 'active', payload }
    if (hasDate) row.open_date = f.__date; else { row.kind = f.__kind; row.expires_at = new Date(Date.now() + 14 * 864e5).toISOString() }
    const { error } = await sb.from(table).insert(row); const m = document.getElementById('msg')
    if (error) { m.className = 'err'; m.textContent = error.message } else routes[hasDate ? 'openhouses' : 'offmarket']()
  })
}


async function route() {
  const [, base0, ...rest] = location.hash.replace(/^#/, '').split('/'); const base = (base0 || '').split('?')[0]
  if (base !== 'room' && base !== 'board') document.body.classList.remove('kiosk')
  const fn = routes[base || 'home'] || routes.home
  const cur = '#/' + (base || '')
  document.querySelectorAll('#tabbar a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === cur))
  try { await fn(rest.join('/')) } catch (e) {
    // A new version was published while this tab was open: load the fresh files once, automatically.
    if (/dynamically imported module|Importing a module script failed|error loading dynamically/i.test(e.message || '')) { try { if (!sessionStorage.getItem('reloaded_once')) { sessionStorage.setItem('reloaded_once', '1'); return location.reload() } sessionStorage.removeItem('reloaded_once') } catch { return location.reload() } }
    app.innerHTML = `<p class="err">Something went wrong. ${esc(e.message)} <button class="ghost" onclick="location.reload()">Reload</button></p>`
  }
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', route)
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') refresh().then(route) })
refresh().then(route)
