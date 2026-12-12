// Agent-to-agent and leadership messages. Sent as email by the email-send function.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))


// Link picker shared by both message forms. Returns { html, get() }.
async function linkPicker(sb, me, admin) {
  const groups = []
  const [{ data: oh }, { data: om }] = await Promise.all([
    sb.from('oh_listings').select('address,city').eq('contact_id', me.id).eq('status', 'active').limit(30),
    sb.from('off_market_posts').select('kind,payload').eq('contact_id', me.id).eq('status', 'active').limit(30)])
  const kind = k => String(k || 'post').replace(/_/g, ' ')
  const mineOpts = [...(oh || []).map(x => ['Open house: ' + x.address + (x.city ? ', ' + x.city : ''), '#/openhouses']), ...(om || []).map(x => ['Exclusive: ' + kind(x.kind) + (x.payload?.neighborhood ? ' in ' + x.payload.neighborhood : ''), '#/offmarket'])]
  if (mineOpts.length) groups.push(['My posts', mineOpts])
  if (admin) {
    const [{ data: pg }, { data: dp }, { data: ev }, { data: dc }, { data: cs }] = await Promise.all([
      sb.from('site_pages').select('slug,title').order('title'), sb.from('departments').select('slug,name').eq('active', true).order('sort_order'),
      sb.from('events').select('slug,title,starts_at').gte('ends_at', new Date().toISOString()).order('starts_at').limit(60),
      sb.from('documents').select('id,title').order('title').limit(300), sb.from('courses').select('id,title').eq('published', true).order('title').limit(200)])
    groups.push(['Pages', (pg || []).map(x => [x.title || x.slug, '#/page/' + x.slug])],
      ['Departments and divisions', (dp || []).map(x => [x.name, '#/dept/' + x.slug])],
      ['Events', (ev || []).map(x => [x.title, '#/event/' + x.slug])],
      ['Documents', (dc || []).map(x => [x.title, '#/doc/' + x.id])],
      ['Courses', (cs || []).map(x => [x.title, '#/course/' + x.id])],
      ['Main pages', [['Calendar', '#/calendar'], ['Events', '#/events'], ['Open House Exchange', '#/openhouses'], ['Memorial Exclusives', '#/offmarket'], ['Reserve a room', '#/reserve'], ['Directory', '#/agents'], ['Resources', '#/help'], ['Courses', '#/courses'], ['Training Videos', '#/videos']]])
  }
  const opts = []; groups.forEach(([g, items]) => { if (items.length) opts.push(`<optgroup label="${esc(g)}">${items.map(([t, u]) => `<option value="${opts.length}|${esc(u)}">${esc(t)}</option>`).join('')}</optgroup>`) })
  const chosen = []
  const html = (id) => `<label>Add a link${admin ? ' (page, event, document, course…)' : ' to one of your posts'}</label><div style="display:flex;gap:8px;flex-wrap:wrap"><select id="${id}sel" style="flex:1;min-width:200px"><option value="">${opts.length ? 'Choose…' : 'You have no active posts to link'}</option>${opts.join('')}</select><button type="button" class="ghost" id="${id}add">Add</button></div>
    ${admin ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><input id="${id}cl" placeholder="Or a web address (https://…)" style="flex:2;min-width:180px"><input id="${id}cn" placeholder="Button text" style="flex:1;min-width:120px"><button type="button" class="ghost" id="${id}cadd">Add</button></div>` : ''}
    <div id="${id}chips" class="chips" style="margin-top:8px"></div>`
  const wire = (root, id) => {
    const draw = () => { root.querySelector('#' + id + 'chips').innerHTML = chosen.map((c, i) => `<span class="chip on">${esc(c.label)} <button type="button" data-rm="${i}" aria-label="Remove" style="all:unset;cursor:pointer;margin-left:6px">✕</button></span>`).join(''); root.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { chosen.splice(+b.dataset.rm, 1); draw() }) }
    root.querySelector('#' + id + 'add').onclick = () => {
      const sel = root.querySelector('#' + id + 'sel'); if (!sel.value || chosen.length >= 5) return
      const o = sel.selectedOptions[0]; const url = sel.value.split('|').slice(1).join('|'); if (!chosen.some(c => c.url === url && c.label === o.textContent)) chosen.push({ label: o.textContent.replace(/^(Open house|Exclusive): /, m => m).slice(0, 80), url }); sel.value = ''; draw()
    }
    root.querySelector('#' + id + 'cadd')?.addEventListener('click', () => {
      const u = root.querySelector('#' + id + 'cl').value.trim(), n = root.querySelector('#' + id + 'cn').value.trim()
      if (!/^https:\/\/\S+$/i.test(u) || !n || chosen.length >= 5) return; chosen.push({ label: n.slice(0, 80), url: u }); root.querySelector('#' + id + 'cl').value = ''; root.querySelector('#' + id + 'cn').value = ''; draw()
    })
  }
  return { html, wire, get: () => chosen.slice() }
}

export async function openCompose(c) {
  const { sb, me } = c
  if (!me) { location.hash = '#/login'; return }
  const { data: left } = await sb.rpc('msg_remaining')
  document.getElementById('msgdlg')?.remove()
  const dlg = document.createElement('dialog'); dlg.id = 'msgdlg'; dlg.className = 'annpop'
  const out = left <= 0
  const lp = await linkPicker(sb, me, false)
  dlg.innerHTML = `<form class="annpopin" method="dialog"><h2 style="display:block;margin:0 0 6px">Message the Market Center</h2>
    <p class="muted small" style="margin:0 0 12px">Goes by email to every active agent who has agent messages turned on. It shows as sent from you, and replies come straight to you. Everyone can switch these off in Settings.</p>
    ${out ? '<p><b>You have used your 2 messages for this week.</b> Your count starts over on Monday.</p>' : `<p class="small" style="margin:0 0 8px"><b>${left}</b> of 2 messages left this week (the count starts over every Monday).</p>
    <label for="mcs">Subject</label><input id="mcs" maxlength="120" required placeholder="What is this about?">
    <label for="mcb">Message</label><textarea id="mcb" rows="7" maxlength="3000" required placeholder="Keep it short and useful: a buyer need, a listing, a referral ask, a thank you."></textarea>
    ${lp.html('mcl')}<p class="muted small">Please keep messages to real estate business. Leadership can remove sending access from anyone who misuses it.</p>`}
    <p id="mcm" class="small"></p><p style="display:flex;gap:10px;flex-wrap:wrap;margin:0">${out ? '' : '<button type="button" id="mcsend">Send to all agents</button>'}<button type="button" class="ghost" id="mcx">${out ? 'Close' : 'Cancel'}</button></p></form>`
  document.body.appendChild(dlg); dlg.showModal(); if (!out) lp.wire(dlg, 'mcl')
  dlg.querySelector('#mcx').onclick = () => { dlg.close(); dlg.remove() }
  const b = dlg.querySelector('#mcsend'); if (!b) return
  b.onclick = async () => {
    const s = dlg.querySelector('#mcs').value, t = dlg.querySelector('#mcb').value, m = dlg.querySelector('#mcm')
    if (s.trim().length < 3 || t.trim().length < 10) { m.textContent = 'Add a subject and a message first.'; return }
    if (!confirm('Send this to all active agents? It cannot be unsent.')) return
    b.disabled = true; m.textContent = 'Sending…'
    const { data, error } = await sb.rpc('send_agent_message', { p_subject: s, p_body: t, p_links: lp.get() })
    if (error) { m.textContent = error.message; b.disabled = false; return }
    dlg.querySelector('form').innerHTML = `<h2 style="display:block;margin:0 0 8px">Sent</h2><p>Your message is on its way to ${data} agents. Replies will come to you by email.</p><p><button type="button" id="mcx2">Done</button></p>`
    dlg.querySelector('#mcx2').onclick = () => { dlg.close(); dlg.remove() }
  }
}

export async function renderSend(c, head) {
  const { sb, app, me } = c
  const lp = await linkPicker(sb, me, true)
  const { data: staff } = await sb.from('contacts').select('id,first_name,last_name,staff_title,job_title').not('staff_group', 'is', null).order('last_name')
  const { data: past } = await sb.from('agent_messages').select('subject,recipients,created_at,kind,sender:contacts!agent_messages_sender_id_fkey(first_name,last_name)').order('created_at', { ascending: false }).limit(25)
  const fd = d => new Date(d).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  app.innerHTML = head + `<form class="card" id="lmf"><h3 style="margin-top:0">Send an email to all active agents</h3>
    <p class="muted small">Shows as sent from you, replies come to you, and agents can turn leadership messages off in Settings. Use it for things every agent needs to know.</p>
    <label for="lms">Subject</label><input id="lms" maxlength="120" required><label for="lmb">Message</label><textarea id="lmb" rows="9" maxlength="5000" required></textarea>
    ${lp.html('lm')}
    <label>Who should replies go to?</label><details class="fold"><summary style="cursor:pointer"><span id="rtl">Me (default)</span></summary><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:4px 12px;margin-top:8px">${(staff || []).map(p => `<label style="display:flex;gap:8px;align-items:center;margin:0;font-weight:500"><input type="checkbox" class="rtc" value="${p.id}" style="width:auto;margin:0"> ${esc(p.first_name)} ${esc(p.last_name)}</label>`).join('')}</div></details>
    <p class="muted small" style="margin-top:6px">Pick one person or several. Replies go to everyone you pick. If you pick no one, replies come to you.</p>
    <p><button>Send to all agents</button> <span id="lmm" class="small"></span></p></form>
    <h3>Recent messages</h3>${(past || []).map(r => `<div class="card"><b>${esc(r.subject)}</b><br><span class="muted small">${esc(r.sender ? r.sender.first_name + ' ' + r.sender.last_name : '')} · ${r.kind === 'leadership' ? 'Leadership' : 'Agent'} · ${fd(r.created_at)} · ${r.recipients} sent</span></div>`).join('') || '<p class="muted">Nothing sent yet.</p>'}`
  lp.wire(document, 'lm')
  const rtl = () => { const n = [...document.querySelectorAll('.rtc:checked')].map(x => x.parentElement.textContent.trim()); document.getElementById('rtl').textContent = n.length ? n.join(', ') : 'Me (default)' }
  document.querySelectorAll('.rtc').forEach(x => x.onchange = rtl)
  document.getElementById('lmf').onsubmit = async e => {
    e.preventDefault(); const m = document.getElementById('lmm')
    if (!confirm('Send this to all active agents? It cannot be unsent.')) return
    m.textContent = 'Sending…'
    const { data, error } = await sb.rpc('send_leader_message', { p_subject: document.getElementById('lms').value, p_body: document.getElementById('lmb').value, p_links: lp.get(), p_reply_to: [...document.querySelectorAll('.rtc:checked')].map(x => x.value) })
    if (error) { m.textContent = error.message; return }
    renderSend(c, head); setTimeout(() => { const x = document.getElementById('lmm'); if (x) x.textContent = `Sent to ${data} agents.` }, 50)
  }
}
