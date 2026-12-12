import { tagInput, wireTags, areaSuggestions } from './tags.js'
// Agent record (CRM): private info, activity history, admin notes. Shared by My Profile and the admin Agent record.
const PF = [['street', 'Street address'], ['street2', 'Apt / suite'], ['city', 'City'], ['state', 'State'], ['zip', 'Zip'], ['birthday', 'Birthday', 'date'], ['start_date', 'Start date at KW Memorial', 'date'], ['license_expires', 'License expires', 'date'], ['shirt_size', 'Shirt size'],
  ['emergency_name', 'Emergency contact name'], ['emergency_phone', 'Emergency contact phone'], ['emergency_relation', 'Relationship'], ['emergency2_name', 'Second emergency contact'], ['emergency2_phone', 'Second contact phone'], ['emergency2_relation', 'Relationship']]

export const STAFF_GROUPS = [
  ['Leadership', 'Our leadership team exists to help agents build extraordinary businesses through clear leadership, accountability, coaching, and unwavering support.'],
  ['Operations, Events & Marketing', 'Creating seamless operations, memorable experiences, and marketing that elevates every agent.'],
  ['Agent Success', 'Supporting agents from onboarding through every stage of their business.'],
  ['Luxury', 'Supporting luxury agents with elevated marketing, events, and resources.'],
  ['Technology', 'Helping agents leverage technology to work smarter and grow faster.'],
  ['Accounting', 'Keeping commissions, accounting, and financial operations running smoothly behind the scenes.'],
  ['Virtual Assistants', 'Dedicated assistants who keep our leaders and teams moving.'],
  ['Risk & Compliance', 'Protecting your business with contract guidance, compliance, and legal support.']]

export const privateHtml = (p, esc) => `<h3 style="margin-bottom:0">Private information</h3><p class="muted small" style="margin-top:2px">Only you and the office admins can see this. Other agents cannot.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 12px">${PF.map(([k, l, t]) => `<div><label>${l}</label><input name="p_${k}" type="${t || 'text'}" value="${esc((p || {})[k] || '')}"></div>`).join('')}</div>`

export async function savePrivate(sb, id, form) {
  const v = Object.fromEntries(new FormData(form)); const row = { contact_id: id, updated_at: new Date().toISOString() }
  PF.forEach(([k]) => { row[k] = (v['p_' + k] || '').trim() || null })
  return sb.from('contact_private').upsert(row)
}

const when = x => x ? new Date(x).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric' }) : ''

