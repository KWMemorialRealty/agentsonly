// Exclusives = the Off Market board: off-market, coming soon, needs a push, buyer wants and events.
const KINDS = [['off_market', 'Off-market'], ['coming_soon', 'Coming soon'], ['new_listing', 'New listing'], ['price_reduction', 'Price reduction'], ['needs_push', 'Needs a push'], ['buyer', 'Buyer'], ['event', 'Event']]
const KL = Object.fromEntries(KINDS)
const FEATURES = ['Elevator', 'Generator', 'Hot tub', 'Pool', 'One-story', 'Cash-friendly', 'Acreage', 'Updated kitchen', 'Gated', 'Guest house']
const HOODS = ['Bellaire', 'Briargrove', 'Bunker Hill Village', 'Energy Corridor', 'Frostwood', 'Galleria / Uptown', 'Hedwig Village', 'Heights', 'Hockley', 'Hudson Forest', 'Hunters Creek Village', 'Memorial', 'Memorial Park', 'Memorial Villages', 'Montrose', 'Parkview/Bayou', 'Piney Point Village', 'Rice Military', 'River Oaks', 'Spring Branch', 'Spring Valley Village', 'Tanglewood', 'West University', 'Westchase']
const ZIPS = ['77003', '77005', '77007', '77008', '77019', '77024', '77025', '77027', '77041', '77042', '77043', '77055', '77056', '77057', '77063', '77077', '77079', '77094', '77098', '77401']
const BUYER_TYPES = ['Cash', 'Pre-approved', 'Needs to sell first', '1031', 'Other']
const PTYPES = ['Any', 'Single-family', 'Townhome', 'Condo', 'Land']
const TIMES = ['Ready now', '30–60 days', '60+ days']
const STAYS = [7, 14, 30, 60]
const short = n => n == null || n === '' ? '' : n >= 1e6 ? '$' + +(n / 1e6).toFixed(2) + 'M' : n >= 1000 ? '$' + Math.round(n / 1000) + 'K' : '$' + n
const dayMs = 864e5

