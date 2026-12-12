// Showing Agents: find a showing agent (list + map), apply, rules, ratings. Admin queue lives in adminShowing().
const CERT = 'Showing Agent Certified'
const REQS = ['Ignite', 'DISC profile (adaptive style)', 'Showing Agent class']
const PAY = ['Per showing', 'Per door', 'Hourly', 'Flat daily rate', 'Negotiable']
const stars = n => { const k = Math.round(n); return '★'.repeat(k) + '☆'.repeat(5 - k) }
const digits = p => String(p || '').replace(/\D/g, '')
const waNum = p => { const d = digits(p); return d.length === 10 ? '1' + d : d }
const top = a => { const s = { D: a.disc_d, I: a.disc_i, S: a.disc_s, C: a.disc_c }; const e = Object.entries(s).filter(([, v]) => v != null).sort((x, y) => y[1] - x[1]); return e.length ? e[0][0] : '' }
const zipsOf = a => [...new Set([a.zip, ...(a.market_areas || [])].map(x => String(x || '').trim()).filter(x => /^\d{5}$/.test(x)))]

let leaflet
const loadLeaflet = () => leaflet ||= window.L ? Promise.resolve(window.L) : new Promise((ok, no) => {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css)
  const js = document.createElement('script'); js.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; js.onload = () => ok(window.L); js.onerror = () => no(new Error('map')); document.head.appendChild(js)
})
const zipGeo = async zip => {
  let cache = {}; try { cache = JSON.parse(localStorage.getItem('zip_geo') || '{}') } catch {}
  if (cache[zip]) return cache[zip]
  try {
    const r = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&postalcode=${zip}`)).json()
    if (r[0]) { const p = { lat: +r[0].lat, lng: +r[0].lon }; try { localStorage.setItem('zip_geo', JSON.stringify({ ...cache, [zip]: p })) } catch {} return p }
  } catch {}
  return null
}

export async function renderShowing(c, tab = 'find') {
  const { sb, app, esc, me, need } = c
  if (!need()) return
  if (!me) return
  if (!['find', 'map', 'apply', 'how'].includes(tab)) tab = 'find'
  const isAdm = (await sb.rpc('is_admin')).data
  const [{ data: ack }, { data: rules }, { data: myApp }] = await Promise.all([
    sb.from('showing_rules_acks').select('accepted_at').eq('contact_id', me.id).maybeSingle(),
    sb.from('site_pages').select('body').eq('slug', 'showing-rules').maybeSingle(),
    sb.from('showing_applications').select('*').eq('contact_id', me.id).maybeSingle()])
  const hdr = `<div class="ph"><div><h1>Showing Agents</h1><p class="sub">KW Memorial agents who show properties for you. Pick by personality, area or language.</p></div></div>`

  if (!ack) {
    app.innerHTML = hdr + `<div class="card"><h2 style="margin-top:0">Program rules</h2><div id="rl">${rules?.body || ''}</div><p class="muted small">Read the rules first. The button turns on in a few seconds.</p><button id="agree" disabled>I agree to the rules (8)</button> <span id="am" class="small"></span></div>`
    let n = 8; const b = document.getElementById('agree')
    const t = setInterval(() => { n--; if (!document.getElementById('agree')) return clearInterval(t); if (n <= 0) { clearInterval(t); b.disabled = false; b.textContent = 'I agree to the rules' } else b.textContent = `I agree to the rules (${n})` }, 1000)
    b.onclick = async () => { b.disabled = true; const { error } = await sb.from('showing_rules_acks').insert({ contact_id: me.id }); if (error && !/duplicate/i.test(error.message)) { document.getElementById('am').textContent = error.message; b.disabled = false; return } renderShowing(c, tab) }
    return
  }

  const nav = `<div class="chips noprint" style="margin:6px 0 16px"><a class="chip ${tab === 'find' ? 'on' : ''}" href="#/showing">Find an agent</a><a class="chip ${tab === 'map' ? 'on' : ''}" href="#/showing/map">By ZIP code (map)</a><a class="chip ${tab === 'how' ? 'on' : ''}" href="#/showing/how">How it works</a><a class="chip ${tab === 'apply' ? 'on' : ''}" href="#/showing/apply">${myApp?.status === 'approved' ? 'My showing profile' : 'Become a showing agent'}</a></div>`

  if (tab === 'how') return howView()
  if (tab === 'apply') return applyView()

  const [{ data: ag }, { data: rt }] = await Promise.all([
    sb.from('contacts').select('id,first_name,last_name,email,phone,photo_url,bio,showing_intro,showing_pay,languages,market_areas,zip,city,disc_profile,disc_d,disc_i,disc_s,disc_c').eq('label', 'active_agent').contains('certifications', [CERT]).order('last_name').limit(500),
    sb.from('showing_ratings').select('id,agent_id,rater_id,stars,comment,showing_date,property,created_at').order('created_at', { ascending: false }).limit(3000)])
  const agents = ag || [], byA = {}; (rt || []).forEach(r => (byA[r.agent_id] ||= []).push(r))
  const avg = id => { const x = byA[id] || []; return x.length ? x.reduce((t, r) => t + r.stars, 0) / x.length : null }
  const f = { q: '', lang: '', area: '', disc: '', sort: 'name' }
  const langs = [...new Set(agents.flatMap(a => a.languages || []))].sort()

  const card = a => {
    const r = byA[a.id] || [], v = avg(a.id), ph = a.phone ? digits(a.phone) : ''
    const bars = ['d', 'i', 's', 'c'].map(k => a['disc_' + k] != null ? `<span class="tag">${k.toUpperCase()} ${a['disc_' + k]}</span>` : '').join('')
    return `<div class="card sa" data-id="${a.id}"><div style="display:flex;gap:14px;align-items:flex-start">
      ${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover;flex:none">` : `<div class="av" style="width:64px;height:64px;border-radius:50%;background:var(--red);color:#fff;display:grid;place-items:center;font-weight:700;flex:none">${esc((a.first_name || '')[0] || '')}${esc((a.last_name || '')[0] || '')}</div>`}
      <div style="min-width:0;flex:1"><b style="font-size:17px">${esc(a.first_name)} ${esc(a.last_name)}</b><br>
      <span style="color:#c68637">${v != null ? stars(v) + ' ' + v.toFixed(1) : ''}</span> <span class="muted small">${v != null ? `(${r.length})` : 'No ratings yet'}</span></div></div>
      ${a.showing_intro || a.bio ? `<p style="margin:10px 0 6px">${esc((a.showing_intro || a.bio).slice(0, 260))}</p>` : ''}
      <p style="margin:6px 0">${a.showing_pay ? `<span class="tag">Paid: ${esc(a.showing_pay)}</span>` : ''}${(a.languages || []).map(l => `<span class="tag">${esc(l)}</span>`).join('')}${zipsOf(a).slice(0, 4).map(z => `<span class="tag">${z}</span>`).join('')}${bars}${a.disc_profile ? `<span class="tag">DISC ${esc(a.disc_profile)}</span>` : ''}</p>
      <div class="steplinks" style="margin:10px 0 4px">${ph ? `<a href="tel:+1${ph.slice(-10)}">Call</a><a href="sms:+1${ph.slice(-10)}">Text</a><a href="https://wa.me/${waNum(a.phone)}" target="_blank" rel="noopener">WhatsApp ↗</a>` : ''}${a.email ? `<a href="mailto:${esc(a.email)}">Email</a>` : ''}<a href="#" data-share="${a.id}">Share contact</a>${a.id !== me.id ? `<a href="#" data-rate="${a.id}">Rate</a>` : ''}</div>
      ${r.length ? `<details style="margin-top:8px"><summary class="muted small">Reviews (${r.length})</summary>${r.slice(0, 8).map(x => `<div class="tl"><time>${stars(x.stars)}</time><div class="small"><b>${esc(x.property)}</b> · ${esc(x.showing_date)}${x.comment ? `<br>${esc(x.comment)}` : ''}${x.rater_id === me.id || isAdm ? ` <a href="#" data-delr="${x.id}" class="muted">remove</a>` : ''}</div></div>`).join('')}</details>` : ''}</div>`
  }
  const filt = () => {
    const q = f.q.toLowerCase()
    let l = agents.filter(a => (!q || `${a.first_name} ${a.last_name}`.toLowerCase().includes(q)) && (!f.lang || (a.languages || []).includes(f.lang)) && (!f.area || zipsOf(a).some(z => z.startsWith(f.area)) || (a.city || '').toLowerCase().includes(f.area.toLowerCase()) || (a.market_areas || []).some(m => m.toLowerCase().includes(f.area.toLowerCase()))) && (!f.disc || top(a) === f.disc))
    if (f.sort === 'rating') l = [...l].sort((x, y) => (avg(y.id) ?? -1) - (avg(x.id) ?? -1))
    return l
  }

  if (tab === 'map') {
    app.innerHTML = hdr + nav + `<div id="smap" class="ohmap"></div><p class="muted small" id="smn">Loading the map…</p><div id="sml"></div>`
    const L = await loadLeaflet().catch(() => null), box = document.getElementById('smap'); if (!L) { box.innerHTML = '<p class="muted" style="padding:20px">The map could not load. Use Find an agent.</p>'; return }
    const map = L.map(box, { scrollWheelZoom: false }).setView([29.76, -95.37], 10)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map)
    const byZ = {}; agents.forEach(a => zipsOf(a).forEach(z => (byZ[z] ||= []).push(a)))
    const zs = Object.keys(byZ).sort(), pts = []
    if (!zs.length) document.getElementById('smn').textContent = 'No showing agent has added a ZIP code yet. Agents add theirs on My Profile.'
    for (const z of zs) {
      if (!document.getElementById('smap')) return
      const p = await zipGeo(z); if (!p) continue
      const pop = `<b>${z}</b><br>` + byZ[z].map(a => `<div style="margin:6px 0">${esc(a.first_name)} ${esc(a.last_name)}${avg(a.id) != null ? ` <span style="color:#c68637">${stars(avg(a.id))}</span>` : ''}<br>${a.phone ? `<a href="tel:+1${digits(a.phone).slice(-10)}">Call</a> · <a href="sms:+1${digits(a.phone).slice(-10)}">Text</a>` : ''}</div>`).join('')
      L.marker([p.lat, p.lng]).addTo(map).bindPopup(pop, { minWidth: 180 }); pts.push([p.lat, p.lng])
      pts.length === 1 ? map.setView(pts[0], 11) : map.fitBounds(pts, { padding: [40, 40], maxZoom: 12 })
      document.getElementById('smn').textContent = `${pts.length} ZIP code${pts.length === 1 ? '' : 's'} shown. Tap a pin to see the agents.`
    }
    setTimeout(() => map.invalidateSize(), 200)
    return
  }

  const draw = () => {
    const l = filt()
    document.getElementById('sl').innerHTML = `<p class="muted small">${l.length} showing agent${l.length === 1 ? '' : 's'}</p><div class="grid">${l.map(card).join('') || '<p class="muted">Nobody matches. Clear a filter.</p>'}</div>`
    document.querySelectorAll('[data-share]').forEach(b => b.onclick = async e => { e.preventDefault(); const a = agents.find(x => x.id === b.dataset.share), t = `${a.first_name} ${a.last_name}${a.phone ? ' ' + a.phone : ''}${a.email ? ' ' + a.email : ''}`; try { navigator.share ? await navigator.share({ text: t }) : (await navigator.clipboard.writeText(t), b.textContent = 'Copied') } catch {} })
    document.querySelectorAll('[data-rate]').forEach(b => b.onclick = e => { e.preventDefault(); rate(b.dataset.rate) })
    document.querySelectorAll('[data-delr]').forEach(b => b.onclick = async e => { e.preventDefault(); if (!confirm('Remove this review?')) return; await sb.from('showing_ratings').delete().eq('id', b.dataset.delr); renderShowing(c, 'find') })
  }
  const rate = id => {
    const a = agents.find(x => x.id === id); let d = document.getElementById('rd'); d?.remove(); d = document.createElement('dialog'); d.id = 'rd'
    d.innerHTML = `<form class="pm" style="text-align:left"><h2 style="display:block;margin:0 0 8px">Rate ${esc(a.first_name)} ${esc(a.last_name)}</h2><p class="muted small" style="margin-top:0">Ratings are tied to one showing: the date and the property.</p><label>Stars</label><select name="stars"><option value="5">5 · Excellent</option><option value="4">4 · Good</option><option value="3">3 · OK</option><option value="2">2 · Poor</option><option value="1">1 · Bad</option></select><label>Date of the showing</label><input type="date" name="d" required value="${new Date().toLocaleDateString('sv-SE')}"><label>Property address</label><input name="p" required><label>Comment</label><textarea name="c" rows="3"></textarea><p id="rm" class="small" style="color:var(--red)"></p><p style="display:flex;gap:10px"><button>Submit</button><button type="button" class="ghost" id="rx">Cancel</button></p></form>`
    document.body.appendChild(d); d.showModal(); d.querySelector('#rx').onclick = () => d.close()
    d.querySelector('form').onsubmit = async e => { e.preventDefault(); const f2 = e.target; const { error } = await sb.from('showing_ratings').insert({ agent_id: id, rater_id: me.id, stars: +f2.stars.value, showing_date: f2.d.value, property: f2.p.value.trim(), comment: f2.c.value.trim() || null }); if (error) return (d.querySelector('#rm').textContent = error.message); d.close(); renderShowing(c, 'find') }
  }

  app.innerHTML = hdr + nav + `<div class="bar noprint"><input id="fq" type="search" placeholder="Search by name"><select id="fl"><option value="">Any language</option>${langs.map(l => `<option>${esc(l)}</option>`).join('')}</select><input id="fa" placeholder="ZIP code or area"><select id="fd"><option value="">Any personality</option><option value="D">D · Dominant</option><option value="I">I · Influential</option><option value="S">S · Steady</option><option value="C">C · Conscientious</option></select><select id="fs"><option value="name">Sort: name</option><option value="rating">Sort: best rated</option></select></div><div id="sl"></div>`
  const wire = (id, k, ev = 'input') => { document.getElementById(id).addEventListener(ev, e => { f[k] = e.target.value.trim(); draw() }) }
  wire('fq', 'q'); wire('fl', 'lang', 'change'); wire('fa', 'area'); wire('fd', 'disc', 'change'); wire('fs', 'sort', 'change')
  draw()

  async function howView() {
    const { data: cls } = await sb.from('calendar_events').select('title,starts_at,url').ilike('title', '%showing agent%').gte('ends_at', new Date().toISOString()).order('starts_at').limit(4)
    app.innerHTML = hdr + nav + `<div class="prose">
      <h2>What the program is</h2>
      <p>Showing agents are KW Memorial agents who show properties for another agent's clients. Since the NAR settlement, a showing agent has to work inside the brokerage, so this program keeps it all in house. You can be a <b>lead agent</b> (you hire a showing agent), a <b>showing agent</b> (you take the showings), or both.</p>
      <h2>If you need a showing agent</h2>
      <ol>
        <li><b>Find one</b> on the <a href="#/showing"><u>Find an agent</u></a> tab. Choose by <b>personality</b> (each agent shows their DISC adaptive style), by <b>ZIP code</b> (the map shows where agents live) or by <b>language</b>.</li>
        <li><b>Check the details</b> on their card: a short intro, their phone number and how they like to be paid (per showing, per door, hourly and so on).</li>
        <li><b>Reach out</b> with Call, Text, WhatsApp or Email, or share their contact with your client. Messages go straight to the agent's phone or inbox. They are not saved on this site.</li>
        <li><b>Rate them afterward.</b> Ratings are tied to a specific showing (date and property), so they stay honest. Ratings and comments are visible to everyone.</li>
      </ol>
      <h2>If you want to be a showing agent</h2>
      <ol>
        <li>Open <a href="#/showing/apply"><u>Become a showing agent</u></a> and enter the kind of pay you work for, plus a short intro.</li>
        <li>Check off the requirements you have finished. You can apply before finishing them, and the office will reach out once everything is done.</li>
        <li>Keep your languages and ZIP codes up to date in <a href="#/me"><u>My Profile</u></a> so agents can find you.</li>
      </ol>
      <h2>Requirements</h2>
      <ul>
        <li><b>Ignite</b> completed.</li>
        <li><b>DISC profile.</b> Use your <b>adaptive style</b>, the way you act at work, not your natural style. If you don't remember yours, or want to retake it, email Michael Bossart and Melissa will send it to you.</li>
        <li><b>The Showing Agent class.</b> Michael Bossart and Tanya Blandini teach it every other month. It covers the rules and conditions of the program.</li>
      </ul>
      <h2>Upcoming Showing Agent classes</h2>
      ${(cls || []).length ? (cls || []).map(x => `<p>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener"><u>${esc(x.title)}</u></a>` : esc(x.title)}<br><span class="muted small">${esc(c.fFull(x.starts_at))}</span></p>`).join('') : '<p class="muted">No class is on the calendar yet. Check the <a href="#/calendar"><u>calendar</u></a> or ask the office.</p>'}
    </div>`
  }

  async function applyView() {
    const { data: meRow } = await sb.from('contacts').select('certifications,showing_pay,showing_intro').eq('id', me.id).maybeSingle()
    const approved = (meRow?.certifications || []).includes(CERT)
    const opt = v => PAY.map(p => `<option ${p === v ? 'selected' : ''}>${p}</option>`).join('')
    if (approved) {
      app.innerHTML = hdr + nav + `<form class="card" id="pf"><h2 style="margin-top:0">You are a showing agent</h2><p class="muted">This is what other agents see on your card. Your photo, languages, ZIP codes and DISC scores come from My Profile.</p><label>How you like to be paid</label><select name="pay"><option value="">Choose</option>${opt(meRow.showing_pay)}</select><label>Short introduction</label><textarea name="intro" rows="4" maxlength="400">${esc(meRow.showing_intro || '')}</textarea><p><button>Save</button> <a class="btn ghost" href="#/me">Open My Profile</a> <span id="pm" class="small"></span></p></form>`
      document.getElementById('pf').onsubmit = async e => { e.preventDefault(); const f2 = e.target; const { error } = await sb.from('contacts').update({ showing_pay: f2.pay.value || null, showing_intro: f2.intro.value.trim() || null }).eq('id', me.id); document.getElementById('pm').textContent = error ? error.message : 'Saved.' }
      return
    }
    if (myApp?.status === 'pending') { app.innerHTML = hdr + nav + `<div class="card"><h2 style="margin-top:0">Application received</h2><p>The office will review it and reach out. You will show up in the list once you are approved.</p><p class="muted small">Requirements you marked done: ${(myApp.requirements || []).map(esc).join(', ') || 'none yet'}.</p></div>`; return }
    app.innerHTML = hdr + nav + `<form class="card" id="pf"><h2 style="margin-top:0">Become a showing agent</h2>${myApp?.status === 'declined' ? `<p class="err">Your last application was not approved${myApp.admin_note ? ': ' + esc(myApp.admin_note) : ''}. You can apply again.</p>` : ''}<p class="muted">Tell us how you like to be paid and mark the requirements you have finished. Mark the ones you have, and the office will reach out when you complete the rest.</p>
      <label>How you like to be paid</label><select name="pay" required><option value="">Choose</option>${opt('')}</select><label>Short introduction</label><textarea name="intro" rows="4" maxlength="400" placeholder="A line or two other agents will see on your card"></textarea>
      <label>Requirements I have completed</label>${REQS.map(r => `<label style="display:flex;gap:10px;align-items:center;font-weight:500"><input type="checkbox" name="rq" value="${esc(r)}" style="width:22px;height:22px;flex:none"> ${esc(r)}</label>`).join('')}
      <p class="muted small">Your DISC profile uses your <b>adaptive</b> style, the style you use at work. If you do not remember it, email Michael Bossart and the office will send it again or send a new link.</p><p><button>Submit application</button> <span id="pm" class="small"></span></p></form>`
    document.getElementById('pf').onsubmit = async e => {
      e.preventDefault(); const f2 = e.target, row = { pay: f2.pay.value, intro: f2.intro.value.trim() || null, requirements: [...f2.querySelectorAll('[name=rq]:checked')].map(x => x.value), status: 'pending' }
      const { error } = myApp ? await sb.from('showing_applications').update(row).eq('contact_id', me.id) : await sb.from('showing_applications').insert({ ...row, contact_id: me.id })
      error ? (document.getElementById('pm').textContent = error.message) : renderShowing(c, 'apply')
    }
  }
}

// Admin → Showing: pending applications, current showing agents, add/remove.
export async function adminShowing(ctx, head) {
  const { sb, app, esc } = ctx
  const [{ data: apps }, { data: cur }, { data: ppl }] = await Promise.all([
    sb.from('showing_applications').select('id,pay,intro,requirements,status,created_at,contacts!showing_applications_contact_id_fkey(first_name,last_name,email,phone)').eq('status', 'pending').order('created_at'),
    sb.from('contacts').select('id,first_name,last_name,email,showing_pay').eq('label', 'active_agent').contains('certifications', [CERT]).order('last_name').limit(500),
    sb.from('contacts').select('id,first_name,last_name,email').eq('label', 'active_agent').order('last_name').limit(2000)])
  const draw = () => {
    app.innerHTML = head + `<p class="muted">Approving an application adds the "${CERT}" tag, which puts the agent in the Showing Agents list. The program rules text is edited under Admin → Pages ("showing-rules").</p>
      <div class="card"><h3 style="margin-top:0">Applications waiting (${(apps || []).length})</h3>${(apps || []).map(a => `<div class="tl"><time>${esc(new Date(a.created_at).toLocaleDateString())}</time><div style="flex:1"><b>${esc(a.contacts?.first_name || '')} ${esc(a.contacts?.last_name || '')}</b> <span class="muted small">${esc(a.contacts?.email || '')}</span><br><span class="small">Paid: ${esc(a.pay || '-')} · Done: ${(a.requirements || []).map(esc).join(', ') || 'none yet'}</span>${a.intro ? `<br><span class="muted small">${esc(a.intro)}</span>` : ''}<br><button data-ap="${a.id}">Approve</button> <button class="ghost" data-dn="${a.id}">Decline</button></div></div>`).join('') || '<p class="muted">No applications waiting.</p>'}</div>
      <div class="card"><h3 style="margin-top:0">Current showing agents (${(cur || []).length})</h3>
        <datalist id="spl">${(ppl || []).map(p => `<option value="${esc(p.first_name)} ${esc(p.last_name)} · ${esc(p.email || '')}">`).join('')}</datalist>
        <div class="bar"><input id="san" list="spl" placeholder="Add an agent by name"><button id="saadd">Add as showing agent</button></div><p id="sam" class="small"></p>
        ${(cur || []).map(a => `<div class="tl"><time></time><div style="flex:1"><b>${esc(a.first_name)} ${esc(a.last_name)}</b> <span class="muted small">${esc(a.email || '')}${a.showing_pay ? ' · ' + esc(a.showing_pay) : ''}</span> <a href="#" data-rm="${a.id}" class="muted">remove</a></div></div>`).join('')}</div>`
    const run = async (p, ok) => { const { error } = await p; if (error) return (document.getElementById('sam').textContent = error.message); renderAdminShowingReload() }
    const renderAdminShowingReload = () => adminShowing(ctx, head)
    document.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => run(sb.rpc('showing_decide', { p_app: b.dataset.ap, p_approve: true })))
    document.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const n = prompt('Optional note to the agent'); if (n === null) return; run(sb.rpc('showing_decide', { p_app: b.dataset.dn, p_approve: false, p_note: n || null })) })
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = e => { e.preventDefault(); if (confirm('Remove this agent from the Showing Agents list?')) run(sb.rpc('showing_set', { p_contact: b.dataset.rm, p_on: false })) })
    document.getElementById('saadd').onclick = () => { const v = document.getElementById('san').value.trim().toLowerCase(), p = (ppl || []).find(x => `${x.first_name} ${x.last_name} · ${x.email || ''}`.toLowerCase() === v || `${x.first_name} ${x.last_name}`.toLowerCase() === v); if (!p) return (document.getElementById('sam').textContent = 'Pick an active agent from the list.'); run(sb.rpc('showing_set', { p_contact: p.id, p_on: true })) }
  }
  draw()
}
