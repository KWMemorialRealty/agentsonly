// Admin console: everything an office admin needs, no code. Access is enforced by the database
// (row-level security), so these screens simply fail for anyone who is not an admin.
const bk = { view: 'cal', y: null, m: null, day: null }
const sel = new Set(); let agPage = 80
export async function renderAdmin(ctx, tab = 'events') {
  let recId = null; if (tab.startsWith('agent/')) { recId = tab.slice(6); tab = 'agent' }
  const { sb, app, esc, me, fFull } = ctx
  if (addObs) addObs.disconnect()
  addObs = new MutationObserver(() => { addObs.disconnect(); if (!location.hash.startsWith('#/admin')) return; try { foldAdds(app) } finally { addObs.observe(app, { childList: true }) } }); addObs.observe(app, { childList: true })
  const [{ data: isAdm }, { data: isSuper }, { data: isFull }] = await Promise.all([sb.rpc('is_admin'), sb.rpc('is_super_user'), sb.rpc('is_full_admin')])
  if (!me || !isAdm) { app.innerHTML = '<h1>Admin</h1><div class="card">This area is for office admins.</div>'; return }
  // key, label, group, description (also used for search and the hover text)
  const META = [
    ['agents', 'Directory', 'People', 'Every agent and staff profile. Open one to see the private office record, attendance, notes and history.'],
    ['showing', 'Showing', 'People', 'Showing Agent program: approve applications and add or remove showing agents.'],
    ['leadership', 'Leadership', 'People', 'Who appears on the Leadership and Support Team page: team, title, one-line description and order.'],
    ...((isSuper || isFull) ? [['dupes', 'Duplicates', 'People', 'Find people who appear twice and merge them into one profile.']] : []),
    ['creds', 'Credentials', 'People', 'Licenses, certifications and designations you track for agents.'],
    ...(isSuper ? [['roles', 'Admins', 'People', 'Choose who is a super user, full admin or content admin.'], ['activity', 'Admin activity', 'People', 'History of what every admin changed: who, what, when. Super users only.']] : []),
    ['events', 'Events', 'Events and rooms', 'Create events with RSVPs, capacity and price. Check people in on the day.'],
    ['message', 'Email all agents', 'Communicate', 'Send an email from you to every active agent who has leadership messages turned on. Replies come to you.'],
    ['pushevent', 'Put an event on a page', 'Events and rooms', 'If a department or division page does not pick up an event by itself, choose the event and the pages it should appear on.'],
    ['attendance', 'Attendance', 'Events and rooms', 'Confirm who really attended Google Calendar sessions. Saved on each private agent record.'],
    ['bookings', 'Bookings', 'Events and rooms', 'Conference room bookings: see, move or cancel any booking.'],
    ['rooms', 'Rooms', 'Events and rooms', 'Rooms agents can book: names, photos, booking length and hours.'],
    ['announcements', 'Announcements', 'Communicate', 'Banner announcements and messages that show on the home page and in email.'],
    ['push', 'Notifications', 'Communicate', 'Send a push notification to agents who turned them on.'],
    ['pages', 'Pages', 'Site content', 'Edit text pages such as Leadership, Safety, Road Map and the Showing Agent rules.'],
    ['documents', 'Documents', 'Site content', 'Upload files and folders. Choose who sees each file and whether it can be downloaded.'],
    ['depts', 'Departments', 'Site content', 'Each department page: team, quick links, videos, wall links and events shown.'],
    ['courses', 'Courses', 'Site content', 'Build courses with sections and steps. Mark one required.'],
    ['videos', 'Videos', 'Site content', 'Training videos: add from YouTube, set category and publish.'],
    ['links', 'Links', 'Site content', 'Wall of Value links and categories (the Resource Page).'],
    ['partners', 'Partners', 'Site content', 'Preferred partners: logos, contacts and websites.'],
    ['search', 'Search words', 'Site content', 'Teach search nicknames (comm finds Commission) and see searches that found nothing.']]
  const tabs = META.map(([k, l]) => [k, l])
  const GROUPS = [...new Set(META.map(m => m[2]))]
  const cur = META.find(m => m[0] === tab)
  const sibs = cur ? META.filter(m => m[2] === cur[2]) : []
  const head = `<h1 style="margin-bottom:6px">Admin</h1><div class="chips adm-sib noprint" style="margin:0 0 10px"><a class="chip ${tab === 'home' ? 'on' : ''}" href="#/admin/home">All sections</a>${sibs.map(m => `<a class="chip ${m[0] === tab ? 'on' : ''}" href="#/admin/${m[0]}" title="${m[3]}">${m[1]}</a>`).join('')}</div><div class="adm-bar noprint">${cur ? `<span class="muted small adm-cur"><b>${cur[1]}</b> · ${cur[3]}</span>` : ''}<span class="adm-find"><input id="admq" type="search" placeholder="Search admin: events, attendance, documents…" autocomplete="off" aria-label="Search admin sections"><div id="admr" class="adm-res" hidden></div></span></div>`
  const wireSearch = () => {
    if (app.__admq) return; app.__admq = true
    const res = () => document.getElementById('admr'), inp = () => document.getElementById('admq')
    app.addEventListener('input', e => {
      if (e.target.id !== 'admq') return
      const s = e.target.value.trim().toLowerCase(), r = res(); if (!s) { r.hidden = true; return }
      const hit = META.filter(m => `${m[1]} ${m[2]} ${m[3]}`.toLowerCase().split(/\W+/).some(w => w.startsWith(s)) || `${m[1]} ${m[3]}`.toLowerCase().includes(s))
      r.hidden = false; r.innerHTML = hit.map(m => `<a href="#/admin/${m[0]}"><b>${m[1]}</b> <span class="muted small">${m[2]}</span><br><span class="small">${m[3]}</span></a>`).join('') || '<span class="muted small" style="padding:10px;display:block">No admin section matches.</span>'
    })
    app.addEventListener('keydown', e => {
      if (e.target.id !== 'admq') return
      if (e.key === 'Enter') { const a2 = res().querySelector('a'); if (a2) location.hash = a2.getAttribute('href') }
      if (e.key === 'Escape') { e.target.value = ''; res().hidden = true }
    })
    document.addEventListener('click', e => { const r = res(); if (r && !e.target.closest('.adm-find')) r.hidden = true })
  }
  if (tab === 'home') {
    app.innerHTML = head + `<p class="muted">Pick a section, or search above.</p>` + GROUPS.map(g => `<h2 class="sh" style="margin-top:22px">${g}</h2><div class="grid">${META.filter(m => m[2] === g).map(m => `<a class="card" href="#/admin/${m[0]}" title="${m[3]}"><b>${m[1]}</b><br><span class="muted small">${m[3]}</span></a>`).join('')}</div>`).join('')
    wireSearch(); return
  }
  wireSearch()
  if (tab === 'documents') { const m = await import('./documents.js'); return m.renderDocuments({ ...ctx, need: ctx.need || (() => true) }, head + '<p class="muted">Upload, edit and remove the files agents see under Office, Documents. <a href="#/documents"><u>View as agents see it</u></a></p>') }
  if (tab === 'agent') { const m = await import('./crm.js'); return m.renderAgentRecord(ctx, recId, `<p><a href="#/admin/agents">← All agents</a></p>`) }
  const msg = (t, bad) => { const m = document.getElementById('msg'); if (m) { m.textContent = t; m.className = bad ? 'err' : 'ok' } }
  const slugify = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
  const fv = f => Object.fromEntries(new FormData(f))
  const local = d => { const x = new Date(d); return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) }
  const chicago = v => { // datetime-local value interpreted as America/Chicago
    const guess = new Date(v + 'Z'); const off = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', timeZoneName: 'shortOffset' }).formatToParts(guess).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || 0)
    return new Date(guess.getTime() - off * 36e5).toISOString()
  }
  const chicagoLocal = d => new Date(d).toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).slice(0, 16).replace(' ', 'T')

  if (tab === 'search') {
    const [{ data: nk }, { data: ms }] = await Promise.all([sb.from('search_nicknames').select('id,word,target').order('word').limit(500), sb.from('search_misses').select('term,n,last_at').order('n', { ascending: false }).limit(40)])
    app.innerHTML = head + `<form class="card" id="nf"><h3 style="margin-top:0">Add a search word</h3><p class="muted small">When an agent types the word, search also looks for the target and puts it first. Example: <b>comm</b> finds <b>commission</b>.</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><div><label>Word agents type</label><input name="word" required maxlength="40"></div><div><label>Finds</label><input name="target" required maxlength="80" placeholder="a page, form or link name"></div><button>Add</button></div><p id="msg"></p></form>
      <div class="card"><h3 style="margin-top:0">Nicknames</h3>
      <div id="nl">${(nk || []).map(n => `<div class="row" style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid #eee"><b>${esc(n.word)}</b> → ${esc(n.target)}<button type="button" class="ghost" style="margin-left:auto" data-nd="${n.id}">Remove</button></div>`).join('') || '<p class="muted small">None yet.</p>'}</div></div>
      <div class="card"><h3 style="margin-top:0">Searches that found nothing</h3>${(ms || []).length ? (ms || []).map(m => `<div class="row" style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid #eee"><b>${esc(m.term)}</b><span class="muted small">${m.n} time${m.n > 1 ? 's' : ''}</span><button type="button" class="ghost" style="margin-left:auto" data-mn="${esc(m.term)}">Make nickname</button><button type="button" class="ghost" data-mx="${esc(m.term)}">Dismiss</button></div>`).join('') : '<p class="muted small">Nothing yet. Words people search for without a result will show here.</p>'}</div>`
    document.getElementById('nf').onsubmit = async e => { e.preventDefault(); const f = fv(e.target); const { error } = await sb.from('search_nicknames').insert({ word: f.word.trim().toLowerCase(), target: f.target.trim() }); if (error) return msg(error.message, 1); renderAdmin(ctx, 'search') }
    document.querySelectorAll('[data-nd]').forEach(b => b.onclick = async () => { await sb.from('search_nicknames').delete().eq('id', b.dataset.nd); renderAdmin(ctx, 'search') })
    document.querySelectorAll('[data-mx]').forEach(b => b.onclick = async () => { await sb.from('search_misses').delete().eq('term', b.dataset.mx); renderAdmin(ctx, 'search') })
    document.querySelectorAll('[data-mn]').forEach(b => b.onclick = () => { const f = document.getElementById('nf'); f.word.value = b.dataset.mn; f.target.focus(); f.scrollIntoView({ block: 'center' }) })
    return
  }
  if (tab === 'events') {
    const { data } = await sb.from('events').select('*').order('starts_at', { ascending: false }).limit(50)
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0" id="ft">New event</h3><input type="hidden" name="id">
      <label>Title</label><input name="title" required><label>Starts</label><input type="datetime-local" name="s" required><label>Ends</label><input type="datetime-local" name="e" required>
      <label>Location</label><input name="location"><label>Description</label><textarea name="description" rows="5"></textarea><label>Event image</label><input type="file" id="evimg" accept="image/jpeg,image/png,image/webp"><input name="image_url" placeholder="…or paste an image link" style="margin-top:6px"><p class="muted small" id="imgmsg">Upload a flyer or photo (JPEG, PNG or WebP, up to 5 MB).</p>
      <label>Capacity (blank = unlimited)</label><input type="number" name="capacity" min="1"><label>Price in dollars (blank = free)</label><input name="price" inputmode="decimal">
      <label><input type="checkbox" name="waitlist" style="width:auto" checked> Use a waitlist when full</label><label><input type="checkbox" name="rsvp_open" style="width:auto" checked> RSVP is open</label>
      <label><input type="checkbox" name="published" style="width:auto" checked> Published (visible on the site)</label><p><button>Save event</button> <button type="button" class="ghost" id="reset">Clear</button></p><p id="msg"></p></form>
      <h2>Events</h2>${(data || []).map(e => `<div class="tl"><time>${fFull(e.starts_at)}</time><div><b>${esc(e.title)}</b> <span class="tag">${esc(e.status)}</span><br><button class="ghost" data-edit="${e.id}">Edit</button> <button class="ghost" data-rsvps="${e.id}">Check-in</button></div></div>`).join('')}<div id="rs"></div>`
    const form = document.getElementById('f')
    const fill = e => { form.id.value = e?.id || ''; form.title.value = e?.title || ''; form.s.value = e ? chicagoLocal(e.starts_at) : ''; form.e.value = e ? chicagoLocal(e.ends_at) : ''; form.location.value = e?.location || ''; form.description.value = e?.description || ''; form.image_url.value = e?.image_url || ''; form.capacity.value = e?.capacity || ''; form.price.value = e?.price_cents ? (e.price_cents / 100).toFixed(2) : ''; form.waitlist.checked = e ? e.waitlist : true; form.rsvp_open.checked = e ? e.rsvp_open : true; form.published.checked = e ? e.status === 'published' : true; document.getElementById('ft').textContent = e ? 'Edit event' : 'New event'; window.scrollTo(0, 0) }
    document.getElementById('evimg').onchange = async e => { const file = e.target.files[0]; if (!file) return; const im = document.getElementById('imgmsg'); im.textContent = 'Uploading…'
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, ''); const path = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
      const { error } = await sb.storage.from('event-images').upload(path, file, { contentType: file.type }); if (error) { im.textContent = error.message; return }
      form.image_url.value = sb.storage.from('event-images').getPublicUrl(path).data.publicUrl; im.textContent = 'Uploaded. Save the event to keep it.' }
    document.getElementById('reset').onclick = () => fill(null)
    document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => fill(data.find(x => x.id === b.dataset.edit)))
    document.querySelectorAll('[data-rsvps]').forEach(b => b.onclick = async () => {
      const eid = b.dataset.rsvps, ev = data.find(x => x.id === eid)
      const [{ data: r0 }, { data: ppl }] = await Promise.all([
        sb.from('event_rsvps').select('id,contact_id,first_name,last_name,email,status,guests,checked_in_at').eq('event_id', eid).neq('status', 'canceled').order('last_name'),
        sb.from('contacts').select('id,first_name,last_name,email').eq('label', 'active_agent').order('last_name').limit(2000)])
      let rows = r0 || [], q = ''
      const paint = () => {
        const going = rows.filter(x => x.status === 'going'), inn = rows.filter(x => x.checked_in_at)
        const vis = rows.filter(x => !q || `${x.first_name} ${x.last_name} ${x.email}`.toLowerCase().includes(q))
        document.getElementById('rs').innerHTML = `<div class="card"><h3 style="margin-top:0">Check-in: ${esc(ev?.title || '')}</h3>
          <p><b>${inn.length}</b> checked in · ${going.length} going${rows.length - going.length ? ` · ${rows.length - going.length} waitlist` : ''}</p>
          <div class="bar"><input id="rsq" placeholder="Search name or email" value="${esc(q)}"><button class="ghost" id="rsall">Check in everyone going</button></div>
          <datalist id="rspl">${(ppl || []).map(p => `<option value="${esc(p.first_name)} ${esc(p.last_name)} · ${esc(p.email || '')}">`).join('')}</datalist>
          <div class="bar"><input id="rsn" list="rspl" placeholder="Walk-up: type an agent's name"><button id="rsadd">Add and check in</button></div>
          ${vis.map(x => `<label class="tl" style="align-items:center;cursor:pointer"><input type="checkbox" data-ci="${x.id}" ${x.checked_in_at ? 'checked' : ''} style="width:22px;height:22px;flex:none"><div style="flex:1"><b>${esc(x.first_name || '')} ${esc(x.last_name || '')}</b>${x.guests > 1 ? ` <span class="tag">+${x.guests - 1} guest${x.guests > 2 ? 's' : ''}</span>` : ''}${x.status === 'waitlist' ? ' <span class="tag">Waitlist</span>' : ''}<br><span class="muted small">${esc(x.email)}</span></div></label>`).join('') || '<p class="muted">Nobody to show.</p>'}</div>`
        document.getElementById('rsq').oninput = e => { q = e.target.value.toLowerCase(); paint(); const el = document.getElementById('rsq'); el.focus(); el.setSelectionRange(el.value.length, el.value.length) }
        document.querySelectorAll('[data-ci]').forEach(c => c.onchange = async () => {
          const at = c.checked ? new Date().toISOString() : null
          const { error } = await sb.from('event_rsvps').update({ checked_in_at: at }).eq('id', c.dataset.ci); if (error) { msg(error.message, 1); c.checked = !c.checked; return }
          rows.find(x => x.id === c.dataset.ci).checked_in_at = at; paint() })
        document.getElementById('rsall').onclick = async () => {
          const ids = going.filter(x => !x.checked_in_at).map(x => x.id); if (!ids.length) return
          const at = new Date().toISOString(); const { error } = await sb.from('event_rsvps').update({ checked_in_at: at }).in('id', ids); if (error) return msg(error.message, 1)
          rows.forEach(x => { if (ids.includes(x.id)) x.checked_in_at = at }); paint() }
        document.getElementById('rsadd').onclick = async () => {
          const v = document.getElementById('rsn').value.trim().toLowerCase(), p = (ppl || []).find(x => `${x.first_name} ${x.last_name} · ${x.email || ''}`.toLowerCase() === v || `${x.first_name} ${x.last_name}`.toLowerCase() === v)
          if (!p) return msg('Pick an active agent from the list.', 1)
          const at = new Date().toISOString(), email = (p.email || '').toLowerCase(); if (!email) return msg('That agent has no email on file.', 1)
          const { data: row, error } = await sb.from('event_rsvps').upsert({ event_id: eid, contact_id: p.id, email, first_name: p.first_name, last_name: p.last_name, status: 'going', guests: 1, checked_in_at: at }, { onConflict: 'event_id,email' }).select('id,contact_id,first_name,last_name,email,status,guests,checked_in_at').single()
          if (error) return msg(error.message, 1)
          rows = rows.filter(x => x.id !== row.id).concat(row).sort((a, c) => (a.last_name || '').localeCompare(c.last_name || '')); paint() }
      }
      paint(); document.getElementById('rs').scrollIntoView({ behavior: 'smooth' })
    })
    form.onsubmit = async ev => {
      ev.preventDefault(); const f = fv(form)
      const row = { title: f.title, starts_at: chicago(f.s), ends_at: chicago(f.e), location: f.location || null, description: f.description || null, image_url: f.image_url || null, capacity: f.capacity ? +f.capacity : null, price_cents: f.price ? Math.round(parseFloat(f.price) * 100) : 0, waitlist: !!f.waitlist, rsvp_open: !!f.rsvp_open, status: f.published ? 'published' : 'draft' }
      const q = f.id ? sb.from('events').update(row).eq('id', f.id) : sb.from('events').insert({ ...row, slug: slugify(f.title) + '-' + Math.random().toString(36).slice(2, 6), created_by: me.id })
      const { error } = await q; error ? msg(error.message, 1) : renderAdmin(ctx, 'events')
    }
  }

  if (tab === 'videos') {
    let { data } = await sb.from('training_videos').select('id,title,description,category,active,published_at,materials').order('published_at', { ascending: false }).limit(40)
    const cats = ['Business', 'Compliance', 'Marketing', 'Technology']
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Add a training video</h3><label>YouTube link</label><input name="u" required placeholder="https://youtu.be/…"><p class="muted small" id="auto">Paste a link and the title and thumbnail fill in automatically.</p>
      <label>Title</label><input name="t" required><label>Description (shows under the video)</label><textarea name="desc" rows="4"></textarea><label>Topic</label><select name="c">${cats.map(c => `<option>${c}</option>`).join('')}</select><label>Trainer (optional)</label><input name="trainer"><p><button>Add video</button></p><p id="msg"></p></form>
      <h2>Videos</h2><input id="vq" type="search" placeholder="Search all videos by title…" aria-label="Search videos" style="margin-bottom:8px"><p class="muted small" id="vn"></p><div id="vl"></div>`
    const form = document.getElementById('f'); const ytId = u => (/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/.exec(u) || [])[1]
    form.u.addEventListener('change', async () => {
      const id = ytId(form.u.value); if (!id) return
      try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id)); const j = await r.json(); form.t.value = j.title || ''; if (j.author_name) form.trainer.placeholder = j.author_name; document.getElementById('auto').textContent = 'Filled in from YouTube.' } catch { document.getElementById('auto').textContent = 'Could not read YouTube. Type the title.' }
    })
    form.onsubmit = async ev => {
      ev.preventDefault(); const f = fv(form); const id = ytId(f.u); if (!id) return msg('That does not look like a YouTube link.', 1)
      const tags = [f.c, ...(f.trainer ? ['trainer:' + f.trainer] : [])]
      const { error } = await sb.from('training_videos').insert({ title: f.t, description: f.desc || null, youtube_url: f.u, youtube_id: id, thumbnail_url: `https://img.youtube.com/vi/${id}/hqdefault.jpg`, category: f.c, tags, published_at: new Date().toISOString(), active: true })
      error ? msg(error.message, 1) : renderAdmin(ctx, 'videos')
    }
    const vrow = v => `<div class="tl"><time>${esc(v.category || '')}</time><div><b>${esc(v.title)}</b> ${v.active ? '' : '<span class="tag">hidden</span>'}<br><button class="ghost" data-tog="${v.id}" data-on="${v.active}">${v.active ? 'Hide' : 'Show'}</button> <button class="ghost" data-vd="${v.id}">Edit description</button> <button class="ghost" data-vm="${v.id}">Class materials${(v.materials || []).length ? ' (' + v.materials.length + ')' : ''}</button> <button class="ghost" data-del="${v.id}">Delete</button></div></div>`
    let vterm = ''
    const drawList = () => { document.getElementById('vl').innerHTML = (data || []).map(vrow).join('') || '<p class="muted">No videos match.</p>'; document.getElementById('vn').textContent = vterm ? `${(data || []).length} match${(data || []).length === 1 ? '' : 'es'} across all videos` : 'Showing the 40 newest. Type above to search every video.'; wire() }
    const wire = () => {
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this video permanently?')) return; const { error } = await sb.from('training_videos').delete().eq('id', b.dataset.del); error ? alert(error.message) : renderAdmin(ctx, 'videos') })
    document.querySelectorAll('[data-vd]').forEach(b => b.onclick = async () => { const v = data.find(x => x.id === b.dataset.vd); const t = prompt('Description', v.description || ''); if (t === null) return; await sb.from('training_videos').update({ description: t || null }).eq('id', v.id); renderAdmin(ctx, 'videos') })
    document.querySelectorAll('[data-vm]').forEach(b => b.onclick = async () => {
      const v = data.find(x => x.id === b.dataset.vm)
      const t = prompt('Class materials for this video. One per line: Label | https://link (Dropbox, Google Drive, or any web link). Leave empty to remove all.', (v.materials || []).map(m => `${m.label} | ${m.url}`).join('\n')); if (t === null) return
      const m = t.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf('|'); return i < 0 ? { label: 'Class materials', url: l } : { label: l.slice(0, i).trim() || 'Class materials', url: l.slice(i + 1).trim() } })
      if (m.some(x => !/^https?:\/\//i.test(x.url))) return alert('Each link must start with https://')
      const { error } = await sb.from('training_videos').update({ materials: m }).eq('id', v.id); error ? alert(error.message) : renderAdmin(ctx, 'videos')
    })
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('training_videos').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); renderAdmin(ctx, 'videos') })
    }
    let vt; document.getElementById('vq').oninput = e => { clearTimeout(vt); vt = setTimeout(async () => { vterm = e.target.value.trim(); let q = sb.from('training_videos').select('id,title,description,category,active,published_at,materials').order('published_at', { ascending: false }).limit(vterm ? 100 : 40); if (vterm) q = q.ilike('title', '%' + vterm.replace(/[%_,]/g, ' ') + '%'); data = (await q).data || []; drawList() }, 250) }
    drawList()
  }

  if (tab === 'partners') {
    const { data } = await sb.from('partners').select('*').order('name')
    const upLogo = async file => {
      if (!/^image\/(jpeg|png|webp|gif|svg\+xml)$/.test(file.type)) throw new Error('Use a JPEG, PNG, WebP, GIF or SVG image.')
      if (file.size > 5 * 1024 * 1024) throw new Error('That image is over 5 MB. Please use a smaller one.')
      const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
      const path = `partners/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
      const { error } = await sb.storage.from('site-images').upload(path, file, { contentType: file.type }); if (error) throw error
      return sb.storage.from('site-images').getPublicUrl(path).data.publicUrl
    }
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Add a preferred partner</h3><label>Business name</label><input name="name" required><label>Category</label><input name="category" placeholder="Lender, Title, Inspector…">
      <label>Contact name</label><input name="contact_name"><label>Email</label><input name="email" type="email"><label>Phone</label><input name="phone"><label>Website</label><input name="website" placeholder="https://…"><label>Agent offer</label><textarea name="offer" rows="3"></textarea><label>Logo</label><input type="file" id="plogo" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"><p class="muted small">Upload the logo here. It is stored on this site (JPEG, PNG, WebP, GIF or SVG, up to 5 MB).</p><p><button>Add partner</button></p><p id="msg"></p></form>
      <h2>Partners</h2>${(data || []).map(p => `<div class="tl"><time>${esc(p.category || '')}</time><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${p.logo_url ? `<img src="${esc(p.logo_url)}" alt="" style="width:64px;height:40px;object-fit:contain;background:#fff;border:1px solid #e3dfd6;border-radius:6px">` : '<span class="tag need">No logo</span>'}<span><b>${esc(p.name)}</b> ${p.active ? '' : '<span class="tag">hidden</span>'}<br><button class="ghost" data-tog="${p.id}" data-on="${p.active}">${p.active ? 'Hide' : 'Show'}</button> <button class="ghost" data-pe="${p.id}">Edit info</button> <button class="ghost" data-logo="${p.id}">${p.logo_url ? 'Change logo' : 'Upload logo'}</button> <button class="ghost" data-del="${p.id}">Delete</button></span></div></div>`).join('')}<input type="file" id="plogo2" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" hidden>
      <dialog id="ped"><form class="pm" id="pf" style="text-align:left"><h2 style="display:block;margin:0 0 6px">Edit partner</h2><label>Business name</label><input name="name" required><label>Category</label><input name="category"><label>Contact name</label><input name="contact_name"><label>Email</label><input name="email" type="email"><label>Phone</label><input name="phone"><label>Website</label><input name="website" placeholder="https://…"><label>Agent offer</label><textarea name="offer" rows="3"></textarea><p><button>Save</button> <button type="button" class="ghost" id="pc">Cancel</button></p><p class="small" id="pmsg"></p></form></dialog>`
    document.getElementById('f').onsubmit = async ev => {
      ev.preventDefault(); const f = fv(ev.target); Object.keys(f).forEach(k => { if (f[k] === '' || f[k] instanceof File) f[k] = null }); delete f.undefined
      try { const file = document.getElementById('plogo').files[0]; if (file) { msg('Uploading logo…'); f.logo_url = await upLogo(file) } } catch (e) { return msg(e.message, 1) }
      const { error } = await sb.from('partners').insert({ ...f, active: true }); error ? msg(error.message, 1) : renderAdmin(ctx, 'partners')
    }
    { const dlg = document.getElementById('ped'), pf = document.getElementById('pf'); let cur = null
      document.getElementById('pc').onclick = () => dlg.close()
      document.querySelectorAll('[data-pe]').forEach(b => b.onclick = () => { cur = data.find(x => x.id === b.dataset.pe); ['name', 'category', 'contact_name', 'email', 'phone', 'website', 'offer'].forEach(k => { pf[k].value = cur[k] || '' }); document.getElementById('pmsg').textContent = ''; dlg.showModal() })
      pf.onsubmit = async ev => { ev.preventDefault(); const f = fv(pf); const v = {}; ['name', 'category', 'contact_name', 'email', 'phone', 'website', 'offer'].forEach(k => { v[k] = (f[k] || '').trim() || null }); const { error } = await sb.from('partners').update(v).eq('id', cur.id); if (error) document.getElementById('pmsg').textContent = error.message; else { dlg.close(); renderAdmin(ctx, 'partners') } }
    }
    let target = null; const pick = document.getElementById('plogo2')
    document.querySelectorAll('[data-logo]').forEach(b => b.onclick = () => { target = b.dataset.logo; pick.value = ''; pick.click() })
    pick.onchange = async () => { const file = pick.files[0]; if (!file || !target) return; try { const url = await upLogo(file); const { error } = await sb.from('partners').update({ logo_url: url }).eq('id', target); if (error) throw error; renderAdmin(ctx, 'partners') } catch (e) { alert(e.message) } }
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this partner permanently?')) return; const { error } = await sb.from('partners').delete().eq('id', b.dataset.del); error ? alert(error.message) : renderAdmin(ctx, 'partners') })
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('partners').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); renderAdmin(ctx, 'partners') })
  }

  if (tab === 'links') {
    const [{ data: cats }, { data: links }] = await Promise.all([sb.from('wall_of_value_categories').select('id,name,sort_order').order('sort_order'), sb.from('wall_of_value_links').select('id,title,url,description,active,category_id,sort_order').order('sort_order').limit(500)])
    const byCat = id => (links || []).filter(l => l.category_id === id)
    app.innerHTML = head + `<p class="muted">This edits the Resource Page (Wall of Value). Change any title, link or description, move links up or down, move them to another section, hide or delete them, and manage the sections themselves. <a href="#/wall"><u>View the page</u></a></p>
      <form class="card" id="f"><h3 style="margin-top:0">Add a link</h3><label>Section</label><select name="category_id">${(cats || []).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      <label>Title</label><input name="title" required><label>Link (https://… or #/page/…)</label><input name="url" required placeholder="https://…"><label>Short description</label><input name="description"><p><button>Add link</button></p><p id="msg"></p></form>
      ${(cats || []).map((c, ci) => `<div class="card"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1">${esc(c.name)}</h3><button class="ghost" data-cr="${c.id}">Rename</button><button class="ghost" data-cm="${c.id}" data-d="-1" ${ci === 0 ? 'disabled' : ''}>↑</button><button class="ghost" data-cm="${c.id}" data-d="1" ${ci === cats.length - 1 ? 'disabled' : ''}>↓</button><button class="ghost" data-cd="${c.id}" ${byCat(c.id).length ? 'disabled title="Move or delete its links first"' : ''}>Delete section</button></div>
        ${byCat(c.id).map((l, li) => `<div class="tl"><time>${li + 1}</time><div><b>${esc(l.title)}</b> ${l.active ? '' : '<span class="tag">hidden</span>'}<br><span class="muted small">${esc(l.url)}${l.description ? ' · ' + esc(l.description) : ''}</span><br><button class="ghost" data-ed="${l.id}">Edit</button> <button class="ghost" data-mv="${l.id}" data-d="-1" ${li === 0 ? 'disabled' : ''}>↑</button> <button class="ghost" data-mv="${l.id}" data-d="1" ${li === byCat(c.id).length - 1 ? 'disabled' : ''}>↓</button> <button class="ghost" data-tog="${l.id}" data-on="${l.active}">${l.active ? 'Hide' : 'Show'}</button> <button class="ghost" data-del="${l.id}">Delete</button></div></div>`).join('') || '<p class="muted small">No links in this section.</p>'}</div>`).join('')}
      <form class="card" id="nc"><h3 style="margin-top:0">Add a section</h3><label>Section name</label><input name="name" required><p><button>Add section</button></p></form>
      <dialog id="led"><form class="pm" id="lf" style="text-align:left"><h2 style="display:block;margin:0 0 6px">Edit link</h2><label>Section</label><select name="category_id">${(cats || []).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><label>Title</label><input name="title" required><label>Link</label><input name="url" required><label>Short description</label><input name="description"><p><button>Save</button> <button type="button" class="ghost" id="lc">Cancel</button></p><p id="lmsg"></p></form></dialog>`
    fold(app, 'div.card:has([data-cr])', 'links')
    await addPagePicker(sb, '#f input[name=url], #lf input[name=url]')
    const again = () => renderAdmin(ctx, 'links')
    const nextOrder = rows => rows.reduce((m, r) => Math.max(m, r.sort_order || 0), 0) + 10
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); f.description = f.description || null; const { error } = await sb.from('wall_of_value_links').insert({ ...f, active: true, sort_order: nextOrder(byCat(f.category_id)) }); error ? msg(error.message, 1) : again() }
    document.getElementById('nc').onsubmit = async ev => { ev.preventDefault(); const { error } = await sb.from('wall_of_value_categories').insert({ name: fv(ev.target).name.trim(), sort_order: nextOrder(cats || []) }); error ? alert(error.message) : again() }
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('wall_of_value_links').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); again() })
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this link from the Resource Page?')) return; const { error } = await sb.from('wall_of_value_links').delete().eq('id', b.dataset.del); error ? alert(error.message) : again() })
    const swap = async (rows, id, dir, table) => { const i = rows.findIndex(r => r.id === id), j = i + dir; if (j < 0 || j >= rows.length) return
      const ord = rows.map((r, k) => ({ id: r.id, o: (k + 1) * 10 })); const t = ord[i].o; ord[i].o = ord[j].o; ord[j].o = t
      await Promise.all(ord.map(x => sb.from(table).update({ sort_order: x.o }).eq('id', x.id))); again() }
    document.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const l = links.find(x => x.id === b.dataset.mv); swap(byCat(l.category_id), l.id, +b.dataset.d, 'wall_of_value_links') })
    document.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => swap(cats, b.dataset.cm, +b.dataset.d, 'wall_of_value_categories'))
    document.querySelectorAll('[data-cr]').forEach(b => b.onclick = async () => { const c = cats.find(x => x.id === b.dataset.cr); const n = prompt('Section name', c.name); if (n && n.trim() && n.trim() !== c.name) { const { error } = await sb.from('wall_of_value_categories').update({ name: n.trim() }).eq('id', c.id); error ? alert(error.message) : again() } })
    document.querySelectorAll('[data-cd]').forEach(b => b.onclick = async () => { if (!confirm('Delete this empty section?')) return; const { error } = await sb.from('wall_of_value_categories').delete().eq('id', b.dataset.cd); error ? alert(error.message) : again() })
    const dlg = document.getElementById('led'), lf = document.getElementById('lf'); let cur = null
    document.getElementById('lc').onclick = () => dlg.close()
    document.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { cur = links.find(x => x.id === b.dataset.ed); lf.category_id.value = cur.category_id; lf.title.value = cur.title; lf.url.value = cur.url; lf.description.value = cur.description || ''; document.getElementById('lmsg').textContent = ''; dlg.showModal() })
    lf.onsubmit = async ev => { ev.preventDefault(); const f = fv(lf); const moved = f.category_id !== cur.category_id; const { error } = await sb.from('wall_of_value_links').update({ category_id: f.category_id, title: f.title.trim(), url: f.url.trim(), description: f.description.trim() || null, ...(moved ? { sort_order: nextOrder(byCat(f.category_id)) } : {}) }).eq('id', cur.id); error ? (document.getElementById('lmsg').textContent = error.message) : (dlg.close(), again()) }
    return
  }

  if (tab === 'bookings') {
    const [{ data: rooms }, { data: bks }] = await Promise.all([sb.from('rooms').select('id,name,default_minutes').order('name'), sb.from('bookings').select('id,room_id,contact_id,title,during,status,contacts(first_name,last_name,email,phone)').order('created_at', { ascending: false }).limit(1500)])
    const rn = Object.fromEntries((rooms || []).map(r => [r.id, r.name]))
    const agents = (await sb.from('contacts').select('id,first_name,last_name').eq('label', 'active_agent').order('last_name').limit(2000)).data || []
    const parse = x => { const m = /[\[(]"?([^,"]+)"?,"?([^,")\]]+)/.exec(x); return m ? [m[1], m[2]] : [] }
    const rows = (bks || []).map(b => ({ b, r: parse(b.during) })).filter(x => x.r[0]).sort((a, c) => new Date(c.r[0]) - new Date(a.r[0]))
    const now = new Date()
    const fT = x => new Date(x).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' })
    const row = ({ b, r: [st, en] }) => `<div class="tl"><time>${fFull(st)}<br>to ${fT(en)}</time><div><b>${esc(rn[b.room_id] || 'Room')}</b> <span class="tag">${esc(b.status)}</span><br>${esc(b.contacts ? b.contacts.first_name + ' ' + b.contacts.last_name : b.title)}<span class="muted small">${b.contacts?.phone ? ' · ' + esc(b.contacts.phone) : ''}${b.contacts?.email ? ' · ' + esc(b.contacts.email) : ''}</span><br><button class="ghost" data-ed="${b.id}">Edit</button> ${b.status === 'confirmed' ? `<button class="ghost" data-cx="${b.id}">Cancel</button> ` : ''}<button class="ghost" data-del="${b.id}">Delete</button></div></div>`
    const up = rows.filter(x => x.b.status === 'confirmed' && new Date(x.r[1]) > now).reverse(), past = rows.filter(x => !up.includes(x))
    const upH = `<p class="muted">Every room booking, who made it, and when. Edit moves it to another time or room; Cancel frees the slot; Delete removes the record.</p><h2>Upcoming (${up.length})</h2>${up.map(row).join('') || '<div class="card muted">Nothing booked.</div>'}<h2>Past and canceled</h2>${past.slice(0, 80).map(row).join('')}`
    const pad = n => String(n).padStart(2, '0'), dk = x => new Date(x).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })
    if (bk.y == null) { const t = dk(now).split('-'); bk.y = +t[0]; bk.m = +t[1] - 1; bk.day = dk(now) }
    const COL = ['#c8102e', '#2f3a55', '#2f7a52', '#9a7a2e', '#6b4a9a', '#b8631c']
    const rc = Object.fromEntries((rooms || []).map((r, k) => [r.id, COL[k % COL.length]]))
    const byDay = {}; rows.forEach(x => { (byDay[dk(x.r[0])] ||= []).push(x) })
    const first = new Date(Date.UTC(bk.y, bk.m, 1)), dim = new Date(Date.UTC(bk.y, bk.m + 1, 0)).getUTCDate(), lead = first.getUTCDay()
    const cells = []; for (let i2 = 0; i2 < lead; i2++) cells.push(null); for (let dd = 1; dd <= dim; dd++) cells.push(`${bk.y}-${pad(bk.m + 1)}-${pad(dd)}`); while (cells.length % 7) cells.push(null)
    const cellH = k => { if (!k) return '<div class="bc out"></div>'; const list = (byDay[k] || []).filter(x => x.b.status === 'confirmed').sort((p, q) => new Date(p.r[0]) - new Date(q.r[0])); return `<button type="button" class="bc ${k === bk.day ? 'sel' : ''} ${k === dk(now) ? 'tod' : ''}" data-bd="${k}"><span class="bn">${+k.slice(8)}</span>${list.slice(0, 3).map(x => `<span class="bch" style="border-left-color:${rc[x.b.room_id]}">${esc(fT(x.r[0]).replace(':00', '').replace(' ', '').toLowerCase())} ${esc((rn[x.b.room_id] || '').split(' ')[0])}</span>`).join('')}${list.length > 3 ? `<span class="bmore">+${list.length - 3} more</span>` : ''}</button>` }
    const dayRows = (byDay[bk.day] || []).sort((p, q) => new Date(p.r[0]) - new Date(q.r[0]))
    const calH = `<div class="bhead"><button type="button" class="ghost" data-bm="-1">‹</button><b>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button type="button" class="ghost" data-bm="1">›</button><button type="button" class="ghost" data-bm="0">Today</button></div>
      <p class="blegend">${(rooms || []).map(r => `<span><i style="background:${rc[r.id]}"></i>${esc(r.name)}</span>`).join('')}</p>
      <div class="bgrid">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(w => `<div class="bw">${w}</div>`).join('')}${cells.map(cellH).join('')}</div>
      <h2>${new Date(bk.day + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}</h2>${dayRows.map(row).join('') || '<div class="card muted">Nothing booked this day.</div>'}`
    app.innerHTML = head + `<div class="chips" style="margin:0 0 12px"><button type="button" class="chip ${bk.view === 'cal' ? 'on' : ''}" data-bv="cal">Calendar</button><button type="button" class="chip ${bk.view === 'list' ? 'on' : ''}" data-bv="list">List</button><button type="button" id="nbk" style="margin-left:auto">Book a room for an agent</button></div>${bk.view === 'cal' ? calH : upH}
      <dialog id="edlg"><form class="pm" id="ef" style="text-align:left"><h2 style="display:block;margin:0 0 8px">Edit booking</h2><input type="hidden" name="id"><label>Room</label><select name="room">${(rooms || []).map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select><label>Date</label><input type="date" name="day" required>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><label>Start</label><div style="display:flex;gap:6px"><select name="h">${[12,1,2,3,4,5,6,7,8,9,10,11].map(h => `<option>${h}</option>`).join('')}</select><select name="mi">${['00','15','30','45'].map(m => `<option>${m}</option>`).join('')}</select><select name="ap"><option>AM</option><option>PM</option></select></div></div><div><label>Length</label><select name="len">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours']].map(([m, l]) => `<option value="${m}">${l}</option>`).join('')}</select></div></div>
      <p><button>Save</button> <button type="button" class="ghost" id="ecl">Close</button></p><p id="msg"></p></form></dialog>
      <dialog id="ndlg"><form class="pm" id="nf" style="text-align:left"><h2 style="display:block;margin:0 0 8px">Book a room for an agent</h2><label>Agent</label><input name="who" list="nwl" placeholder="Start typing a name" autocomplete="off" required><datalist id="nwl">${agents.map(p => `<option value="${esc(p.first_name + ' ' + (p.last_name || ''))}">`).join('')}</datalist><label>Room</label><select name="room">${(rooms || []).map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select><label>Date</label><input type="date" name="day" required>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><label>Start</label><div style="display:flex;gap:6px"><select name="h">${[12,1,2,3,4,5,6,7,8,9,10,11].map(h => `<option ${h === 9 ? 'selected' : ''}>${h}</option>`).join('')}</select><select name="mi">${['00','15','30','45'].map(m => `<option>${m}</option>`).join('')}</select><select name="ap"><option>AM</option><option>PM</option></select></div></div><div><label>Length</label><select name="len">${[[30, '30 min'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours']].map(([m, l]) => `<option value="${m}" ${m === 60 ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <p><button>Book it</button> <button type="button" class="ghost" id="ncl">Close</button></p><p id="nmsg"></p></form></dialog>`
    const dlg = document.getElementById('edlg'), ef = document.getElementById('ef')
    document.getElementById('ecl').onclick = () => dlg.close()
    const ndlg = document.getElementById('ndlg'), nf = document.getElementById('nf')
    document.getElementById('nbk').onclick = () => { nf.day.value = dk(new Date()); document.getElementById('nmsg').textContent = ''; ndlg.showModal() }
    document.getElementById('ncl').onclick = () => ndlg.close()
    nf.onsubmit = async ev => {
      ev.preventDefault(); const v = fv(nf), nm = document.getElementById('nmsg'), say = (t, bad) => { nm.textContent = t; nm.className = bad ? 'err' : 'ok' }
      const who = agents.find(p => `${p.first_name} ${p.last_name || ''}`.trim().toLowerCase() === v.who.trim().toLowerCase()); if (!who) { say('Pick an agent from the list.', true); return }
      const s = new Date(chicago(`${v.day}T${String((+v.h % 12) + (v.ap === 'PM' ? 12 : 0)).padStart(2, '0')}:${v.mi}`)), e = new Date(s.getTime() + v.len * 6e4)
      if (s < new Date()) { say('That time has already passed.', true); return }
      const { error } = await sb.from('bookings').insert({ room_id: v.room, contact_id: who.id, title: `${who.first_name} ${who.last_name || ''}`.trim(), during: `[${s.toISOString()},${e.toISOString()})`, status: 'confirmed' })
      if (error) say(/overlap|exclusion/i.test(error.message) ? 'That room is already booked for part of that time.' : error.message, true); else { ndlg.close(); bk.day = dk(s); bk.y = null; renderAdmin(ctx, 'bookings') }
    }
    document.querySelectorAll('[data-bv]').forEach(x => x.onclick = () => { bk.view = x.dataset.bv; renderAdmin(ctx, 'bookings') })
    document.querySelectorAll('[data-bm]').forEach(x => x.onclick = () => { const v = +x.dataset.bm; if (!v) { bk.y = null } else { const t = new Date(Date.UTC(bk.y, bk.m + v, 1)); bk.y = t.getUTCFullYear(); bk.m = t.getUTCMonth(); bk.day = `${bk.y}-${pad(bk.m + 1)}-01` } renderAdmin(ctx, 'bookings') })
    document.querySelectorAll('[data-bd]').forEach(x => x.onclick = () => { bk.day = x.dataset.bd; renderAdmin(ctx, 'bookings') })
    document.querySelectorAll('[data-ed]').forEach(x => x.onclick = () => { const { b, r: [st, en] } = rows.find(y => y.b.id === x.dataset.ed); const loc = chicagoLocal(st); ef.id.value = b.id; ef.room.value = b.room_id; ef.day.value = loc.slice(0, 10); { const H = +loc.slice(11, 13); ef.h.value = String(H % 12 || 12); ef.mi.value = loc.slice(14, 16); ef.ap.value = H >= 12 ? 'PM' : 'AM' } const mins = Math.round((new Date(en) - new Date(st)) / 6e4); ef.len.value = [15, 30, 45, 60, 90, 120, 180, 240].includes(mins) ? mins : 60; document.getElementById('msg').textContent = ''; dlg.showModal() })
    ef.onsubmit = async ev => { ev.preventDefault(); const v = fv(ef); const s = new Date(chicago(`${v.day}T${String((+v.h % 12) + (v.ap === 'PM' ? 12 : 0)).padStart(2, '0')}:${v.mi}`)), e = new Date(s.getTime() + v.len * 6e4)
      const { error } = await sb.from('bookings').update({ room_id: v.room, during: `[${s.toISOString()},${e.toISOString()})`, status: 'confirmed' }).eq('id', v.id)
      if (error) msg(/overlap|exclusion/i.test(error.message) ? 'That room is already booked for part of that time.' : error.message, true); else { dlg.close(); renderAdmin(ctx, 'bookings') } }
    document.querySelectorAll('[data-cx]').forEach(x => x.onclick = async () => { if (!confirm('Cancel this booking?')) return; await sb.from('bookings').update({ status: 'canceled' }).eq('id', x.dataset.cx); renderAdmin(ctx, 'bookings') })
    document.querySelectorAll('[data-del]').forEach(x => x.onclick = async () => { if (!confirm('Permanently delete this booking record?')) return; await sb.from('bookings').delete().eq('id', x.dataset.del); renderAdmin(ctx, 'bookings') })
    return
  }

  if (tab === 'depts') {
    const [{ data: ds }, { data: its }, { data: wc }, { STAFF_GROUPS }] = await Promise.all([sb.from('departments').select('*').order('sort_order'), sb.from('department_items').select('*').order('sort_order'), sb.from('wall_of_value_categories').select('name').order('sort_order'), import('./crm.js')])
    const { data: evt } = await sb.from('calendar_events').select('title').gte('ends_at', new Date().toISOString()).order('starts_at').limit(1500)
    const evTitles = [...new Set((evt || []).map(e => e.title.trim()).filter(t => t && !/^private event/i.test(t)))].sort((p, q) => p.localeCompare(q))
    app.innerHTML = head + `<datalist id="evt">${evTitles.map(t => `<option value="${esc(t)}">`).join('')}</datalist><p class="muted">Each department page shows its team (from the Leadership &amp; staff setting on each person), your quick links, and the sections of the Resource Page you tick. Add or remove people under Agents.</p>
      ${(ds || []).map(x => `<form class="card" data-d="${esc(x.slug)}"><h3 style="margin-top:0">${esc(x.name)} <a href="#/dept/${esc(x.slug)}" class="small"><u>View</u></a></h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 12px"><div><label>Name</label><input name="name" value="${esc(x.name)}" required></div><div><label>Team shown under "Who to contact"</label><select name="staff_group"><option value="">None</option>${STAFF_GROUPS.map(([g]) => `<option ${x.staff_group === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div><div><label>Department email</label><input name="email" value="${esc(x.email || '')}"></div><div><label>Department phone</label><input name="phone" value="${esc(x.phone || '')}"></div><div><label>Order</label><input name="sort_order" type="number" value="${x.sort_order}"></div></div>
        <label>Description</label><input name="blurb" value="${esc(x.blurb || '')}"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0 12px"><div><label>Training video topics to show</label><div class="chips">${['Business', 'Compliance', 'Marketing', 'Technology'].map(t => `<label class="chip" style="margin:0"><input type="checkbox" name="vt" value="${t}" style="width:auto;padding:0" ${(x.video_topics || []).includes(t) ? 'checked' : ''}> ${t}</label>`).join('')}</div></div><div><label>Also videos whose title has (commas)</label><input name="vk" value="${esc((x.video_keywords || []).join(', '))}"></div></div><label>Show upcoming calendar events whose title has (commas)</label><input name="ek" value="${esc((x.event_keywords || []).join(', '))}" placeholder="e.g. commission, risk management"><label>Or pick specific events to always show</label><input type="hidden" name="et" value="${esc(JSON.stringify(x.event_titles || []))}"><div class="chips etc"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><input class="etp" list="evt" placeholder="Start typing an event name…" style="flex:1;min-width:200px"><button type="button" class="ghost etadd">Add event</button></div><label>Resource Page sections to show</label><div class="chips">${(wc || []).map(c => `<label class="chip" style="margin:0"><input type="checkbox" name="wc" value="${esc(c.name)}" style="width:auto;padding:0" ${(x.wall_categories || []).includes(c.name) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}</div>
        <label><input type="checkbox" name="active" style="width:auto" ${x.active ? 'checked' : ''}> Visible to agents</label><p><button>Save ${esc(x.name)}</button> <span class="small msg"></span></p>
        <h4 style="margin:6px 0">Quick links</h4>${(its || []).filter(i => i.dept_slug === x.slug).map(i => `<div class="tl"><time>${i.sort_order}</time><div><b>${esc(i.title)}</b> <span class="muted small">${esc(i.url)}</span> <button type="button" class="ghost" data-di="${i.id}">Remove</button></div></div>`).join('') || '<p class="muted small">None yet.</p>'}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0 10px"><div><label>Title</label><input class="nt"></div><div><label>Link (https://… or #/page/…)</label><input class="nu"></div><div><label>Short note</label><input class="nd"></div></div><p><button type="button" class="ghost addi">Add link</button></p></form>`).join('')}
      <form class="card" id="nd"><h3 style="margin-top:0">Add a department</h3><label>Name</label><input name="name" required><p><button>Add department</button></p><p id="msg"></p></form>`
    fold(app, 'form.card[data-d]', 'depts')
    await addPagePicker(sb, 'form[data-d] .nu')
    document.querySelectorAll('form[data-d]').forEach(f => {
      const slug = f.dataset.d, m = t => { f.querySelector('.msg').textContent = t }
      const et = f.querySelector('[name=et]'), etc = f.querySelector('.etc'); let ets = JSON.parse(et.value || '[]')
      const drawEt = () => { et.value = JSON.stringify(ets); etc.innerHTML = ets.map((t, i) => `<span class="chip" style="margin:0">${esc(t)} <button type="button" class="ghost" data-etx="${i}" style="padding:0 6px" aria-label="Remove">✕</button></span>`).join('') || '<span class="muted small">None picked.</span>'; etc.querySelectorAll('[data-etx]').forEach(b => b.onclick = () => { ets.splice(+b.dataset.etx, 1); drawEt() }) }
      f.querySelector('.etadd').onclick = () => { const i = f.querySelector('.etp'), t = i.value.trim(); if (!t) return; if (!ets.includes(t)) ets.push(t); i.value = ''; drawEt() }
      drawEt()
      f.onsubmit = async ev => { ev.preventDefault(); const fd = new FormData(f), v = Object.fromEntries(fd), n = s => (s || '').trim() || null
        const { error } = await sb.from('departments').update({ name: v.name.trim(), staff_group: n(v.staff_group), email: n(v.email), phone: n(v.phone), blurb: n(v.blurb), sort_order: +v.sort_order || 100, wall_categories: fd.getAll('wc'), video_topics: fd.getAll('vt'), video_keywords: (v.vk || '').split(',').map(s => s.trim()).filter(Boolean), event_keywords: (v.ek || '').split(',').map(s => s.trim()).filter(Boolean), event_titles: ets, active: !!v.active }).eq('slug', slug); m(error ? error.message : 'Saved.') }
      f.querySelector('.addi').onclick = async () => { const t = f.querySelector('.nt').value.trim(), u = f.querySelector('.nu').value.trim(); if (!t || !u) return m('Add a title and a link.')
        const { error } = await sb.from('department_items').insert({ dept_slug: slug, title: t, url: u, description: f.querySelector('.nd').value.trim() || null, sort_order: 50 }); error ? m(error.message) : renderAdmin(ctx, 'depts') }
      f.querySelectorAll('[data-di]').forEach(b => b.onclick = async () => { await sb.from('department_items').delete().eq('id', b.dataset.di); renderAdmin(ctx, 'depts') })
    })
    document.getElementById('nd').onsubmit = async ev => { ev.preventDefault(); const name = new FormData(ev.target).get('name').trim(); const { error } = await sb.from('departments').insert({ slug: slugify(name), name, sort_order: 100 }); error ? msg(error.message, 1) : renderAdmin(ctx, 'depts') }
    return
  }

  if (tab === 'pages') {
    const { data } = await sb.from('site_pages').select('slug,title,body,updated_at').order('title')
    app.innerHTML = head + `<p class="muted">Edit the text pages (Leadership, Culture, Safety and so on). Content is HTML: h2/h3 headings, p paragraphs, a links, img pictures. A button is &lt;a class="btn" href="…"&gt;Label&lt;/a&gt;.</p>
      ${(data || []).map(p => `<div class="tl"><time>${esc(p.slug)}</time><div><b>${esc(p.title)}</b><br><a href="#/page/${esc(p.slug)}"><u>View</u></a> <button class="ghost" data-pe="${esc(p.slug)}">Edit</button></div></div>`).join('')}
      <dialog id="ped" style="width:min(900px,96vw)"><form class="pm" id="pf" style="text-align:left"><h2 style="display:block;margin:0 0 6px" id="pht"></h2><label>Title</label><input name="title" required><label>Content (HTML)</label><textarea name="body" rows="18" style="font-family:monospace;font-size:12px"></textarea><p><button>Save page</button> <button type="button" class="ghost" id="pc">Cancel</button></p><p id="msg"></p></form></dialog>`
    const dlg = document.getElementById('ped'), f = document.getElementById('pf'); let cur = null
    document.getElementById('pc').onclick = () => dlg.close()
    document.querySelectorAll('[data-pe]').forEach(b => b.onclick = () => { cur = data.find(x => x.slug === b.dataset.pe); document.getElementById('pht').textContent = 'Edit ' + cur.title; f.title.value = cur.title; f.body.value = cur.body; document.getElementById('msg').textContent = ''; dlg.showModal() })
    f.onsubmit = async ev => { ev.preventDefault(); const { error } = await sb.from('site_pages').update({ title: f.title.value, body: f.body.value, updated_at: new Date().toISOString() }).eq('slug', cur.slug); error ? msg(error.message, 1) : (dlg.close(), renderAdmin(ctx, 'pages')) }
    return
  }

  if (tab === 'leadership') {
    const { STAFF_GROUPS } = await import('./crm.js')
    const draw = async () => {
      const [{ data: rows }, { data: people }] = await Promise.all([sb.from('staff_roles').select('id,contact_id,staff_group,staff_title,staff_blurb,staff_ask,supports,staff_order,contacts!inner(first_name,last_name)').order('staff_order'), sb.from('contacts').select('id,first_name,last_name,label').in('label', ['active_agent', 'inactive_agent']).order('last_name').limit(3000)])
      const VA = 'Virtual Assistants'
      const byPerson = new Map(); (rows || []).forEach(r => { const k = r.contact_id; if (!byPerson.has(k)) byPerson.set(k, { n: `${r.contacts.first_name} ${r.contacts.last_name}`, rs: [] }); byPerson.get(k).rs.push(r) })
      const grpSel = (id, cls = '') => `<select ${id ? `id="${id}"` : ''} class="${cls}" aria-label="Team">${STAFF_GROUPS.map(([g]) => `<option>${esc(g)}</option>`).join('')}</select>`
      app.innerHTML = `${head}<p class="muted">This controls the <a href="#/page/leadership"><u>Leadership and Support Team page</u></a> and each department's "Who to contact". One person can have any number of roles in any teams: add a role for each, and they appear in every section. Everyone listed here also gets basic admin access; a super user can change the level under Admins.</p>
        <form class="card" id="la"><h3 style="margin-top:0">Add a role</h3><div class="bar"><input id="lp" list="lpl" placeholder="Start typing a name" aria-label="Person" required autocomplete="off"><datalist id="lpl">${(people || []).map(p => `<option value="${esc(p.first_name + ' ' + p.last_name)}">`).join('')}</datalist>${grpSel('lg')}<input id="lt" placeholder="Title (e.g. Tech Trainer)" aria-label="Title"><input id="ls" placeholder="Who or which department they support" aria-label="Supports" hidden><button>Add role</button></div><p id="lm" class="small"></p></form>
        <h2 style="margin:18px 0 6px">By person</h2><p class="muted small" style="margin-top:0">Everyone with a role, and every role they hold. Add another role to anyone right from here.</p>
        ${[...byPerson.entries()].sort((x, y) => x[1].n.localeCompare(y[1].n)).map(([id, p]) => `<div class="card" data-p="${id}" style="margin-bottom:8px"><div class="bar"><b style="min-width:150px">${esc(p.n)}</b><span class="chips" style="margin:0">${p.rs.map(r => `<span class="chip">${esc(r.staff_group)}${r.staff_title ? ' · ' + esc(r.staff_title) : ''}</span>`).join('')}</span></div><div class="bar" style="margin-top:6px">${grpSel('', 'pg')}<input class="pt" placeholder="Title for this role" aria-label="Title"><button class="ghost" data-padd>＋ Add role</button><span class="small muted" data-pm></span></div></div>`).join('')}
        <h2 style="margin:22px 0 6px">Edit roles by team</h2>
        ${STAFF_GROUPS.map(([g]) => { const r = (rows || []).filter(x => x.staff_group === g); return r.length ? `<h3 style="margin:16px 0 6px">${esc(g)}</h3>${r.map(x => `<div class="card" data-id="${x.id}" style="margin-bottom:8px"><div class="bar"><b style="min-width:150px">${esc(x.contacts.first_name)} ${esc(x.contacts.last_name)}</b><input data-f="staff_title" value="${esc(x.staff_title || '')}" placeholder="Title" aria-label="Title"><select data-f="staff_group" aria-label="Team">${STAFF_GROUPS.map(([k]) => `<option ${k === x.staff_group ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select><input data-f="staff_order" type="number" min="1" value="${x.staff_order ?? 100}" style="max-width:80px" aria-label="Order"></div>${g === 'Leadership' ? `<input data-f="staff_blurb" value="${esc(x.staff_blurb || '')}" placeholder="One-line description" aria-label="Description" style="width:100%;margin-top:6px">` : ''}${g === VA ? `<input data-f="supports" value="${esc(x.supports || '')}" placeholder="Who or which department they support" aria-label="Supports" style="width:100%;margin-top:6px">` : `<input data-f="staff_ask" value="${esc(x.staff_ask || '')}" placeholder="Ask them about… (shows on the department page)" aria-label="Ask about" style="width:100%;margin-top:6px">`}<div class="bar" style="margin-top:6px"><button data-save>Save</button><button class="ghost" data-rm>Remove this role</button><span class="small muted" data-s></span></div></div>`).join('')}` : '' }).join('')}`
      const lg = document.getElementById('lg'), ls = document.getElementById('ls'); lg.onchange = () => { ls.hidden = lg.value !== VA }
      const addRole = async (cid, group, title, supports, out) => {
        const { error } = await sb.from('staff_roles').insert({ contact_id: cid, staff_group: group, staff_title: title || null, supports: supports || null, staff_order: 100 })
        if (error) { out.textContent = /duplicate/.test(error.message) ? 'They already have that role.' : 'Could not add: ' + error.message; return false } return true
      }
      document.getElementById('la').onsubmit = async e => {
        e.preventDefault()
        const nm = document.getElementById('lp').value.trim().toLowerCase(), p = (people || []).find(x => `${x.first_name} ${x.last_name}`.toLowerCase() === nm), out = document.getElementById('lm')
        if (!p) { out.textContent = 'Pick a name from the list.'; return }
        if (await addRole(p.id, lg.value, document.getElementById('lt').value.trim(), ls.value.trim(), out)) draw()
      }
      app.querySelectorAll('[data-padd]').forEach(b => b.onclick = async () => { const card = b.closest('[data-p]'); if (await addRole(card.dataset.p, card.querySelector('.pg').value, card.querySelector('.pt').value.trim(), '', card.querySelector('[data-pm]'))) draw() })
      app.querySelectorAll('.card[data-id]').forEach(card => {
        const id = card.dataset.id, st = card.querySelector('[data-s]')
        card.querySelector('[data-save]').onclick = async () => {
          const v = {}; card.querySelectorAll('[data-f]').forEach(i => { v[i.dataset.f] = i.value.trim ? i.value.trim() : i.value }); v.staff_order = +v.staff_order || 100
          ;['staff_title', 'staff_blurb', 'staff_ask', 'supports'].forEach(k => { if (k in v) v[k] = v[k] || null })
          const { error } = await sb.from('staff_roles').update(v).eq('id', id); st.textContent = error ? 'Could not save.' : 'Saved'; if (!error) setTimeout(draw, 500)
        }
        card.querySelector('[data-rm]').onclick = async () => { const { error } = await sb.from('staff_roles').delete().eq('id', id); if (error) st.textContent = 'Could not remove.'; else draw() }
      })
    }
    return draw()
  }

  if (tab === 'showing') { const m = await import('./showing.js'); return m.adminShowing(ctx, head) }

  if (tab === 'message') { const m = await import('./messages.js'); return m.renderSend(ctx, head) }
  if (tab === 'pushevent') {
    const [{ data: ds }, { data: ev }] = await Promise.all([sb.from('departments').select('slug,name,kind,event_titles').order('sort_order'), sb.from('calendar_events').select('title,starts_at').gte('ends_at', new Date().toISOString()).order('starts_at').limit(1500)])
    const seen = new Map(); (ev || []).forEach(e => { const t = e.title.trim(); if (t && !/^private event/i.test(t) && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), { t, d: e.starts_at }) })
    const titles = [...seen.values()]
    const fd = d => new Date(d).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' })
    app.innerHTML = head + `<form class="card" id="pf"><h3 style="margin-top:0">Put an event on pages</h3><label>Event (upcoming calendar events)</label><input id="pe" list="pel" required placeholder="Start typing the event name" autocomplete="off"><datalist id="pel">${titles.map(x => `<option value="${esc(x.t)}">${esc(fd(x.d))}</option>`).join('')}</datalist>
      <label>Show it on</label><div class="chips">${(ds || []).map(d => `<label class="chip" style="margin:0"><input type="checkbox" name="pg" value="${esc(d.slug)}" style="width:auto;padding:0"> ${esc(d.name)}</label>`).join('')}</div>
      <p class="muted small">Every date of this event (for example each week of a recurring class) will show on those pages.</p><p><button>Put it on these pages</button></p><p id="msg"></p></form>
      <h2>Events placed by hand</h2>${(ds || []).filter(d => (d.event_titles || []).length).map(d => `<div class="card" style="margin-bottom:8px"><b>${esc(d.name)}</b><div class="chips" style="margin-top:6px">${d.event_titles.map(t => `<span class="chip">${esc(t)} <button class="ghost" data-un="${esc(d.slug)}" data-t="${esc(t)}" style="padding:0 8px;margin-left:4px" aria-label="Remove ${esc(t)} from ${esc(d.name)}">✕</button></span>`).join('')}</div></div>`).join('') || '<p class="muted">Nothing placed by hand yet.</p>'}`
    document.getElementById('pf').onsubmit = async ev => {
      ev.preventDefault(); const t = document.getElementById('pe').value.trim(), pgs = [...document.querySelectorAll('input[name=pg]:checked')].map(x => x.value)
      if (!t || !pgs.length) return msg('Pick an event and at least one page.', 1)
      for (const slug of pgs) { const d = ds.find(x => x.slug === slug); const cur = d.event_titles || []; if (cur.includes(t)) continue; const { error } = await sb.from('departments').update({ event_titles: [...cur, t] }).eq('slug', slug); if (error) return msg(error.message, 1) }
      renderAdmin(ctx, 'pushevent')
    }
    document.querySelectorAll('[data-un]').forEach(b => b.onclick = async () => { const d = ds.find(x => x.slug === b.dataset.un); await sb.from('departments').update({ event_titles: (d.event_titles || []).filter(x => x !== b.dataset.t) }).eq('slug', d.slug); renderAdmin(ctx, 'pushevent') })
    return
  }
  if (tab === 'attendance') {
    const since = new Date(Date.now() - 120 * 864e5).toISOString()
    const [{ data }, { data: evs }, { data: ppl }] = await Promise.all([
      sb.from('calendar_attendance').select('id,contact_id,google_event_id,title,starts_at,status,confirmed,contacts!calendar_attendance_contact_id_fkey(first_name,last_name)').gte('starts_at', since).order('starts_at', { ascending: false }).limit(3000),
      sb.from('calendar_events').select('google_event_id,title,starts_at').not('google_event_id', 'is', null).gte('starts_at', new Date(Date.now() - 60 * 864e5).toISOString()).lte('starts_at', new Date(Date.now() + 1 * 864e5).toISOString()).order('starts_at', { ascending: false }).limit(300),
      sb.from('contacts').select('id,first_name,last_name,email').eq('label', 'active_agent').order('last_name').limit(2000)])
    const g = new Map(); for (const r of data || []) { const e = g.get(r.google_event_id) || { id: r.google_event_id, title: r.title, t: r.starts_at, rows: [] }; e.rows.push(r); g.set(r.google_event_id, e) }
    for (const x of evs || []) if (!g.has(x.google_event_id) && !/^private event/i.test(x.title)) g.set(x.google_event_id, { id: x.google_event_id, title: x.title, t: x.starts_at, rows: [] })
    const pk = new Map((ppl || []).map(p => [`${p.first_name} ${p.last_name} · ${p.email || ''}`, p.id]))
    const nm = r => r.contacts ? r.contacts.first_name + ' ' + r.contacts.last_name : 'Unknown'
    const events = [...g.values()].sort((a, b) => new Date(b.t) - new Date(a.t))
    const card = e => { const conf = e.rows.filter(r => r.confirmed).length, past = new Date(e.t) <= Date.now()
      return `<div class="card" data-ev="${esc(e.id)}"><b>${esc(e.title)}</b> <span class="muted small">${fFull(e.t)}</span><br><span class="tag ok">${conf} confirmed</span> <span class="tag">${e.rows.length - conf} not confirmed</span>
        <details style="margin-top:8px"${e.rows.length && past && e.rows.some(r => !r.confirmed) ? ' open' : ''}><summary>${e.rows.length ? 'Names' : 'Add people'}</summary>
        ${e.rows.sort((a, b) => nm(a).localeCompare(nm(b))).map(r => `<div style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid #eee;flex-wrap:wrap"><label style="margin:0;display:flex;gap:8px;align-items:center;flex:1;min-width:180px"><input type="checkbox" style="width:auto" data-cf="${r.id}" ${r.confirmed ? 'checked' : ''}> <span>${esc(nm(r))}</span></label><span class="muted small">${r.status === 'attended' ? 'said they attended' : 'said they were going'}</span><button class="ghost" data-del="${r.id}">Remove</button></div>`).join('') || '<p class="muted small">Nobody yet.</p>'}
        ${e.rows.some(r => !r.confirmed) ? `<p style="margin:10px 0 4px"><button class="ghost" data-all="${esc(e.id)}">Confirm everyone listed</button></p>` : ''}
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><input list="pl" class="addp" placeholder="Add an agent who was there (type a name)" style="flex:1;min-width:200px"><button class="ghost" data-add="${esc(e.id)}">Add as confirmed</button></div></details></div>` }
    app.innerHTML = head + `<p class="muted">Agents tap "I'm going" on calendar events. After the event, tick the box next to each agent who was really there. Confirmed attendance is saved on that agent's private record, which only the office can see. Add anyone who was there but didn't tap, and remove anyone who wasn't.</p><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0"><input id="asq" type="search" placeholder="Search sessions or agent names…" style="flex:1;min-width:220px"><label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" id="asu" style="width:auto"> Needs confirming only</label></div><datalist id="pl">${[...pk.keys()].map(k => `<option value="${esc(k)}">`).join('')}</datalist><p id="msg"></p>${events.map(card).join('') || '<div class="card muted">No events in the last 2 months.</div>'}`
    const cards = [...document.querySelectorAll('[data-ev]')]
    const filt = () => { const q = document.getElementById('asq').value.trim().toLowerCase(), u = document.getElementById('asu').checked
      cards.forEach(c => { const e = g.get(c.dataset.ev), hay = (e.title + ' ' + e.rows.map(nm).join(' ')).toLowerCase(); c.hidden = !(hay.includes(q) && (!u || e.rows.some(r => !r.confirmed))) }) }
    document.getElementById('asq').oninput = filt; document.getElementById('asu').onchange = filt
    const run = async (q) => { const { error } = await q; error ? msg(error.message, 1) : renderAdmin(ctx, 'attendance') }
    document.querySelectorAll('[data-cf]').forEach(c => c.onchange = async () => { const { error } = await sb.from('calendar_attendance').update({ confirmed: c.checked, updated_at: new Date().toISOString() }).eq('id', c.dataset.cf); if (error) { msg(error.message, 1); c.checked = !c.checked } })
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirm('Remove this person from the event?') && run(sb.from('calendar_attendance').delete().eq('id', b.dataset.del)))
    document.querySelectorAll('[data-all]').forEach(b => b.onclick = () => run(sb.from('calendar_attendance').update({ confirmed: true }).eq('google_event_id', b.dataset.all).eq('confirmed', false)))
    document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const e = g.get(b.dataset.add), id = pk.get(b.parentNode.querySelector('.addp').value.trim()); if (!id) return msg('Pick the name from the list that appears as you type.', 1)
      run(sb.from('calendar_attendance').upsert({ contact_id: id, google_event_id: e.id, title: e.title, starts_at: e.t, status: 'attended', confirmed: true }, { onConflict: 'contact_id,google_event_id' })) })
    return
  }
  if (tab === 'announcements') {
    const { data } = await sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(30)
    const now = Date.now()
    const live = x => new Date(x.starts_at) <= now && (!x.ends_at || new Date(x.ends_at) > now)
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Post an announcement</h3><p class="muted small" style="margin:0 0 8px">It shows at the top of every agent's home page until it expires. Agents can dismiss it.</p>
      <label>Message</label><input name="title" required maxlength="140" placeholder="Office closed Thursday, Dec 24">
      <label>More detail (optional)</label><textarea name="body" rows="3" maxlength="500"></textarea>
      <label>Link (optional)</label><input name="url" placeholder="https://… or choose a page below"><label>Link button says</label><input name="label" placeholder="Read more">
      <label>Show for</label><select name="days"><option value="3">3 days</option><option value="7" selected>1 week</option><option value="14">2 weeks</option><option value="30">1 month</option><option value="0">Until I remove it</option></select>
      <label>Style</label><select name="tone"><option value="info">Notice</option><option value="urgent">Important</option></select>
      <p><button>Post it</button></p><p id="msg"></p></form>
      <h2>Announcements</h2>${(data || []).map(x => `<div class="tl"><time>${live(x) ? '<span class="tag ok">Showing</span>' : '<span class="tag">Expired</span>'}</time><div><b>${esc(x.title)}</b>${x.tone === 'urgent' ? ' <span class="tag">Important</span>' : ''}<br><span class="muted small">${x.ends_at ? 'Until ' + fFull(x.ends_at) : 'Until removed'}</span><br><button class="ghost" data-rm="${x.id}">Remove</button></div></div>`).join('') || '<p class="muted">Nothing posted yet.</p>'}`
    await addPagePicker(sb, '#f input[name=url]')
    document.getElementById('f').onsubmit = async ev => {
      ev.preventDefault(); const f = fv(ev.target)
      const url = (f.url || '').trim(); if (url && !/^(https?:|mailto:|tel:|#\/)/i.test(url)) return msg('The link must start with https:// or be a page on this site.', 1)
      const { error } = await sb.from('announcements').insert({ title: f.title.trim(), body: f.body?.trim() || null, link_url: url || null, link_label: f.label?.trim() || (url ? 'Read more' : null), tone: f.tone, ends_at: +f.days ? new Date(Date.now() + f.days * 864e5).toISOString() : null })
      error ? msg(error.message, 1) : renderAdmin(ctx, 'announcements')
    }
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { if (!confirm('Remove this announcement?')) return; const { error } = await sb.from('announcements').delete().eq('id', b.dataset.rm); error ? alert(error.message) : renderAdmin(ctx, 'announcements') })
    return
  }
  if (tab === 'rooms') {
    const { data } = await sb.from('rooms').select('*').order('name')
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Add a bookable room</h3><label>Room name</label><input name="name" required><label>Photo link</label><input name="image_url" placeholder="https://…"><label>Default booking length (minutes)</label><input type="number" name="mins" value="60" min="15" step="15"><label>Notes</label><input name="notes"><p><button>Add room</button></p><p id="msg"></p></form>
      <h2>Rooms</h2>${(data || []).map(r => `<div class="tl"><time>${r.default_minutes} min</time><div><b>${esc(r.name)}</b> ${r.active ? '' : '<span class="tag">hidden</span>'}<br><button class="ghost" data-tog="${r.id}" data-on="${r.active}">${r.active ? 'Hide' : 'Show'}</button> <button class="ghost" data-ipad="${r.id}">iPad link</button><div id="ip_${r.id}" class="small" style="margin-top:8px"></div></div></div>`).join('') || '<p class="muted">No rooms yet.</p>'}`
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); const { error } = await sb.from('rooms').insert({ name: f.name, image_url: f.image_url || null, default_minutes: +f.mins || 60, notes: f.notes || null, active: true }); error ? msg(error.message, 1) : renderAdmin(ctx, 'rooms') }
    document.querySelectorAll('[data-ipad]').forEach(b => b.onclick = async () => {
      const id = b.dataset.ipad, box = document.getElementById('ip_' + id)
      const mk = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('')
      const show = tk => { const u = `${location.origin}/#/room/${tk}`; box.innerHTML = `<p style="margin:0 0 6px">Open this address on the room's iPad (Safari, then Share, Add to Home Screen). Anyone with the link can use that room's screen, so keep it on the iPad only.</p><input readonly value="${esc(u)}" style="width:100%" onclick="this.select()"><p style="margin:6px 0 0"><button class="ghost" data-cp>Copy link</button> <a class="btn ghost" href="${esc(u)}" target="_blank" rel="noopener">Preview</a> <button class="ghost" data-nw>Make a new link</button></p>`
        box.querySelector('[data-cp]').onclick = async e => { try { await navigator.clipboard.writeText(u); e.target.textContent = 'Copied' } catch { box.querySelector('input').select() } }
        box.querySelector('[data-nw]').onclick = async () => { if (!confirm('The old link stops working. Continue?')) return; const n = mk(); const { error } = await sb.from('room_display_tokens').update({ token: n }).eq('room_id', id); error ? msg(error.message, 1) : show(n) } }
      const { data: ex } = await sb.from('room_display_tokens').select('token').eq('room_id', id).maybeSingle()
      if (ex) return show(ex.token)
      const n = mk(); const { error } = await sb.from('room_display_tokens').insert({ room_id: id, token: n }); error ? msg(error.message, 1) : show(n)
    })
    { const { data: bd } = await sb.from('board_display_tokens').select('token,name').order('name')
      const hdr = document.createElement('div'); hdr.innerHTML = `<h2>Schedule boards</h2><p class="muted small">Read-only screens for the training room and boardroom iPads. Open the link on the iPad, then Share, Add to Home Screen. Anyone with a link can view that board, so keep it on the iPad only.</p>${(bd || []).map(x => `<div class="tl"><time></time><div><b>${esc(x.name)}</b><br><input readonly value="${esc(location.origin + '/#/board/' + x.token)}" style="width:100%" onclick="this.select()"><p style="margin:6px 0 0"><a class="btn ghost" href="${esc(location.origin + '/#/board/' + x.token)}" target="_blank" rel="noopener">Preview</a></p></div></div>`).join('') || '<p class="muted">No boards.</p>'}`
      app.appendChild(hdr) }
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('rooms').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); renderAdmin(ctx, 'rooms') })
  }

  if (tab === 'push') {
    const [{ data: cnt }, { data: recent }] = await Promise.all([sb.rpc('push_subscriber_count'), sb.from('push_outbox').select('id,kind,title,status,sent_count,created_at,contact_id').order('created_at', { ascending: false }).limit(15)])
    app.innerHTML = head + `<p class="muted">Send a short alert to the phones and computers of agents who turned notifications on. <b>${cnt ?? 0}</b> agent${cnt === 1 ? ' has' : 's have'} it on right now. Agents turn it on themselves under Settings. Keep these for things that matter; email is still the place for anything long.</p>
      <form class="card" id="pf" style="max-width:640px"><h3 style="margin-top:0">Send a notification</h3><label>Title</label><input name="title" required maxlength="60" placeholder="Short and clear"><label>Message</label><textarea name="body" rows="3" maxlength="140" placeholder="One or two short sentences"></textarea><label>Opens (optional)</label><select name="url"><option value="/#/">Home page</option><option value="/#/calendar">Calendar</option><option value="/#/openhouses">Open House Exchange</option><option value="/#/offmarket">Exclusives</option><option value="/#/help">Resources</option></select><p><button>Send to everyone who has it on</button></p><p id="msg"></p></form>
      <h2>Recent</h2>${(recent || []).map(r => `<div class="tl"><time>${fFull(r.created_at)}</time><div><b>${esc(r.title)}</b> <span class="tag">${esc(r.kind)}</span> <span class="muted small">${r.status === 'sent' ? 'delivered to ' + r.sent_count + ' device' + (r.sent_count === 1 ? '' : 's') : esc(r.status)}${r.contact_id ? ' · one person' : ''}</span></div></div>`).join('') || '<p class="muted">Nothing sent yet.</p>'}`
    document.getElementById('pf').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); if (!confirm(`Send this to every agent who has notifications on (${cnt ?? 0})?`)) return
      const { error } = await sb.from('push_outbox').insert({ kind: 'manual', title: f.title.trim(), body: (f.body || '').trim() || null, url: f.url }); if (error) return msg(error.message, 1)
      msg('Sending…'); const pm = await import('./push.js'); pm.kick(sb); setTimeout(() => renderAdmin(ctx, 'push'), 2500) }
    return
  }
  if (tab === 'dupes') {
    const { data } = await sb.from('contacts').select('id,first_name,last_name,email,phone,label,photo_url,bio,auth_user_id,created_at,source').limit(3000)
    const { data: extra } = await sb.from('contact_emails').select('email,contact_id')
    const clean = t => (t || '').toLowerCase().replace(/["“”'()]/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
    const toks = c => clean(`${c.first_name || ''} ${c.last_name || ''}`).split(' ').filter(Boolean)
    const digits = c => (c.phone || '').replace(/\D/g, '').slice(-10)
    const loc = c => (c.email || '').split('@')[0].toLowerCase()
    const list = (data || []).filter(c => c.first_name || c.last_name)
    const par = new Map(list.map(c => [c.id, c.id])); const find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x) } return x }
    const why = new Map()
    const link = (a, b, r) => { const x = find(a.id), y = find(b.id); if (x !== y) par.set(x, y); const key = [a.id, b.id].sort().join('|'); why.set(key, [...(why.get(key) || []), r]) }
    const phoneCount = {}; list.forEach(c => { const p = digits(c); if (p.length === 10) phoneCount[p] = (phoneCount[p] || 0) + 1 })
    const idx = (fn, r, ok = () => true) => { const m = new Map(); for (const c of list) { const k = fn(c); if (!k || !ok(k)) continue; (m.get(k) || m.set(k, []).get(k)).push(c) } for (const v of m.values()) for (let a = 1; a < v.length; a++) link(v[0], v[a], r) }
    idx(c => toks(c).join(' '), 'same name')
    idx(c => { const t = toks(c); return t.length > 1 ? t[0] + '|' + t[t.length - 1] : '' }, 'same first and last name (nickname or middle name)')
    idx(digits, 'same phone number', k => k.length === 10 && phoneCount[k] <= 2)
    idx(c => { const t = toks(c); return t.length ? loc(c) + '|' + t[t.length - 1] : '' }, 'similar email and last name', k => k.split('|')[0].length >= 5)
    const gm = new Map(); for (const c of list) { const r = find(c.id); (gm.get(r) || gm.set(r, []).get(r)).push(c) }
    const reasonOf = v => { const rs = new Set(); for (let a = 0; a < v.length; a++) for (let b = a + 1; b < v.length; b++) (why.get([v[a].id, v[b].id].sort().join('|')) || []).forEach(r => rs.add(r)); return [...rs] }
    const skip = (() => { try { return JSON.parse(localStorage.getItem('dupSkip') || '[]') } catch { return [] } })()
    const groups = [...gm.entries()].map(([r, v]) => [v.map(c => c.id).sort().join(','), v]).filter(([k, v]) => v.length > 1 && !skip.includes(k))
    const fill = c => [c.photo_url ? 'photo' : '', c.bio ? 'bio' : '', c.phone ? 'phone' : ''].filter(Boolean).join(', ') || 'no extras'
    const card = (k, v) => `<div class="card" data-g="${esc(k)}"><b>${esc(v[0].first_name)} ${esc(v[0].last_name)}</b> <span class="muted small">${v.length} profiles</span><br><span class="small" style="color:var(--red)">Matched on: ${esc(reasonOf(v).join(', ') || 'name')}</span>${v.map((c, i) => `<label style="display:block;margin:10px 0 0;padding:10px;border:1px solid var(--line);border-radius:12px"><input type="radio" name="keep_${esc(k)}" value="${c.id}" ${i === 0 ? 'checked' : ''} style="width:auto"> <b>Keep this one</b><br><span class="small">${esc(c.email)}</span><br><span class="muted small">${esc(c.label)} · ${esc(fill(c))}${c.phone ? ' · ' + esc(c.phone) : ''}${c.auth_user_id ? ' · has signed in' : ''}${(extra || []).filter(x => x.contact_id === c.id).length ? ' · also: ' + esc((extra || []).filter(x => x.contact_id === c.id).map(x => x.email).join(', ')) : ''}</span></label>`).join('')}
      <p style="margin:12px 0 0"><button type="button" data-merge="${esc(k)}">Merge into the one I picked</button> <button type="button" class="ghost" data-skip="${esc(k)}">Not the same person</button></p><p class="small" data-m="${esc(k)}"></p></div>`
    app.innerHTML = head + `<p class="muted">People who appear more than once under the same name. Pick the profile to keep and merge the rest into it. Everything they did (RSVPs, bookings, open houses, course progress) moves to the kept profile, blank details are filled in from the others, and every email on file can be used to sign in. This cannot be undone.</p><p><b>${groups.length}</b> possible duplicate${groups.length === 1 ? '' : 's'} found.</p>${groups.map(([k, v]) => card(k, v)).join('') || '<div class="card muted">No duplicates found.</div>'}`
    document.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { skip.push(b.dataset.skip); try { localStorage.setItem('dupSkip', JSON.stringify(skip)) } catch { /* private mode */ } b.closest('.card').remove() })
    document.querySelectorAll('[data-merge]').forEach(b => b.onclick = async () => {
      const k = b.dataset.merge, box = b.closest('.card'), m = box.querySelector('[data-m]'); const keep = box.querySelector('input[type=radio]:checked').value
      const others = [...box.querySelectorAll('input[type=radio]')].map(r => r.value).filter(v => v !== keep)
      if (!confirm(`Merge ${others.length} duplicate profile${others.length === 1 ? '' : 's'} into the one you picked? This cannot be undone.`)) return
      b.disabled = true; m.textContent = 'Merging…'; m.className = 'small'
      for (const o of others) { const { error } = await sb.rpc('merge_contacts', { p_keep: keep, p_drop: o }); if (error) { m.className = 'small err'; m.textContent = error.message; b.disabled = false; return } }
      m.className = 'small ok'; m.textContent = 'Merged.'; setTimeout(() => box.remove(), 900)
    })
    return
  }
  if (tab === 'agents') {
    const { data: opts } = await sb.from('credential_options').select('kind,name').order('name')
    const des = (opts || []).filter(o => o.kind === 'designation'), cer = (opts || []).filter(o => o.kind === 'certification')
    const { data } = await sb.from('contacts').select('id,first_name,last_name,email,label,claimed_at,job_title,certifications,designations,staff_group').order('last_name').limit(2000)
    const draw = q => { const s = q.toLowerCase(); document.getElementById('list').innerHTML = (data || []).filter(c => !s || `${c.first_name} ${c.last_name} ${c.email}`.toLowerCase().includes(s)).slice(0, agPage).map(c => `<div class="tl"><time>${isFull ? `<label style="display:flex;gap:6px;align-items:center;margin:0 0 6px"><input type="checkbox" data-sel="${c.id}" style="width:18px;height:18px;padding:0" ${sel.has(c.id) ? 'checked' : ''}> <span class="small">Select</span></label>` : ''}${esc(c.label.replace('_', ' '))}</time><div><b>${esc(c.first_name || '')} ${esc(c.last_name || '')}</b> <span class="muted small">${esc(c.email)}</span> ${c.claimed_at ? '' : '<span class="tag">not signed in yet</span>'} ${c.staff_group ? `<span class="tag">staff · ${esc(c.staff_group)}</span>` : ''} ${/\.invalid$/.test(c.email) ? '<span class="tag">needs real email</span>' : ''}<br><span class="muted small">${esc(c.job_title || 'No title')}</span><br><button class="ghost" data-ttl="${c.id}">Edit profile</button> <a class="btn ghost" href="#/admin/agent/${c.id}">Full record</a> ${isFull ? `<button class="ghost" data-lab="${c.id}" data-to="${c.label === 'active_agent' ? 'inactive_agent' : 'active_agent'}">${c.label === 'active_agent' ? 'Deactivate (blocks access and emails)' : 'Reactivate'}</button> <button class="ghost" data-dag="${c.id}">Delete</button>` : ''}</div></div>`).join('') || '<p class="muted">No match.</p>'
      { const total = (data || []).filter(c => !s || `${c.first_name} ${c.last_name} ${c.email}`.toLowerCase().includes(s)).length; if (total > agPage) document.getElementById('list').insertAdjacentHTML('beforeend', `<p><button type="button" class="ghost" id="more">Show more (${total - agPage} left)</button></p>`); document.getElementById('more')?.addEventListener('click', () => { agPage += 100; draw(q) }) }
      document.querySelectorAll('[data-sel]').forEach(cb => cb.onchange = () => { cb.checked ? sel.add(cb.dataset.sel) : sel.delete(cb.dataset.sel); selBar() })
      document.querySelectorAll('[data-ttl]').forEach(b => b.onclick = () => { const x = data.find(r => r.id === b.dataset.ttl); const tf = document.getElementById('tf'); tf.hidden = false; tf.id.value = x.id; tf.who.value = `${x.first_name} ${x.last_name}`; tf.job_title.value = x.job_title || ''; tf.querySelectorAll('[name=cer]').forEach(c => { c.checked = (x.certifications || []).includes(c.value) }); tf.querySelectorAll('[name=des]').forEach(c => { c.checked = (x.designations || []).includes(c.value) }); window.scrollTo(0, 0) })
      document.querySelectorAll('[data-dag]').forEach(b => b.onclick = async () => { const x = data.find(r => r.id === b.dataset.dag); if (!confirm(`Permanently delete ${x.first_name} ${x.last_name}? This removes their profile, bookings, posts, course progress and sign-in. It cannot be undone. (Deactivate instead if they may return.)`)) return; const { error } = await sb.from('contacts').delete().eq('id', x.id); error ? alert(error.message) : renderAdmin(ctx, 'agents') })
      document.querySelectorAll('[data-lab]').forEach(b => b.onclick = async () => { const { error } = await sb.from('contacts').update({ label: b.dataset.to }).eq('id', b.dataset.lab); error ? alert(error.message) : renderAdmin(ctx, 'agents') }) }
    app.innerHTML = head + `<form class="card" id="tf" hidden><h3 style="margin-top:0">Edit profile: title, certifications and designations</h3><input type="hidden" name="id"><label>Agent</label><input name="who" disabled><label>Title (shows on their directory card)</label><input name="job_title" placeholder="Agent, Team Leader, Broker…">
      <label>Certifications</label><div class="chips">${cer.map(o => `<label class="chip" style="margin:0"><input type="checkbox" name="cer" value="${esc(o.name)}" style="width:auto;padding:0"> ${esc(o.name)}</label>`).join('') || '<span class="muted small">None yet. Add them under Credentials.</span>'}</div>
      <label>Designations</label><div class="chips">${des.map(o => `<label class="chip" style="margin:0"><input type="checkbox" name="des" value="${esc(o.name)}" style="width:auto;padding:0"> ${esc(o.name)}</label>`).join('')}</div><p class="muted small">Need one that is not listed? Add it under Credentials first.</p><p><button>Save</button> <button type="button" class="ghost" id="tcl">Close</button></p><p id="msg"></p></form>` + (isFull ? `<form class="card" id="f"><h3 style="margin-top:0">Add an agent</h3><label>First name</label><input name="first_name" required><label>Last name</label><input name="last_name" required><label>Email (their KW or login email)</label><input type="email" name="email" required><p><button>Add and activate</button></p><p id="msg"></p></form>` : '') + `<div class="bar"><input id="q" type="search" placeholder="Search agents"></div><div id="list"></div>`
    const selBar = () => {
      let bar = document.getElementById('selbar')
      if (!bar) { bar = document.createElement('div'); bar.id = 'selbar'; bar.className = 'selbar'; document.body.appendChild(bar); window.addEventListener('hashchange', () => { document.getElementById('selbar')?.remove(); sel.clear() }, { once: true }) }
      bar.style.display = sel.size ? 'flex' : 'none'
      bar.innerHTML = `<b>${sel.size} selected</b><span style="flex:1"></span><button type="button" class="ghost" id="selclr">Clear</button><button type="button" id="selmerge" ${sel.size < 2 ? 'disabled' : ''}>Merge selected…</button>`
      document.getElementById('selclr').onclick = () => { sel.clear(); selBar(); draw(document.getElementById('q').value) }
      document.getElementById('selmerge').onclick = () => {
        const rows = (data || []).filter(c => sel.has(c.id)); if (rows.length < 2) return
        let dlg = document.getElementById('mgd'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'mgd'; document.body.appendChild(dlg) }
        dlg.innerHTML = `<form method="dialog" class="pm" style="text-align:left" id="mgf"><h2 style="display:block;margin:0 0 6px">Merge ${rows.length} profiles</h2><p class="muted small">Pick the profile to keep. Everything from the others moves onto it, blank details are filled in, and every email can be used to sign in. This cannot be undone.</p>${rows.map((c, i) => `<label style="display:block;margin:8px 0;padding:10px;border:1px solid var(--line);border-radius:12px"><input type="radio" name="keep" value="${c.id}" ${i === 0 ? 'checked' : ''} style="width:auto"> <b>${esc(c.first_name || '')} ${esc(c.last_name || '')}</b><br><span class="small">${esc(c.email)}</span><br><span class="muted small">${esc(c.label.replace('_', ' '))}${c.claimed_at ? ' · has signed in' : ''}${c.job_title ? ' · ' + esc(c.job_title) : ''}</span></label>`).join('')}<p style="margin:12px 0 0"><button type="button" id="mgok">Merge</button> <button type="button" class="ghost" id="mgno">Cancel</button></p><p class="small" id="mgm"></p></form>`
        dlg.showModal(); document.getElementById('mgno').onclick = () => dlg.close()
        document.getElementById('mgok').onclick = async () => {
          const keep = dlg.querySelector('input[name=keep]:checked').value, m = document.getElementById('mgm'); const drops = rows.map(r => r.id).filter(id => id !== keep)
          m.className = 'small'; m.textContent = 'Merging…'; document.getElementById('mgok').disabled = true
          for (const o of drops) { const { error } = await sb.rpc('merge_contacts', { p_keep: keep, p_drop: o }); if (error) { m.className = 'small err'; m.textContent = error.message; document.getElementById('mgok').disabled = false; return } }
          sel.clear(); dlg.close(); document.getElementById('selbar')?.remove(); renderAdmin(ctx, 'agents')
        }
      }
    }
    document.getElementById('q').oninput = e => { agPage = 80; draw(e.target.value) }; draw(''); if (sel.size) selBar()
    document.getElementById('tcl').onclick = () => { document.getElementById('tf').hidden = true }
    document.getElementById('tf').onsubmit = async ev => { ev.preventDefault(); const fd = new FormData(ev.target); const f = Object.fromEntries(fd); const { error } = await sb.from('contacts').update({ job_title: f.job_title || null, certifications: fd.getAll('cer'), designations: fd.getAll('des') }).eq('id', f.id); error ? msg(error.message, 1) : renderAdmin(ctx, 'agents') }
    document.getElementById('f')?.addEventListener('submit', async ev => { ev.preventDefault(); const f = fv(ev.target); const { data, error } = await sb.from('contacts').insert({ first_name: f.first_name, last_name: f.last_name, email: f.email.toLowerCase().trim(), label: 'active_agent', source: 'admin_added' }).select('id').single(); error ? msg(error.message, 1) : (location.hash = '#/admin/agent/' + data.id) })
  }

  if (tab === 'courses') {
    const [{ data: cs }, { data: secs }, { data: steps }] = await Promise.all([sb.from('courses').select('*').order('sort_order'), sb.from('course_sections').select('*').order('sort_order'), sb.from('course_steps').select('*').order('sort_order')])
    app.innerHTML = head + `<form class="card" id="nc"><h3 style="margin-top:0">Add a course</h3><label>Title</label><input name="title" required><label>Description</label><textarea name="description" rows="3"></textarea><label><input type="checkbox" name="required" style="width:auto"> Required for all agents</label><p><button>Add course</button></p><p id="msg"></p></form>` +
      (cs || []).map(c => `<div class="card"><h3 style="margin-top:0">${esc(c.title)} ${c.required ? '<span class="pill">Required</span>' : ''} ${c.published ? '' : '<span class="tag">hidden</span>'}</h3><button class="ghost" data-pub="${c.id}" data-on="${c.published}">${c.published ? 'Hide' : 'Publish'}</button> <button class="ghost" data-dc="${c.id}">Delete course</button> <button class="ghost" data-ds="${c.id}">Add a section</button>
        ${(secs || []).filter(s => s.course_id === c.id).map(s => `<div style="margin:12px 0 0;padding-left:10px;border-left:3px solid var(--line)"><b>${esc(s.title)}</b> <button class="ghost" data-as="${s.id}">Add a step</button> <button class="ghost" data-rs="${s.id}">Remove section</button>${(steps || []).filter(x => x.section_id === s.id).map(x => `<div class="tl" style="padding:6px 0"><div style="flex:1">${esc(x.title)} <span class="muted small">${esc(x.duration || '')}</span><br><span class="muted small">${x.video_url ? esc(x.video_url).slice(0, 60) : 'no video yet'}</span></div><button class="ghost" data-es="${x.id}">Edit</button></div>`).join('')}</div>`).join('')}</div>`).join('')
    fold(app, 'div.card:has([data-pub])', 'courses')
    document.getElementById('nc').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); const { error } = await sb.from('courses').insert({ title: f.title, slug: slugify(f.title) + '-' + Math.random().toString(36).slice(2, 5), description: f.description || null, required: !!f.required, sort_order: (cs || []).length + 1, published: true }); error ? msg(error.message, 1) : renderAdmin(ctx, 'courses') }
    document.querySelectorAll('[data-dc]').forEach(b => b.onclick = async () => { if (!confirm('Delete this whole course, its sections, steps and everyone\'s progress? This cannot be undone.')) return; const { error } = await sb.from('courses').delete().eq('id', b.dataset.dc); error ? alert(error.message) : renderAdmin(ctx, 'courses') })
    document.querySelectorAll('[data-pub]').forEach(b => b.onclick = async () => { await sb.from('courses').update({ published: b.dataset.on !== 'true' }).eq('id', b.dataset.pub); renderAdmin(ctx, 'courses') })
    document.querySelectorAll('[data-ds]').forEach(b => b.onclick = async () => { const t = prompt('Section name'); if (t) { await sb.from('course_sections').insert({ course_id: b.dataset.ds, title: t, sort_order: (secs || []).filter(s => s.course_id === b.dataset.ds).length + 1 }); renderAdmin(ctx, 'courses') } })
    document.querySelectorAll('[data-rs]').forEach(b => b.onclick = async () => { if (confirm('Remove this section and its steps?')) { await sb.from('course_sections').delete().eq('id', b.dataset.rs); renderAdmin(ctx, 'courses') } })
    document.querySelectorAll('[data-as]').forEach(b => b.onclick = async () => { const t = prompt('Step title'); if (t) { await sb.from('course_steps').insert({ section_id: b.dataset.as, title: t, sort_order: (steps || []).filter(x => x.section_id === b.dataset.as).length + 1 }); renderAdmin(ctx, 'courses') } })
    document.querySelectorAll('[data-es]').forEach(b => b.onclick = async () => { const x = steps.find(s => s.id === b.dataset.es); const t = prompt('Step title', x.title); if (t === null) return; const v = prompt('Video link (YouTube link or video file link). Leave empty for none', x.video_url || ''); if (v === null) return; const body = prompt('Text under the video (optional)', x.body || ''); await sb.from('course_steps').update({ title: t, video_url: v || null, body: body || null }).eq('id', x.id); renderAdmin(ctx, 'courses') })
  }

  if (tab === 'creds') {
    const { resetBadges } = await import('./badges.js')
    const [{ data }, { data: bd }] = await Promise.all([sb.from('credential_options').select('id,kind,name').in('kind', ['designation', 'certification']).order('name'), sb.from('badges').select('name,icon,color').order('name')])
    const ICONS = ['🧢', '💎', '🌟', '🛡️', '🤝', '🏠', '🔑', '🏆', '🔥', '🚀', '👑', '🎯', '💡', '🦄', '🌎', '💰', '📈', '🏅', '🎓', '💪', '⚡', '🧠', '❤️', '🌴']
    const COLORS = ['#e11d48', '#f97316', '#f59e0b', '#16a34a', '#0891b2', '#2563eb', '#8b5cf6', '#d946ef', '#14151a', '#65a30d']
    const st = { name: '', icon: '🌟', color: '#e11d48', edit: null }
    const prev = () => { const b = document.getElementById('bprev'); if (b) b.innerHTML = `<span class="badge" style="color:${st.color};background:${st.color}1a;border-color:${st.color}55"><span class="bi">${esc(st.icon)}</span>${esc(st.name || 'Badge name')}</span>` }
    const paint = () => {
      document.querySelectorAll('#bic button').forEach(b => b.classList.toggle('on', b.dataset.i === st.icon))
      document.querySelectorAll('#bsw button').forEach(b => b.classList.toggle('on', b.dataset.c === st.color)); prev()
    }
    const chip = b => `<span class="badge" style="color:${b.color};background:${b.color}1a;border-color:${b.color}55"><span class="bi">${esc(b.icon)}</span>${esc(b.name)}</span>`
    const desig = (data || []).filter(o => o.kind === 'designation')
    const bnames = new Set((bd || []).map(b => b.name))
    const orphan = (data || []).filter(o => o.kind === 'certification' && !bnames.has(o.name))
    app.innerHTML = head + `<p class="muted">Badges are internal recognition that shows on an agent's profile and in the directory. Give them to agents from the agent's record.</p>
      <form class="card" id="bf"><h3 style="margin-top:0" id="bh">Create a badge</h3><label>Badge name</label><input id="bn" required maxlength="30" placeholder="Capper, Luxury, Rookie of the Year…">
        <label>Pick an icon</label><div class="bic" id="bic">${ICONS.map(i => `<button type="button" data-i="${i}" aria-label="Icon ${i}">${i}</button>`).join('')}</div>
        <label>Or type your own emoji</label><input id="bi2" maxlength="4" style="max-width:120px" placeholder="🎉">
        <label>Text color</label><div class="bsw" id="bsw">${COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
        <p>Preview: <span id="bprev"></span></p><p><button>Save badge</button> <button type="button" class="ghost" id="bx" hidden>Cancel edit</button></p><p id="msg"></p></form>
      <h2>Badges</h2><div class="chips">${(bd || []).map(b => `<span style="display:inline-flex;align-items:center;gap:4px;margin:0 8px 8px 0">${chip(b)}<button class="ghost" data-be="${esc(b.name)}" style="padding:0 8px" aria-label="Edit ${esc(b.name)}">Edit</button><button class="ghost" data-rm="${(data || []).find(o => o.kind === 'certification' && o.name === b.name)?.id || ''}" data-bn="${esc(b.name)}" style="padding:0 8px" aria-label="Remove ${esc(b.name)}">✕</button></span>`).join('') || '<span class="muted">None yet.</span>'}${orphan.map(o => `<span class="chip">${esc(o.name)} <button class="ghost" data-rm="${o.id}" style="padding:0 8px" aria-label="Remove ${esc(o.name)}">✕</button></span>`).join('')}</div>
      <h2>Designations</h2><form class="card" id="f"><h3 style="margin-top:0">Add a designation</h3><div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap"><div style="flex:1;min-width:200px"><label>Name (like ABR, GRI)</label><input name="name" required></div><button>Add</button></div></form><p id="msg2"></p>
      <div class="chips">${desig.map(o => `<span class="chip">${esc(o.name)} <button class="ghost" data-rm="${o.id}" style="padding:0 8px;margin-left:4px" aria-label="Remove ${esc(o.name)}">✕</button></span>`).join('') || '<span class="muted">None yet.</span>'}</div>
      <p class="muted small">Removing a badge or designation takes it off the pick list and off every agent who has it. Market areas are now chosen by agents in their own profile.</p>`
    document.getElementById('bn').oninput = e => { st.name = e.target.value; prev() }
    document.getElementById('bi2').oninput = e => { const v = e.target.value.trim(); if (v) { st.icon = [...v].slice(0, 2).join(''); paint() } }
    document.getElementById('bic').onclick = e => { const b = e.target.closest('button'); if (b) { st.icon = b.dataset.i; document.getElementById('bi2').value = ''; paint() } }
    document.getElementById('bsw').onclick = e => { const b = e.target.closest('button'); if (b) { st.color = b.dataset.c; paint() } }
    paint()
    document.getElementById('bx').onclick = () => renderAdmin(ctx, 'creds')
    document.querySelectorAll('[data-be]').forEach(b => b.onclick = () => { const x = bd.find(y => y.name === b.dataset.be); Object.assign(st, { name: x.name, icon: x.icon, color: x.color, edit: x.name }); const n = document.getElementById('bn'); n.value = x.name; n.disabled = true; document.getElementById('bh').textContent = 'Change “' + x.name + '”'; document.getElementById('bx').hidden = false; paint(); n.scrollIntoView({ block: 'center' }) })
    document.getElementById('bf').onsubmit = async ev => {
      ev.preventDefault(); const name = st.name.trim(); if (!name) return msg('Give the badge a name.', 1)
      const row = { name, icon: st.icon, color: st.color }
      let error
      if (st.edit) ({ error } = await sb.from('badges').update({ icon: row.icon, color: row.color }).eq('name', st.edit))
      else { ({ error } = await sb.from('badges').insert(row)); if (!error) { const r = await sb.from('credential_options').upsert({ kind: 'certification', name }, { onConflict: 'kind,name', ignoreDuplicates: true }); error = r.error } }
      if (error) return msg(/duplicate/.test(error.message) ? 'There is already a badge with that name.' : error.message, 1)
      resetBadges(); renderAdmin(ctx, 'creds')
    }
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); const { error } = await sb.from('credential_options').insert({ kind: 'designation', name: f.name.trim() }); error ? (document.getElementById('msg2').textContent = /duplicate/.test(error.message) ? 'That one is already in the list.' : error.message) : renderAdmin(ctx, 'creds') }
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      const o = (data || []).find(x => x.id === b.dataset.rm), name = o?.name || b.dataset.bn; if (!name) return
      if (!confirm(`Remove "${name}" from the list and from every agent who has it?`)) return
      const col = o?.kind === 'designation' ? 'designations' : 'certifications'
      const { data: have } = await sb.from('contacts').select(`id,${col}`).contains(col, [name])
      for (const c of have || []) await sb.from('contacts').update({ [col]: c[col].filter(x => x !== name) }).eq('id', c.id)
      if (o) await sb.from('credential_options').delete().eq('id', o.id)
      if (b.dataset.bn) { await sb.from('badges').delete().eq('name', b.dataset.bn); resetBadges() }
      renderAdmin(ctx, 'creds') })
  }

  if (tab === 'activity' && isSuper) {
    const TN = { contacts: 'Agent profile', announcements: 'Announcement', calendar_events: 'Calendar event', events: 'Event', courses: 'Course', course_sections: 'Course section', course_steps: 'Course step', credential_options: 'Credential option', department_items: 'Department item', departments: 'Department', doc_folders: 'Document folder', documents: 'Document', partners: 'Partner', rooms: 'Room', training_videos: 'Training video', wall_of_value_categories: 'Link category', wall_of_value_links: 'Link', site_pages: 'Page', search_nicknames: 'Search word', bookings: 'Booking', off_market_posts: 'Memorial Exclusive', open_house_posts: 'Open house post', admin_roles: 'Admin role', showing_applications: 'Showing application', oh_listings: 'Open house listing', push_outbox: 'Notification', contact_notes: 'Agent note', phone_duty_shifts: 'Phone duty', lessons: 'Lesson', badges: 'Badge' }
    const VERB = { insert: 'Added', update: 'Changed', delete: 'Removed' }
    const st = { who: '', what: '', act: '', days: '7', n: 100 }
    const draw = async () => {
      let q = sb.from('admin_activity').select('*').order('at', { ascending: false }).limit(st.n)
      if (st.who) q = q.eq('actor_id', st.who)
      if (st.what) q = q.eq('table_name', st.what)
      if (st.act) q = q.eq('action', st.act)
      if (st.days) q = q.gte('at', new Date(Date.now() - +st.days * 864e5).toISOString())
      const [{ data: rows, error }, { data: who }] = await Promise.all([q, sb.from('admin_roles').select('contact_id,contacts!admin_roles_contact_id_fkey(first_name,last_name)')])
      const opt = (v, l, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(l)}</option>`
      const day = t => new Date(t).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric' })
      let last = ''
      const list = (rows || []).map(r => {
        const d = day(r.at), h = d !== last ? `<h3 style="margin:18px 0 6px">${esc(d)}</h3>` : ''; last = d
        const ch = r.changed?.length ? `<span class="muted small"> · fields: ${esc(r.changed.join(', '))}</span>` : ''
        return `${h}<div class="tl"><time>${esc(new Date(r.at).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }))}</time><div><b>${esc(r.actor_name || 'Unknown')}</b> ${VERB[r.action] || esc(r.action)} <b>${esc(TN[r.table_name] || r.table_name)}</b>${r.label ? ' “' + esc(r.label) + '”' : ''}${ch}</div></div>`
      }).join('')
      app.innerHTML = `${head}<p class="muted">Every change an admin makes (including super users) is recorded here automatically, with who, what and when. Names of fields are shown; the private contents are not. Only super users can see this page.</p>
        <div class="filters" style="margin-bottom:10px"><div><label for="aw">Admin</label><select id="aw"><option value="">Everyone</option>${(who || []).map(a => opt(a.contact_id, `${a.contacts?.first_name || ''} ${a.contacts?.last_name || ''}`.trim(), st.who)).join('')}</select></div>
        <div><label for="at">What</label><select id="at"><option value="">Anything</option>${Object.entries(TN).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => opt(k, v, st.what)).join('')}</select></div>
        <div><label for="aa">Action</label><select id="aa"><option value="">All</option>${opt('insert', 'Added', st.act)}${opt('update', 'Changed', st.act)}${opt('delete', 'Removed', st.act)}</select></div>
        <div><label for="ad">When</label><select id="ad">${opt('1', 'Last 24 hours', st.days)}${opt('7', 'Last 7 days', st.days)}${opt('30', 'Last 30 days', st.days)}${opt('', 'All time', st.days)}</select></div></div>
        ${error ? '<p class="err">Could not load the history.</p>' : list || '<p class="muted">Nothing recorded for this filter yet.</p>'}
        ${(rows || []).length >= st.n ? '<p><button class="ghost" id="amore">Show more</button></p>' : ''}`
      const bind = (id, k) => { document.getElementById(id).onchange = e => { st[k] = e.target.value; st.n = 100; draw() } }
      bind('aw', 'who'); bind('at', 'what'); bind('aa', 'act'); bind('ad', 'days')
      const m = document.getElementById('amore'); if (m) m.onclick = () => { st.n += 200; draw() }
    }
    return draw()
  }
  if (tab === 'roles' && isSuper) {
    const { data } = await sb.from('admin_roles').select('contact_id,role,granted_at,contacts!admin_roles_contact_id_fkey(first_name,last_name,email)')
    const names = { super_user: 'Super user', full_admin: 'Full admin', content_admin: 'Content admin' }
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Give someone admin access</h3><label>Their email (must already be an agent or staff member)</label><input type="email" name="email" required><label>Role</label><select name="role"><option value="content_admin">Content admin: events, RSVPs, videos, partners, links</option><option value="full_admin">Full admin: all of that plus accounts and email</option><option value="super_user">Super user (maximum five)</option></select><p><button>Grant</button></p><p id="msg"></p></form>
      <h2>Current admins</h2>${(data || []).map(a => `<div class="tl"><time>${names[a.role]}</time><div><b>${esc(a.contacts?.first_name || '')} ${esc(a.contacts?.last_name || '')}</b> <span class="muted small">${esc(a.contacts?.email || '')}</span><br><label class="small" style="display:inline-flex;gap:6px;align-items:center;margin:4px 0">Level <select data-lv="${a.contact_id}" aria-label="Admin level">${Object.entries(names).map(([k, v]) => `<option value="${k}" ${k === a.role ? 'selected' : ''}>${v}</option>`).join('')}</select></label> <button class="ghost" data-rev="${a.contact_id}">Remove admin access</button> <span class="small muted" data-ls="${a.contact_id}"></span></div></div>`).join('')}`
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); const { data: c } = await sb.from('contacts').select('id').eq('email', f.email.toLowerCase().trim()).maybeSingle(); if (!c) return msg('No agent has that email.', 1); const { error } = await sb.rpc('grant_admin_role', { p_contact: c.id, p_role: f.role }); error ? msg(error.message, 1) : renderAdmin(ctx, 'roles') }
    document.querySelectorAll('[data-lv]').forEach(sel => sel.onchange = async () => { const st = document.querySelector(`[data-ls="${sel.dataset.lv}"]`); const { error } = await sb.rpc('grant_admin_role', { p_contact: sel.dataset.lv, p_role: sel.value }); if (error) { alert(error.message); renderAdmin(ctx, 'roles') } else st.textContent = 'Saved' })
    document.querySelectorAll('[data-rev]').forEach(b => b.onclick = async () => { if (!confirm('Remove admin access for this person?')) return; const { error } = await sb.rpc('revoke_admin_role', { p_contact: b.dataset.rev }); error ? alert(error.message) : renderAdmin(ctx, 'roles') })
  }
}

