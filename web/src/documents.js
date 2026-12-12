// Documents library: folders of files stored on the site. Everyone signed in can open them; admins can add, edit and remove.
const fmtSize = n => !n ? '' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'
const clean = s => String(s).normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, ' ').trim() || 'file'
const icon = d => { const t = (d.mime || d.storage_path || d.external_url || '').toLowerCase(); return /pdf/.test(t) ? '📄' : /sheet|excel|xls|csv/.test(t) ? '📊' : /word|doc/.test(t) ? '📝' : /presentation|ppt/.test(t) ? '📽️' : /image|png|jpe?g|svg/.test(t) ? '🖼️' : d.external_url && /folder/.test(d.external_url) ? '📁' : '📎' }
const extOf = d => { const m = (d.storage_path || '').match(/\.([A-Za-z0-9]{2,5})$/); return d.external_url && !d.storage_path ? 'LINK' : (m ? m[1].toUpperCase() : 'FILE') }
const st = { q: '', f: '', open: new Set(), all: null }

// View-only files open inside the site with no download button. (A browser can still save what it displays; this is a convenience, not copy protection.)
const mimeOf = p => (/\.(pdf)$/i.test(p) ? 'pdf' : /\.(png|jpe?g|gif|webp)$/i.test(p) ? 'img' : /\.(mp4|webm|mov)$/i.test(p) ? 'video' : 'other')
async function pdfPages(url, el) {
  const lib = await loadPdf(), pdf = await lib.getDocument({ url }).promise, w = Math.min(el.clientWidth || 800, 1000), dpr = Math.min(window.devicePixelRatio || 1, 2)
  el.innerHTML = ''
  const io2 = new IntersectionObserver(es => es.forEach(async en => {
    if (!en.isIntersecting) return; const cv = en.target; io2.unobserve(cv); if (cv.dataset.r) return; cv.dataset.r = '1'
    const pg = await pdf.getPage(+cv.dataset.p), v = pg.getViewport({ scale: (w / pg.getViewport({ scale: 1 }).width) * dpr })
    cv.width = v.width; cv.height = v.height; cv.style.width = '100%'; cv.style.height = 'auto'
    await pg.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise
  }), { rootMargin: '600px' })
  const p1 = await pdf.getPage(1), r = p1.getViewport({ scale: 1 }); const ratio = r.height / r.width
  for (let i = 1; i <= pdf.numPages; i++) { const cv = document.createElement('canvas'); cv.dataset.p = i; cv.width = 10; cv.height = Math.round(10 * ratio); cv.style.cssText = `width:100%;aspect-ratio:${r.width}/${r.height};background:#fff;border:1px solid var(--line);border-radius:6px;margin:0 0 12px;display:block`; el.appendChild(cv); io2.observe(cv) }
}
async function viewOnly(sb, app, esc, title, path, canDl = false) {
  const { data, error } = await sb.storage.from('documents').createSignedUrl(path, 900)
  if (error) { app.innerHTML = `<p class="err">Could not open ${esc(title)}.</p>`; return }
  const k = mimeOf(path), u = data.signedUrl
  const dlBtn = canDl ? `<p><button id="vdl">Download</button></p>` : ''
  const body = k === 'pdf' ? `<div id="pdfv" style="max-width:1000px"><p class="muted">Loading preview…</p></div>` : k === 'img' ? `<img src="${esc(u)}" alt="${esc(title)}" style="max-width:100%;border-radius:14px" ${canDl ? '' : 'oncontextmenu="return false"'}>` : k === 'video' ? `<video src="${esc(u)}" controls ${canDl ? '' : 'controlsList="nodownload"'} style="width:100%;border-radius:14px"></video>` : `<div class="card"><b>This kind of file can't be previewed here.</b><p class="muted">${canDl ? 'Use Download to open it on your device.' : 'Ask the office if you need a copy.'}</p></div>`
  app.innerHTML = `<p><a href="#/documents">← Documents</a></p><div class="ph"><div><h1>${esc(title)}</h1><p class="sub">${canDl ? 'Preview' : 'View only'}</p></div></div>${dlBtn}${body}`
  if (canDl) document.getElementById('vdl').onclick = () => downloadDoc(sb, path, title)
  if (k === 'pdf') pdfPages(u, document.getElementById('pdfv')).catch(() => { document.getElementById('pdfv').innerHTML = `<iframe src="${esc(u)}${canDl ? '' : '#toolbar=0&navpanes=0'}" title="${esc(title)}" style="width:100%;height:82vh;border:1px solid var(--line);border-radius:14px;background:#fff"></iframe>` })
}
async function downloadDoc(sb, path, title) {
  const ext = (path.match(/\.[A-Za-z0-9]+$/) || [''])[0]
  const { data, error } = await sb.storage.from('documents').createSignedUrl(path, 300, { download: clean(title) + ext })
  if (error) return alert('Could not download this file: ' + error.message)
  const a = document.createElement('a'); a.href = data.signedUrl; document.body.appendChild(a); a.click(); a.remove()
}

