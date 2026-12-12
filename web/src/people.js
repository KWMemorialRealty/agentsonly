// Agent directory, "My Profile" (agents edit their own card), My Events and Settings.
// Titles and certifications are set by the office only; the database enforces that too.
const COLS = 'id,disc_profile,disc_report_url,disc_d,disc_i,disc_s,disc_c,market_areas,first_name,last_name,email,phone,bio,photo_url,job_title,website,languages,specialties,designations,certifications,region,city,zip,linkedin,facebook,tiktok,instagram,youtube,show_in_directory,staff_group,staff_title'
const uniq = a => [...new Set(a.filter(Boolean))].sort((x, y) => String(x).localeCompare(String(y)))
const list = v => (v || [])
const splitCsv = s => (s || '').split(',').map(x => x.trim()).filter(Boolean)
const SOC = [['linkedin', 'LinkedIn'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']]

import { loadBadges, badgeChips } from './badges.js'
export async function renderAgents(c) {
  const { sb, app, esc, safeUrl, ic, me, PREVIEW, need, lockedNote } = c
  if (!need()) return
  if (!me) {
    app.innerHTML = `<div class="ph"><div><h1>Agent Directory</h1><p class="sub">Search the KW Memorial team by name, area, language, specialty and more.</p></div></div>${lockedNote('Agent names, photos and contact details stay private until you sign in.')}`
    return
  }
  const { data } = await sb.from('contacts').select(COLS).or('label.eq.active_agent,staff_group.not.is.null').order('last_name').limit(2000)
  const rows = (data || []).filter(a => a.show_in_directory !== false)
  const BD = await loadBadges(sb)
  const F = [['zip', 'Zip code', uniq(rows.map(a => a.zip))], ['market_areas', 'Market area', uniq(rows.flatMap(a => list(a.market_areas)))], ['city', 'City', uniq(rows.map(a => a.city))],
    ['languages', 'Languages', uniq(rows.flatMap(a => list(a.languages)))], ['specialties', 'Specialties', uniq(rows.flatMap(a => list(a.specialties)))],
    ['certifications', 'Certifications', uniq(rows.flatMap(a => list(a.certifications)))], ['designations', 'Designations', uniq(rows.flatMap(a => list(a.designations)))]]
  const has = (a, k, v) => Array.isArray(a[k]) ? a[k].includes(v) : String(a[k] || '') === v
  const ini = a => ((a.first_name || '?')[0] + (a.last_name || '')[0]).toUpperCase()
  const pic = a => a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" loading="lazy">` : esc(ini(a))
  app.innerHTML = `<div class="ph"><div><h1>KW Memorial Directory</h1><p class="sub" id="n"></p></div></div>
    <div class="filters"><div><label for="grp">Show</label><select id="grp"><option value="">Everyone</option><option value="agents">Agents</option><option value="staff">Leadership &amp; staff</option></select></div><div><label for="q">Name</label><input id="q" type="search" placeholder="Search by name"></div><button type="button" class="ghost" id="ftog" aria-expanded="false">Filters <span class="fcnt" id="fcnt"></span></button><div class="fmore" id="fmore">${F.map(([k, l, v]) => `<div><label for="f_${k}">${l}</label><select id="f_${k}"><option value="">All</option>${v.map(x => `<option>${esc(x)}</option>`).join('')}</select></div>`).join('')}<div style="align-self:end"><button class="ghost" id="clr">Clear</button></div></div></div>
    <div class="people" id="ppl"></div><dialog id="dlg"></dialog>`
  const draw = () => {
    { const n = F.filter(([k]) => document.getElementById('f_' + k).value).length; const c = document.getElementById('fcnt'); c.textContent = n ? n : ''; c.style.display = n ? 'inline-grid' : 'none' }
    const q = document.getElementById('q').value.toLowerCase().trim()
    const g = document.getElementById('grp').value
    const r = rows.filter(a => (!g || (g === 'staff') === !!a.staff_group) && (!q || `${a.first_name} ${a.last_name}`.toLowerCase().includes(q)) && F.every(([k]) => { const v = document.getElementById('f_' + k).value; return !v || has(a, k, v) }))
    document.getElementById('n').textContent = `${r.length} ${r.length === 1 ? 'person' : 'people'}`
    const mobile = true
    const COL = ['#c8102e', '#2f3a55', '#9a7a2e', '#6b4a9a', '#2f7a52', '#b8631c']
    const col = a => COL[(a.last_name || a.first_name || '?').charCodeAt(0) % COL.length]
    const ask = a => { const t = a.staff_title || a.job_title || (list(a.designations).includes('Realtor®') ? 'Realtor®' : 'Agent'); const sp = a.staff_group ? [] : list(a.specialties).slice(0, 2); return sp.length ? t + ' · ' + sp.join(', ') : t }
    const tg = (arr, cls) => list(arr).slice(0, 6).map(x => `<span class="tag ${cls || ''}">${esc(x)}</span>`).join('')
    if (mobile) {
      document.getElementById('ppl').innerHTML = r.map(a => `<div class="prow" data-row="${a.id}" data-l="${esc((a.last_name || a.first_name || '#')[0].toUpperCase())}"><button type="button" class="prh" aria-expanded="false"><span class="pav" style="background:${col(a)}">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" loading="lazy">` : esc(ini(a))}</span><span class="ptx"><b>${esc(a.first_name)} ${esc(a.last_name)}</b><small>${esc(ask(a))}</small></span><span class="pch">›</span></button>
        <div class="pex" hidden>${a.staff_title || a.job_title ? `<p class="pttl">${esc(a.staff_title || a.job_title)}</p>` : ''}${a.bio ? `<p class="pbio">${esc(a.bio).replace(/\n/g, '<br>')}</p>` : ''}<div class="ptags">${badgeChips(a.certifications, BD)}${tg(a.specialties)}${tg(a.market_areas, 'g')}${tg(list(a.designations).filter(x => x !== 'Realtor®'), 'g')}${tg(a.languages, 'l')}</div>
        <div class="pact">${a.phone ? `<a class="pb" href="tel:${esc(a.phone)}">Call</a><a class="pb o" href="sms:${esc(a.phone)}">Text</a>` : ''}${/\.invalid$/.test(a.email) ? '' : `<a class="pb o" href="mailto:${esc(a.email)}">Email</a>`}<button type="button" class="pb o" data-full="${a.id}">Full profile</button></div></div></div>`).join('') || '<p class="muted">No one matches those filters.</p>'
      { const old = document.getElementById('azs'); if (old) old.remove(); const ls = [...new Set(r.map(a => (a.last_name || a.first_name || '#')[0].toUpperCase()))]; if (ls.length > 6) { const az = document.createElement('div'); az.id = 'azs'; az.className = 'azs'; az.innerHTML = ls.map(l => `<button type="button" data-az="${l}">${l}</button>`).join(''); document.body.appendChild(az); az.onclick = e => { const b = e.target.closest('[data-az]'); if (!b) return; const t = document.querySelector(`.prow[data-l="${b.dataset.az}"]`); if (t) { const y = t.getBoundingClientRect().top + scrollY - 140; scrollTo({ top: y, behavior: 'smooth' }) } } } }
      document.querySelectorAll('.prh').forEach(b => b.onclick = () => { const row = b.closest('.prow'); const ex = row.querySelector('.pex'); const o = ex.hidden; ex.hidden = !o; b.setAttribute('aria-expanded', o); row.classList.toggle('open', o); if (o) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) })
      document.querySelectorAll('[data-full]').forEach(b => b.onclick = () => open(rows.find(x => x.id === b.dataset.full)))
      return
    }
    document.getElementById('ppl').innerHTML = r.map(a => `<div class="person"><button class="person" data-id="${a.id}" style="width:100%"><div class="ph2">${pic(a)}</div><b>${esc(a.first_name)} ${esc(a.last_name)}</b><span class="jt">${esc(a.staff_title || a.job_title || '')}</span></button>
      <div class="pc">${a.phone ? `<a href="tel:${esc(a.phone)}" aria-label="Call">${ic('phone')}</a>` : ''}${/\.invalid$/.test(a.email) ? '' : `<a href="mailto:${esc(a.email)}" aria-label="Email">${ic('mail')}</a>`}</div></div>`).join('') || '<p class="muted">No one matches those filters.</p>'
    document.querySelectorAll('button[data-id]').forEach(b => b.onclick = () => open(rows.find(x => x.id === b.dataset.id)))
  }
  const open = a => {
    const dlg = document.getElementById('dlg')
    const tags = (t, arr) => list(arr).length ? `<p class="small" style="text-align:center"><b>${t}</b><br>${list(arr).map(x => `<span class="tag">${esc(x)}</span>`).join('')}</p>` : ''
    dlg.innerHTML = `<div class="pm"><button class="ibtn x ghost" id="cl" aria-label="Close" style="position:absolute">✕</button><div class="ph2">${pic(a)}</div><h2 style="display:block;margin:0">${esc(a.first_name)} ${esc(a.last_name)}</h2><p class="muted">${esc(a.staff_title || a.job_title || '')}${a.city ? ' · ' + esc(a.city) : ''}</p>
      <div class="pc" style="margin-bottom:14px">${a.phone ? `<a href="tel:${esc(a.phone)}">${ic('phone')}</a>` : ''}${/\.invalid$/.test(a.email) ? '' : `<a href="mailto:${esc(a.email)}">${ic('mail')}</a>`}</div>
      ${a.bio ? `<p>${esc(a.bio).replace(/\n/g, '<br>')}</p>` : ''}${a.disc_d != null || a.disc_i != null || a.disc_s != null || a.disc_c != null ? `<p><span class="tag">DISC${a.disc_profile ? ' · ' + esc(a.disc_profile) : ''}</span> <span class="muted small">${[['D', a.disc_d], ['I', a.disc_i], ['S', a.disc_s], ['C', a.disc_c]].filter(x => x[1] != null).map(x => x[0] + ' ' + x[1]).join(' · ')}</span></p>` : a.disc_profile ? `<p><span class="tag">DISC · ${esc(a.disc_profile)}</span></p>` : ''}${tags('Market areas I serve', a.market_areas)}${tags('Specialties', a.specialties)}${tags('Designations', list(a.designations).filter(x => x !== 'Realtor®'))}${list(a.certifications).length ? `<p style="text-align:center">${badgeChips(a.certifications, BD)}</p>` : ''}${tags('Languages', a.languages)}
      <p class="small" style="text-align:center">${a.website ? `<a href="${esc(safeUrl(a.website))}" target="_blank" rel="noopener"><u>Website</u></a> ` : ''}${SOC.filter(([k]) => a[k]).map(([k, l]) => `<a href="${esc(safeUrl(a[k]))}" target="_blank" rel="noopener"><u>${l}</u></a>`).join(' · ')}</p></div>`
    sb.from('host_ratings').select('stars,comment,created_at').eq('host_contact_id', a.id).order('created_at', { ascending: false }).limit(20).then(({ data: hr }) => { if (!hr || !hr.length) return; const avg = (hr.reduce((t, x) => t + x.stars, 0) / hr.length).toFixed(1); const box = document.createElement('div'); box.className = 'small'; box.style.cssText = 'text-align:center;margin:8px 0'; box.innerHTML = `<b>Open house host rating</b><br><span style="color:#c68637;font-size:18px">${'★'.repeat(Math.round(avg))}${'☆'.repeat(5 - Math.round(avg))}</span> <b>${avg}</b> <span class="muted">(${hr.length} rating${hr.length === 1 ? '' : 's'})</span>${hr.filter(x => x.comment).slice(0, 3).map(x => `<br><i class="muted">“${esc(x.comment)}”</i>`).join('')}`; dlg.querySelector('.pm').appendChild(box) })
    dlg.showModal(); document.getElementById('cl').onclick = () => dlg.close()
    dlg.onclick = e => { if (e.target === dlg) dlg.close() }
  }
  { const pq = new URLSearchParams((location.hash.split('?')[1] || '')).get('q'); if (pq) document.getElementById('q').value = pq }
  document.getElementById('ftog').onclick = () => { const m = document.getElementById('fmore'); const o = m.classList.toggle('open'); document.getElementById('ftog').setAttribute('aria-expanded', o) }
  document.getElementById('q').oninput = draw; document.getElementById('grp').onchange = draw; F.forEach(([k]) => document.getElementById('f_' + k).onchange = draw)
  document.getElementById('clr').onclick = () => { document.getElementById('q').value = ''; document.getElementById('grp').value = ''; F.forEach(([k]) => { document.getElementById('f_' + k).value = '' }); draw() }
  window.addEventListener('hashchange', () => document.getElementById('azs')?.remove(), { once: true })
  draw()
}


import { tagInput, wireTags, areaSuggestions } from './tags.js'
import { privateHtml, savePrivate, history, resize } from './crm.js'

export async function renderMe(c) {
  const { sb, app, esc, me, refresh } = c
  if (!me) { app.innerHTML = '<div class="empty"><h2 style="display:block">Sign in to edit your profile</h2><a class="btn" href="#/login">Sign in</a></div>'; return }
  const { data: a } = await sb.from('contacts').select(COLS).eq('id', me.id).maybeSingle()
  const { data: pv } = await sb.from('contact_private').select('*').eq('contact_id', me.id).maybeSingle()
  const hist = await history(sb, me.id, esc)
  const f = (k, l, ph = '') => `<div><label>${l}</label><input name="${k}" value="${esc(a[k] || '')}" placeholder="${esc(ph)}"></div>`
  const ar = (k, l, ph) => `<div><label>${l} <span class="muted small">(separate with commas)</span></label><input name="${k}" value="${esc(list(a[k]).join(', '))}" placeholder="${esc(ph || '')}"></div>`
  app.innerHTML = `<div class="ph"><div><h1>My Profile</h1><p class="sub">This is your card in the Agent Directory. Keep it current.</p></div><a class="btn ghost" href="#/agents">View directory</a></div>
    <form class="card" id="f" style="max-width:760px">
      <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div class="ph2" id="pv" style="width:110px;height:110px;border-radius:50%;overflow:hidden;background:#e9e5de;display:grid;place-items:center;font-weight:800;font-size:32px;color:#a39f95">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" style="width:100%;height:100%;object-fit:cover">` : esc((a.first_name || '?')[0] + (a.last_name || '')[0])}</div>
        <div><label style="margin-top:0">Photo</label><input type="file" id="file" accept="image/*"><p class="muted small" style="margin:6px 0 0">A clear head-and-shoulders picture works best.</p></div></div>
      <label>Name</label><input value="${esc(a.first_name)} ${esc(a.last_name)}" disabled><p class="muted small">Your title: <b>${esc(a.job_title || 'none yet')}</b>${list(a.certifications).length ? ' · Certifications: <b>' + list(a.certifications).map(esc).join(', ') + '</b>' : ''}${list(a.designations).length ? ' · Designations: <b>' + list(a.designations).map(esc).join(', ') + '</b>' : ''}. The office assigns these. Ask the front desk to change them.</p>
      ${f('phone', 'Phone')}<label>About me</label><textarea name="bio" rows="5">${esc(a.bio || '')}</textarea>${f('website', 'Website', 'https://…')}
      <label>My DISC scores <span class="muted small">(enter the number for each letter, 0 to 100)</span></label><div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px">${[['d', 'D'], ['i', 'I'], ['s', 'S'], ['c', 'C']].map(([k, l]) => `<div><label style="margin-top:0">${l}</label><input name="disc_${k}" type="number" min="0" max="100" inputmode="numeric" value="${a['disc_' + k] ?? ''}"></div>`).join('')}</div>
      ${ar('languages', 'Languages', 'English, Spanish')}${ar('specialties', 'Specialties', 'First-time buyers, luxury')}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0 12px">${f('city', 'City')}${f('zip', 'Zip code')}</div>
      <label>Market areas I serve <span class="muted small">(start typing and pick from the list, or press Enter to add your own)</span></label>${tagInput('ma_other', list(a.market_areas), esc)}
      ${SOC.map(([k, l]) => f(k, l + ' link', 'https://…')).join('')}
      <label><input type="checkbox" name="show" style="width:auto" ${a.show_in_directory === false ? '' : 'checked'}> Show my card in the Agent Directory</label>
      ${privateHtml(pv, esc)}
      <p><button>Save profile</button></p><p id="msg"></p></form>
    <div class="card" style="max-width:760px"><h3 style="margin-top:0">My classes, events and courses</h3>${hist.html}</div>`
  const msg = (t, bad) => { const m = document.getElementById('msg'); m.textContent = t; m.className = bad ? 'err' : 'ok' }
  { const tg = wireTags(document.getElementById('f'), 'ma_other', []); areaSuggestions(sb).then(s => tg?.addSuggestions(s)) }
  document.getElementById('file').onchange = async e => {
    const file = e.target.files[0]; if (!file) return
    try {
      msg('Uploading…'); const blob = await resize(file); const path = `${me.id}/${Date.now()}.jpg`
      const { error } = await sb.storage.from('agent-photos').upload(path, blob, { contentType: 'image/jpeg' }); if (error) throw error
      const url = sb.storage.from('agent-photos').getPublicUrl(path).data.publicUrl
      const { error: e2 } = await sb.from('contacts').update({ photo_url: url }).eq('id', me.id); if (e2) throw e2
      document.getElementById('pv').innerHTML = `<img src="${esc(url)}" alt="" style="width:100%;height:100%;object-fit:cover">`; msg('Photo updated.'); refresh()
    } catch (err) { msg(err.message, 1) }
  }
  document.getElementById('f').onsubmit = async ev => {
    ev.preventDefault(); const v = Object.fromEntries(new FormData(ev.target)); const url = s => { s = (s || '').trim(); return !s ? null : /^https?:\/\//i.test(s) ? s : 'https://' + s }
    const sc = k => { const x = parseInt(v['disc_' + k], 10); return Number.isFinite(x) ? Math.max(0, Math.min(100, x)) : null }
    const ds = { d: sc('d'), i: sc('i'), s: sc('s'), c: sc('c') }; const mx = Math.max(...Object.values(ds).map(x => x ?? -1)); const prof = mx < 0 ? null : ['d', 'i', 's', 'c'].filter(k => ds[k] != null && ds[k] >= mx - 5).join('').toUpperCase()
    const row = { disc_profile: prof, disc_d: ds.d, disc_i: ds.i, disc_s: ds.s, disc_c: ds.c, market_areas: [...new Map([...splitCsv(v.ma_other)].map(x => [x.toLowerCase(), x])).values()], phone: v.phone || null, bio: v.bio || null, website: url(v.website), languages: splitCsv(v.languages), specialties: splitCsv(v.specialties), city: v.city || null, zip: v.zip || null, show_in_directory: !!v.show }
    SOC.forEach(([k]) => { row[k] = url(v[k]) })
    const { error } = await sb.from('contacts').update(row).eq('id', me.id); if (error) return msg(error.message, 1)
    const r2 = await savePrivate(sb, me.id, ev.target); r2.error ? msg(r2.error.message, 1) : msg('Saved. Your card is up to date.')
  }
}

export async function renderMyEvents(c) {
  const { sb, app, esc, me, fFull } = c
  if (!me) { app.innerHTML = '<div class="empty"><h2 style="display:block">Sign in to see your events</h2><a class="btn" href="#/login">Sign in</a></div>'; return }
  const { data } = await sb.from('event_rsvps').select('status,events(title,slug,starts_at,location)').eq('contact_id', me.id).neq('status', 'canceled')
  const rows = (data || []).filter(r => r.events).sort((x, y) => new Date(x.events.starts_at) - new Date(y.events.starts_at))
  app.innerHTML = `<div class="ph"><div><h1>My Events</h1><p class="sub">Everything you have registered for.</p></div><a class="btn ghost" href="#/events">Find events</a></div>${rows.map(r => `<a class="card" href="#/event/${esc(r.events.slug)}"><b>${esc(r.events.title)}</b><br><span class="muted small">${fFull(r.events.starts_at)}${r.events.location ? ' · ' + esc(r.events.location) : ''}</span> <span class="tag">${esc(r.status.replace('_', ' '))}</span></a>`).join('') || '<p class="muted">You have not registered for anything yet.</p>'}`
}

export async function renderSettings(c) {
  const { sb, app, esc, me } = c
  if (!me) { app.innerHTML = '<div class="empty"><h2 style="display:block">Sign in to see your settings</h2><a class="btn" href="#/login">Sign in</a></div>'; return }
  const { data: p } = await sb.from('email_preferences').select('status,agent_msgs,leader_msgs').eq('contact_id', me.id).maybeSingle()
  const rows = [
    ['status', 'Daily emails', 'Open house exchange, exclusives and the daily education update.', p?.status === 'subscribed'],
    ['leader_msgs', 'Leadership and brokerage messages', 'Important news sent by market center leadership.', p?.leader_msgs !== false],
    ['agent_msgs', 'Messages from other agents', 'Buyer needs, referrals and notes from agents (limited to 2 per agent each week).', p?.agent_msgs !== false]]
  app.innerHTML = `<div class="ph"><div><h1>Settings</h1></div></div><div class="card" style="max-width:640px"><h3 style="margin-top:0">Email</h3><p>Sent to <b>${esc(me.email)}</b>. Turn each kind on or off on its own.</p>
    ${rows.map(([k, t, d, on]) => `<div style="display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid var(--line)"><div><b>${t}</b><br><span class="muted small">${d}</span></div><button type="button" class="${on ? 'ghost' : ''}" data-em="${k}" data-on="${on ? 1 : 0}">${on ? 'Turn off' : 'Turn on'}</button></div>`).join('')}
    <p id="msg" class="small"></p><p class="muted small" style="margin-bottom:0">Active KW Memorial agents are expected to receive office messages. Changes are honored immediately.</p></div>
    <div class="card" style="max-width:640px" id="pushcard"><h3 style="margin-top:0">Phone and computer notifications</h3><p class="muted small">Loading…</p></div>`
  document.querySelectorAll('[data-em]').forEach(b => b.onclick = async () => {
    const k = b.dataset.em, turnOn = b.dataset.on !== '1'
    const patch = k === 'status' ? { status: turnOn ? 'subscribed' : 'unsubscribed', ...(turnOn ? { opted_in_at: new Date().toISOString() } : { unsubscribed_at: new Date().toISOString() }) } : { [k]: turnOn }
    const { error } = await sb.from('email_preferences').update(patch).eq('contact_id', me.id)
    error ? (document.getElementById('msg').textContent = error.message) : renderSettings(c)
  })
  const pm = await import('./push.js'); const box = document.getElementById('pushcard')
  const drawPush = async () => {
    const st = await pm.status(sb)
    const { data: ps } = await sb.from('push_settings').select('announcements,approvals,classes').eq('contact_id', me.id).maybeSingle()
    const v = { announcements: ps?.announcements !== false, approvals: ps?.approvals !== false, classes: ps?.classes !== false }
    const note = { 'ios-install': 'On iPhone, add this site to your Home Screen first (Share button, then Add to Home Screen). Then open it from the Home Screen icon and come back here to turn notifications on.', unsupported: 'This browser does not support notifications. Try Chrome, Edge, or Safari on a recent phone.', denied: 'Notifications are blocked for this site. Allow them in your browser or phone settings, then come back.' }[st]
    box.innerHTML = `<h3 style="margin-top:0">Phone and computer notifications</h3><p class="muted small" style="margin-top:0">Get a short alert for important office news and your open house approvals. Turned on per device, and you can switch it off any time.</p>
      ${note ? `<p>${note}</p>` : `<p>This device: <b>${st === 'on' ? 'On' : 'Off'}</b></p><p><button id="pt" class="${st === 'on' ? 'ghost' : ''}">${st === 'on' ? 'Turn off on this device' : 'Turn on notifications'}</button> ${st === 'on' ? '<button id="ptest" class="ghost">Send me a test</button>' : ''}</p>
      ${st === 'on' ? `<p class="small"><b>Send me:</b></p><label style="display:block"><input type="checkbox" data-pk="announcements" style="width:auto" ${v.announcements ? 'checked' : ''}> Important announcements</label><label style="display:block"><input type="checkbox" data-pk="approvals" style="width:auto" ${v.approvals ? 'checked' : ''}> Open house approvals</label><label style="display:block"><input type="checkbox" data-pk="classes" style="width:auto" ${v.classes ? 'checked' : ''}> Class and event alerts</label>` : ''}`}<p class="small" id="pmsg"></p>`
    const pmsg = t => { const m = document.getElementById('pmsg'); if (m) m.textContent = t }
    document.getElementById('pt')?.addEventListener('click', async () => { try { st === 'on' ? await pm.disable(sb) : await pm.enable(sb); drawPush() } catch (e) { pmsg(e.message || String(e)) } })
    document.getElementById('ptest')?.addEventListener('click', async () => { const { error } = await sb.from('push_outbox').insert({ contact_id: me.id, kind: 'test', title: 'Test notification', body: 'Notifications are working on this device.', url: '/#/' }); if (error) return pmsg(error.message); pmsg('Sending…'); pm.kick(sb); setTimeout(() => pmsg('Sent. It should arrive in a few seconds.'), 1500) })
    document.querySelectorAll('[data-pk]').forEach(cb => cb.addEventListener('change', async () => { const row = { contact_id: me.id, ...v }; row[cb.dataset.pk] = cb.checked; row.updated_at = new Date().toISOString(); await sb.from('push_settings').upsert(row) }))
  }
  drawPush()
}