// Everything an agent has attended or completed: office-logged classes, event RSVPs, course progress.
export async function history(sb, id, esc, admin = false) {
  const [{ data: att }, { data: rs }, { data: pr }, { data: cs }, { data: sec }, { data: st }, { data: ca }] = await Promise.all([
    sb.from('attendance').select('id,kind,title,occurred_on,hours,notes').eq('contact_id', id).order('occurred_on', { ascending: false }),
    sb.from('event_rsvps').select('id,status,checked_in_at,events(title,starts_at)').eq('contact_id', id),
    sb.from('course_progress').select('step_id,completed_at').eq('contact_id', id),
    sb.from('courses').select('id,title'), sb.from('course_sections').select('id,course_id'), sb.from('course_steps').select('id,section_id'),
    admin ? sb.from('calendar_attendance').select('id,title,starts_at,status,confirmed').eq('contact_id', id).lt('starts_at', new Date().toISOString()).order('starts_at', { ascending: false }) : Promise.resolve({ data: [] })])
  const secCourse = Object.fromEntries((sec || []).map(s => [s.id, s.course_id])), stepCourse = Object.fromEntries((st || []).map(s => [s.id, secCourse[s.section_id]]))
  const total = {}, done = {}; (st || []).forEach(s => { const c = stepCourse[s.id]; total[c] = (total[c] || 0) + 1 })
  ;(pr || []).forEach(p => { const c = stepCourse[p.step_id]; if (c) done[c] = (done[c] || 0) + 1 })
  const courses = (cs || []).filter(c => done[c.id]).map(c => `<div class="tl"><time>Course</time><div><b>${esc(c.title)}</b><br><span class="muted small">${done[c.id]} of ${total[c.id]} steps done${done[c.id] >= total[c.id] ? ' · complete' : ''}</span></div></div>`)
  const events = (rs || []).filter(r => r.events && r.status !== 'canceled').sort((a, b) => new Date(b.events.starts_at) - new Date(a.events.starts_at)).map(r => `<div class="tl"><time>${when(r.events.starts_at)}</time><div><b>${esc(r.events.title)}</b><br><span class="muted small">Event · ${r.checked_in_at ? 'attended' : esc(r.status)}</span></div></div>`)
  const cal = (ca || []).map(r => `<div class="tl"><time>${when(r.starts_at)}</time><div><b>${esc(r.title)}</b><br><span class="muted small">Calendar session · ${r.confirmed ? '<b style="color:#1a7f37">✓ attendance confirmed</b>' : 'not confirmed yet (agent said ' + (r.status === 'attended' ? 'they attended' : 'they were going') + ')'}</span></div></div>`)
  const logged = (att || []).map(a => `<div class="tl"><time>${when(a.occurred_on)}</time><div><b>${esc(a.title)}</b> <span class="tag">${esc(a.kind)}</span>${a.hours ? ` <span class="muted small">${a.hours} hr</span>` : ''}${a.notes ? `<br><span class="muted small">${esc(a.notes)}</span>` : ''}<span data-attdel="${a.id}"></span></div></div>`)
  return { att: att || [], html: [...logged, ...cal, ...events, ...courses].join('') || '<p class="muted">Nothing recorded yet.</p>' }
}