// "Add" forms always sit at the top of an admin page, folded away so the current content shows first.
const ADD_RE = /^(add|create|new event|post an|give someone|send a|book a room)/i
function foldAdds(app) {
  const forms = [...app.children].filter(c => c.matches?.('form.card, div.card') && ADD_RE.test(c.querySelector('h3')?.textContent.trim() || ''))
  if (!forms.length) return
  const bar = app.querySelector(':scope > .adm-bar') || app.querySelector('.adm-bar')
  let anchor = bar && bar.parentNode === app ? bar : null
  forms.forEach(f => {
    const h = f.querySelector('h3'), d = document.createElement('details'); d.className = 'fold addfold'
    const sm = document.createElement('summary'); h.style.margin = '0'; h.style.display = 'inline'; h.textContent = '＋ ' + h.textContent.trim(); sm.appendChild(h)
    app.insertBefore(d, f); d.appendChild(sm); d.appendChild(f)
    if (anchor) { anchor.after(d); anchor = d } else app.prepend(d)
  })
}
let addObs = null

// Collapsible cards: one open at a time; the open one is remembered across re-renders.
const FOLD = {}
function fold(root, sel, key) {
  const cards = [...root.querySelectorAll(sel)]
  cards.forEach((c, i) => {
    const h = c.querySelector('h3'); if (!h) return
    const id = h.textContent.trim().replace(/\s+/g, ' ').slice(0, 80) || String(i)
    const n = c.querySelectorAll('.tl').length
    const d = document.createElement('details'); d.className = 'fold'; d.dataset.k = key; d.open = FOLD[key] === id
    const sm = document.createElement('summary'); h.style.margin = '0'; h.style.display = 'inline'; sm.appendChild(h)
    if (n) { const m = document.createElement('span'); m.className = 'muted small'; m.textContent = ' · ' + n + (n === 1 ? ' item' : ' items'); sm.appendChild(m) }
    c.parentNode.insertBefore(d, c); d.appendChild(sm); d.appendChild(c)
    d.addEventListener('toggle', () => {
      if (d.open) { FOLD[key] = id; root.querySelectorAll(`details.fold[data-k="${key}"]`).forEach(o => { if (o !== d) o.open = false }) }
      else if (FOLD[key] === id) FOLD[key] = null
    })
  })
}

