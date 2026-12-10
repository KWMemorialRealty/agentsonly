import { createClient } from '@supabase/supabase-js'

const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
const app = document.getElementById('app')
const nav = document.getElementById('nav')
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
  agents: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6"/><path d="M16 5a3.500 3.500 0 010 7M18 14c2.500.7 3.500 2.700 3.500 6"/>',
  reserve: '<path d="M3 17h18M5 17a7 7 0 0114 0M12 7V5M9.500 5h5"/><path d="M2 20h20"/>',
  office: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2"/>',
  resources: '<path d="M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  command: '<rect x="3" y="4" width="18" height="12" rx="1.500"/><path d="M8 21h8M12 16v5"/>',
  exclusives: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
  oh: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
  pay: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.500"/><path d="M6 9v.01M18 15v.01"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  tech: '<path d="M14.700 6.300a4 4 0 00-5 5L3 18l3 3 6.700-6.700a4 4 0 005-5l-2.500 2.500-2.500-.5-.5-2.500z"/>',
  group: '<path d="M4 5h16v11H9l-5 4z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01"/>',
}
const ic = k => `<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`
const TILES = [
  ['Agents', '#/agents', 'agents'], ['Reserve', '#/reserve', 'reserve'], ['Office', '#/wall/Office and leadership', 'office'],
  ['Resources', '#/wall/Marketing and listing tools', 'resources'], ['Command', '#/wall/KW Command', 'command'], ['Exclusives', '#/partners', 'exclusives'],
  ['Open Houses', '#/openhouses', 'oh'], ['Off-Market', '#/offmarket', 'list'], ['Calendar', '#/calendar', 'calendar'],
  ['Get Paid', '#/wall/Listings and transactions', 'pay'], ['Compliance', '#/wall/Contracts and compliance', 'shield'],
  ['Training Videos', '#/videos', 'play'], ['Classes', '#/wall/Training and classes', 'calendar'], ['Tech Help', '#/wall/Tech help', 'tech'], ['Community', '#/wall/Community and social', 'group'],
]

async function refresh() {
  const { data } = await sb.auth.getSession()
  session = data.session; me = null
  if (session) {
    const { data: id, error } = await sb.rpc('claim_contact')
    if (!error && id) { const { data: c } = await sb.from('contacts').select('id,first_name,last_name,email,phone,photo_url').eq('id', id).maybeSingle(); me = c }
  }
  const links = me || PREVIEW
    ? [['Calendar', '#/calendar'], ['Reserve', '#/reserve'], ['Agents', '#/agents'], ['Exclusives', '#/partners'], ['Videos', '#/videos']].map(([t, h]) => `<a href="${h}">${t}</a>`).join('') + (me ? '<button class="link" id="out">Sign out</button>' : '<a href="#/login">Sign in</a>')
    : '<a href="#/calendar">Calendar</a><a href="#/login">Sign in</a>'
  nav.innerHTML = links
  if (me) sb.rpc('is_admin').then(({ data: ok }) => { if (ok) nav.insertAdjacentHTML('afterbegin', '<a href="#/admin">Admin</a>') })
  const tab = (h, l, i) => `<a href="${h}" data-t="${h}">${ic(i)}${l}</a>`
  document.getElementById('tabbar').innerHTML = tab('#/', 'Home', 'oh') + tab('#/calendar', 'Calendar', 'calendar') + tab('#/reserve', 'Reserve', 'reserve') + tab('#/videos', 'Videos', 'play') + (me ? tab('#/agents', 'Agents', 'agents') : tab('#/login', 'Sign in', 'agents'))
  document.getElementById('out')?.addEventListener('click', async () => { await sb.auth.signOut(); location.hash = '#/' })
}

const gate = () => {
  app.innerHTML = `<div class="hello"><img src="/logo.png" alt=""><h2>Members only</h2><p class="muted">This section is for KW Memorial agents.</p><a class="btn" href="#/login">Sign in</a></div>`
  return null
}
const need = () => (me || PREVIEW ? true : gate() && false)
const lockedNote = t => `<div class="card"><b>Preview mode.</b> ${t} Sign-in is not switched on yet.</div>`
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

const pinsGet = () => { try { return JSON.parse(localStorage.getItem('pins') || '[]') } catch { return [] } }
const pinsSet = a => { try { localStorage.setItem('pins', JSON.stringify(a)) } catch { /* private mode */ } }
const tileHtml = ([t, h, i], pinned) => `<div class="tilewrap"><a class="tile" href="${h}">${ic(i)}<span>${t}</span></a><button class="pin ${pinned ? 'on' : ''}" data-pin="${t}" title="${pinned ? 'Unpin' : 'Pin to top'}" aria-label="Pin ${t}">★</button></div>`

