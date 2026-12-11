// Conference room iPad display: #/room/<token>. No sign-in; the secret token in the address picks the room.
import { createClient } from '@supabase/supabase-js'

const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const TZ = 'America/Chicago'
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const fT = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ })
const fD = t => new Date(t).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: TZ })
const dayKey = t => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ })
const dur = ms => { const m = Math.round(ms / 60000), h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h} hr ${r} min` : `${h} hr`) : `${m} min` }
const MIN = 60000

const CSS = `
body.kiosk{background:#101012;overflow:hidden}
body.kiosk .top,body.kiosk .tabbar,body.kiosk .foot,body.kiosk .drawer{display:none!important}
body.kiosk #app{padding:0;max-width:none;margin:0}
#rs{position:fixed;left:0;top:0;width:1180px;height:820px;transform-origin:0 0;background:#101012;color:#f4efe6;font-family:Inter,system-ui,sans-serif;display:flex;box-sizing:border-box;-webkit-user-select:none;user-select:none}
#rs *{box-sizing:border-box}
#rs .L{flex:1;padding:56px 60px;display:flex;flex-direction:column;justify-content:space-between;border-right:1px solid #2e2b26;min-width:0}
#rs .R{width:400px;padding:56px 44px;display:flex;flex-direction:column;overflow:hidden}
#rs .eye{font-size:13px;font-weight:500;letter-spacing:.32em;text-transform:uppercase;color:#c9a45c}
#rs .rule{width:56px;height:1px;background:#c9a45c;margin:22px 0 26px}
#rs h1{margin:0;font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;font-size:68px;line-height:1.02;color:#f4efe6}
#rs .sub{font-size:16px;letter-spacing:.14em;text-transform:uppercase;color:#a9a296;margin-top:14px}
#rs .st{display:flex;align-items:center;gap:14px}#rs .dot{width:14px;height:14px;border-radius:50%}
#rs .stl{font-size:20px;font-weight:600;letter-spacing:.3em;text-transform:uppercase}
#rs .big{font-family:'Cormorant Garamond',Georgia,serif;font-weight:400;line-height:1.02;margin:16px 0 14px}
#rs .mid{font-size:22px;color:#f4efe6}#rs .dim{font-size:18px;color:#a9a296;margin-top:6px}
#rs .acts{display:flex;gap:20px;align-items:center;flex-wrap:wrap}
#rs .gold,#rs .line{font:600 20px Inter,sans-serif;letter-spacing:.22em;text-transform:uppercase;text-decoration:none;cursor:pointer;-webkit-appearance:none;border-radius:0}
#rs .gold{background:#c9a45c;color:#101012;border:1px solid #c9a45c;padding:26px 40px}
#rs .line{background:transparent;color:#c9a45c;border:1px solid #c9a45c;padding:25px 38px}
#rs button:disabled{opacity:.35}
#rs .note{font-size:16px;line-height:1.5;color:#a9a296}
#rs .hd{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:18px;border-bottom:1px solid #c9a45c}
#rs .hd span:last-child{font-size:15px;color:#a9a296}
#rs .row{display:flex;gap:16px;padding:20px 0;border-bottom:1px solid #2e2b26;color:#a9a296}
#rs .row .t{width:76px;flex:none;font-size:19px}#rs .row .n{font-size:18px;line-height:1.35}#rs .row .n small{display:block;font-size:14px}
#rs .row.cur{border:1px solid #c9a45c;margin:14px -20px;padding:22px 20px;color:#f4efe6}
#rs .row.cur .t{color:#c9a45c}#rs .row.cur .n{font-family:'Cormorant Garamond',Georgia,serif;font-size:26px;line-height:1.15;font-weight:500}
#rs .row.cur .n small{font-family:Inter,sans-serif;color:#a9a296}
#rs .row.nxt{color:#f4efe6}#rs .row.nxt .t{color:#c9a45c}
#rs .row.past{opacity:.45}
#rs .now{display:flex;align-items:center;gap:12px;padding:14px 0;color:#5fb88a}#rs .now i{width:10px;height:10px;border-radius:50%;background:#5fb88a}#rs .now b{flex:1;height:1px;background:#5fb88a}#rs .now span{font-size:13px;font-weight:600;letter-spacing:.2em}
#rs .foot2{margin-top:auto;font-size:13px;letter-spacing:.06em;color:#7d776c;line-height:1.5}
#rs .bk{flex-direction:column;width:100%;padding:48px 60px;gap:30px}
#rs .bkh{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:22px;border-bottom:1px solid #c9a45c}
#rs .bkh h1{font-size:56px;line-height:1}
#rs .cols{display:flex;gap:44px;flex:1;min-height:0}
#rs .lab{font-size:13px;font-weight:500;letter-spacing:.3em;text-transform:uppercase;color:#c9a45c;margin-bottom:14px}
#rs .inp{width:100%;background:transparent;border:0;border-bottom:2px solid #c9a45c;color:#f4efe6;font:400 30px Inter,sans-serif;padding:16px 0;outline:none;-webkit-user-select:text;user-select:text}
#rs .pp{font-family:'Cormorant Garamond',Georgia,serif;font-size:32px;padding:14px 20px;color:#a9a296;border-left:3px solid transparent;cursor:pointer;background:none;border-top:0;border-right:0;border-bottom:0;text-align:left;width:100%}
#rs .pp.on{background:#1c1b1d;color:#f4efe6;border-left-color:#c9a45c}
#rs .chips{display:flex;gap:12px;flex-wrap:wrap}
#rs .chip{font:400 19px Inter,sans-serif;border:1px solid #4a463e;padding:16px 22px;color:#a9a296;background:transparent;cursor:pointer;border-radius:0}
#rs .chip.on{background:#c9a45c;color:#101012;font-weight:600;border-color:#c9a45c}
#rs .sum{border:1px solid #c9a45c;padding:22px 26px}
#rs .sum .b{font-family:'Cormorant Garamond',Georgia,serif;font-size:34px;line-height:1.1}
#rs .err{color:#e8695a;font-size:17px;margin-top:10px}
#rs .toast{position:absolute;left:60px;top:22px;font-size:15px;letter-spacing:.1em;color:#5fb88a}
`

let timer = null, poll = null

export function unmountRoom() { clearInterval(timer); clearInterval(poll); timer = poll = null; document.body.classList.remove('kiosk') }

export async function renderRoom(app, token) {
  unmountRoom()
  document.body.classList.add('kiosk')
  if (!document.getElementById('rs-css')) {
    const st = document.createElement('style'); st.id = 'rs-css'; st.textContent = CSS; document.head.appendChild(st)
    const lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Inter:wght@400;500;600&display=swap'; document.head.appendChild(lk)
  }
  app.innerHTML = '<div id="rs"></div>'
  const rs = document.getElementById('rs')
  const fit = () => { const s = Math.min(innerWidth / 1180, innerHeight / 820); rs.style.transform = `scale(${s})`; rs.style.left = (innerWidth - 1180 * s) / 2 + 'px'; rs.style.top = (innerHeight - 820 * s) / 2 + 'px' }
  fit(); addEventListener('resize', fit)

  let data = null, offset = 0, view = 'home', people = null, toast = '', endArm = 0
  const bk = { q: '', who: null, start: null, mins: null, err: '' }
  const nowMs = () => Date.now() + offset

  const load = async () => {
    const { data: d, error } = await sb.rpc('room_screen', { p_token: token })
    if (error || !d) { if (!data) rs.innerHTML = '<div class="L"><div class="eye">KW Memorial · Agents Only</div><h1 style="margin-top:26px">This screen is not set up</h1><p class="note">Ask an admin for a fresh link under Admin, Rooms.</p></div>'; return false }
    data = d; offset = Date.parse(d.now) - Date.now(); return true
  }

  const model = () => {
    const now = nowMs()
    const bs = data.bookings.map(b => ({ ...b, s: Date.parse(b.starts), e: Date.parse(b.ends) })).filter(b => b.e > now - 2 * 3600000)
    const cur = bs.find(b => b.s <= now && now < b.e) || null
    const next = bs.find(b => b.s > now) || null
    return { now, bs, cur, next }
  }
  const title = () => esc(data.room.name.replace(/\s*\(.*?\)\s*/g, ' ').trim())
  const subtitle = () => esc([data.room.capacity ? `Seats ${data.room.capacity}` : '', data.room.notes || ''].filter(Boolean).join(' · '))

  const side = m => {
    const today = dayKey(m.now)
    const list = m.bs.filter(b => dayKey(b.s) === today || (b.s <= m.now && b.e > m.now)).slice(-8)
    let html = '', marked = false
    const marker = () => `<div class="now"><i></i><b></b><span>NOW ${esc(fT(m.now))}</span></div>`
    for (const b of list) {
      if (!m.cur && !marked && b.s > m.now) { html += marker(); marked = true }
      const cls = b === m.cur ? 'cur' : b.e <= m.now ? 'past' : (b === m.next ? 'nxt' : '')
      html += `<div class="row ${cls}"><span class="t">${esc(fT(b.s).replace(' ', ''))}</span><span class="n">${esc(b.name || 'Reserved')}<small>${b === m.cur ? `Until ${esc(fT(b.e))} · now` : esc(dur(b.e - b.s))}</small></span></div>`
    }
    if (!m.cur && !marked) html = (list.length ? html : '') + marker()
    if (!list.length) html += '<div class="row"><span class="t"></span><span class="n">Nothing booked today</span></div>'
    return `<div class="R"><div class="hd"><span class="eye">Today</span><span>${esc(fD(m.now))}</span></div>${html}<div class="foot2">Reserve any day, any time</div></div>`
  }

  const home = () => {
    const m = model(), { cur, next, now } = m
    const left = m.cur ? m.cur.e - now : 0
    const ending = cur && left <= 5 * MIN
    const gapAfter = cur ? (next && next.s < cur.e + 30 * MIN ? next.s - cur.e : 30 * MIN) : 0
    let status, color, bigtxt, big, line1 = '', line2 = '', acts = ''
    if (!cur) {
      status = 'Available'; color = '#5fb88a'
      big = next ? `Until ${fT(next.s)}` : 'Free all day'; bigtxt = 96
      line1 = next ? `<div class="dim" style="margin-top:0">Next · Reserved by ${esc(next.name || 'a member')} at ${esc(fT(next.s))}</div>` : ''
      acts = `<button class="gold" data-act="book">Reserve now</button><div class="note">Tap to reserve from here,<br>or book on the site.</div>`
    } else if (ending) {
      status = 'Ending soon'; color = '#e8b04a'; big = `${Math.max(1, Math.ceil(left / MIN))} min${Math.ceil(left / MIN) === 1 ? '' : 's'} left`; bigtxt = 84
      big = Math.ceil(left / MIN) === 1 ? 'One minute left' : `${['Zero', 'One', 'Two', 'Three', 'Four', 'Five'][Math.ceil(left / MIN)] || Math.ceil(left / MIN)} minutes left`
      line1 = `<div class="mid">Please wrap up by ${esc(fT(cur.e))}, ${esc((cur.name || '').split(' ')[0] || 'friend')}.</div>`
      line2 = next ? `<div class="dim">Next · Reserved by ${esc(next.name || 'a member')} at ${esc(fT(next.s))}</div>` : ''
      acts = `${gapAfter >= 15 * MIN ? `<button class="gold" data-act="extend">Extend ${Math.round(Math.min(gapAfter, 30 * MIN) / MIN)} min</button>` : ''}<button class="line" data-act="end">${endArm > Date.now() ? 'Tap again to end' : 'End now'}</button><div class="note" style="width:100%;margin-top:4px">${gapAfter < 15 * MIN ? 'Someone is booked right after, so this one cannot be extended. ' : ''}Admins can adjust any booking.</div>`
    } else {
      status = 'In use'; color = '#e8695a'; big = `Until ${fT(cur.e)}`; bigtxt = 84
      line1 = `<div class="mid">Reserved by ${esc(cur.name || 'a member')}</div>`
      line2 = `<div class="dim">${Math.ceil(left / MIN)} minutes remaining</div><div style="height:2px;background:#2e2b26;margin-top:24px;max-width:520px"><div style="width:${Math.min(100, Math.max(0, ((now - cur.s) / (cur.e - cur.s)) * 100))}%;height:2px;background:#c9a45c"></div></div>`
      acts = `<button class="line" data-act="book">Reserve a later time</button><button class="line" data-act="end" style="border-color:#4a463e;color:#a9a296">${endArm > Date.now() ? 'Tap again to end' : 'End early'}</button><div class="note">Admins can adjust any booking<br>from the site.</div>`
    }
    rs.innerHTML = `${toast ? `<div class="toast">${esc(toast)}</div>` : ''}<div class="L"><div><div class="eye">KW Memorial · Agents Only</div><div class="rule"></div><h1>${title()}</h1><div class="sub">${subtitle()}</div></div>
      <div><div class="st"><span class="dot" style="background:${color}"></span><span class="stl" style="color:${color}">${status}</span></div><div class="big" style="font-size:${bigtxt}px">${esc(big)}</div>${line1}${line2}</div><div class="acts">${acts}</div></div>${side(m)}`
  }

  const startOptions = m => {
    const out = [], { now, bs } = m
    const free = (s, minLen) => !bs.some(b => b.s < s + minLen && b.e > s)
    const nowS = Math.floor(now / MIN) * MIN
    if (free(nowS, 15 * MIN)) out.push({ s: nowS, label: 'Now' })
    for (const b of bs) { if (b.e > now && free(b.e, 30 * MIN) && dayKey(b.e) === dayKey(now) && !out.some(o => o.s === b.e)) out.push({ s: b.e, label: fT(b.e) }) }
    return out.slice(0, 5)
  }
  const maxMins = (m, s) => { const nb = m.bs.find(b => b.s > s); return nb ? Math.floor((nb.s - s) / MIN) : 720 }

  const book = () => {
    const m = model(), opts = startOptions(m)
    if (!bk.start || !opts.some(o => o.s === bk.start)) bk.start = opts[0]?.s || null
    const mx = bk.start ? maxMins(m, bk.start) : 0
    const choices = [30, 60, 90, 120].filter(x => x <= mx)
    if (!bk.mins || bk.mins > mx) bk.mins = choices.includes(data.room.default_minutes) ? data.room.default_minutes : (choices.includes(60) ? 60 : choices[choices.length - 1] || null)
    const q = bk.q.trim().toLowerCase()
    const hits = (people || []).filter(p => !q || p.name.toLowerCase().includes(q)).slice(0, q ? 5 : 0)
    const ok = bk.who && bk.start && bk.mins
    const sum = ok ? `<div class="sum"><div class="b">Reserved by ${esc(bk.who.name)}</div><div class="dim">${esc(fD(bk.start))} · ${esc(fT(bk.start))} to ${esc(fT(bk.start + bk.mins * MIN))}</div></div>` : `<div class="sum"><div class="dim" style="margin:0">Pick your name and a time to see the summary.</div></div>`
    rs.innerHTML = `<div class="L bk" style="border:0"><div class="bkh"><div><div class="eye">Reserve</div><h1 style="margin-top:10px">${title()}</h1></div><button class="line" data-act="cancel" style="color:#a9a296;border-color:#4a463e;padding:16px 28px;font-size:16px">Cancel</button></div>
      <div class="cols"><div style="flex:1.1;display:flex;flex-direction:column"><div class="lab">I · Your name</div><input class="inp" id="who" autocomplete="off" autocapitalize="words" placeholder="Start typing" value="${esc(bk.q)}">${hits.map(p => `<button class="pp ${bk.who && bk.who.id === p.id ? 'on' : ''}" data-pick="${esc(p.id)}">${esc(p.name)}</button>`).join('') || (q ? '<div class="note" style="margin-top:16px">No match. Try the first few letters of your last name.</div>' : '')}<div class="foot2" style="margin-top:auto">Active KW Memorial agents and staff.</div></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:26px"><div><div class="lab">II · Start and length</div><div class="chips" style="margin-bottom:14px">${opts.map(o => `<button class="chip ${bk.start === o.s ? 'on' : ''}" data-start="${o.s}">${esc(o.label)}</button>`).join('') || '<div class="note">No open time left today. Use the site to book another day.</div>'}</div><div class="chips">${[30, 60, 90, 120].map(x => `<button class="chip ${bk.mins === x ? 'on' : ''}" data-mins="${x}" ${x > mx ? 'disabled' : ''}>${x < 60 ? x + ' min' : x === 60 ? '1 hour' : x === 90 ? '90 min' : '2 hours'}</button>`).join('')}</div></div>
      <div><div class="lab">III · Review</div>${sum}<div class="foot2" style="margin-top:12px">Bookings show the member's name only. Admins can adjust or cancel any booking.</div>${bk.err ? `<div class="err">${esc(bk.err)}</div>` : ''}</div>
      <button class="gold" data-act="confirm" style="margin-top:auto;text-align:center;padding:28px" ${ok ? '' : 'disabled'}>Confirm reservation</button></div></div></div>`
    const inp = document.getElementById('who')
    inp.oninput = () => { bk.q = inp.value; if (bk.who && bk.who.name.toLowerCase() !== bk.q.trim().toLowerCase()) bk.who = null; const pos = inp.selectionStart; book(); const i2 = document.getElementById('who'); i2.focus(); i2.setSelectionRange(pos, pos) }
  }

  const draw = () => { if (!data) return; view === 'book' ? null : home() }
  rs.onclick = async e => {
    const el = e.target.closest('button'); if (!el) return
    if (el.dataset.pick) { bk.who = people.find(p => p.id === el.dataset.pick); bk.q = bk.who.name; book(); return }
    if (el.dataset.start) { bk.start = +el.dataset.start; bk.mins = null; book(); return }
    if (el.dataset.mins) { bk.mins = +el.dataset.mins; book(); return }
    const act = el.dataset.act
    if (act === 'book') { view = 'book'; Object.assign(bk, { q: '', who: null, start: null, mins: null, err: '' }); if (!people) { const { data: p } = await sb.rpc('room_screen_people', { p_token: token }); people = p || [] } book() }
    else if (act === 'cancel') { view = 'home'; home() }
    else if (act === 'confirm') {
      el.disabled = true
      const { error } = await sb.rpc('room_screen_book', { p_token: token, p_contact: bk.who.id, p_start: new Date(bk.start).toISOString(), p_minutes: bk.mins })
      if (error) { bk.err = error.message; book(); return }
      toast = `Reserved for ${bk.who.name}`; setTimeout(() => { toast = ''; draw() }, 6000); view = 'home'; await load(); home()
    } else if (act === 'extend') {
      const m = model(), gap = m.next ? Math.min(30, Math.floor((m.next.s - m.cur.e) / MIN)) : 30
      const { error } = await sb.rpc('room_screen_extend', { p_token: token, p_minutes: gap }); if (error) { toast = error.message; setTimeout(() => { toast = ''; draw() }, 5000) } else toast = 'Extended'
      await load(); home(); setTimeout(() => { toast = ''; draw() }, 5000)
    } else if (act === 'end') {
      if (endArm < Date.now()) { endArm = Date.now() + 4000; home(); setTimeout(() => { endArm = 0; if (view === 'home') home() }, 4100); return }
      endArm = 0; await sb.rpc('room_screen_end', { p_token: token }); await load(); home()
    }
  }

  if (!(await load())) return
  home()
  timer = setInterval(() => { if (!location.hash.startsWith('#/room/')) return unmountRoom(); if (view === 'home') home() }, 15000)
  poll = setInterval(async () => { if (view === 'home') { await load(); home() } }, 30000)
}

// Schedule board for the lobby / training room iPads: #/board/<token>. Read-only; shows what is on in the room(s).
export async function renderBoard(app, token) {
  unmountRoom()
  document.body.classList.add('kiosk')
  if (!document.getElementById('rs-css')) {
    const st = document.createElement('style'); st.id = 'rs-css'; st.textContent = CSS; document.head.appendChild(st)
    const lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Inter:wght@400;500;600&display=swap'; document.head.appendChild(lk)
  }
  app.innerHTML = '<div id="rs"></div>'
  const rs = document.getElementById('rs')
  const fit = () => { const s = Math.min(innerWidth / 1180, innerHeight / 820); rs.style.transform = `scale(${s})`; rs.style.left = (innerWidth - 1180 * s) / 2 + 'px'; rs.style.top = (innerHeight - 820 * s) / 2 + 'px' }
  fit(); addEventListener('resize', fit)
  let data = null, offset = 0
  const load = async () => {
    const { data: d, error } = await sb.rpc('board_screen', { p_token: token })
    if (error || !d) { if (!data) rs.innerHTML = '<div class="L"><div class="eye">KW Memorial · Agents Only</div><h1 style="margin-top:26px">This screen is not set up</h1><p class="note">Ask an admin for a fresh link under Admin, Rooms.</p></div>'; return false }
    data = d; offset = Date.parse(d.now) - Date.now(); return true
  }
  const draw = () => {
    const now = Date.now() + offset
    const items = data.items.map(i => ({ ...i, s: Date.parse(i.starts), e: Date.parse(i.ends) })).filter(i => i.e > now)
    const today = dayKey(now)
    const cur = items.filter(i => i.s <= now)
    const todayList = items.filter(i => dayKey(i.s) === today || i.s <= now)
    const nextAll = items.filter(i => i.s > now)
    const later = items.filter(i => dayKey(i.s) !== today && i.s > now)
    const nxt = nextAll[0]
    const L = cur.length
      ? `<div class="st"><span class="dot" style="background:#e8695a"></span><span class="stl" style="color:#e8695a">In session</span></div><div class="big" style="font-size:${cur[0].title.length > 28 ? 52 : 68}px">${esc(cur[0].title)}</div><div class="mid">Until ${esc(fT(cur[0].e))}${cur[0].location ? ' · ' + esc(cur[0].location) : ''}</div>${cur.length > 1 ? `<div class="dim">Also: ${cur.slice(1).map(c => esc(c.title)).join(' · ')}</div>` : ''}${nxt ? `<div class="dim" style="margin-top:22px">Next · ${esc(fT(nxt.s))} · ${esc(nxt.title)}</div>` : ''}`
      : `<div class="st"><span class="dot" style="background:#5fb88a"></span><span class="stl" style="color:#5fb88a">Available</span></div><div class="big" style="font-size:84px">${nxt ? `Until ${esc(fT(nxt.s))}` : 'Open all day'}</div>${nxt ? `<div class="mid">Next · ${esc(nxt.title)}</div><div class="dim">${dayKey(nxt.s) === today ? 'Today' : esc(fD(nxt.s))} · ${esc(fT(nxt.s))}</div>` : '<div class="dim">Nothing else scheduled</div>'}`
    let rows = '', marked = false
    const mk = () => `<div class="now"><i></i><b></b><span>NOW ${esc(fT(now))}</span></div>`
    for (const i of todayList.slice(0, 7)) {
      if (!cur.length && !marked && i.s > now) { rows += mk(); marked = true }
      const c = i.s <= now ? 'cur' : (i === nxt ? 'nxt' : '')
      rows += `<div class="row ${c}"><span class="t">${esc(fT(i.s).replace(' ', ''))}</span><span class="n">${esc(i.title)}<small>${i.s <= now ? `Until ${esc(fT(i.e))}` : esc(dur(i.e - i.s))}${i.location ? ' · ' + esc(i.location) : ''}</small></span></div>`
    }
    if (!cur.length && !marked) rows = (todayList.length ? rows : '') + mk()
    if (!todayList.length) rows += '<div class="row"><span class="t"></span><span class="n">Nothing scheduled today</span></div>'
    const tom = later.slice(0, 3).map(i => `<div class="row" style="padding:10px 0"><span class="t" style="width:auto;font-size:14px;min-width:96px">${esc(new Date(i.s).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: TZ }))}</span><span class="n" style="font-size:16px">${esc(fT(i.s).replace(' ', ''))} · ${esc(i.title)}</span></div>`).join('')
    rs.innerHTML = `<div class="L"><div><div class="eye">KW Memorial · Agents Only</div><div class="rule"></div><h1>${esc(data.board.name)}</h1><div class="sub">${esc(fD(now))}</div></div><div>${L}</div></div>
      <div class="R"><div class="hd"><span class="eye">Today</span><span>${esc(fT(now))}</span></div>${rows}${tom ? `<div class="hd" style="margin-top:22px"><span class="eye">Coming up</span><span></span></div>${tom}` : ''}<div class="foot2">Schedule updates automatically</div></div>`
  }
  if (!(await load())) return
  draw()
  timer = setInterval(() => { if (!location.hash.startsWith('#/board/')) return unmountRoom(); draw() }, 15000)
  poll = setInterval(async () => { await load(); draw() }, 60000)
}
