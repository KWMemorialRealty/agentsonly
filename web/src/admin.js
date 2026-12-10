// Admin console: everything an office admin needs, no code. Access is enforced by the database
// (row-level security), so these screens simply fail for anyone who is not an admin.
export async function renderAdmin(ctx, tab = 'events') {
  const { sb, app, esc, me, fFull } = ctx
  const [{ data: isAdm }, { data: isSuper }, { data: isFull }] = await Promise.all([sb.rpc('is_admin'), sb.rpc('is_super_user'), sb.rpc('is_full_admin')])
  if (!me || !isAdm) { app.innerHTML = '<h1>Admin</h1><div class="card">This area is for office admins.</div>'; return }
  const tabs = [['events', 'Events'], ['videos', 'Videos'], ['partners', 'Partners'], ['links', 'Links'], ['rooms', 'Rooms'], ['agents', 'Agents'], ...(isSuper ? [['roles', 'Admins']] : [])]
  const head = `<h1>Admin</h1><div class="chips">${tabs.map(([k, l]) => `<a class="chip ${k === tab ? 'on' : ''}" href="#/admin/${k}">${l}</a>`).join('')}</div>`
  const msg = (t, bad) => { const m = document.getElementById('msg'); if (m) { m.textContent = t; m.className = bad ? 'err' : 'ok' } }
  const slugify = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
  const fv = f => Object.fromEntries(new FormData(f))
  const local = d => { const x = new Date(d); return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) }
  const chicago = v => { // datetime-local value interpreted as America/Chicago
    const guess = new Date(v + 'Z'); const off = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', timeZoneName: 'shortOffset' }).formatToParts(guess).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || 0)
    return new Date(guess.getTime() - off * 36e5).toISOString()
  }
  const chicagoLocal = d => new Date(d).toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).slice(0, 16).replace(' ', 'T')

  if (tab === 'events') {
    const { data } = await sb.from('events').select('*').order('starts_at', { ascending: false }).limit(50)
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0" id="ft">New event</h3><input type="hidden" name="id">
      <label>Title</label><input name="title" required><label>Starts</label><input type="datetime-local" name="s" required><label>Ends</label><input type="datetime-local" name="e" required>
      <label>Location</label><input name="location"><label>Description</label><textarea name="description" rows="5"></textarea><label>Flyer image link (optional)</label><input name="image_url" placeholder="https://…">
      <label>Capacity (blank = unlimited)</label><input type="number" name="capacity" min="1"><label>Price in dollars (blank = free)</label><input name="price" inputmode="decimal">
      <label><input type="checkbox" name="waitlist" style="width:auto" checked> Use a waitlist when full</label><label><input type="checkbox" name="rsvp_open" style="width:auto" checked> RSVP is open</label>
      <label><input type="checkbox" name="published" style="width:auto" checked> Published (visible on the site)</label><p><button>Save event</button> <button type="button" class="ghost" id="reset">Clear</button></p><p id="msg"></p></form>
      <h2>Events</h2>${(data || []).map(e => `<div class="tl"><time>${fFull(e.starts_at)}</time><div><b>${esc(e.title)}</b> <span class="tag">${esc(e.status)}</span><br><button class="ghost" data-edit="${e.id}">Edit</button> <button class="ghost" data-rsvps="${e.id}">RSVPs</button></div></div>`).join('')}<div id="rs"></div>`
    const form = document.getElementById('f')
    const fill = e => { form.id.value = e?.id || ''; form.title.value = e?.title || ''; form.s.value = e ? chicagoLocal(e.starts_at) : ''; form.e.value = e ? chicagoLocal(e.ends_at) : ''; form.location.value = e?.location || ''; form.description.value = e?.description || ''; form.image_url.value = e?.image_url || ''; form.capacity.value = e?.capacity || ''; form.price.value = e?.price_cents ? (e.price_cents / 100).toFixed(2) : ''; form.waitlist.checked = e ? e.waitlist : true; form.rsvp_open.checked = e ? e.rsvp_open : true; form.published.checked = e ? e.status === 'published' : true; document.getElementById('ft').textContent = e ? 'Edit event' : 'New event'; window.scrollTo(0, 0) }
    document.getElementById('reset').onclick = () => fill(null)
    document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => fill(data.find(x => x.id === b.dataset.edit)))
    document.querySelectorAll('[data-rsvps]').forEach(b => b.onclick = async () => {
      const { data: r } = await sb.from('event_rsvps').select('first_name,last_name,email,status,guests,checked_in_at').eq('event_id', b.dataset.rsvps).order('created_at')
      document.getElementById('rs').innerHTML = `<h3>RSVPs (${(r || []).length})</h3>` + ((r || []).map(x => `<div class="tl"><time>${esc(x.status)}</time><div>${esc(x.first_name || '')} ${esc(x.last_name || '')} <span class="muted small">${esc(x.email)}</span></div></div>`).join('') || '<p class="muted">No RSVPs yet.</p>')
    })
    form.onsubmit = async ev => {
      ev.preventDefault(); const f = fv(form)
      const row = { title: f.title, starts_at: chicago(f.s), ends_at: chicago(f.e), location: f.location || null, description: f.description || null, image_url: f.image_url || null, capacity: f.capacity ? +f.capacity : null, price_cents: f.price ? Math.round(parseFloat(f.price) * 100) : 0, waitlist: !!f.waitlist, rsvp_open: !!f.rsvp_open, status: f.published ? 'published' : 'draft' }
      const q = f.id ? sb.from('events').update(row).eq('id', f.id) : sb.from('events').insert({ ...row, slug: slugify(f.title) + '-' + Math.random().toString(36).slice(2, 6), created_by: me.id })
      const { error } = await q; error ? msg(error.message, 1) : renderAdmin(ctx, 'events')
    }
  }

  if (tab === 'videos') {
    const { data } = await sb.from('training_videos').select('id,title,category,active,published_at').order('published_at', { ascending: false }).limit(40)
    const cats = ['Business', 'Compliance', 'Marketing', 'Technology']
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Add a training video</h3><label>YouTube link</label><input name="u" required placeholder="https://youtu.be/…"><p class="muted small" id="auto">Paste a link and the title and thumbnail fill in automatically.</p>
      <label>Title</label><input name="t" required><label>Topic</label><select name="c">${cats.map(c => `<option>${c}</option>`).join('')}</select><label>Trainer (optional)</label><input name="trainer"><p><button>Add video</button></p><p id="msg"></p></form>
      <h2>Latest videos</h2>${(data || []).map(v => `<div class="tl"><time>${esc(v.category || '')}</time><div><b>${esc(v.title)}</b> ${v.active ? '' : '<span class="tag">hidden</span>'}<br><button class="ghost" data-tog="${v.id}" data-on="${v.active}">${v.active ? 'Hide' : 'Show'}</button></div></div>`).join('')}`
    const form = document.getElementById('f'); const ytId = u => (/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/.exec(u) || [])[1]
    form.u.addEventListener('change', async () => {
      const id = ytId(form.u.value); if (!id) return
      try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id)); const j = await r.json(); form.t.value = j.title || ''; if (j.author_name) form.trainer.placeholder = j.author_name; document.getElementById('auto').textContent = 'Filled in from YouTube.' } catch { document.getElementById('auto').textContent = 'Could not read YouTube. Type the title.' }
    })
    form.onsubmit = async ev => {
      ev.preventDefault(); const f = fv(form); const id = ytId(f.u); if (!id) return msg('That does not look like a YouTube link.', 1)
      const tags = [f.c, ...(f.trainer ? ['trainer:' + f.trainer] : [])]
      const { error } = await sb.from('training_videos').insert({ title: f.t, youtube_url: f.u, youtube_id: id, thumbnail_url: `https://img.youtube.com/vi/${id}/hqdefault.jpg`, category: f.c, tags, published_at: new Date().toISOString(), active: true })
      error ? msg(error.message, 1) : renderAdmin(ctx, 'videos')
    }
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('training_videos').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); renderAdmin(ctx, 'videos') })
  }

  if (tab === 'partners') {
    const { data } = await sb.from('partners').select('id,name,category,active').order('name')
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Add a preferred partner</h3><label>Business name</label><input name="name" required><label>Category</label><input name="category" placeholder="Lender, Title, Inspector…">
      <label>Contact name</label><input name="contact_name"><label>Email</label><input name="email" type="email"><label>Phone</label><input name="phone"><label>Website</label><input name="website" placeholder="https://…"><label>Agent offer</label><textarea name="offer" rows="3"></textarea><label>Logo link (optional)</label><input name="logo_url"><p><button>Add partner</button></p><p id="msg"></p></form>
      <h2>Partners</h2>${(data || []).map(p => `<div class="tl"><time>${esc(p.category || '')}</time><div><b>${esc(p.name)}</b> ${p.active ? '' : '<span class="tag">hidden</span>'}<br><button class="ghost" data-tog="${p.id}" data-on="${p.active}">${p.active ? 'Hide' : 'Show'}</button></div></div>`).join('')}`
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); Object.keys(f).forEach(k => { if (f[k] === '') f[k] = null }); const { error } = await sb.from('partners').insert({ ...f, active: true }); error ? msg(error.message, 1) : renderAdmin(ctx, 'partners') }
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('partners').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); renderAdmin(ctx, 'partners') })
  }

  if (tab === 'links') {
    const [{ data: cats }, { data: links }] = await Promise.all([sb.from('wall_of_value_categories').select('id,name').order('sort_order'), sb.from('wall_of_value_links').select('id,title,url,active,category_id').order('title').limit(300)])
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Add a link to the Wall of Value</h3><label>Section</label><select name="category_id">${(cats || []).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      <label>Title</label><input name="title" required><label>Link</label><input name="url" required placeholder="https://…"><label>Short description</label><input name="description"><p><button>Add link</button></p><p id="msg"></p></form>
      <h2>Links</h2>${(links || []).map(l => `<div class="tl"><time>${esc((cats || []).find(c => c.id === l.category_id)?.name || '')}</time><div><b>${esc(l.title)}</b> ${l.active ? '' : '<span class="tag">hidden</span>'}<br><span class="muted small">${esc(l.url)}</span><br><button class="ghost" data-tog="${l.id}" data-on="${l.active}">${l.active ? 'Hide' : 'Show'}</button> <button class="ghost" data-fix="${l.id}">Change link</button></div></div>`).join('')}`
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); f.description = f.description || null; const { error } = await sb.from('wall_of_value_links').insert({ ...f, active: true }); error ? msg(error.message, 1) : renderAdmin(ctx, 'links') }
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('wall_of_value_links').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); renderAdmin(ctx, 'links') })
    document.querySelectorAll('[data-fix]').forEach(b => b.onclick = async () => { const u = prompt('New link (https://…)'); if (u) { await sb.from('wall_of_value_links').update({ url: u }).eq('id', b.dataset.fix); renderAdmin(ctx, 'links') } })
  }

  if (tab === 'rooms') {
    const { data } = await sb.from('rooms').select('*').order('name')
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Add a bookable room</h3><label>Room name</label><input name="name" required><label>Photo link</label><input name="image_url" placeholder="https://…"><label>Default booking length (minutes)</label><input type="number" name="mins" value="60" min="15" step="15"><label>Notes</label><input name="notes"><p><button>Add room</button></p><p id="msg"></p></form>
      <h2>Rooms</h2>${(data || []).map(r => `<div class="tl"><time>${r.default_minutes} min</time><div><b>${esc(r.name)}</b> ${r.active ? '' : '<span class="tag">hidden</span>'}<br><button class="ghost" data-tog="${r.id}" data-on="${r.active}">${r.active ? 'Hide' : 'Show'}</button></div></div>`).join('') || '<p class="muted">No rooms yet.</p>'}`
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); const { error } = await sb.from('rooms').insert({ name: f.name, image_url: f.image_url || null, default_minutes: +f.mins || 60, notes: f.notes || null, active: true }); error ? msg(error.message, 1) : renderAdmin(ctx, 'rooms') }
    document.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => { await sb.from('rooms').update({ active: b.dataset.on !== 'true' }).eq('id', b.dataset.tog); renderAdmin(ctx, 'rooms') })
  }

  if (tab === 'agents') {
    const { data } = await sb.from('contacts').select('id,first_name,last_name,email,label,claimed_at,job_title,certifications').order('last_name').limit(2000)
    const draw = q => { const s = q.toLowerCase(); document.getElementById('list').innerHTML = (data || []).filter(c => !s || `${c.first_name} ${c.last_name} ${c.email}`.toLowerCase().includes(s)).slice(0, 80).map(c => `<div class="tl"><time>${esc(c.label.replace('_', ' '))}</time><div><b>${esc(c.first_name || '')} ${esc(c.last_name || '')}</b> <span class="muted small">${esc(c.email)}</span> ${c.claimed_at ? '' : '<span class="tag">not signed in yet</span>'}<br><span class="muted small">${esc(c.job_title || 'No title')}</span><br><button class="ghost" data-ttl="${c.id}">Set title</button> ${isFull ? `<button class="ghost" data-lab="${c.id}" data-to="${c.label === 'active_agent' ? 'inactive_agent' : 'active_agent'}">${c.label === 'active_agent' ? 'Deactivate (blocks access and emails)' : 'Reactivate'}</button>` : ''}</div></div>`).join('') || '<p class="muted">No match.</p>'
      document.querySelectorAll('[data-ttl]').forEach(b => b.onclick = () => { const x = data.find(r => r.id === b.dataset.ttl); const tf = document.getElementById('tf'); tf.hidden = false; tf.id.value = x.id; tf.who.value = `${x.first_name} ${x.last_name}`; tf.job_title.value = x.job_title || ''; tf.certs.value = (x.certifications || []).join(', '); window.scrollTo(0, 0) })
      document.querySelectorAll('[data-lab]').forEach(b => b.onclick = async () => { const { error } = await sb.from('contacts').update({ label: b.dataset.to }).eq('id', b.dataset.lab); error ? alert(error.message) : renderAdmin(ctx, 'agents') }) }
    app.innerHTML = head + `<form class="card" id="tf" hidden><h3 style="margin-top:0">Title and certifications</h3><input type="hidden" name="id"><label>Agent</label><input name="who" disabled><label>Title (shows on their directory card)</label><input name="job_title" placeholder="Agent, Team Leader, Broker…"><label>Certifications (commas)</label><input name="certs"><p><button>Save</button></p><p id="msg"></p></form>` + (isFull ? `<form class="card" id="f"><h3 style="margin-top:0">Add an agent</h3><label>First name</label><input name="first_name" required><label>Last name</label><input name="last_name" required><label>Email (their KW or login email)</label><input type="email" name="email" required><p><button>Add and activate</button></p><p id="msg"></p></form>` : '') + `<div class="bar"><input id="q" type="search" placeholder="Search agents"></div><div id="list"></div>`
    document.getElementById('q').oninput = e => draw(e.target.value); draw('')
    document.getElementById('tf').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); const { error } = await sb.from('contacts').update({ job_title: f.job_title || null, certifications: f.certs.split(',').map(x => x.trim()).filter(Boolean) }).eq('id', f.id); error ? msg(error.message, 1) : renderAdmin(ctx, 'agents') }
    document.getElementById('f')?.addEventListener('submit', async ev => { ev.preventDefault(); const f = fv(ev.target); const { error } = await sb.from('contacts').insert({ first_name: f.first_name, last_name: f.last_name, email: f.email.toLowerCase().trim(), label: 'active_agent', source: 'admin_added' }); error ? msg(error.message, 1) : renderAdmin(ctx, 'agents') })
  }

  if (tab === 'roles' && isSuper) {
    const { data } = await sb.from('admin_roles').select('contact_id,role,granted_at,contacts(first_name,last_name,email)')
    const names = { super_user: 'Super user', full_admin: 'Full admin', content_admin: 'Content admin' }
    app.innerHTML = head + `<form class="card" id="f"><h3 style="margin-top:0">Give someone admin access</h3><label>Their email (must already be an agent)</label><input type="email" name="email" required><label>Role</label><select name="role"><option value="content_admin">Content admin: events, RSVPs, videos, partners, links</option><option value="full_admin">Full admin: all of that plus accounts and email</option><option value="super_user">Super user (maximum two)</option></select><p><button>Grant</button></p><p id="msg"></p></form>
      <h2>Current admins</h2>${(data || []).map(a => `<div class="tl"><time>${names[a.role]}</time><div><b>${esc(a.contacts?.first_name || '')} ${esc(a.contacts?.last_name || '')}</b> <span class="muted small">${esc(a.contacts?.email || '')}</span><br><button class="ghost" data-rev="${a.contact_id}">Remove admin access</button></div></div>`).join('')}`
    document.getElementById('f').onsubmit = async ev => { ev.preventDefault(); const f = fv(ev.target); const { data: c } = await sb.from('contacts').select('id').eq('email', f.email.toLowerCase().trim()).maybeSingle(); if (!c) return msg('No agent has that email.', 1); const { error } = await sb.rpc('grant_admin_role', { p_contact: c.id, p_role: f.role }); error ? msg(error.message, 1) : renderAdmin(ctx, 'roles') }
    document.querySelectorAll('[data-rev]').forEach(b => b.onclick = async () => { if (!confirm('Remove admin access for this person?')) return; const { error } = await sb.rpc('revoke_admin_role', { p_contact: b.dataset.rev }); error ? alert(error.message) : renderAdmin(ctx, 'roles') })
  }
}