async function runSearch(q) {
  const like = `%${q.replace(/[%,]/g, ' ')}%`
  const [ev, cal, vid, par, wov] = await Promise.all([
    sb.from('events').select('slug,title,starts_at').ilike('title', like).gte('ends_at', new Date().toISOString()).limit(5),
    sb.from('calendar_events').select('title,starts_at,url').ilike('title', like).gte('ends_at', new Date().toISOString()).order('starts_at').limit(5),
    sb.from('training_videos').select('title,youtube_url,category').ilike('title', like).limit(6),
    sb.from('partners').select('name,category,website').or(`name.ilike.${like},category.ilike.${like},offer.ilike.${like}`).limit(5),
    sb.from('wall_of_value_links').select('title,url,description').or(`title.ilike.${like},description.ilike.${like}`).eq('active', true).limit(6),
  ])
  const sec = (t, items) => items.length ? `<div class="sr"><div class="lbl2">${t}</div>${items.join('')}</div>` : ''
  const a = (h, t, sub, ext) => `<a href="${esc(h)}" ${ext ? 'target="_blank" rel="noopener"' : ''}><b>${esc(t)}</b><span class="muted small"> ${esc(sub || '')}</span></a>`
  const html = [
    sec('Events', (ev.data || []).map(e => a('#/event/' + e.slug, e.title, fDay(e.starts_at)))),
    sec('Calendar', (cal.data || []).map(c => a(c.url && safeUrl(c.url) !== '#' ? c.url : '#/calendar', c.title, fFull(c.starts_at), !!c.url))),
    sec('Training videos', (vid.data || []).map(v => a(safeUrl(v.youtube_url), v.title, v.category, true))),
    sec('Exclusives', (par.data || []).map(x => a(x.website && safeUrl(x.website) !== '#' ? x.website : '#/partners', x.name, x.category, !!x.website))),
    sec('Resources', (wov.data || []).map(l => a(/^https?:/i.test(l.url || '') ? l.url : '#/wall', l.title, l.description, /^https?:/i.test(l.url || '')))),
  ].join('')
  return html || '<p class="muted small" style="padding:10px">No matches. Try a shorter word.</p>'
}
function wireHub() {
  const box = document.getElementById('gs'), out = document.getElementById('gsr'); let t
  box?.addEventListener('input', () => {
    clearTimeout(t); const q = box.value.trim()
    if (q.length < 2) { out.innerHTML = ''; out.hidden = true; return }
    t = setTimeout(async () => { out.hidden = false; out.innerHTML = await runSearch(q) }, 250)
  })
  document.querySelectorAll('[data-pin]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault(); const n = b.dataset.pin; const p = pinsGet(); pinsSet(p.includes(n) ? p.filter(x => x !== n) : [...p, n]); routes.home()
  }))
}