// Admin: the full record for one agent
export async function renderAgentRecord(ctx, id, back) {
  const { sb, app, esc } = ctx
  const [{ data: a }, { data: p }, { data: notes }, { data: opts }] = await Promise.all([
    sb.from('contacts').select('*').eq('id', id).maybeSingle(), sb.from('contact_private').select('*').eq('contact_id', id).maybeSingle(),
    sb.from('contact_notes').select('id,body,created_at').eq('contact_id', id).order('created_at', { ascending: false }), sb.from('credential_options').select('kind,name').order('name')])
  if (!a) { app.innerHTML = back + '<p>Agent not found.</p>'; return }
  const h = await history(sb, id, esc, true)
  const divs = (await sb.from('departments').select('slug,name').eq('kind', 'division').eq('active', true).order('sort_order')).data || []
  const cer = (opts || []).filter(o => o.kind === 'certification'), des = (opts || []).filter(o => o.kind === 'designation'), mkt = (opts || []).filter(o => o.kind === 'market_area')
  const f = (k, l, t = 'text') => `<div><label>${l}</label><input name="${k}" type="${t}" value="${esc(Array.isArray(a[k]) ? a[k].join(', ') : a[k] || '')}"></div>`
  const chk = (n, list, have) => `<div class="chips">${list.map(o => `<label class="chip" style="margin:0"><input type="checkbox" name="${n}" value="${esc(o.name)}" style="width:auto;padding:0" ${(have || []).includes(o.name) ? 'checked' : ''}> ${esc(o.name)}</label>`).join('')}</div>`
  app.innerHTML = back + `<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div id="pv" style="width:96px;height:96px;border-radius:50%;overflow:hidden;background:#e9e5de;display:grid;place-items:center;font-weight:800;font-size:28px;color:#a39f95">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" style="width:100%;height:100%;object-fit:cover">` : esc((a.first_name || '?')[0] + (a.last_name || '')[0])}</div><div><label style="margin-top:0">Profile photo</label><input type="file" id="pfile" accept="image/*">${a.photo_url ? '<button type="button" class="ghost" id="pdl" style="margin-top:6px">Download photo</button>' : ''}<p class="muted small" id="pmsg" style="margin:4px 0 0"></p></div></div><h1>${esc(a.first_name)} ${esc(a.last_name)}</h1><p class="muted">${esc(a.label.replace('_', ' '))}${a.claimed_at ? '' : ' · has not signed in yet'}</p>
    <form class="card" id="rf" style="max-width:860px"><h3 style="margin-top:0">Profile</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 12px">${f('first_name', 'First name')}${f('last_name', 'Last name')}${f('email', 'Email', 'email')}${f('phone', 'Phone')}${f('license_number', 'License number')}${f('disc_d', 'DISC: D (0-100)', 'number')}${f('disc_i', 'DISC: I (0-100)', 'number')}${f('disc_s', 'DISC: S (0-100)', 'number')}${f('disc_c', 'DISC: C (0-100)', 'number')}${f('job_title', 'Title')}${f('city', 'City')}${f('zip', 'Zip')}${f('website', 'Website')}${f('languages', 'Languages (commas)')}${f('specialties', 'Specialties (commas)')}${f('linkedin', 'LinkedIn')}${f('facebook', 'Facebook')}${f('instagram', 'Instagram')}${f('tiktok', 'TikTok')}${f('youtube', 'YouTube')}</div>
      <label>About</label><textarea name="bio" rows="4">${esc(a.bio || '')}</textarea>
      <label>Certifications</label>${chk('cer', cer, a.certifications)}<label>Divisions (adds them to that division's page automatically)</label><div class="chips">${divs.map(x => `<label class="chip" style="margin:0"><input type="checkbox" name="div" value="${esc(x.slug)}" style="width:auto;padding:0" ${(a.divisions || []).includes(x.slug) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div><label>Designations</label>${chk('des', des, a.designations)}<label>Market areas served <span class="muted small">(start typing and pick from the list, or press Enter to add one)</span></label>${tagInput('ma_other', a.market_areas || [], esc)}
      <label><input type="checkbox" name="show" style="width:auto" ${a.show_in_directory === false ? '' : 'checked'}> Shows in the Agent Directory</label>
      <div class="card" style="background:#faf8f4;margin:12px 0"><h4 style="margin:0 0 6px">Agent Leadership Council</h4>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 12px"><div><label>On the ALC?</label><select name="alc_group" id="alcg"><option value="">No</option><option ${a.alc_group === 'ALC' ? 'selected' : ''}>ALC</option><option ${a.alc_group === 'ALC Academy' ? 'selected' : ''}>ALC Academy</option></select></div>
        <div id="alcw" ${a.alc_group ? '' : 'hidden'}><label>Committee</label><input name="alc_committee" list="alccl" value="${esc(a.alc_committee || '')}" placeholder="e.g. Luxury, Culture, Training"><datalist id="alccl">${['Growth', 'Productivity', 'Culture', 'Financial Planning', 'Technology', 'Training', 'Luxury', 'Commercial', 'International'].map(x => `<option>${x}</option>`).join('')}</datalist></div>
        <div id="alcw2" ${a.alc_group ? '' : 'hidden'}><label>&nbsp;</label><label class="chip" style="margin:0"><input type="checkbox" name="alc_chair" style="width:auto;padding:0" ${a.alc_chair ? 'checked' : ''}> Chairs this committee</label></div></div>
        <p class="muted small" style="margin:4px 0 0">The ALC changes each year: change or clear this here and the ALC page, their ALC badge and the division page (if they chair a division) update on their own.</p>
        <h4 style="margin:12px 0 6px">KW MAC board</h4><label class="chip" style="margin:0"><input type="checkbox" name="kwmac_board" id="kmb" style="width:auto;padding:0" ${a.kwmac_board ? 'checked' : ''}> On the KW MAC board</label>
        <div id="kmw" ${a.kwmac_board ? '' : 'hidden'}><label>What they do on the board</label><input name="kwmac_role" value="${esc(a.kwmac_role || '')}" placeholder="e.g. Treasurer: manages donations and grants"></div></div>
      <p class="muted small"><b>Leadership &amp; staff roles</b> (team, title, description) are managed in <a href="#/admin/leadership"><u>Admin → Leadership</u></a>, where one person can hold several roles.</p>
      ${privateHtml(p, esc)}<p><button>Save record</button></p><p id="msg"></p></form>
    <div class="card" style="max-width:860px"><h3 style="margin-top:0">Classes, events and courses</h3>${h.html}
      <form id="af" style="margin-top:12px"><h4 style="margin:0">Log a class or meeting</h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0 12px"><div><label>What</label><input name="title" required></div><div><label>Type</label><select name="kind"><option value="class">Class</option><option value="event">Event</option><option value="course">Course</option><option value="meeting">Meeting</option><option value="other">Other</option></select></div><div><label>Date</label><input type="date" name="d" required></div><div><label>Hours</label><input name="hours" type="number" step="0.25" min="0"></div></div><label>Notes</label><input name="notes"><p><button>Add to record</button> <span id="amsg"></span></p></form>
      ${h.att.length ? `<p class="muted small">Remove a logged entry:</p>${h.att.map(x => `<button class="ghost" data-ad="${x.id}">✕ ${esc(x.title)}</button>`).join(' ')}` : ''}</div>
    <div class="card" style="max-width:860px"><h3 style="margin-top:0">Office notes <span class="muted small">(admins only)</span></h3><form id="nf"><textarea name="body" rows="2" required></textarea><p><button>Add note</button></p></form>${(notes || []).map(n => `<div class="tl"><time>${when(n.created_at)}</time><div>${esc(n.body)} <button class="ghost" data-nd="${n.id}">✕</button></div></div>`).join('')}</div>`
  const msg = (t, bad) => { const m = document.getElementById('msg'); m.textContent = t; m.className = bad ? 'err' : 'ok' }
  const again = () => renderAgentRecord(ctx, id, back)
  document.getElementById('pdl')?.addEventListener('click', async () => {
    const pm = document.getElementById('pmsg')
    try {
      const r = await fetch(a.photo_url); if (!r.ok) throw new Error('x')
      const bl = await r.blob(), ext = /png/.test(bl.type) ? 'png' : /webp/.test(bl.type) ? 'webp' : 'jpg'
      const l = document.createElement('a'); l.href = URL.createObjectURL(bl); l.download = `${a.first_name || ''} ${a.last_name || ''}`.replace(/[^\w -]+/g, '').trim() + '.' + ext
      document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 2000)
    } catch { pm.innerHTML = 'Could not download. <a href="' + esc(a.photo_url) + '" target="_blank" rel="noopener"><u>Open the photo</u></a> and save it.' }
  })
  document.getElementById('pfile').onchange = async e => { const file = e.target.files[0]; if (!file) return; const pm = document.getElementById('pmsg'); try { pm.textContent = 'Uploading…'; const blob = await resize(file); const path = `${id}/${Date.now()}.jpg`; const up = await sb.storage.from('agent-photos').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error; const url = sb.storage.from('agent-photos').getPublicUrl(path).data.publicUrl; const r = await sb.from('contacts').update({ photo_url: url }).eq('id', id); if (r.error) throw r.error; document.getElementById('pv').innerHTML = `<img src="${esc(url)}" alt="" style="width:100%;height:100%;object-fit:cover">`; pm.textContent = 'Photo saved.' } catch (err) { pm.textContent = err.message } }
  { const tg = wireTags(document.getElementById('rf'), 'ma_other', []); areaSuggestions(sb).then(s => tg?.addSuggestions(s)) }
  { const g = document.getElementById('alcg'), kb = document.getElementById('kmb')
    g.onchange = () => { document.getElementById('alcw').hidden = document.getElementById('alcw2').hidden = !g.value }
    kb.onchange = () => { document.getElementById('kmw').hidden = !kb.checked } }
  document.getElementById('rf').onsubmit = async ev => {
    ev.preventDefault(); const fd = new FormData(ev.target), v = Object.fromEntries(fd), csv = s => (s || '').split(',').map(x => x.trim()).filter(Boolean), n = s => (s || '').trim() || null
    const sc = k => { const x = parseInt(v['disc_' + k], 10); return Number.isFinite(x) ? Math.max(0, Math.min(100, x)) : null }
    const discRow = () => { const ds = { d: sc('d'), i: sc('i'), s: sc('s'), c: sc('c') }; const mx = Math.max(...Object.values(ds).map(x => x ?? -1)); return { disc_d: ds.d, disc_i: ds.i, disc_s: ds.s, disc_c: ds.c, disc_profile: mx < 0 ? null : ['d', 'i', 's', 'c'].filter(k => ds[k] != null && ds[k] >= mx - 5).join('').toUpperCase() } }
    const row = { first_name: n(v.first_name), last_name: n(v.last_name), email: (v.email || '').toLowerCase().trim(), phone: n(v.phone), license_number: n(v.license_number), ...discRow(), market_areas: [...new Map([...csv(v.ma_other)].map(x => [x.toLowerCase(), x])).values()], job_title: n(v.job_title), city: n(v.city), zip: n(v.zip), website: n(v.website), languages: csv(v.languages), specialties: csv(v.specialties), bio: n(v.bio), linkedin: n(v.linkedin), facebook: n(v.facebook), instagram: n(v.instagram), tiktok: n(v.tiktok), youtube: n(v.youtube), certifications: [...new Set([...fd.getAll('cer').filter(x => x !== 'ALC' && x !== 'ALC Academy'), ...(v.alc_group ? [v.alc_group] : [])])], alc_group: n(v.alc_group), alc_committee: v.alc_group ? n(v.alc_committee) : null, alc_chair: !!(v.alc_group && v.alc_chair), kwmac_board: !!v.kwmac_board, kwmac_role: v.kwmac_board ? n(v.kwmac_role) : null, designations: fd.getAll('des'), show_in_directory: !!v.show, divisions: fd.getAll('div') }
    const r1 = await sb.from('contacts').update(row).eq('id', id); if (r1.error) return msg(r1.error.message, 1)
    const r2 = await savePrivate(sb, id, ev.target); r2.error ? msg(r2.error.message, 1) : msg('Saved.')
  }
  document.getElementById('af').onsubmit = async ev => { ev.preventDefault(); const v = Object.fromEntries(new FormData(ev.target)); const { error } = await sb.from('attendance').insert({ contact_id: id, kind: v.kind, title: v.title, occurred_on: v.d, hours: v.hours || null, notes: v.notes || null, created_by: ctx.me?.id }); error ? (document.getElementById('amsg').textContent = error.message) : again() }
  document.querySelectorAll('[data-ad]').forEach(b => b.onclick = async () => { await sb.from('attendance').delete().eq('id', b.dataset.ad); again() })
  document.getElementById('nf').onsubmit = async ev => { ev.preventDefault(); await sb.from('contact_notes').insert({ contact_id: id, body: new FormData(ev.target).get('body'), created_by: ctx.me?.id }); again() }
  document.querySelectorAll('[data-nd]').forEach(b => b.onclick = async () => { await sb.from('contact_notes').delete().eq('id', b.dataset.nd); again() })
}

export function resize(file, max = 640) {
  return new Promise((ok, no) => {
    const img = new Image(); const url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s)
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); cv.toBlob(b => b ? ok(b) : no(new Error('Could not read that image.')), 'image/jpeg', 0.86)
    }
    img.onerror = () => no(new Error('That file is not a picture.')); img.src = url
  })
}