// Thumbnails: images and videos load directly, PDFs draw page one with pdf.js, everything else gets a typed tile.
const thumbCache = new Map()
let pdfjs
const loadPdf = () => pdfjs ||= new Promise((ok, no) => {
  if (window.pdfjsLib) return ok(window.pdfjsLib)
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
  s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok(window.pdfjsLib) }; s.onerror = () => no(new Error('pdfjs')); document.head.appendChild(s)
})
async function fillThumb(sb, el, x) {
  if (el.dataset.done) return; el.dataset.done = '1'
  const k = mimeOf(x.storage_path || ''); if (k === 'other') return
  try {
    const { data, error } = await sb.storage.from('documents').createSignedUrl(x.storage_path, 1800); if (error) return
    const u = data.signedUrl
    if (k === 'img') el.innerHTML = `<img src="${u}" alt="" loading="lazy">`
    else if (k === 'video') el.innerHTML = `<video src="${u}#t=0.5" preload="metadata" muted playsinline></video>`
    else if (k === 'pdf') {
      if (thumbCache.has(x.id)) { el.innerHTML = `<img src="${thumbCache.get(x.id)}" alt="">`; return }
      const lib = await loadPdf(), pdf = await lib.getDocument({ url: u }).promise, pg = await pdf.getPage(1), v0 = pg.getViewport({ scale: 1 }), sc = 220 / v0.width, v = pg.getViewport({ scale: sc })
      const cv = document.createElement('canvas'); cv.width = v.width; cv.height = v.height
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise
      const url = cv.toDataURL('image/jpeg', 0.7); thumbCache.set(x.id, url); el.innerHTML = `<img src="${url}" alt="">`; pdf.destroy()
    }
  } catch { /* keep the typed tile */ }
}

