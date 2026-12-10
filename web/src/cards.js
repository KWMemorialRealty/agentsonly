// Card authorization form + the Accounting inbox. Card numbers and security codes are encrypted by an edge function,
// never read directly by the browser, and automatically deleted after 7 days (or as soon as Accounting marks them entered).
export async function renderCardForm(ctx) {
  const { sb, app, esc, me, need, lockedNote } = ctx
  if (!need()) return
  if (!me) { app.innerHTML = `<div class="ph"><div><h1>Card Authorization Form</h1></div></div>${lockedNote('Sign in to submit a card authorization.')}`; return }
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })
  const yr = new Date().getFullYear()
  app.innerHTML = `<div class="ph"><div><h1>Card Authorization Form</h1><p class="sub">Authorize KW Memorial to charge a card. Only the Accounting team can see the card details, and they are deleted automatically within 7 days.</p></div></div>
  <form class="card" id="cf" autocomplete="on" style="max-width:640px">
    <label>Full name on card</label><input name="full_name" autocomplete="cc-name" required>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px"><div><label>Date</label><input type="date" name="auth_date" value="${today}" required></div><div><label>Card type</label><select name="card_type" required><option value="">Choose…</option><option>Visa</option><option>Mastercard</option><option>American Express</option><option>Discover</option></select></div></div>
    <label>What is this for?</label><input name="purpose" placeholder="e.g. monthly fees, class, marketing order">
    <label>Card number</label><input name="card_number" inputmode="numeric" autocomplete="cc-number" maxlength="23" required>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:0 10px"><div><label>Month</label><select name="exp_month" autocomplete="cc-exp-month" required><option value="">MM</option>${Array.from({ length: 12 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></div><div><label>Year</label><select name="exp_year" autocomplete="cc-exp-year" required><option value="">YYYY</option>${Array.from({ length: 12 }, (_, i) => `<option>${yr + i}</option>`).join('')}</select></div><div><label>CVV</label><input name="cvv" inputmode="numeric" autocomplete="cc-csc" maxlength="4" required></div><div><label>Zip</label><input name="zip" autocomplete="postal-code" maxlength="10" required></div></div>
    <label>Signature</label><canvas id="sig" width="600" height="160" style="width:100%;max-width:600px;height:160px;border:1px solid #ccc;border-radius:8px;background:#fff;touch-action:none"></canvas>
    <p class="small muted" style="margin:4px 0">Draw with your finger or mouse, or type your full name below. <button type="button" class="ghost" id="sclr">Clear</button></p>
    <label>Or type your full name as your signature</label><input name="signature_name">
    <label style="display:flex;gap:8px;align-items:flex-start;margin-top:12px"><input type="checkbox" name="agree" style="width:auto;margin-top:3px" required> <span>I authorize Keller Williams Memorial to charge the card above for the purpose stated. I am the cardholder or am authorized to use this card.</span></label>
    <p><button>Submit authorization</button></p><p id="msg"></p></form>`
  const cv = document.getElementById('sig'), g = cv.getContext('2d'); let drawing = false, inked = false
  g.lineWidth = 2.5; g.lineCap = 'round'; g.strokeStyle = '#111'
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height] }
  cv.onpointerdown = e => { drawing = true; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y) }
  cv.onpointermove = e => { if (!drawing) return; const [x, y] = pos(e); g.lineTo(x, y); g.stroke(); inked = true }
  cv.onpointerup = () => { drawing = false }
  document.getElementById('sclr').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); inked = false }
  document.getElementById('cf').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target, m = document.getElementById('msg'), btn = f.querySelector('button:not([type])')
    const v = Object.fromEntries(new FormData(f)); m.className = ''; m.textContent = 'Sending…'; btn.disabled = true
    const { data, error } = await sb.functions.invoke('card-submit', { body: { ...v, agree: !!v.agree, signature_png: inked ? cv.toDataURL('image/png') : null } })
    btn.disabled = false
    let msg = data?.error; if (!msg && error) { try { msg = (await error.context.json()).error } catch { msg = error.message } }
    if (msg) { m.className = 'err'; m.textContent = msg; return }
    f.reset(); g.clearRect(0, 0, cv.width, cv.height); inked = false
    m.className = 'ok'; m.textContent = 'Thank you. Your authorization was sent to Accounting. The card details are encrypted and will be deleted automatically.'
  }
}

export async function renderCardInbox(ctx) {
  const { sb, app, esc, me, need, d } = ctx
  if (!need()) return
  const { data: ok } = me ? await sb.rpc('can_view_cards') : { data: false }
  if (!ok) { app.innerHTML = '<h1>Card forms</h1><div class="card">This area is for the Accounting team.</div>'; return }
  const { data } = await sb.from('card_authorizations').select('*').order('submitted_at', { ascending: false }).limit(100)
  const fdt = s => new Date(s).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  app.innerHTML = `<div class="ph"><div><h1>Card forms</h1><p class="sub">Card details are encrypted. Reveal them only when you are entering them, then mark the form entered to delete the details right away. Anything left is deleted automatically after 7 days. Every reveal is logged.</p></div></div>
    ${(data || []).map(r => `<div class="card" data-id="${r.id}"><b>${esc(r.full_name)}</b> <span class="tag">${r.status === 'processed' ? 'entered' : r.purged_at ? 'deleted' : 'new'}</span><br>
      <span class="muted small">${esc(r.card_type)} ending ${esc(r.last4)} · exp ${r.exp_month}/${r.exp_year} · zip ${esc(r.zip)} · authorized ${esc(r.auth_date)} · sent ${fdt(r.submitted_at)}${r.purged_at ? '' : ' · auto-deletes ' + fdt(r.expires_at)}</span>
      ${r.purpose ? `<br>For: ${esc(r.purpose)}` : ''}<br>${r.signature_png ? `<img src="${esc(r.signature_png)}" alt="Signature" style="height:48px;background:#fff;border:1px solid #eee;border-radius:6px">` : ''} ${r.signature_name ? `<span class="small">Signed: <i>${esc(r.signature_name)}</i></span>` : ''}
      ${r.purged_at ? '' : `<p><button class="ghost" data-show="${r.id}">Show card number and CVV</button> <button class="ghost" data-done="${r.id}">Entered. Delete card details now</button></p><p class="rv" style="font-family:monospace;font-size:16px"></p>`}</div>`).join('') || '<div class="card muted">No card forms yet.</div>'}`
  const call = async (id, action) => { const { data: r, error } = await sb.functions.invoke('card-reveal', { body: { id, action } }); let msg = r?.error; if (!msg && error) { try { msg = (await error.context.json()).error } catch { msg = error.message } } return msg ? { error: msg } : r }
  document.querySelectorAll('[data-show]').forEach(b => b.onclick = async () => { const out = b.closest('.card').querySelector('.rv'); out.textContent = '…'; const r = await call(b.dataset.show, 'reveal'); if (r.error) { out.textContent = r.error; return } out.textContent = `Card ${r.number}   CVV ${r.cvv}`; setTimeout(() => { out.textContent = '' }, 60000) })
  document.querySelectorAll('[data-done]').forEach(b => b.onclick = async () => { if (!confirm('Delete the card number and CVV for this form now? This cannot be undone.')) return; const r = await call(b.dataset.done, 'processed'); if (r.error) alert(r.error); else renderCardInbox(ctx) })
}