export async function renderOffMarket(c, tab = 'posts') {
  const { sb, app, esc, safeUrl, d, me, need, lockedNote } = c
  if (!need()) return
  const { data: raw } = await sb.from('om_posts').select('*,contacts(first_name,last_name,phone,email,photo_url)').neq('status', 'removed').order('created_at', { ascending: false }).limit(500)
  const now = Date.now()
  const all = (raw || []).filter(p => me && p.contact_id === me.id ? true : new Date(p.expires_at) > now)
  const posts = all.filter(p => new Date(p.expires_at) > now)
  const mine = all.filter(p => me && p.contact_id === me.id)
  const f = { kind: '', hood: '', zip: '', agent: '', feat: '' }
  const agents = [...new Map(posts.map(p => [p.contact_id, `${p.contacts?.first_name || ''} ${p.contacts?.last_name || ''}`.trim()])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const priceOf = p => p.kind === 'price_reduction' && p.old_price ? `${short(p.old_price)} → ${short(p.new_price)}` : p.price_mode === 'hide' ? 'Price on request' : p.price_mode === 'range' ? `${short(p.price_low)}–${short(p.price_high)}` : short(p.price_low)
  const places = p => p.kind === 'buyer' ? [...(p.neighborhoods || []), ...(p.zips || [])] : [p.neighborhood, p.zip]
  const matches = p => p.kind === 'buyer'
    ? posts.filter(h => ['off_market', 'coming_soon', 'new_listing', 'price_reduction', 'needs_push'].includes(h.kind) && h.contact_id !== p.contact_id && ((p.neighborhoods || []).includes(h.neighborhood) || (p.zips || []).includes(h.zip)) && (h.price_low == null || p.price_high == null || h.price_low <= p.price_high))
    : posts.filter(b => b.kind === 'buyer' && b.contact_id !== p.contact_id && ((b.neighborhoods || []).includes(p.neighborhood) || (b.zips || []).includes(p.zip)) && (p.price_low == null || b.price_high == null || p.price_low <= b.price_high))
  const keep = p => (!f.kind || p.kind === f.kind) && (!f.hood || places(p).includes(f.hood)) && (!f.zip || places(p).includes(f.zip)) && (!f.agent || p.contact_id === f.agent) && (!f.feat || (p.features || []).includes(f.feat))
  const stale = p => now - new Date(p.last_confirmed_at) > 14 * dayMs
  const upTo = p => 'Up through ' + d(p.expires_at, { month: 'short', day: 'numeric' })
  const card = (p, own) => {
    const a = p.contacts || {}; const nm = `${a.first_name || ''} ${a.last_name || ''}`.trim(); const m = matches(p)
    const stats = [p.beds != null ? `${p.beds} bd` : '', p.baths != null ? `${p.baths} ba` : '', p.sqft ? `${p.sqft.toLocaleString()} sf` : ''].filter(Boolean).join(' · ')
    const head = p.kind === 'event'
      ? `<h3 style="margin:6px 0 2px">${esc(p.event_name)}</h3><div class="muted small">${p.event_date ? d(p.event_date + 'T12:00:00Z', { weekday: 'short', month: 'short', day: 'numeric' }) : ''}${p.event_time ? ' · ' + esc(p.event_time) : ''}${p.event_where ? ' · ' + esc(p.event_where) : ''}${p.neighborhood ? ' · ' + esc(p.neighborhood) : ''}</div>`
      : p.kind === 'buyer'
        ? `<div class="lbl2" style="margin:8px 0 0">${esc(p.buyer_type || '')} · Buyer</div><div class="small muted">${esc(p.timeline || '')}</div><div class="small"><b>LOOKING IN</b><br>${[...(p.neighborhoods || []), ...(p.zips || [])].map(esc).join(', ')}</div><div class="small"><b>BUDGET</b><br>${short(p.price_low) ? short(p.price_low) + '–' : 'Up to '}${short(p.price_high)}</div><div class="small">${[p.property_type, p.min_beds ? p.min_beds + '+ bd' : '', p.min_baths ? p.min_baths + '+ ba' : ''].filter(x => x && x !== 'Any').map(esc).join(' · ')}</div>`
        : `<h3 style="margin:6px 0 2px">${esc(p.neighborhood || '')}</h3><div class="muted small">${esc(p.zip || '')}${p.kind === 'coming_soon' && p.expected_list_date ? ' · Lists ' + d(p.expected_list_date + 'T12:00:00Z', { month: 'short', day: 'numeric' }) : ''}</div><div style="font-weight:800;font-size:20px;margin:4px 0">${esc(priceOf(p))}</div><div class="small muted">${esc(stats)}</div>`
    return `<div class="card" ${stale(p) ? 'style="opacity:.85"' : ''}><div><span class="pill ${p.kind === 'buyer' || p.kind === 'event' ? 'soft' : ''}">${KL[p.kind]}</span>${['new_listing', 'price_reduction', 'needs_push'].includes(p.kind) ? ' <span class="tag">On market</span>' : ''}${new Date(p.expires_at) <= now ? ' <span class="tag">Expired</span>' : ''}</div>
      ${p.photo_url ? `<img class="th" src="${esc(p.photo_url)}" alt="" loading="lazy" style="margin-top:10px">` : ''}${head}
      <div style="margin:6px 0">${(p.features || []).map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>${p.note ? `<p class="small">${esc(p.note)}</p>` : ''}${p.link ? `<a class="small" href="${esc(safeUrl(p.link))}" target="_blank" rel="noopener"><u>${p.kind === 'event' ? 'Details / RSVP' : 'View listing / photos'}</u></a>` : ''}
      ${stale(p) ? `<p class="small" style="color:#9a5b00">Not confirmed in 14+ days. May be ${p.kind === 'buyer' ? 'filled' : 'gone'}.</p>` : ''}
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:10px;margin-top:8px"><span class="av" style="width:34px;height:34px;font-size:12px;cursor:default">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="">` : esc(((a.first_name || '?')[0] + (a.last_name || '')[0]).toUpperCase())}</span><span class="small"><b>${esc(nm)}</b><br><span class="muted">KW Memorial</span></span>
        <span style="margin-left:auto;display:flex;gap:6px">${a.phone ? `<a class="btn ghost" href="tel:${esc(a.phone)}">Call</a><a class="btn ghost" href="sms:${esc(a.phone)}">Text</a>` : ''}${a.email ? `<a class="btn ghost" href="mailto:${esc(a.email)}">Email</a>` : ''}</span></div>
      ${p.kind !== 'event' ? `<details style="margin-top:8px"><summary class="small" style="cursor:pointer;font-weight:600">${m.length} matching ${p.kind === 'buyer' ? 'homes' : 'buyers'}</summary>${m.map(x => `<div class="small" style="padding:4px 0">${x.kind === 'buyer' ? `${esc(x.buyer_type || '')} buyer · ${[...(x.neighborhoods || []), ...(x.zips || [])].map(esc).join(', ')} · up to ${short(x.price_high)}` : `${esc(x.neighborhood || '')} ${esc(x.zip || '')} · ${esc(priceOf(x))}`} · ${esc(x.contacts?.first_name || '')} ${esc(x.contacts?.last_name || '')}</div>`).join('') || '<div class="small muted">None yet.</div>'}</details>` : ''}
      <div class="muted small" style="margin-top:6px">${upTo(p)}</div>
      ${own ? `<p style="margin:8px 0 0"><button class="ghost" data-conf="${p.id}">Still available</button> <button class="ghost" data-renew="${p.id}">Renew</button> <button class="ghost" data-del="${p.id}">Take down</button></p>` : ''}</div>`
  }
  const dlg = () => document.getElementById('dlg')
  const msg = (t, bad) => { const m = document.getElementById('msg'); if (m) { m.textContent = t; m.className = bad ? 'err' : 'ok' } }
  const sel = (id, label, arr, pairs) => `<div style="flex:1;min-width:150px"><label for="${id}">${label}</label><select id="${id}"><option value="">${label === 'Post type' ? 'All post types' : 'All'}</option>${pairs ? arr.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('') : arr.map(x => `<option>${esc(x)}</option>`).join('')}</select></div>`
  const draw = () => {
    const list = (tab === 'mine' ? mine : posts).filter(keep)
    document.getElementById('pane').innerHTML = `<div class="bar noprint" style="align-items:end">${sel('fk', 'Post type', KINDS, true)}${sel('fh', 'Neighborhood', HOODS)}${sel('fz', 'ZIP code', ZIPS)}${sel('fa', 'Agent', agents, true)}${sel('ff', 'Features', FEATURES)}</div><div class="grid">${list.map(p => card(p, me && p.contact_id === me.id)).join('') || '<p class="muted">Nothing here yet.</p>'}</div>`
    ;[['fk', 'kind'], ['fh', 'hood'], ['fz', 'zip'], ['fa', 'agent'], ['ff', 'feat']].forEach(([id, k]) => { const e = document.getElementById(id); e.value = f[k]; e.onchange = () => { f[k] = e.value; draw() } })
    const upd = (id, patch) => async () => { const { error } = await sb.from('om_posts').update(patch(all.find(x => x.id === id))).eq('id', id); error ? alert(error.message) : renderOffMarket(c, tab) }
    document.querySelectorAll('[data-conf]').forEach(b => b.onclick = upd(b.dataset.conf, () => ({ last_confirmed_at: new Date().toISOString() })))
    document.querySelectorAll('[data-renew]').forEach(b => b.onclick = upd(b.dataset.renew, p => { const max = new Date(p.created_at).getTime() + 60 * dayMs - 6e4; return { expires_at: new Date(Math.min(max, Math.max(now, new Date(p.expires_at).getTime()) + p.stays_days * dayMs)).toISOString(), last_confirmed_at: new Date().toISOString() } }))
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Take this post down?')) upd(b.dataset.del, () => ({ status: 'removed' }))() })
  }
  const chk = (name, arr, max) => `<div class="chips" data-max="${max || ''}">${arr.map(x => `<label class="chip" style="margin:0;font-weight:600"><input type="checkbox" name="${name}" value="${esc(x)}" style="width:auto;padding:0"> ${esc(x)}</label>`).join('')}</div>`
  const num = (n, l, ph = '', req) => `<div><label>${l}${req ? ' *' : ''}</label><input name="${n}" type="number" min="0" step="any" placeholder="${ph}" ${req ? 'required' : ''}></div>`
  const combo = (n, l, list, req) => `<div><label>${l}${req ? ' *' : ''}</label><input name="${n}" list="dl_${n}" autocomplete="off" ${req ? 'required' : ''}><datalist id="dl_${n}">${list.map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist></div>`
  const priceBlock = () => `<label>Price *</label><div class="chips" id="pm">${[['exact', 'Exact price'], ['range', 'Price range'], ['hide', 'Hide price']].map(([v, l], i) => `<label class="chip ${i === 1 ? 'on' : ''}" style="margin:0"><input type="radio" name="pm" value="${v}" ${i === 1 ? 'checked' : ''} style="display:none">${l}</label>`).join('')}</div><p class="muted small">Your choice. Off-market sellers are often private about price.</p><div id="pr" style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${num('low', 'Low', 'e.g. 400000', 1)}${num('high', 'High', 'e.g. 450000', 1)}</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0 12px">${num('beds', 'Beds')}${num('baths', 'Baths')}${num('sqft', 'Sq ft')}</div>`
  const tail = (okText) => `<label>Link to the listing or photos · optional</label><input name="link" type="url" placeholder="https://…"><label>Photo · optional, one photo</label><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"><label>One line for agents · optional</label><input name="note" maxlength="200">
    <label>Stays up for</label><div class="chips">${STAYS.map((n, i) => `<label class="chip ${i === 1 ? 'on' : ''}" style="margin:0"><input type="radio" name="stay" value="${n}" ${i === 1 ? 'checked' : ''} style="display:none">${n} days</label>`).join('')}</div><p class="muted small">The longest any post can stay up is 60 days, and you can renew it from My posts.</p>
    <label style="font-weight:500"><input type="checkbox" name="ok" required style="width:auto"> ${okText} *</label><p><button>Post it</button> <button type="button" class="ghost" id="cx">Cancel</button></p><p id="msg"></p>`
  const OKS = { seller: "I understand this is agents only, do not share publicly, and I have my seller's okay to share it inside KW Memorial.", buyer: "I understand this is agents only, do not share publicly, and I am not including the buyer's name, contact details or financials.", event: 'I understand this is agents only, do not share publicly.' }
  const forms = {
    seller: () => `${priceBlock()}<label>Selling points · optional · up to 5 · <span id="fc">0</span> picked</label>${chk('feat', FEATURES, 5)}`,
    off_market: () => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${combo('hood', 'Neighborhood', HOODS, 1)}${combo('zip', 'ZIP code', ZIPS, 1)}</div>` + forms.seller() + tail(OKS.seller),
    needs_push: () => forms.off_market(),
    new_listing: () => forms.off_market(),
    price_reduction: () => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${combo('hood', 'Neighborhood', HOODS, 1)}${combo('zip', 'ZIP code', ZIPS, 1)}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px"><div><label>Old price *</label><input name="oldp" type="number" min="1" required inputmode="numeric"></div><div><label>New price *</label><input name="newp" type="number" min="1" required inputmode="numeric"></div></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0 12px">${num('beds', 'Beds')}${num('baths', 'Baths')}${num('sqft', 'Sq ft')}</div><label>Selling points · optional · up to 5 · <span id="fc">0</span> picked</label>${chk('feat', FEATURES, 5)}` + tail(OKS.seller),
    coming_soon: () => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${combo('hood', 'Neighborhood', HOODS, 1)}${combo('zip', 'ZIP code', ZIPS, 1)}</div>` + forms.seller().replace('<label>Selling points', `<label>Expected list date *</label><input type="date" name="eld" required><label>Selling points`) + tail(OKS.seller),
    buyer: () => `<label>Buyer type *</label><div class="chips">${BUYER_TYPES.map((x, i) => `<label class="chip ${i === 0 ? 'on' : ''}" style="margin:0"><input type="radio" name="bt" value="${x}" ${i === 0 ? 'checked' : ''} style="display:none">${x}</label>`).join('')}</div>
      <label>Neighborhoods *</label><input name="hoods" placeholder="Pick from the list or type, comma-separated" list="dl_hoods"><datalist id="dl_hoods">${HOODS.map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist><label>ZIP codes</label><input name="zips" placeholder="77024, 77055"><p class="muted small">Add at least one neighborhood or ZIP.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${num('low', 'Budget low')}${num('high', 'Budget high', '', 1)}</div><label>Property type</label><select name="pt">${PTYPES.map(x => `<option>${x}</option>`).join('')}</select>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${num('minb', 'Beds (minimum)')}${num('minba', 'Baths (minimum)')}</div><label>Timeline</label><div class="chips">${TIMES.map((x, i) => `<label class="chip ${i === 0 ? 'on' : ''}" style="margin:0"><input type="radio" name="tl" value="${x}" ${i === 0 ? 'checked' : ''} style="display:none">${x}</label>`).join('')}</div>
      <label>Must-haves · optional · up to 5 · <span id="fc">0</span> picked</label>${chk('feat', FEATURES, 5)}` + tail(OKS.buyer).replace(/<label>Link to the listing[\s\S]*?<label>One line/, '<label>One line'),
    event: () => `<label>Event name *</label><input name="en" required><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px"><div><label>Date *</label><input name="ed" type="date" required></div><div><label>Time</label><input name="et" type="time"></div></div><label>Where *</label><input name="ew" required>${combo('hood', 'Neighborhood', HOODS)}` + tail(OKS.event).replace('Link to the listing or photos · optional', 'Link for details or RSVP · optional'),
  }
  const newPost = () => {
    let kind = 'off_market'
    const submit = async e => { e.preventDefault(); const fd = new FormData(e.target); const v = Object.fromEntries(fd)
      try {
        const csv = s => (s || '').split(',').map(x => x.trim()).filter(Boolean)
        const stay = +v.stay || 14; const row = { contact_id: me.id, kind, stays_days: stay, features: fd.getAll('feat'), link: v.link || null, note: v.note || null, expires_at: new Date(Date.now() + stay * dayMs - 6e4).toISOString() }
        if (kind === 'event') { Object.assign(row, { event_name: v.en, event_date: v.ed, event_time: v.et || null, event_where: v.ew, neighborhood: v.hood || null }); row.expires_at = new Date(Math.min(new Date(row.expires_at), new Date(v.ed + 'T23:59:00') .getTime() + dayMs)).toISOString() }
        else if (kind === 'buyer') { const hs = csv(v.hoods), zs = csv(v.zips); if (!hs.length && !zs.length) throw new Error('Add at least one neighborhood or ZIP.'); Object.assign(row, { buyer_type: v.bt, neighborhoods: hs, zips: zs, price_low: v.low ? +v.low : null, price_high: +v.high, property_type: v.pt, min_beds: v.minb ? +v.minb : null, min_baths: v.minba ? +v.minba : null, timeline: v.tl }) }
        else if (kind === 'price_reduction') { if (!(+v.newp < +v.oldp)) throw new Error('The new price must be lower than the old price.'); Object.assign(row, { neighborhood: v.hood, zip: v.zip, price_mode: 'exact', price_low: +v.newp, old_price: +v.oldp, new_price: +v.newp, beds: v.beds ? +v.beds : null, baths: v.baths ? +v.baths : null, sqft: v.sqft ? +v.sqft : null }) }
        else { Object.assign(row, { neighborhood: v.hood, zip: v.zip, price_mode: v.pm, price_low: v.pm === 'hide' ? null : +v.low, price_high: v.pm === 'range' ? +v.high : null, beds: v.beds ? +v.beds : null, baths: v.baths ? +v.baths : null, sqft: v.sqft ? +v.sqft : null }); if (v.pm === 'range' && +v.high < +v.low) throw new Error('High must be at least the low price.'); if (kind === 'coming_soon') { row.expected_list_date = v.eld; row.expires_at = new Date(Math.min(new Date(row.expires_at), new Date(v.eld + 'T23:59:00').getTime() + 3 * dayMs)).toISOString() } }
        const file = fd.get('photo'); if (file && file.size) { if (file.size > 8 * 1048576) throw new Error('That photo is over 8 MB.'); const path = `${me.id}/om-${Date.now()}.${(file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')}`; const up = await sb.storage.from('listing-photos').upload(path, file, { contentType: file.type }); if (up.error) throw up.error; row.photo_url = sb.storage.from('listing-photos').getPublicUrl(path).data.publicUrl }
        const { error } = await sb.from('om_posts').insert(row); if (error) throw error
        dlg().close(); renderOffMarket(c, 'mine')
      } catch (err) { msg(err.message, 1) } }
    dlg().innerHTML = '<div class="pm" style="text-align:left;max-height:88vh;overflow:auto"><form id="nff"><div id="nfw"></div></form></div>'
    renderInto(document.getElementById('nfw'))
    function renderInto(wrap) { wrap.innerHTML = `<h2 style="display:block;margin:0">New post</h2><p class="muted small">* Required</p><div class="card" style="box-shadow:none;background:#f5f3ef"><b>Posting as ${esc(me.first_name)} ${esc(me.last_name)}</b><br><span class="muted small">${esc(me.phone || '')} · ${esc(me.email)} · filled from your member profile</span></div><label>What are you posting? *</label><div class="chips">${KINDS.map(([k, l]) => `<button type="button" class="chip ${k === kind ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div><div id="fb">${forms[kind]()}</div>`
      wrap.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k; renderInto(wrap) })
      wrap.querySelector('#cx').onclick = () => dlg().close()
      wrap.querySelectorAll('.chip input[type=radio]').forEach(r => r.onchange = () => { r.closest('.chips').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x.contains(r) && r.checked)); if (r.name === 'pm') { const pr = wrap.querySelector('#pr'); pr.style.display = r.value === 'hide' ? 'none' : 'grid'; wrap.querySelector('[name=low]').required = r.value !== 'hide'; wrap.querySelector('[name=high]').required = r.value === 'range'; pr.lastElementChild.style.display = r.value === 'exact' ? 'none' : '' } })
      wrap.querySelectorAll('[name=feat]').forEach(x => x.onchange = () => { const n = [...wrap.querySelectorAll('[name=feat]')].filter(y => y.checked).length; if (n > 5) { x.checked = false; return } wrap.querySelector('#fc').textContent = n; x.closest('.chip').classList.toggle('on', x.checked) })
      wrap.closest('form').onsubmit = submit }
    dlg().showModal()
  }
  app.innerHTML = `<div class="ph"><div><h1>Memorial Exclusives</h1><p class="sub">Off-market and coming-soon homes, new listings, price reductions, buyer wants and events. Shared inside KW Memorial first.</p></div>${me ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" data-msgmc>Message the Market Center</button><button id="np">+ New post</button></div>' : ''}</div>
    <div class="card" style="background:var(--ink);color:#fff;border:0"><b>Agents only. Do not share publicly.</b> Off-market, coming-soon and buyer details stay inside KW Memorial. Never post them to social media or portals, and never include a buyer's name, contact details or financial documents.</div>
    ${!me ? lockedNote('You can browse the board; posting opens after sign-in.') : ''}
    <div class="chips"><a class="chip ${tab === 'posts' ? 'on' : ''}" href="#/offmarket">Posts · ${posts.length}</a>${me ? `<a class="chip ${tab === 'mine' ? 'on' : ''}" href="#/offmarket/mine">My posts · ${mine.length}</a>` : ''}</div><div id="pane"></div><dialog id="dlg"></dialog>`
  document.getElementById('np')?.addEventListener('click', newPost)
  draw()
}
