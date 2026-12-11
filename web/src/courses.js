// Courses: programs with sections and steps (videos, text), progress saved per agent.
const ytId = u => (/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/.exec(u || '') || [])[1]
const player = (esc, safeUrl, u) => {
  if (!u) return '<p class="muted">The video for this lesson is coming soon.</p>'
  const y = ytId(u); if (y) return `<div style="aspect-ratio:16/9"><iframe src="https://www.youtube-nocookie.com/embed/${y}" style="width:100%;height:100%;border:0;border-radius:14px" allowfullscreen loading="lazy"></iframe></div>`
  return /\.(mp4|webm|mov)(\?|$)/i.test(u) ? `<video src="${esc(safeUrl(u))}" controls style="width:100%;border-radius:14px"></video>` : `<a class="btn" href="${esc(safeUrl(u))}" target="_blank" rel="noopener">Open lesson</a>`
}

const bodyHtml = (b, esc) => {
  const tok = /\[([^\]]+)\]\((#\/[^\s)]+|https?:\/\/[^\s)]+)\)/g
  const onlyLinks = l => l.trim() && !l.replace(tok, '').trim()
  const raw = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener"><u>$1</u></a>')
  const out = []; let text = [], links = []
  const inl = t => raw(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  let list = null
  const flushList = () => { if (list) out.push(`<${list.t} class="slist">${list.i.map(x => `<li>${x}</li>`).join('')}</${list.t}>`); list = null }
  const flush = () => { if (text.length) out.push(`<p class="sbody">${text.join('<br>')}</p>`); text = [] }
  const flushL = () => { if (links.length) out.push(`<div class="steplinks">${links.join('')}</div>`); links = [] }
  for (const l of b.split('\n')) {
    const num = /^\d+\.\s+(.*)/.exec(l), bul = /^[-•]\s+(.*)/.exec(l), tip = /^(Tip|Note|Required):\s*(.*)/.exec(l)
    if (onlyLinks(l)) { flush(); flushList(); for (const m of l.matchAll(tok)) links.push(`<a href="${esc(m[2])}"${m[2][0] === '#' ? '' : ' target="_blank" rel="noopener"'}>${esc(m[1])}${m[2][0] === '#' ? '' : ' ↗'}</a>`) }
    else if (num || bul) { flush(); flushL(); const t = num ? 'ol' : 'ul'; if (list && list.t !== t) flushList(); list = list || { t, i: [] }; list.i.push(inl((num || bul)[1])) }
    else if (tip) { flush(); flushL(); flushList(); out.push(`<div class="scall"><b>${tip[1]}</b> ${inl(tip[2])}</div>`) }
    else { flushL(); flushList(); if (l.trim()) text.push(inl(l)); else flush() }
  }
  flush(); flushList(); flushL()
  return out.join('')
}
export async function renderCourses(c) {
  const { sb, app, esc, me, need } = c
  if (!need()) return
  const [{ data: courses }, { data: secs }, { data: steps }] = await Promise.all([
    sb.from('courses').select('*').order('sort_order'), sb.from('course_sections').select('id,course_id'), sb.from('course_steps').select('id,section_id')])
  const done = me ? new Set(((await sb.from('course_progress').select('step_id').eq('contact_id', me.id)).data || []).map(x => x.step_id)) : new Set()
  const stepsOf = id => { const s = new Set((secs || []).filter(x => x.course_id === id).map(x => x.id)); return (steps || []).filter(x => s.has(x.section_id)) }
  app.innerHTML = `<div class="ph"><div><h1>Courses</h1><p class="sub">Learn at your own pace. Your progress is saved.</p></div></div><div class="grid">${(courses || []).map(co => {
    const st = stepsOf(co.id), n = st.filter(x => done.has(x.id)).length, pct = st.length ? Math.round(n * 100 / st.length) : 0
    return `<a class="card" href="#/course/${co.id}"><div>${co.required ? '<span class="pill">Required</span>' : ''}</div><h3 style="margin:8px 0 4px">${esc(co.title)}</h3><p class="muted small">${esc((co.description || '').slice(0, 150))}${(co.description || '').length > 150 ? '…' : ''}</p>
      <div style="background:#eee;border-radius:99px;height:8px;overflow:hidden"><div style="background:var(--red);height:100%;width:${pct}%"></div></div><p class="small muted" style="margin:6px 0 0">${st.length} step${st.length === 1 ? '' : 's'}${me ? ` · ${pct}% complete` : ''}</p></a>`
  }).join('') || '<p class="muted">No courses yet.</p>'}</div>`
}

export async function renderCourse(c, id) {
  const { sb, app, esc, safeUrl, me, need } = c
  if (!need()) return
  const [{ data: co }, { data: secs }] = await Promise.all([sb.from('courses').select('*').eq('id', id).maybeSingle(), sb.from('course_sections').select('*').eq('course_id', id).order('sort_order')])
  if (!co) { app.innerHTML = '<p>Course not found.</p>'; return }
  const { data: stepRows } = await sb.from('course_steps').select('*').in('section_id', (secs || []).map(s => s.id)).order('sort_order')
  const secIdx = new Map((secs || []).map((s, i) => [s.id, i]))
  const steps = (stepRows || []).slice().sort((a, b) => (secIdx.get(a.section_id) - secIdx.get(b.section_id)) || (a.sort_order - b.sort_order))
  const done = new Set(me ? ((await sb.from('course_progress').select('step_id').eq('contact_id', me.id)).data || []).map(x => x.step_id) : [])
  const total = (steps || []).length, n = (steps || []).filter(x => done.has(x.id)).length
  const first = (steps || []).find(x => !done.has(x.id))
  app.innerHTML = `<p><a href="#/courses">← Courses</a></p><div class="ph"><div><h1>${esc(co.title)}</h1><p class="sub">${total} steps${me ? ` · ${n} done` : ''}</p></div></div>
    <div style="display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:20px" class="cgrid"><div>${(secs || []).map(s => `<details class="card" style="padding:12px" ${(steps || []).some(x => x.section_id === s.id && x === first) ? 'open' : ''}><summary style="font-weight:700;cursor:pointer">${esc(s.title)} <span class="muted small">${(steps || []).filter(x => x.section_id === s.id && done.has(x.id)).length}/${(steps || []).filter(x => x.section_id === s.id).length}</span></summary>${(steps || []).filter(x => x.section_id === s.id).map(x => `<a href="#" data-step="${x.id}" style="display:flex;gap:8px;padding:8px 4px;text-decoration:none;border-top:1px solid var(--line)"><span>${done.has(x.id) ? '✅' : '○'}</span><span style="flex:1">${esc(x.title)}</span><span class="muted small">${esc(x.duration || '')}</span></a>`).join('')}</details>`).join('')}</div>
    <div id="stage" class="card"><h3 style="margin-top:0">About</h3><p>${esc(co.description || '')}</p>${first ? `<p><button data-step="${first.id}">${n ? 'Continue' : 'Start'}</button></p>` : ''}</div></div>
    <style>@media(max-width:800px){.cgrid{grid-template-columns:1fr!important}}</style>`
  const show = sid => {
    const x = steps.find(s => s.id === sid); const i = steps.indexOf(x), nx = steps[i + 1]
    document.getElementById('stage').innerHTML = `<h3 style="margin-top:0">${esc(x.title)}</h3>${x.video_url || !x.body ? player(esc, safeUrl, x.video_url) : ''}${x.body ? bodyHtml(x.body, esc) : ''}
      <p style="margin-top:14px">${me ? `<button id="mk">${done.has(x.id) ? 'Mark as not done' : 'Mark complete'}</button> ` : ''}${nx ? `<button class="ghost" data-step="${nx.id}">Next: ${esc(nx.title)}</button>` : ''}</p>`
    wire(); document.getElementById('stage').scrollIntoView({ behavior: 'smooth', block: 'start' })
    document.getElementById('mk')?.addEventListener('click', async () => {
      if (done.has(x.id)) { await sb.from('course_progress').delete().eq('contact_id', me.id).eq('step_id', x.id) } else { await sb.from('course_progress').insert({ contact_id: me.id, step_id: x.id }) }
      renderCourse(c, id).then(() => { }) })
  }
  const wire = () => document.querySelectorAll('[data-step]').forEach(a => { a.onclick = e => { e.preventDefault(); show(a.dataset.step) } })
  wire()
}