async function todayStrip() {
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
  if (!items.length) return ''
  const now = Date.now()
  return `<h2>Today in the office</h2><div class="today">${items.map(x => { const live = new Date(x.starts_at) <= now && new Date(x.ends_at) > now, done = new Date(x.ends_at) <= now
    return `<div class="trow ${done ? 'done' : ''}"><time>${fTime(x.starts_at)}</time><div><b>${x.href ? `<a href="${esc(x.href)}">${esc(x.title)}</a>` : esc(x.title)}</b>${live ? ' <span class="pill">Now</span>' : ''}<br><span class="muted small">${esc(x.location || '')}</span></div></div>` }).join('')}</div>`
}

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
      <div class="meta">${fFull(lead.starts_at)} – ${fTime(lead.ends_at)}<br>${esc(lead.location || '')}</div><a class="btn" href="${esc(lead.href)}">View details</a>
      ${live.length > 1 ? `<hr><div class="lbl">Also on now</div>${live.slice(1, 4).map(x => `<div class="row"><b>${esc(x.title)}</b><span class="meta small">${esc(x.location || '')} · until ${fTime(x.ends_at)}</span></div>`).join('')}` : ''}
      ${live[0] && next[0] ? `<hr><div class="meta">Up next: <b>${esc(next[0].title)}</b> · ${fTime(next[0].starts_at)}</div>` : ''}</div>` : `<div class="now"><span class="pill">All clear</span><h2>No events right now</h2><div class="meta">Check the calendar for what's coming.</div><a class="btn" href="#/calendar">Open calendar</a></div>`
    const feat = ev.filter(e => new Date(e.starts_at) > now).slice(0, 4)
    const list = (feat.length ? feat : []).map(e => `<a class="up" href="#/event/${esc(e.slug)}">${e.image_url ? `<img src="${esc(e.image_url)}" alt="" loading="lazy">` : '<div class="ph">KW<br>Memorial</div>'}<div><b>${fDay(e.starts_at)}</b><span>${esc(e.title)}</span><br><span class="pill soft small">Register</span></div></a>`).join('')
    app.innerHTML = `<h1>${greet()}${me?.first_name ? ', ' + esc(me.first_name) : ''}!</h1>
      ${me || PREVIEW ? '<div class="search"><input id="gs" type="search" placeholder="Search events, videos, partners, forms and links…" autocomplete="off"><div id="gsr" class="sres" hidden></div></div>' : ''}
      ${me || PREVIEW ? (me ? '' : '<div class="card"><b>Preview.</b> This is a look at the new agent hub. Real sign-in and personal data are switched on later.</div>') : '<div class="card"><b>Agents:</b> <a href="#/login"><u>sign in</u></a> to open the whole hub. Events below are open to everyone.</div>'}
      <div class="hero">${card}<div>${list || empty('Event registrations will appear here.')}</div></div>
      ${me || PREVIEW ? `${await todayStrip()}<h2>Jump to</h2><div class="tiles">${(() => { const p = pinsGet(); const sorted = [...TILES.filter(t => p.includes(t[0])), ...TILES.filter(t => !p.includes(t[0]))]; return sorted.map(t => tileHtml(t, p.includes(t[0]))).join('') })()}</div><p class="muted small">Tap ★ on any tile to keep it at the top.</p>` : ''}`
    wireHub()
  },

  async calendar() {
    const { ev, cal } = await upcoming(200)
    const items = [...ev.map(e => ({ ...e, href: `#/event/${e.slug}`, kind: 'Event' })), ...cal.map(c => ({ ...c, href: c.url, kind: c.category || 'Calendar' }))].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
    const CLS = /class|training|workshop|orientation|clinic|risk management|mastermind|compliance|contract|lunch|certification|coaching|webinar|course/i
    items.forEach(i => { if (i.kind === 'Calendar' || i.kind === 'Event') i.kind = i.kind === 'Event' ? 'Classes' : CLS.test(i.title) ? 'Classes' : /committee|connect|council/i.test(i.title) ? 'Committees' : /social|party|wine|happy|holiday|potluck|closed|closure/i.test(i.title) ? 'Social & office' : 'Other' })
    const cats = ['Classes', 'Committees', 'Social & office', 'Other'].filter(c => items.some(i => i.kind === c))
    const draw = f => {
      let last = ''; const rows = items.filter(i => !f || i.kind === f).map(i => {
        const k = dayKey(i.starts_at); const h = k !== last ? `<div class="day">${d(i.starts_at, { weekday: 'long', month: 'long', day: 'numeric' })}</div>` : ''; last = k
        const t = i.href ? `<a href="${esc(safeUrl(i.href) === '#' ? i.href : i.href)}"><b>${esc(i.title)}</b></a>` : `<b>${esc(i.title)}</b>`
        return `${h}<div class="tl"><time>${fTime(i.starts_at)}${i.ends_at ? ' – ' + fTime(i.ends_at) : ''}</time><div>${t}<br><span class="muted small">${esc(i.location || '')} <span class="tag">${esc(i.kind)}</span></span></div></div>`
      }).join('')
      document.getElementById('list').innerHTML = rows || empty('Nothing scheduled yet.')
    }
    app.innerHTML = `<h1>Calendar</h1><div class="chips" id="chips"><button class="chip on" data-f="">All</button>${cats.map(c => `<button class="chip" data-f="${esc(c)}">${esc(c)}</button>`).join('')}</div><div id="list"></div>`
    document.querySelectorAll('.chip').forEach(b => b.onclick = () => { document.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); draw(b.dataset.f) }); draw('')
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
    app.innerHTML = `<div class="hello"><img src="/logo.png" alt=""><h2>Welcome back</h2>
      <p><button id="g">Continue with Google</button></p><p class="muted small">or get a one-time link by email</p>
      <p><input id="em" type="email" placeholder="you@kw.com" style="max-width:300px"> <button class="ghost" id="ml">Email me a link</button></p><p id="msg"></p></div>`
    const msg = (t, bad) => { const m = document.getElementById('msg'); m.textContent = t; m.className = bad ? 'err' : 'ok' }
    document.getElementById('g').onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })
    document.getElementById('ml').onclick = async () => {
      const email = document.getElementById('em').value.trim().toLowerCase()
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin } })
      error ? msg('That email is not on the active agent list. Please contact the front desk.', 1) : msg('Check your email for your sign-in link.')
    }
  },

  async agents() {
    if (!need()) return
    if (!me) { app.innerHTML = `<h1>Agents</h1>${lockedNote('The agent directory shows names, emails and phone numbers, so it stays locked until you sign in.')}`; return }
    const { data } = await sb.from('contacts').select('first_name,last_name,email,phone,company,bio,photo_url,license_number').eq('label', 'active_agent').order('last_name').limit(1000)
    const draw = q => {
      const s = q.toLowerCase(); const r = (data || []).filter(a => !s || `${a.first_name} ${a.last_name} ${a.email}`.toLowerCase().includes(s))
      document.getElementById('list').innerHTML = r.map(a => `<div class="card"><b>${esc(a.first_name)} ${esc(a.last_name)}</b><br><span class="muted small">${esc(a.company || '')}</span>
        <p class="small">${a.phone ? `<a href="tel:${esc(a.phone)}">${esc(a.phone)}</a><br>` : ''}<a href="mailto:${esc(a.email)}">${esc(a.email)}</a></p></div>`).join('') || empty('No match.')
    }
    app.innerHTML = `<h1>Agents</h1><div class="bar"><input id="q" type="search" placeholder="Search name or email"></div><p class="muted small">${(data || []).length} agents</p><div id="list" class="grid"></div>`
    document.getElementById('q').oninput = e => draw(e.target.value); draw('')
  },

  async reserve() {
    if (!need()) return
    const from = new Date(Date.now() - 3600e3).toISOString()
    const [{ data: rooms }, { data: bk }] = await Promise.all([sb.from('rooms').select('id,name,capacity,notes').eq('active', true).order('name'), sb.from('bookings').select('id,room_id,contact_id,title,during,status').eq('status', 'confirmed').order('created_at', { ascending: false }).limit(300)])
    const rn = Object.fromEntries((rooms || []).map(r => [r.id, r.name]))
    const parse = s => { const m = /[\[(]"?([^,"]+)"?,"?([^,")\]]+)/.exec(s); return m ? [m[1], m[2]] : [] }
    app.innerHTML = `<h1>Reserve a room</h1>${!me ? lockedNote('You can browse rooms here; booking opens after sign-in.') : ''}${(rooms || []).length && me ? `<form class="card" id="f"><label>Room</label><select name="room">${rooms.map(r => `<option value="${r.id}">${esc(r.name)}${r.capacity ? ` (seats ${r.capacity})` : ''}</option>`).join('')}</select>
      <label>What for?</label><input name="title" required placeholder="Listing appointment, client meeting…"><label>Start</label><input type="datetime-local" name="s" required><label>End</label><input type="datetime-local" name="e" required><p><button>Book it</button></p><p id="msg"></p></form>` : empty(me ? 'Rooms will be added soon.' : '')}${(rooms || []).length && !me ? `<div class="grid">${rooms.map(x => `<div class="card"><b>${esc(x.name)}</b><br><span class="muted small">${x.capacity ? 'Seats ' + x.capacity : ''}</span></div>`).join('')}</div>` : ''}
      <h2>Upcoming bookings</h2>${(bk || []).map(b => ({ b, r: parse(b.during) })).filter(({ r }) => r[1] && new Date(r[1]) > new Date(from)).sort((x, y) => new Date(x.r[0]) - new Date(y.r[0])).map(({ b, r: [s] }) => { return `<div class="tl"><time>${s ? fFull(s) : ''}</time><div><b>${esc(b.title)}</b><br><span class="muted small">${esc(rn[b.room_id] || '')}${me && b.contact_id === me.id ? ' · yours' : ''}</span></div></div>` }).join('') || empty('No bookings yet.')}`
    document.getElementById('f')?.addEventListener('submit', async ev => {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); const s = new Date(f.s), e = new Date(f.e)
      const m = document.getElementById('msg'); if (!(e > s)) { m.className = 'err'; m.textContent = 'End must be after start.'; return }
      const { error } = await sb.from('bookings').insert({ room_id: f.room, contact_id: me.id, title: f.title, during: `[${s.toISOString()},${e.toISOString()})`, status: 'confirmed' })
      if (error) { m.className = 'err'; m.textContent = /overlap|exclusion/i.test(error.message) ? 'That room is already booked for part of that time.' : error.message } else routes.reserve()
    })
  },

  async admin(tab) { const { renderAdmin } = await import('./admin.js'); return renderAdmin({ sb, app, esc, me, fFull }, tab || 'events') },

  async openhouses() { return postBoard('open_house_posts', 'Open Houses', 'open_date', [['address', 'Address'], ['time', 'Time (e.g. 1–3 PM)'], ['price', 'Price'], ['link', 'Listing link']], true) },
  async offmarket() { return postBoard('off_market_posts', 'Off-Market', null, [['summary', 'Details (area, type, beds/baths)'], ['price', 'Price range'], ['contact', 'How to reach you']], false) },

  async partners() {
    if (!need()) return
    const { data } = await sb.from('partners').select('name,category,contact_name,email,phone,website,offer,description,logo_url').eq('active', true).order('sort_order').order('name')
    app.innerHTML = `<h1>Exclusives & Preferred Partners</h1><div class="grid">${(data || []).map(p => `<div class="card">${p.logo_url ? `<img class="th" style="object-fit:contain;background:#fff" src="${esc(p.logo_url)}" alt="" loading="lazy">` : ''}<b>${esc(p.name)}</b> <span class="tag">${esc(p.category || '')}</span><p>${esc(p.offer || p.description || '')}</p>
      <p class="muted small">${esc(p.contact_name || '')}${p.phone ? ' · ' + esc(p.phone) : ''}</p>${p.website ? `<a href="${esc(safeUrl(p.website))}" target="_blank" rel="noopener"><u>Website</u></a>` : ''}</div>`).join('')}</div>`
  },

  async videos() {
    if (!need()) return
    const { data } = await sb.from('training_videos').select('title,youtube_url,thumbnail_url,category,tags,published_at').eq('active', true).order('published_at', { ascending: false }).limit(500)
    const cats = [...new Set((data || []).map(v => v.category).filter(Boolean))].sort()
    const draw = () => {
      const q = document.getElementById('q').value.toLowerCase(), c = document.getElementById('c').value
      const r = (data || []).filter(v => (!c || v.category === c) && (!q || `${v.title} ${(v.tags || []).join(' ')}`.toLowerCase().includes(q)))
      document.getElementById('list').innerHTML = r.slice(0, 120).map(v => `<a class="card" href="${esc(safeUrl(v.youtube_url))}" target="_blank" rel="noopener"><img class="th" loading="lazy" src="${esc(v.thumbnail_url)}" alt=""><b>${esc(v.title)}</b><br><span class="tag">${esc(v.category || '')}</span> <span class="muted small">${fDay(v.published_at)}</span></a>`).join('') || empty('No videos match.')
      document.getElementById('n').textContent = `${r.length} videos`
    }
    app.innerHTML = `<h1>Training videos</h1><div class="bar"><input id="q" type="search" placeholder="Search videos or trainers"><select id="c"><option value="">All topics</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select></div><p class="muted small" id="n"></p><div id="list" class="grid"></div>`
    document.getElementById('q').oninput = draw; document.getElementById('c').onchange = draw; draw()
  },

  async wall(name) {
    if (!need()) return
    const [{ data: cats }, { data: links }] = await Promise.all([sb.from('wall_of_value_categories').select('id,name,sort_order').order('sort_order'), sb.from('wall_of_value_links').select('category_id,title,url,description').eq('active', true).order('sort_order')])
    const pick = name ? (cats || []).filter(c => c.name === decodeURIComponent(name)) : cats || []
    app.innerHTML = `<h1>${name ? esc(decodeURIComponent(name)) : 'Wall of Value'}</h1>${pick.map(c => `${name ? '' : `<h3>${esc(c.name)}</h3>`}<div class="grid">${(links || []).filter(l => l.category_id === c.id).map(l => {
      const ext = /^https?:/i.test(l.url || ''); return `<a class="card" href="${ext ? esc(l.url) : '#'}" ${ext ? 'target="_blank" rel="noopener"' : ''}><b>${esc(l.title)}</b><br><span class="muted small">${esc(l.description || (ext ? '' : 'Page moving to the new site'))}</span></a>`}).join('') || empty('Nothing here yet.')}</div>`).join('')}`
  },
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
  const [, base, ...rest] = location.hash.replace(/^#/, '').split('/')
  const fn = routes[base || 'home'] || routes.home
  const cur = '#/' + (base || '')
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === cur))
  document.querySelectorAll('#tabbar a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === cur || (cur === '#/home' && a.getAttribute('href') === '#/')))
  try { await fn(rest.join('/')) } catch (e) { app.innerHTML = `<p class="err">Something went wrong. ${esc(e.message)}</p>` }
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', route)
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') refresh().then(route) })
refresh().then(route)