export async function renderDocuments(c, head = '') {
  { const pp = new URLSearchParams((location.hash.split('?')[1] || '')); st.q = pp.get('q') || ''; if (pp.get('f')) st.f = pp.get('f') }
  const { sb, app, esc, me, need } = c
  if (!need()) return
  const isAdmReal = me ? (await sb.rpc('is_admin')).data : false
  const isAdm = isAdmReal && !!head // uploading and editing happen only inside Admin → Documents
  let folders = [], docs = []
  const load = async () => {
    const [{ data: f }, { data: dd }] = await Promise.all([sb.from('doc_folders').select('id,name,sort_order,parent_id').order('sort_order').order('name'), sb.from('documents').select('allow_download,audience,id,folder_id,title,description,storage_path,external_url,size_bytes,mime,created_at').order('title')])
    folders = f || []; docs = dd || []
  }
  await load()
  const kids = p => folders.filter(f => (f.parent_id || null) === (p || null))
  const desc = id => [id, ...kids(id).flatMap(k => desc(k.id))]
  const flat = () => { const out = []; const walk = (p, d, path) => kids(p).forEach(f => { const pa = path ? path + ' / ' + f.name : f.name; out.push({ ...f, depth: d, path: pa }); walk(f.id, d + 1, pa) }); walk(null, 0, ''); return out }
  const msg = (t, bad) => { const m = document.getElementById('dmsg'); if (m) { m.textContent = t; m.style.color = bad ? 'var(--red)' : 'var(--mut)' } }
  let io
  const draw = () => {
    const q = st.q.toLowerCase().split(/\s+/).filter(Boolean)
    const fname = id => flat().find(f => f.id === id)?.path || 'Unfiled'
    const shown = docs.filter(x => (!st.f || (st.f === 'none' ? !x.folder_id : desc(st.f).includes(x.folder_id))) && q.every(w => `${x.title} ${x.description || ''} ${fname(x.folder_id)}`.toLowerCase().includes(w)))
    const rowH = x => `<div class="tl drow"><a href="#" class="dthumb" data-open="${x.id}" data-th="${x.id}" aria-label="Open ${esc(x.title)}"><span class="dty">${icon(x)}<small>${esc(extOf(x))}</small></span></a><div style="flex:1"><a href="#" data-open="${x.id}"><b>${esc(x.title)}</b></a>${x.audience === 'admins' ? ' <span class="tag">Admins only</span>' : ''}${x.allow_download === false ? ' <span class="tag">View only</span>' : ''}${x.external_url && !x.storage_path ? ' <span class="tag">link</span>' : ''}<br><span class="muted small">${esc(x.description || '')} ${fmtSize(x.size_bytes)}</span><br><span class="dbtns noprint"><a href="#" class="btn ghost" data-open="${x.id}">${x.external_url && !x.storage_path ? 'Open link' : 'View'}</a>${x.storage_path && (x.allow_download !== false || isAdm) ? `<a href="#" class="btn ghost" data-dl="${x.id}">Download</a>` : ''}</span>${isAdm ? ` <button class="ghost" data-ed="${x.id}" style="font-size:12px;padding:4px 10px">Edit</button> <button class="ghost" data-rm="${x.id}" style="font-size:12px;padding:4px 10px">Remove</button>` : ''}</div></div>`
    const known = new Set(folders.map(f => f.id))
    const btn = (k, id, t) => `<button class="ghost small" data-${k}="${id}" style="font-size:12px;padding:4px 10px">${t}</button>`
    const renderFolder = f => {
      const own = shown.filter(x => x.folder_id === f.id), total = shown.filter(x => desc(f.id).includes(x.folder_id)).length
      if (!total && !(isAdm && !st.f && !q.length)) return ''
      const subs = kids(f.id).map(renderFolder).join('')
      return `<details class="dfold" data-fold="${f.id}" ${(st.q || st.f || st.open.has(f.id)) ? 'open' : ''}><summary><span class="dfn">${esc(f.name)}</span><span class="dfc">${total} file${total === 1 ? '' : 's'}</span></summary>${isAdm ? `<p class="noprint" style="margin:6px 0 10px">${btn('rf', f.id, 'Rename or move')} ${btn('nsf', f.id, 'New subfolder')} ${btn('df', f.id, 'Delete folder')}</p>` : ''}${own.map(rowH).join('')}${subs}${!own.length && !subs ? '<p class="muted small">Nothing in this folder yet.</p>' : ''}</details>`
    }
    const roots = st.f && st.f !== 'none' ? folders.filter(f => f.id === st.f) : kids(null)
    const loose = st.f && st.f !== 'none' ? [] : shown.filter(x => !x.folder_id || !known.has(x.folder_id))
    document.getElementById('dl').innerHTML = (roots.map(renderFolder).join('') + (loose.length ? `<details class="dfold" data-fold="none" ${(st.q || st.f || st.open.has('none')) ? 'open' : ''}><summary><span class="dfn">Unfiled</span><span class="dfc">${loose.length} file${loose.length === 1 ? '' : 's'}</span></summary>${loose.map(rowH).join('')}</details>` : '')) || '<p class="muted">No documents match.</p>'
    document.querySelectorAll('[data-fc]').forEach(b => b.classList.toggle('on', b.dataset.fc === st.f))
    if (!io) io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); const x = docs.find(y => y.id === en.target.dataset.th); if (x && x.storage_path) fillThumb(sb, en.target, x) } }), { rootMargin: '200px' })
    document.querySelectorAll('[data-th]').forEach(el => io.observe(el))
  }
  const opts = sel => `<option value="">Unfiled</option>${flat().map(f => `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${esc(f.path)}</option>`).join('')}`
  app.innerHTML = `${head || '<div class="ph"><div><h1>Market Center Documents</h1><p class="sub">Policies, contracts, forms and logos.</p></div></div>'}
    ${isAdmReal && !head ? '<p class="noprint small" style="margin:0 0 10px"><a href="#/admin/documents"><u>Admin: add or edit documents in Admin → Documents</u></a></p>' : ''}
    <div class="noprint" style="margin:0 0 10px"><input id="dq" type="search" placeholder="Search documents" value="${esc(st.q)}" aria-label="Search documents" style="max-width:420px;width:100%"></div>
    <div class="chips noprint"><button class="chip" data-fc="">All</button>${kids(null).map(f => `<button class="chip" data-fc="${f.id}">${esc(f.name)}</button>`).join('')}</div>
    ${isAdm ? `<div class="card noprint" id="up" style="margin:14px 0"><h3 style="margin-top:0">Add documents</h3>
      <p class="muted small" style="margin-top:0">Drag files here, or choose them. You can also upload a whole folder: each subfolder becomes a folder here. Files up to 50 MB each.</p>
      <div id="drop" style="border:2px dashed var(--hlb);border-radius:14px;padding:22px;text-align:center;background:var(--hl)">Drop files here</div>
      <p style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0 0"><label class="btn ghost" style="margin:0;cursor:pointer">Choose files<input id="pf" type="file" multiple hidden></label><label class="btn ghost" style="margin:0;cursor:pointer">Upload a folder<input id="pd" type="file" webkitdirectory multiple hidden></label><span class="muted small">Put new files in:</span><select id="tf" style="width:auto">${opts('')}</select><button class="ghost" id="nf">New folder</button><button class="ghost" id="nl">Add a link</button></p><p id="dmsg" class="small"></p></div>` : ''}
    <dialog id="fdlg"><form class="pm" id="ff" style="text-align:left"><h2 id="ft" style="display:block;margin:0 0 8px">Folder</h2><input type="hidden" name="id"><label>Name</label><input name="name" required><label>Inside</label><select name="parent"></select><p style="display:flex;gap:10px"><button>Save</button><button type="button" class="ghost" id="fcl">Close</button></p><p id="fmsg" class="small"></p></form></dialog>
    <p class="noprint" style="margin:8px 0 0"><button type="button" class="ghost" id="dxa" style="font-size:13px;padding:6px 12px">Expand all</button> <button type="button" class="ghost" id="dca" style="font-size:13px;padding:6px 12px">Collapse all</button></p>
    <div id="dl"></div><dialog id="dd"><form class="pm" id="df" style="text-align:left"><h2 style="display:block;margin:0 0 8px">Edit document</h2><input type="hidden" name="id"><label>Title</label><input name="title" required><label>Description</label><input name="description"><label>Folder</label><select name="folder_id"></select><label>Who can see it</label><select name="audience"><option value="agents">All active agents</option><option value="admins">Admins only</option></select><label>Agents can</label><select name="allow_download"><option value="1">View and download</option><option value="0">View only (files stored on the site: PDFs, images, video)</option></select><p style="display:flex;gap:10px"><button>Save</button><button type="button" class="ghost" id="dc">Cancel</button></p></form></dialog>`
  draw()
  const driveLeft = () => docs.filter(x => x.external_url && !x.storage_path && /drive\.google\.com\/file\/d\/|docs\.google\.com\/document\/d\//.test(x.external_url))
  if (isAdm && driveLeft().length) {
    const box = document.createElement('div'); box.className = 'card noprint'; box.style.margin = '12px 0'
    box.innerHTML = `<b>${driveLeft().length} file${driveLeft().length === 1 ? '' : 's'} still open from Google Drive.</b><p class="muted small" style="margin:4px 0 10px">Copy them onto the site so they live here and keep working if the Drive link ever changes. Each file must be shared in Drive as "Anyone with the link".</p><button id="d2s">Copy Drive files onto the site</button> <span class="muted small" id="d2m"></span>`
    document.getElementById('dl').before(box)
    document.getElementById('d2s').onclick = async e => {
      e.target.disabled = true; let ok = 0; const bad = [], todo = driveLeft()
      for (const x of todo) {
        document.getElementById('d2m').textContent = `Copying ${ok + bad.length + 1} of ${todo.length}… ${x.title}`
        const { data: r, error } = await sb.functions.invoke('docs-import', { body: { id: x.id } })
        let err = r?.error; if (!err && error) { try { err = (await error.context.json()).error } catch { err = error.message } }
        if (err) bad.push(x.title + ': ' + err); else { ok++; x.storage_path = r.path; x.external_url = null }
      }
      document.getElementById('d2m').innerHTML = `${ok} copied.${bad.length ? ' ' + bad.length + ' could not be copied:<br>' + bad.map(esc).join('<br>') : ''}`
      e.target.disabled = false; draw()
    }
  }
  document.getElementById('dl').addEventListener('toggle', e => { const d = e.target.closest?.('details[data-fold]'); if (!d) return; d.open ? st.open.add(d.dataset.fold) : st.open.delete(d.dataset.fold) }, true)
  document.getElementById('dxa').onclick = () => document.querySelectorAll('#dl details').forEach(d => { d.open = true })
  document.getElementById('dca').onclick = () => document.querySelectorAll('#dl details').forEach(d => { d.open = false })
  document.getElementById('dq').oninput = e => { st.q = e.target.value; draw() }
  document.querySelectorAll('[data-fc]').forEach(b => b.onclick = () => { st.f = b.dataset.fc; draw() })
  app.onclick = async e => {
    const t = e.target.closest('[data-open],[data-dl],[data-ed],[data-rm],[data-rf],[data-nsf],[data-df]'); if (!t) return
    if (t.dataset.dl) { e.preventDefault(); const x = docs.find(y => y.id === t.dataset.dl); return void downloadDoc(sb, x.storage_path, x.title) }
    if (t.dataset.open) {
      e.preventDefault(); const x = docs.find(y => y.id === t.dataset.open)
      if (x.external_url && !x.storage_path) return void window.open(x.external_url, '_blank', 'noopener')
      location.hash = '#/docview/' + x.id; return
    } else if (t.dataset.ed) {
      const x = docs.find(y => y.id === t.dataset.ed), f = document.getElementById('df'); f.id.value = x.id; f.title.value = x.title; f.description.value = x.description || ''; f.folder_id.innerHTML = opts(x.folder_id); f.audience.value = x.audience || 'agents'; f.allow_download.value = x.allow_download === false ? '0' : '1'; document.getElementById('dd').showModal()
    } else if (t.dataset.rm) {
      const x = docs.find(y => y.id === t.dataset.rm); if (!confirm(`Remove “${x.title}”? ${x.storage_path ? 'The file is deleted and cannot be restored.' : 'Only the link is removed.'}`)) return
      if (x.storage_path) await sb.storage.from('documents').remove([x.storage_path])
      const { error } = await sb.from('documents').delete().eq('id', x.id); if (error) return alert(error.message); await load(); draw()
    } else if (t.dataset.rf || t.dataset.nsf) {
      const f = t.dataset.rf ? folders.find(y => y.id === t.dataset.rf) : null, ff = document.getElementById('ff'), bad = f ? desc(f.id) : []
      document.getElementById('ft').textContent = f ? 'Rename or move folder' : 'New subfolder'; ff.id.value = f ? f.id : ''; ff.name.value = f ? f.name : ''
      ff.parent.innerHTML = `<option value="">Top level</option>${flat().filter(x => !bad.includes(x.id)).map(x => `<option value="${x.id}" ${x.id === (f ? f.parent_id : t.dataset.nsf) ? 'selected' : ''}>${esc(x.path)}</option>`).join('')}`
      document.getElementById('fmsg').textContent = ''; document.getElementById('fdlg').showModal()
    } else if (t.dataset.df) {
      const f = folders.find(y => y.id === t.dataset.df), n = docs.filter(x => x.folder_id === f.id).length, k = kids(f.id).length
      if (!confirm(`Delete the folder “${f.name}”? ${n || k ? `Its ${n ? n + ' document' + (n === 1 ? '' : 's') : ''}${n && k ? ' and ' : ''}${k ? k + ' subfolder' + (k === 1 ? '' : 's') : ''} will move up one level.` : ''}`)) return
      await sb.from('doc_folders').update({ parent_id: f.parent_id || null }).eq('parent_id', f.id); await sb.from('documents').update({ folder_id: f.parent_id || null }).eq('folder_id', f.id)
      const { error } = await sb.from('doc_folders').delete().eq('id', f.id); error ? alert(error.message) : renderDocuments(c, head)
    }
  }
  if (!isAdm) return
  document.getElementById('dc').onclick = () => document.getElementById('dd').close()
  document.getElementById('df').onsubmit = async e => { e.preventDefault(); const f = e.target; const { error } = await sb.from('documents').update({ title: f.title.value.trim(), description: f.description.value.trim() || null, folder_id: f.folder_id.value || null, audience: f.audience.value, allow_download: f.allow_download.value === '1' }).eq('id', f.id.value); if (error) return alert(error.message); document.getElementById('dd').close(); await load(); draw() }
  document.getElementById('fcl').onclick = () => document.getElementById('fdlg').close()
  document.getElementById('ff').onsubmit = async e => { e.preventDefault(); const f = e.target, v = { name: f.name.value.trim(), parent_id: f.parent.value || null }; const { error } = f.id.value ? await sb.from('doc_folders').update(v).eq('id', f.id.value) : await sb.from('doc_folders').insert({ ...v, sort_order: folders.length + 1 }); error ? (document.getElementById('fmsg').textContent = error.message) : renderDocuments(c, head) }
  const folderId = async (name, parent = null) => {
    let f = folders.find(x => x.name.toLowerCase() === name.toLowerCase() && (x.parent_id || null) === parent); if (f) return f.id
    const { data, error } = await sb.from('doc_folders').insert({ name, parent_id: parent, sort_order: folders.length + 1 }).select().single(); if (error) throw error; folders.push(data); return data.id
  }
  const upload = async list => {
    list = [...list].filter(f => f.size && !f.name.startsWith('.')); if (!list.length) return
    let ok = 0, bad = []
    for (const [n, f] of list.entries()) {
      msg(`Uploading ${n + 1} of ${list.length}: ${f.name}`)
      try {
        const dirs = (f.webkitRelativePath || '').split('/').slice(0, -1); let fid = document.getElementById('tf').value || null
        for (const dn of dirs) fid = await folderId(dn, fid)
        const path = `${crypto.randomUUID()}/${clean(f.name)}`
        const { error } = await sb.storage.from('documents').upload(path, f, { contentType: f.type || undefined }); if (error) throw error
        const { error: e2 } = await sb.from('documents').insert({ folder_id: fid, title: f.name.replace(/\.[^.]+$/, ''), storage_path: path, size_bytes: f.size, mime: f.type || null }); if (e2) { await sb.storage.from('documents').remove([path]); throw e2 }
        ok++
      } catch (err) { bad.push(`${f.name} (${err.message})`) }
    }
    await load(); draw(); msg(`${ok} uploaded.${bad.length ? ' Not uploaded: ' + bad.join('; ') : ''}`, bad.length > 0)
    const tf = document.getElementById('tf'); const v = tf.value; tf.innerHTML = opts(v)
  }
  document.getElementById('pf').onchange = e => { upload(e.target.files); e.target.value = '' }
  document.getElementById('pd').onchange = e => { upload(e.target.files); e.target.value = '' }
  const drop = document.getElementById('drop')
  drop.ondragover = e => { e.preventDefault(); drop.style.background = '#fff' }; drop.ondragleave = () => { drop.style.background = '' }
  drop.ondrop = e => { e.preventDefault(); drop.style.background = ''; upload(e.dataTransfer.files) }
  document.getElementById('nf').onclick = async () => { const n = prompt('New folder name'); if (!n?.trim()) return; try { await folderId(n.trim(), document.getElementById('tf').value || null); renderDocuments(c, head) } catch (err) { alert(err.message) } }
  document.getElementById('nl').onclick = async () => {
    const title = prompt('Title for the link'); if (!title) return; const url = prompt('Link (https://…)'); if (!url || !/^https?:\/\//i.test(url)) return alert('The link must start with https://')
    const { error } = await sb.from('documents').insert({ title: title.trim(), external_url: url.trim(), folder_id: document.getElementById('tf').value || null }); error ? alert(error.message) : (await load(), draw())
  }
}

// Stable link to one document (#/doc/<id>): opens the file, so it can be used in any link on the site.
export async function renderDoc(c, id) {
  const { sb, app, esc, need } = c
  if (!need()) return
  app.innerHTML = '<p class="muted">Opening the document…</p>'
  const { data: x } = await sb.from('documents').select('title,storage_path,external_url,allow_download').eq('id', id).maybeSingle()
  if (!x) { app.innerHTML = '<div class="card"><b>That document is no longer available.</b><p><a href="#/documents"><u>Browse all documents</u></a></p></div>'; return }
  if (x.external_url && !x.storage_path) { location.replace(x.external_url); return }
  if (x.allow_download === false && !(await sb.rpc('is_admin')).data) return viewOnly(sb, app, esc, x.title, x.storage_path)
  const { data, error } = await sb.storage.from('documents').createSignedUrl(x.storage_path, 300)
  if (error) { app.innerHTML = `<p class="err">Could not open ${esc(x.title)}.</p>`; return }
  location.replace(data.signedUrl)
}

// In-site viewer (#/docview/<id>): its own page so the browser back button returns to the list.
export async function renderDocView(c, id) {
  const { sb, app, esc, need } = c
  if (!need()) return
  app.innerHTML = '<p class="muted">Opening the document…</p>'
  const { data: x } = await sb.from('documents').select('title,storage_path,external_url,allow_download').eq('id', id).maybeSingle()
  if (!x) { app.innerHTML = '<div class="card"><b>That document is no longer available.</b><p><a href="#/documents"><u>Browse all documents</u></a></p></div>'; return }
  if (x.external_url && !x.storage_path) { location.replace(x.external_url); return }
  const adm = (await sb.rpc('is_admin')).data
  return viewOnly(sb, app, esc, x.title, x.storage_path, x.allow_download !== false || !!adm)
}
