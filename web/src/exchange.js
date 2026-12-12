// Open House Exchange: listing agents post open-house slots, other agents request to host,
// the listing agent (or an approver they add) approves.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SALE = [['$300K and under', 0, 300000], ['Over $300K – $399K', 300000, 400000], ['Over $400K – $499K', 400000, 500000], ['Over $500K – $999K', 500000, 1000000], ['$1M – $1.999M', 1000000, 2000000], ['$2M – $2.999M', 2000000, 3000000], ['$3M – $3.999M', 3000000, 4000000], ['$4M – $4.999M', 4000000, 5000000], ['$5M and higher', 5000000, 1e12]]
const RENT = [['Under $900', 0, 900], ['$900 – $1,299', 900, 1300], ['$1,300 – $1,799', 1300, 1800], ['$1,800 – $2,499', 1800, 2500], ['$2,500 and above', 2500, 1e9]]
const BANDS = [...SALE, ...RENT]
const TZ = 'America/Chicago'
const money = n => n == null ? '' : '$' + Math.round(n).toLocaleString('en-US')
const chiIso = (day, h, m, ap) => { // wall-clock in Central -> ISO
  let hh = +h % 12 + (ap === 'PM' ? 12 : 0); const guess = new Date(`${day}T${String(hh).padStart(2, '0')}:${m}:00Z`)
  const off = Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'shortOffset' }).formatToParts(guess).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || 0)
  return new Date(guess.getTime() - off * 36e5).toISOString()
}
const opts = (arr, ph) => `<option value="">${ph}</option>` + arr.map(x => `<option>${x}</option>`).join('')
const timeSel = (n, label) => `<fieldset style="border:0;padding:0;margin:0"><legend class="small" style="font-weight:600;margin:12px 0 5px">${label}</legend><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px"><select name="${n}H" required>${opts([1,2,3,4,5,6,7,8,9,10,11,12], 'Hour')}</select><select name="${n}M" required>${opts(['00', '15', '30', '45'], 'Min')}</select><select name="${n}P" required>${opts(['AM', 'PM'], 'AM/PM')}</select></div></fieldset>`
const dateRow = i => `<div class="card dr" style="padding:12px;box-shadow:none"><label style="margin-top:0">Open house date</label><input type="date" name="d${i}" required>${timeSel('s' + i, 'Start time')}${timeSel('e' + i, 'End time')}<p><button type="button" class="ghost" data-rmdate>Remove this date</button></p></div>`

