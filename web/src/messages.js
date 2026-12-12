// Agent-to-agent and leadership messages. Sent as email by the email-send function.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export async function openCompose(c) {
  const { sb, me } = c
  if (!me) { location.hash = '#/login'; return }
  const { data: left } = await sb.rpc('msg_remaining')
  document.getElementById('msgdlg')?.remove()
  const dlg = document.createElement('dialog'); dlg.id = 'msgdlg'; dlg.className = 'annpop'
  const out = left <= 0
  dlg.innerHTML = `<form class="annpopin" method="dialog"><h2 style="display:block;margin:0 0 6px">Message the Market Center</h2>
    <p class="muted small" style="margin:0 0 12px">Goes by email to every active agent who has agent messages turned on. It shows as sent from you, and replies come straight to you. Everyone can switch these off in Settings.</p>
    ${out ? '<p><b>You have used your 2 messages for this week.</b> You can send again in a few days.</p>' : `<p class="small" style="margin:0 0 8px"><b>${left}</b> of 2 messages left this week.</p>
    <label for="mcs">Subject</label><input id="mcs" maxlength="120" required placeholder="What is this about?">
    <label for="mcb">Message</label><textarea id="mcb" rows="7" maxlength="3000" required placeholder="Keep it short and useful: a buyer need, a listing, a referral ask, a thank you."></textarea>
    <p class="muted small">Please keep messages to real estate business. Leadership can remove sending access from anyone who misuses it.</p>`}
    <p id="mcm" class="small"></p><p style="display:flex;gap:10px;flex-wrap:wrap;margin:0">${out ? '' : '<button type="button" id="mcsend">Send to all agents</button>'}<button type="button" class="ghost" id="mcx">${out ? 'Close' : 'Cancel'}</button></p></form>`
  document.body.appendChild(dlg); dlg.showModal()
  dlg.querySelector('#mcx').onclick = () => { dlg.close(); dlg.remove() }
  const b = dlg.querySelector('#mcsend'); if (!b) return
  b.onclick = async () => {
    const s = dlg.querySelector('#mcs').value, t = dlg.querySelector('#mcb').value, m = dlg.querySelector('#mcm')
    if (s.trim().length < 3 || t.trim().length < 10) { m.textContent = 'Add a subject and a message first.'; return }
    if (!confirm('Send this to all active agents? It cannot be unsent.')) return
    b.disabled = true; m.textContent = 'Sending…'
    const { data, error } = await sb.rpc('send_agent_message', { p_subject: s, p_body: t })
    if (error) { m.textContent = error.message; b.disabled = false; return }
    dlg.querySelector('form').innerHTML = `<h2 style="display:block;margin:0 0 8px">Sent</h2><p>Your message is on its way to ${data} agents. Replies will come to you by email.</p><p><button type="button" id="mcx2">Done</button></p>`
    dlg.querySelector('#mcx2').onclick = () => { dlg.close(); dlg.remove() }
  }
}

export async function renderSend(c, head) {
  const { sb, app } = c
  const { data: past } = await sb.from('agent_messages').select('subject,recipients,created_at,kind,sender:contacts!agent_messages_sender_id_fkey(first_name,last_name)').order('created_at', { ascending: false }).limit(25)
  const fd = d => new Date(d).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  app.innerHTML = head + `<form class="card" id="lmf"><h3 style="margin-top:0">Send an email to all active agents</h3>
    <p class="muted small">Shows as sent from you, replies come to you, and agents can turn leadership messages off in Settings. Use it for things every agent needs to know.</p>
    <label for="lms">Subject</label><input id="lms" maxlength="120" required><label for="lmb">Message</label><textarea id="lmb" rows="9" maxlength="5000" required></textarea>
    <p><button>Send to all agents</button> <span id="lmm" class="small"></span></p></form>
    <h3>Recent messages</h3>${(past || []).map(r => `<div class="card"><b>${esc(r.subject)}</b><br><span class="muted small">${esc(r.sender ? r.sender.first_name + ' ' + r.sender.last_name : '')} · ${r.kind === 'leadership' ? 'Leadership' : 'Agent'} · ${fd(r.created_at)} · ${r.recipients} sent</span></div>`).join('') || '<p class="muted">Nothing sent yet.</p>'}`
  document.getElementById('lmf').onsubmit = async e => {
    e.preventDefault(); const m = document.getElementById('lmm')
    if (!confirm('Send this to all active agents? It cannot be unsent.')) return
    m.textContent = 'Sending…'
    const { data, error } = await sb.rpc('send_leader_message', { p_subject: document.getElementById('lms').value, p_body: document.getElementById('lmb').value })
    if (error) { m.textContent = error.message; return }
    renderSend(c, head); setTimeout(() => { const x = document.getElementById('lmm'); if (x) x.textContent = `Sent to ${data} agents.` }, 50)
  }
}