// "Or choose a page on this site" dropdown next to link boxes
async function addPagePicker(sb, selector) {
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const [{ data: pg }, { data: dp }, { data: dc }] = await Promise.all([sb.from('site_pages').select('slug,title').order('title'), sb.from('departments').select('slug,name').order('name'), sb.from('documents').select('id,title').order('title')])
  const core = [['Home', '#/'], ['Calendar', '#/calendar'], ['Events', '#/events'], ['Reserve a room', '#/reserve'], ['Agent directory', '#/agents'], ['Courses', '#/courses'], ['Training videos', '#/videos'], ['Memorial Exclusives', '#/offmarket'], ['Open House Exchange', '#/openhouses'], ['Preferred Partners', '#/partners'], ['Resource Page', '#/wall'], ['Documents library', '#/documents'], ['All departments', '#/dept']]
  const og = (l, rows) => `<optgroup label="${l}">${rows.map(([t, v]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</optgroup>`
  const html = `<option value="">Or choose a page on this site…</option>${og('Main pages', core)}${og('Departments', (dp || []).map(x => [x.name, '#/dept/' + x.slug]))}${og('Information pages', (pg || []).map(x => [x.title || x.slug, '#/page/' + x.slug]))}${og('Documents (opens the file)', (dc || []).map(x => [x.title, '#/doc/' + x.id]))}`
  document.querySelectorAll(selector).forEach(inp => { const sel = document.createElement('select'); sel.innerHTML = html; sel.style.marginTop = '6px'; sel.onchange = () => { if (sel.value) { inp.value = sel.value; sel.value = '' } }; inp.insertAdjacentElement('afterend', sel) })
}