const toLocalIn = t => { const x = new Date(t); const p = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}` }
export async function renderExchange(c, tab = 'board') {
  const { sb, app, esc, safeUrl, d, fTime, me, need, lockedNote, ic } = c
  if (!need()) return
  const now = new Date()
  const [{ data: listings }, { data: slots }, { data: avail }, { data: appr }] = await Promise.all([
    sb.from('oh_listings').select('*').eq('status', 'active').order('created_at', { ascending: false }).limit(300),
    sb.from('oh_slots').select('*').neq('status', 'canceled').order('starts_at').limit(2000),
    sb.from('oh_availability').select('*').order('created_at'),
    sb.from('oh_listing_approvers').select('listing_id,contact_id'),
  ])
  const myReq = me ? (await sb.from('oh_requests').select('id,slot_id,status').eq('contact_id', me.id)).data || [] : []
  const certs = me ? ((await sb.from('contacts').select('certifications').eq('id', me.id).maybeSingle()).data?.certifications || []) : []
  const cert = !!c.isAdmin || certs.some(x => x === 'Open House Certified' || x === 'Showing Agent Certified')
  const byL = {}; (slots || []).forEach(s => (byL[s.listing_id] ||= []).push(s))
  const live = (listings || []).filter(l => (byL[l.id] || []).some(s => new Date(s.ends_at) > now))
  const canManage = l => me && (l.contact_id === me.id || (appr || []).some(a => a.listing_id === l.id && a.contact_id === me.id) || c.isAdmin)
  const f = { view: 'list', type: '', city: '', zip: '', day: '', band: '', vac: '', gate: '', st: 'all' }
  const needsHost = l => (byL[l.id] || []).filter(s => s.status === 'open' && new Date(s.ends_at) > now).length
  const filt = l => {
    const sl = byL[l.id] || []
    if (f.type && (f.type === 'For Rent') !== !!l.is_rental) return false
    if (f.city && l.city !== f.city) return false
    if (f.zip && l.zip !== f.zip) return false
    if (f.day && !sl.some(s => d(s.starts_at, { weekday: 'long' }) === f.day)) return false
    if (f.band) { const b = BANDS.find(x => x[0] === f.band); if (RENT.includes(b) !== !!l.is_rental || l.asking_price == null || l.asking_price < b[1] || l.asking_price >= b[2]) return false }
    if (f.vac && l.vacancy !== f.vac) return false
    if (f.gate && (f.gate === 'Yes') !== !!l.gated) return false
    if (f.st === 'needs' && !needsHost(l)) return false
    if (f.st === 'pending' && !sl.some(s => s.request_count > 0 && s.status === 'open')) return false
    if (f.st === 'mine' && !(me && (l.contact_id === me.id || myReq.some(r => sl.some(s => s.id === r.slot_id))))) return false
    return true
  }
  const uniq = a => [...new Set(a.filter(Boolean))].sort()
  const sel = (id, label, arr) => `<label for="${id}">${label}<select id="${id}" style="margin-top:4px">${opts(arr, 'Any')}</select></label>`
  const slotHtml = (l, s) => {
    const ended = new Date(s.ends_at) <= now, dt = new Date(s.starts_at)
    const mine = myReq.find(r => r.slot_id === s.id && ['pending', 'approved'].includes(r.status))
    let right = ''
    if (ended) right = '<span class="muted">Ended</span>'
    else if (s.status === 'confirmed') right = `<span class="muted small">Hosted by <b>${esc(s.host_name || '')}</b></span>`
    else if (mine) right = `<span class="pill soft">Your request is pending</span> <button class="ghost" data-wd="${mine.id}">Withdraw</button>`
    else if (me && !cert) right = `<span class="muted small">Certification required</span>`
    else if (me && l.contact_id !== me.id) right = `<button data-claim="${s.id}">${s.request_count ? 'Request too' : 'Claim this slot'}</button>`
    const status = ended ? 'Past open house' : s.status === 'confirmed' ? 'Host confirmed' : `Needs a host · ${s.request_count} request${s.request_count === 1 ? '' : 's'}`
    return `<div class="tl" style="align-items:center;background:#f5f3ef;border-radius:14px;padding:10px 14px;margin:8px 0;border:0"><span class="ev" style="display:block;width:48px;flex:none;border-radius:10px;text-align:center;padding:4px 0;border:0;box-shadow:none;line-height:1.1"><small style="color:var(--red);font-weight:700">${d(dt, { weekday: 'short' }).toUpperCase()}</small><br><b style="font-size:20px;margin:0">${d(dt, { day: 'numeric' })}</b><br><small class="muted">${d(dt, { month: 'short' }).toUpperCase()}</small></span><div style="flex:1"><b>${fTime(s.starts_at)} – ${fTime(s.ends_at)} CT</b><br><span class="small" style="color:${s.status === 'confirmed' || ended ? 'var(--mut)' : 'var(--red)'};font-weight:600">${status}</span></div><div>${right}</div></div>`
  }
  const card = l => {
    const sl = (byL[l.id] || []); const n = needsHost(l)
    return `<div class="card"><div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start">${l.photo_url ? `<img src="${esc(l.photo_url)}" alt="" loading="lazy" style="width:100px;height:72px;object-fit:cover;border-radius:10px">` : ''}
      <div style="flex:1;min-width:200px"><h3 style="margin:0;font-size:20px">${esc(l.address)}</h3><div class="muted small">${esc(l.city)}, ${esc(l.state)} ${esc(l.zip)}${l.subdivision ? ' · ' + esc(l.subdivision) : ''}</div>
        <div style="margin-top:8px"><span class="tag">${l.is_rental ? 'For Rent' : 'For Sale'}</span>${l.vacancy ? `<span class="tag">${l.vacancy}</span>` : ''}${l.gated ? '<span class="tag">Gated</span>' : ''}${l.listing_url ? `<a class="tag" href="${esc(safeUrl(l.listing_url))}" target="_blank" rel="noopener" style="color:var(--red)">View listing ↗</a>` : ''} <a class="tag" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.address} ${l.city} ${l.state} ${l.zip}`)}" target="_blank" rel="noopener">Map ↗</a></div></div>
      <div style="text-align:right"><b style="font-size:20px">${money(l.asking_price)}</b><br>${n ? `<span class="pill soft">${n} need${n === 1 ? 's' : ''} host${n === 1 ? '' : 's'}</span>` : ''}</div></div>
      ${sl.map(s => slotHtml(l, s)).join('')}${l.notes ? `<p class="small" style="background:#f5f3ef;border-radius:10px;padding:8px 12px">${esc(l.notes)}</p>` : ''}
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px;margin-top:8px"><span class="av" style="width:34px;height:34px;font-size:13px;cursor:default">${esc((l.first_name[0] + l.last_name[0]).toUpperCase())}</span><span><b>${esc(l.first_name)} ${esc(l.last_name)}</b> <span class="muted small">· Listing agent</span></span><span style="margin-left:auto;display:flex;gap:8px"><a class="btn ghost" href="tel:${esc(l.phone)}">Call</a><a class="btn ghost" href="mailto:${esc(l.email)}">Email</a>${canManage(l) ? `<button class="ghost" data-manage="${l.id}">Manage post</button>` : ''}</span></div></div>`
  }
  const dlg = () => document.getElementById('dlg')
  const msg = (t, bad) => { const m = document.getElementById('msg'); if (m) { m.textContent = t; m.className = bad ? 'err' : 'ok' } }
  const contactFields = (v = {}) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px"><div><label>First name</label><input name="first" required value="${esc(v.first_name || me?.first_name || '')}"></div><div><label>Last name</label><input name="last" required value="${esc(v.last_name || me?.last_name || '')}"></div><div><label>Phone</label><input name="phone" type="tel" required value="${esc(v.phone || me?.phone || '')}"></div><div><label>Email</label><input name="email" type="email" required value="${esc(v.email || me?.email || '')}"></div></div>`
  const open = html => { dlg().innerHTML = `<div class="pm" style="text-align:left;max-height:85vh;overflow:auto"><button class="ibtn ghost" id="x" style="float:right" aria-label="Close">✕</button>${html}</div>`; dlg().showModal(); document.getElementById('x').onclick = () => dlg().close() }
  const reload = () => { dlg().close(); renderExchange(c, tab) }

  const board = () => {
    const rows = live.filter(filt)
    const cnt = { all: live.length, needs: live.filter(needsHost).length, pending: live.filter(l => (byL[l.id] || []).some(s => s.request_count > 0 && s.status === 'open')).length }
    return `<button type="button" class="ghost ohft noprint" id="oft">Filters ▾</button><div class="bar noprint ohfl" id="ofl" style="align-items:end">${[['ftype', 'Property type', ['For Sale', 'For Rent']], ['fcity', 'City', uniq(live.map(l => l.city))], ['fzip', 'ZIP Code', uniq(live.map(l => l.zip))], ['fday', 'Day of the week', DAYS.slice(1).concat(DAYS[0])], ['fband', 'Price', (f.type === 'For Rent' ? RENT : f.type === 'For Sale' ? SALE : [...SALE, ...RENT]).map(b => b[0])], ['fvac', 'Vacancy', ['Occupied', 'Vacant']], ['fgate', 'Gated', ['No', 'Yes']]].map(([i, l, a]) => `<div style="flex:1;min-width:130px">${sel(i, l, a)}</div>`).join('')}<button class="ghost" id="clr">Clear filters</button></div>
      <div class="chips">${[['all', 'All', cnt.all], ['needs', 'Needs host', cnt.needs], ['pending', 'Pending', cnt.pending], ['mine', 'Mine', '']].map(([k, l, n]) => `<button class="chip ${f.st === k ? 'on' : ''}" data-st="${k}">${l}${n !== '' ? ' · ' + n : ''}</button>`).join('')}</div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0"><p class="muted small" style="margin:0">${rows.length} listing${rows.length === 1 ? '' : 's'}</p><span class="chips" style="margin-left:auto"><button class="chip ${f.view === 'list' ? 'on' : ''}" data-view="list">List</button><button class="chip ${f.view === 'map' ? 'on' : ''}" data-view="map">Map</button></span></div>
      ${f.view === 'map' ? '<div id="ohmap" class="ohmap" role="region" aria-label="Map of open houses"></div><p class="muted small" id="ohmapnote"></p>' : rows.map(card).join('') || '<p class="muted">Nothing matches. Clear a filter or post an open house.</p>'}`
  }
  const people = () => {
    const rows = (avail || []).filter(a => (!f.acity || a.all_areas || a.cities.includes(f.acity)) && (!f.aarea || a.all_areas || a.zips.includes(f.aarea) || a.cities.includes(f.aarea)) && (!f.aday || a.slots.some(s => s.startsWith(f.aday))))
    const groups = {}; rows.forEach(a => a.slots.forEach(s => { const [dn, part] = s.split(' '); if (f.aday && dn !== f.aday) return; (groups[`${dn} · ${part[0].toUpperCase() + part.slice(1)}`] ||= []).push(a) }))
    const order = Object.keys(groups).sort((x, y) => DAYS.indexOf(x.split(' ')[0]) - DAYS.indexOf(y.split(' ')[0]) || x.localeCompare(y))
    const cities = uniq((avail || []).flatMap(a => a.cities)), areas = uniq((avail || []).flatMap(a => [...a.zips, ...a.cities]))
    return `<div class="bar noprint" style="align-items:end"><div style="flex:1">${sel('acity', 'City', cities)}</div><div style="flex:1">${sel('aarea', 'Service area', areas)}</div><div style="flex:1">${sel('aday', 'Day of the week', DAYS)}</div><button class="ghost" id="clr">Clear filters</button></div>
      <p class="muted small">${rows.length} agent${rows.length === 1 ? '' : 's'}</p>${order.map(g => groups[g].map(a => `<div class="card"><div class="lbl2" style="margin:0 0 6px">${g}</div><b>${esc(a.first_name)} ${esc(a.last_name)}</b> <span class="tag">${a.all_areas ? 'All areas' : [...a.cities, ...a.zips, a.other].filter(Boolean).map(esc).join(', ')}</span><p class="small" style="margin:8px 0">${a.notes ? esc(a.notes) + '<br>' : ''}Email <a href="mailto:${esc(a.email)}">${esc(a.email)}</a> · Phone <a href="tel:${esc(a.phone)}">${esc(a.phone)}</a></p>${me && a.contact_id === me.id ? '<button class="ghost" data-myav>Manage my availability</button>' : ''}</div>`).join('')).join('') || '<p class="muted">No agents have posted availability yet.</p>'}`
  }
  let leaflet
  const loadLeaflet = () => leaflet ||= window.L ? Promise.resolve(window.L) : new Promise((ok, no) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css)
    const js = document.createElement('script'); js.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; js.onload = () => ok(window.L); js.onerror = () => no(new Error('Map failed to load')); document.head.appendChild(js)
  })
  const geoCache = () => { try { return JSON.parse(localStorage.getItem('oh_geo') || '{}') } catch { return {} } }
  const geocode = async l => {
    const key = [l.address, l.city, l.state, l.zip].join('|'), cache = geoCache()
    if (cache[key]) return cache[key]
    for (const q of [`${l.address}, ${l.city}, ${l.state} ${l.zip}`, `${l.zip}, USA`]) {
      try {
        const r = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`)).json()
        if (r[0]) { const p = { lat: +r[0].lat, lng: +r[0].lon }; try { localStorage.setItem('oh_geo', JSON.stringify({ ...geoCache(), [key]: p })) } catch {} return p }
      } catch {}
      await new Promise(z => setTimeout(z, 1100))
    }
    return null
  }
  const drawMap = async rows => {
    const box = document.getElementById('ohmap'), note = document.getElementById('ohmapnote'); if (!box) return
    let L; try { L = await loadLeaflet() } catch (e) { box.innerHTML = '<p class="muted" style="padding:20px">The map could not load. Use the List view.</p>'; return }
    if (!document.getElementById('ohmap')) return
    const map = L.map(box, { scrollWheelZoom: false }).setView([29.76, -95.37], 10)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map)
    const pts = [], todo = []
    const place = (l, p) => {
      const up = (byL[l.id] || []).filter(x => new Date(x.ends_at) > now)
      const html = `<div class="ohpop"><b>${esc(l.address)}</b><br><span class="muted small">${esc(l.city)}, ${esc(l.state)} ${esc(l.zip)}</span><div style="margin:6px 0"><span class="tag">${l.is_rental ? 'For Rent' : 'For Sale'}</span>${l.asking_price != null ? `<span class="tag">$${Number(l.asking_price).toLocaleString()}</span>` : ''}${l.vacancy ? `<span class="tag">${esc(l.vacancy)}</span>` : ''}</div>${up.map(sl => `<div class="small" style="margin:4px 0">${esc(d(sl.starts_at, { weekday: 'short', month: 'short', day: 'numeric' }))} · ${esc(fTime(sl.starts_at))}<br><span class="muted">${sl.status === 'confirmed' ? 'Host: ' + esc(sl.host_name || '') : 'Needs a host'}</span>${sl.status !== 'confirmed' && me && cert && l.contact_id !== me.id ? ` <button class="mini" data-claim="${sl.id}">Claim</button>` : ''}</div>`).join('')}<div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap">${l.listing_url ? `<a href="${esc(safeUrl(l.listing_url))}" target="_blank" rel="noopener">View listing ↗</a>` : ''}<a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${l.address} ${l.city} ${l.state} ${l.zip}`)}" target="_blank" rel="noopener">Directions ↗</a></div></div>`
      const mk = L.marker([p.lat, p.lng]).addTo(map).bindPopup(html, { minWidth: 220 })
      mk.on('popupopen', e => e.popup.getElement()?.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { map.closePopup(); claim(b.dataset.claim) }))
      pts.push([p.lat, p.lng]); if (pts.length === 1) map.setView(pts[0], 12); else map.fitBounds(pts, { padding: [40, 40], maxZoom: 13 })
    }
    for (const l of rows) { if (l.lat != null && l.lng != null) place(l, { lat: l.lat, lng: l.lng }); else todo.push(l) }
    setTimeout(() => map.invalidateSize(), 200)
    if (!rows.length) { note.textContent = 'Nothing matches the filters.'; return }
    for (const l of todo) {
      if (!document.getElementById('ohmap')) return
      note.textContent = 'Placing pins…'
      const p = await geocode(l); if (p) { place(l, p); l.lat = p.lat; l.lng = p.lng; await sb.rpc('oh_set_coords', { p_listing: l.id, p_lat: p.lat, p_lng: p.lng }) }
    }
    note.textContent = `${pts.length} of ${rows.length} listing${rows.length === 1 ? '' : 's'} shown. Tap a pin for details.`
  }
  const draw = () => {
    document.getElementById('pane').innerHTML = tab === 'board' ? board() : people()
    const map = { ftype: 'type', fcity: 'city', fzip: 'zip', fday: 'day', fband: 'band', fvac: 'vac', fgate: 'gate', acity: 'acity', aarea: 'aarea', aday: 'aday' }
    Object.entries(map).forEach(([id, k]) => { const e = document.getElementById(id); if (e) { e.value = f[k] || ''; e.onchange = () => { f[k] = e.value; draw() } } })
    document.getElementById('clr').onclick = () => { Object.keys(f).forEach(k => { f[k] = k === 'st' ? 'all' : '' }); draw() }
    document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { f.st = b.dataset.st; draw() })
    document.getElementById('oft')?.addEventListener('click', () => document.getElementById('ofl').classList.toggle('open'))
    document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { f.view = b.dataset.view; draw() })
    if (tab === 'board' && f.view === 'map') drawMap(live.filter(filt))
    document.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => claim(b.dataset.claim))
    document.querySelectorAll('[data-wd]').forEach(b => b.onclick = async () => { await sb.rpc('oh_withdraw', { p_request: b.dataset.wd }); renderExchange(c, tab) })
    document.querySelectorAll('[data-manage]').forEach(b => b.onclick = () => manage(b.dataset.manage))
    document.querySelectorAll('[data-myav]').forEach(b => b.onclick = () => postAvail())
  }

  const claim = id => {
    const s = slots.find(x => x.id === id), l = listings.find(x => x.id === s.listing_id)
    open(`<h2 style="display:block;margin:0 0 6px;font-size:20px">Request to host · ${esc(l.address)} · ${fTime(s.starts_at)} – ${fTime(s.ends_at)} CT</h2><p class="small" style="background:#fff4d6;padding:10px;border-radius:10px">Submitting does not finalize the claim. You are confirmed only after the listing agent approves your request.</p><form id="cf">${contactFields()}<label>Message to the listing agent · optional</label><textarea name="message" rows="3"></textarea><p><button>Submit Your Claim Request</button></p><p id="msg"></p></form>`)
    document.getElementById('cf').onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target))
      const { error } = await sb.from('oh_requests').insert({ slot_id: id, contact_id: me.id, first_name: v.first, last_name: v.last, phone: v.phone, email: v.email, message: v.message || null })
      error ? msg(/duplicate/.test(error.message) ? 'You already asked for this slot.' : error.message, 1) : reload() }
  }

  const postListing = () => {
    open(`<h2 style="display:block;margin:0 0 6px;font-size:22px">Find a host for your listing</h2><p class="small" style="background:#fdf1dc;padding:10px;border-radius:10px">This post is linked to your Agents Only account. Review your prefilled contact details and complete any missing fields. These details appear on the board; edits here apply only to this post.</p>
      <form id="pf">${contactFields()}<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px"><div><label>Is this a rental property?</label><select name="rental" required>${opts(['No', 'Yes'], 'Choose…')}</select></div><div><label>Listing URL</label><input name="url" type="url" required placeholder="https://…"></div></div><p class="muted small">Paste the full public link to this property listing.</p>
        <div style="display:grid;grid-template-columns:2fr 1.4fr .6fr .8fr;gap:8px"><div><label>Property address</label><input name="address" required></div><div><label>City</label><input name="city" required></div><div><label>State</label><input name="state" value="TX" required></div><div><label>ZIP</label><input name="zip" required></div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px"><div><label>Neighborhood / subdivision</label><input name="sub" required></div><div><label>Asking price ($)</label><input name="price" type="number" min="0" required></div></div>
        <label>Listing photo · optional</label><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"><p class="muted small">JPEG, PNG, or WebP, up to 8 MB. The photo appears on the listing card.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px"><div><label>Vacant or occupied?</label><select name="vac" required>${opts(['Vacant', 'Occupied'], 'Choose…')}</select></div><div><label>Gated community?</label><select name="gated" required>${opts(['Yes', 'No'], 'Choose…')}</select></div></div>
        <h3>Open house dates and times</h3><p class="muted small">Add each event for this property. Each date has its own host requests and approval. All times are Central.</p><div id="dates">${dateRow(0)}</div><p><button type="button" class="ghost" id="addd">+ Add another date and time</button></p>
        <label>Special notes · optional</label><textarea name="notes" rows="3"></textarea><p><button>Post open house</button></p><p id="msg"></p></form>`)
    let n = 1; document.getElementById('addd').onclick = () => { document.getElementById('dates').insertAdjacentHTML('beforeend', dateRow(n++)) }
    document.getElementById('dates').onclick = e => { if (e.target.dataset.rmdate !== undefined && document.querySelectorAll('.dr').length > 1) e.target.closest('.dr').remove() }
    document.getElementById('pf').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); const v = Object.fromEntries(fd)
      try {
        const rows = [...document.querySelectorAll('.dr')].map(r => { const day = r.querySelector('input[type=date]').value
          const sel = [...r.querySelectorAll('select')]; const s = chiIso(day, sel[0].value, sel[1].value, sel[2].value), en = chiIso(day, sel[3].value, sel[4].value, sel[5].value)
          if (new Date(en) <= new Date(s)) throw new Error('Each end time must be after its start time.'); return { starts_at: s, ends_at: en } })
        let photo_url = null; const file = fd.get('photo')
        if (file && file.size) { if (file.size > 8 * 1048576) throw new Error('That photo is over 8 MB.'); const path = `${me.id}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${(file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')}`
          const up = await sb.storage.from('listing-photos').upload(path, file, { contentType: file.type }); if (up.error) throw up.error; photo_url = sb.storage.from('listing-photos').getPublicUrl(path).data.publicUrl }
        const { data: l, error } = await sb.from('oh_listings').insert({ contact_id: me.id, first_name: v.first, last_name: v.last, phone: v.phone, email: v.email, is_rental: v.rental === 'Yes', listing_url: v.url, address: v.address, city: v.city, state: v.state, zip: v.zip, subdivision: v.sub, asking_price: +v.price, photo_url, vacancy: v.vac, gated: v.gated === 'Yes', notes: v.notes || null }).select('id').single()
        if (error) throw error
        const { error: e2 } = await sb.from('oh_slots').insert(rows.map(r => ({ ...r, listing_id: l.id }))); if (e2) throw e2
        reload()
      } catch (err) { msg(err.message, 1) } }
  }

  const manage = async id => {
    const l = listings.find(x => x.id === id); const sl = (byL[id] || [])
    const { data: reqs } = await sb.from('oh_requests').select('*').in('slot_id', sl.map(s => s.id)).order('created_at')
    const { data: rts } = await sb.from('host_ratings').select('slot_id,host_contact_id,rater_contact_id,stars,comment')
    const rt = cid => { const x = (rts || []).filter(r => r.host_contact_id === cid); return x.length ? `<span style="color:#c68637">★ ${(x.reduce((t, r) => t + r.stars, 0) / x.length).toFixed(1)}</span> <span class="muted small">(${x.length})</span>` : '<span class="muted small">no ratings yet</span>' }
    const { data: ap } = await sb.from('oh_listing_approvers').select('contact_id,contacts(first_name,last_name)').eq('listing_id', id)
    const owner = l.contact_id === me.id || c.isAdmin
    const { data: pp } = owner ? await sb.from('contacts').select('id,first_name,last_name').eq('label', 'active_agent').order('last_name').limit(2000) : { data: [] }
    open(`<h2 style="display:block;margin:0 0 4px;font-size:20px">Manage · ${esc(l.address)}</h2><p class="muted small">Approve or decline host requests for each date.</p>
      ${sl.map(s => `<div class="card" style="box-shadow:none"><b>${d(s.starts_at, { weekday: 'short', month: 'short', day: 'numeric' })} · ${fTime(s.starts_at)} – ${fTime(s.ends_at)}</b> ${s.status === 'confirmed' ? `<span class="pill">Host: ${esc(s.host_name || '')}</span>` : ''}
        ${(reqs || []).filter(r => r.slot_id === s.id).map(r => `<div class="tl" style="align-items:center"><div style="flex:1"><b>${esc(r.first_name)} ${esc(r.last_name)}</b> <span class="tag">${r.status}</span> ${rt(r.contact_id)}<br><span class="muted small">${esc(r.phone)} · ${esc(r.email)}${r.message ? '<br>“' + esc(r.message) + '”' : ''}</span></div>${r.status === 'pending' ? `<button data-ok="${r.id}">Approve</button> <button class="ghost" data-no="${r.id}">Decline</button>` : ''}${r.status === 'approved' ? `<button class="ghost" data-wd2="${r.id}">Remove host</button>` : ''}</div>`).join('') || '<p class="muted small" style="margin:6px 0">No requests yet.</p>'}
        ${s.status === 'confirmed' && s.host_contact_id && new Date(s.ends_at) < new Date() && (owner || canManage(l)) ? ((rts || []).some(r => r.slot_id === s.id && r.rater_contact_id === me.id) ? '<p class="small" style="margin:8px 0 0">✓ You rated this host.</p>' : `<div class="rate" data-slot="${s.id}" data-host="${s.host_contact_id}" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><b>How did ${esc(s.host_name || 'the host')} do?</b><div class="stars" style="font-size:30px;line-height:1;margin:4px 0">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="ghost" data-star="${n}" style="padding:0 4px;font-size:30px;background:none;border:0;color:#c9c4ba">★</button>`).join('')}</div><input placeholder="Comment (optional): on time, great with buyers…" maxlength="500"><p><button data-rate="${s.id}">Submit rating</button></p></div>`) : ''}
        ${owner || canManage(l) ? `<button class="ghost" data-rs="${s.id}" style="margin-top:6px">Change time</button> ` : ''}${owner ? `<button class="ghost" data-cs="${s.id}" style="margin-top:6px">Cancel this date</button>` : ''}<div id="rs_${s.id}" hidden style="margin-top:8px"><p class="muted small" style="margin:0 0 6px">Changing the time clears any host requests for this date, and those agents are emailed.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><input type="datetime-local" step="900" data-rsa="${s.id}" value="${toLocalIn(s.starts_at)}"><input type="datetime-local" step="900" data-rsb="${s.id}" value="${toLocalIn(s.ends_at)}"><button data-rss="${s.id}">Save new time</button></div></div></div>`).join('')}
      ${owner ? `<h3>Who else can approve?</h3><p class="muted small">Add other members to approve host requests for this open house.</p><div class="chips">${(ap || []).map(a => `<span class="chip">${esc(a.contacts.first_name)} ${esc(a.contacts.last_name)} <button class="ghost" data-rap="${a.contact_id}" style="padding:0 8px;margin-left:4px" aria-label="Remove">✕</button></span>`).join('') || '<span class="muted small">Only you right now.</span>'}</div>
        <div style="display:flex;gap:8px"><input id="apn" list="apl" placeholder="Start typing a member's name" autocomplete="off"><datalist id="apl">${(pp || []).filter(p => p.id !== l.contact_id).map(p => `<option value="${esc(p.first_name + ' ' + p.last_name)}"></option>`).join('')}</datalist><button id="apa">Add approver</button></div>
        <p style="margin-top:24px"><button class="ghost" id="cl" style="color:#b00020">Cancel this whole post</button></p>` : ''}<p id="msg"></p>`)
    const run = async fn => { const { error } = await fn(); error ? msg(error.message, 1) : (dlg().close(), renderExchange(c, tab).then(() => manage(id))) }
    document.querySelectorAll('.rate').forEach(box => { let val = 0; box.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { val = +b.dataset.star; box.querySelectorAll('[data-star]').forEach(x => { x.style.color = +x.dataset.star <= val ? '#c68637' : '#c9c4ba' }) })
      box.querySelector('[data-rate]').onclick = () => { if (!val) return msg('Tap a star first.', 1); run(() => sb.from('host_ratings').insert({ slot_id: box.dataset.slot, host_contact_id: box.dataset.host, rater_contact_id: me.id, stars: val, comment: box.querySelector('input').value.trim() || null })) } })
    document.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => run(() => sb.rpc('oh_decide', { p_request: b.dataset.ok, p_approve: true })))
    document.querySelectorAll('[data-no]').forEach(b => b.onclick = () => run(() => sb.rpc('oh_decide', { p_request: b.dataset.no, p_approve: false })))
    document.querySelectorAll('[data-wd2]').forEach(b => b.onclick = () => run(() => sb.rpc('oh_withdraw', { p_request: b.dataset.wd2 })))
    document.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { const bx = document.getElementById('rs_' + b.dataset.rs); bx.hidden = !bx.hidden })
    document.querySelectorAll('[data-rss]').forEach(b => b.onclick = () => { const id2 = b.dataset.rss; const a = document.querySelector(`[data-rsa="${id2}"]`).value, z = document.querySelector(`[data-rsb="${id2}"]`).value; if (!a || !z) return msg('Pick a start and end time.', 1); run(() => sb.rpc('oh_reschedule', { p_slot: id2, p_start: new Date(a).toISOString(), p_end: new Date(z).toISOString() })) })
    document.querySelectorAll('[data-cs]').forEach(b => b.onclick = () => { if (confirm('Cancel this date?')) run(() => sb.from('oh_slots').update({ status: 'canceled' }).eq('id', b.dataset.cs)) })
    document.querySelectorAll('[data-rap]').forEach(b => b.onclick = () => run(() => sb.from('oh_listing_approvers').delete().eq('listing_id', id).eq('contact_id', b.dataset.rap)))
    document.getElementById('apa')?.addEventListener('click', () => { const nm = document.getElementById('apn').value.trim().toLowerCase(); const p = (pp || []).find(x => `${x.first_name} ${x.last_name}`.toLowerCase() === nm); if (!p) return msg('Pick a name from the list.', 1); run(() => sb.from('oh_listing_approvers').insert({ listing_id: id, contact_id: p.id })) })
    document.getElementById('cl')?.addEventListener('click', () => { if (confirm('Cancel this whole post? Every date comes down.')) run(() => sb.from('oh_listings').update({ status: 'canceled' }).eq('id', id)) })
  }

  const postAvail = () => {
    const mine = (avail || []).find(a => a.contact_id === me.id) || {}
    const cities = uniq([...(avail || []).flatMap(a => a.cities), ...live.map(l => l.city)])
    open(`<h2 style="display:block;margin:0 0 6px;font-size:22px">${mine.id ? 'Manage my availability' : 'Post your availability'}</h2><p class="small" style="background:#fdf1dc;padding:10px;border-radius:10px">This post is linked to your Agents Only account. These details appear on the board; edits here apply only to this post.</p>
      <form id="af">${contactFields(mine)}<label>Service areas</label><label style="font-weight:400"><input type="checkbox" name="all" style="width:auto" ${mine.all_areas === false ? '' : 'checked'}> All areas</label>
        <label>Cities (commas)</label><input name="cities" value="${esc((mine.cities || []).join(', '))}" placeholder="${esc(cities.slice(0, 4).join(', '))}"><label>ZIP codes (commas)</label><input name="zips" value="${esc((mine.zips || []).join(', '))}"><label>Other</label><input name="other" value="${esc(mine.other || '')}">
        <h3>Availability</h3><table style="width:100%"><tr><th></th><th>Mornings</th><th>Afternoons</th></tr>${DAYS.slice(1).concat(DAYS[0]).map(dn => `<tr><td>${dn}</td>${['mornings', 'afternoons'].map(p => `<td><input type="checkbox" name="slot" value="${dn} ${p}" style="width:auto" ${(mine.slots || []).includes(dn + ' ' + p) ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}</table>
        <label>Anything else · optional</label><textarea name="notes" rows="2">${esc(mine.notes || '')}</textarea><p><button>${mine.id ? 'Save availability' : 'Post availability'}</button> ${mine.id ? '<button type="button" class="ghost" id="rmav">Remove my post</button>' : ''}</p><p id="msg"></p></form>`)
    const csv = s => (s || '').split(',').map(x => x.trim()).filter(Boolean)
    document.getElementById('af').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); const v = Object.fromEntries(fd)
      const row = { contact_id: me.id, first_name: v.first, last_name: v.last, phone: v.phone, email: v.email, all_areas: !!v.all, cities: csv(v.cities), zips: csv(v.zips), other: v.other || null, slots: fd.getAll('slot'), notes: v.notes || null }
      if (!row.slots.length) return msg('Pick at least one time you can host.', 1)
      const { error } = await sb.from('oh_availability').upsert(row, { onConflict: 'contact_id' }); error ? msg(error.message, 1) : reload() }
    document.getElementById('rmav')?.addEventListener('click', async () => { await sb.from('oh_availability').delete().eq('contact_id', me.id); reload() })
  }

  app.innerHTML = `<div class="lbl2" style="margin:0">BETTER TOGETHER · KELLER WILLIAMS MEMORIAL</div><h1>Open doors.<br><span style="color:var(--mut)">Make connections.</span></h1><p class="sub">Your next open house starts here. Find a host for your listing, or raise your hand to host for a fellow agent.</p>
    ${!me ? lockedNote('You can browse the board; posting and requesting open after sign-in.') : ''}
    ${me && !cert ? '<div class="card" style="border-left:4px solid #b40101"><b>Certification needed to post or host.</b><p class="muted" style="margin:4px 0 0">You can browse the board, but posting an open house or requesting to host requires the Open House Certified or Showing Agent Certified badge. Ask the front desk to get certified.</p></div>' : ''}
    <div class="chips" style="margin-top:20px"><a class="chip ${tab === 'board' ? 'on' : ''}" href="#/openhouses">Properties needing a host · ${live.filter(needsHost).length}</a><a class="chip ${tab === 'people' ? 'on' : ''}" href="#/openhouses/people">Agents looking to host · ${(avail || []).length}</a>
      ${me && cert ? `<span style="margin-left:auto">${tab === 'board' ? '<button id="post">+ Post an open house</button>' : `<button id="pav">${(avail || []).some(a => a.contact_id === me.id) ? 'Manage my availability' : '+ Post your availability'}</button>`}</span>` : ''}</div>
    <div id="pane"></div><p class="small muted" style="border-top:1px solid var(--line);padding-top:12px"><b style="color:var(--ink)">A request is the first step.</b> The listing agent approves every host. Need to change an arrangement? Call the listing agent directly. All times are Central.</p><dialog id="dlg"></dialog>`
  document.getElementById('post')?.addEventListener('click', postListing); document.getElementById('pav')?.addEventListener('click', postAvail)
  draw()
}
