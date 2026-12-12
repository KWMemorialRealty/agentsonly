// Pages that are built from live data (ALC, KW MAC), plus the interactive Road Map and Culture page.
const initials = a => ((a.first_name || '?')[0] + (a.last_name || '')[0]).toUpperCase()
const fig = (esc, a, sub) => `<figure class="pfig">${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="${esc(a.first_name + ' ' + a.last_name)}" loading="lazy">` : `<div class="ph">${esc(initials(a))}</div>`}<figcaption><b>${esc(a.first_name)} ${esc(a.last_name)}</b>${sub ? `<span>${sub}</span>` : ''}</figcaption></figure>`
const COLS = 'first_name,last_name,photo_url,alc_group,alc_committee,alc_chair,kwmac_board,kwmac_role'

// Replace <!--MARKER--> comments in a stored page with live sections.
export async function fillPage(slug, body, c) {
  const { sb, esc, d } = c
  if (slug === 'alc') {
    const { data } = await sb.from('contacts').select(COLS).not('alc_group', 'is', null).eq('label', 'active_agent').order('last_name')
    const sub = a => `${a.alc_committee ? esc(a.alc_committee) + (a.alc_chair ? ' · Chair' : ' committee') : 'Realtor®'}`
    const grid = g => { const r = (data || []).filter(a => a.alc_group === g); return r.length ? `<div class="pfigs">${r.map(a => fig(esc, a, sub(a))).join('')}</div>` : '<p class="muted">Nobody listed yet.</p>' }
    const now = new Date().toISOString()
    const { data: ev } = await sb.from('calendar_events').select('title,starts_at,ends_at,location,url').gte('ends_at', now).or('title.ilike.*committee*,title.ilike.*ALC *,title.ilike.*ALC:*,title.ilike.*leadership council*').order('starts_at').limit(12)
    const meet = (ev || []).length ? `<div class="mtg">${ev.map(e => `<div class="mt"><time>${esc(d(e.starts_at, { weekday: 'short', month: 'short', day: 'numeric' }))}<small>${esc(d(e.starts_at, { hour: 'numeric', minute: '2-digit' }))}</small></time><div><b>${esc(e.title)}</b>${e.location ? `<br><span class="muted small">${esc(e.location)}</span>` : ''}</div></div>`).join('')}</div><p class="muted small"><a href="#/calendar"><u>See the full calendar</u></a></p>` : '<p class="muted">No committee meetings are on the calendar right now. They will show here as soon as they are added.</p>'
    return body.replace('<!--ALC:ALC-->', `<h2>Current ALC</h2>${grid('ALC')}`).replace('<!--ALC:MEETINGS-->', `<h2>Upcoming committee meetings</h2>${meet}`).replace('<!--ALC:ACADEMY-->', grid('ALC Academy'))
  }
  if (slug === 'kwmac') {
    const { data } = await sb.from('contacts').select(COLS).eq('kwmac_board', true).eq('label', 'active_agent').order('last_name')
    const sec = (data || []).length ? `<h2>The KW MAC board</h2><div class="pfigs">${data.map(a => fig(esc, a, esc(a.kwmac_role || 'Board member'))).join('')}</div>` : '<h2>The KW MAC board</h2><p class="muted">Board members will be listed here.</p>'
    return body.replace('<!--KWMAC:BOARD-->', sec)
  }
  return body
}

// Hooks after a stored page is on screen.
export function enhancePage(slug, c) {
  if (slug === 'culture') {
    const pts = [...document.querySelectorAll('.cult li')].map(x => x.textContent.trim()); const box = document.getElementById('cpick'); if (!box || !pts.length) return
    const show = () => { box.querySelector('q').textContent = pts[Math.floor(Math.random() * pts.length)] }
    show(); document.getElementById('cshuf').onclick = show
  }
  if (slug === 'mvvbp') document.querySelectorAll('.bel').forEach(b => b.onclick = () => { const o = b.classList.toggle('open'); b.setAttribute('aria-expanded', o) })
}

const STEPS = [
  { g: 'Get oriented', t: 'Who we are', s: 'Mission, vision, values and beliefs', icon: '🧭', page: 'mvvbp', why: 'Everything we do at KW Memorial starts here. Take five minutes to read it.' },
  { g: 'Get oriented', t: 'Meet your leadership team', s: 'Who to call for what', icon: '🤝', page: 'leadership', why: 'Know who to ask before you need them.' },
  { g: 'Get set up', t: 'Tech Orientation', s: 'A one-to-one virtual tour of the KW ecosystem', icon: '💻', why: 'Book a private session so you can use KW Command and our tools from day one.', link: ['Book your tech orientation', 'https://kwbooking.as.me/KWMTech101'] },
  { g: 'Get set up', t: 'Office calendar', s: 'Classes and events, plus add them to your KW Google calendar', icon: '📅', events: ['orientation', 'class'], why: 'Every class, event and committee meeting lives on the calendar.', link: ['Open the calendar', '#/calendar'] },
  { g: 'Get set up', t: 'Schedule your headshot', s: 'Needed to be a featured agent on the site', icon: '📸', why: 'Your photo shows in the directory and on your profile.', link: ['Schedule your headshot', 'https://book.usesession.com/s/UfdJAuvNT'] },
  { g: 'Get set up', t: 'Kastle app', s: '24/7 building access', icon: '🔑', why: 'Get into the office any time. Download the app for your phone.', links: [['Kastle for iPhone', 'https://apps.apple.com/us/app/kastlepresence/id1061078659'], ['Kastle for Android', 'https://play.google.com/store/apps/details?id=com.kastle.kastlePresence&hl=en_US&pli=1']] },
  { g: 'Get set up', t: 'Call HAR', s: 'Dues, Matrix (MLS), Supra eKey', icon: '🏠', why: 'Call the Houston Association of Realtors to pay association dues, register for Matrix (MLS), and get your Supra eKey app and authentication code.', links: [['Call HAR: 713-629-1900', 'tel:713-629-1900'], ['HAR website', 'http://www.har.com/']] },
  { g: 'Get trained', t: 'KW Orientation', s: 'The next New Agent Orientation', icon: '🎓', events: ['orientation'], why: 'This is where you learn how we work. Check the dates below.', link: ['See all events', '#/events'] },
  { g: 'Get trained', t: 'HAR trainings', s: 'Mastering Matrix, a 5-part series', icon: '📚', why: 'Learn the MLS system you will use every day.', link: ['Watch how to access it', 'https://youtu.be/94Wflp5lDyQ?si=jSO4mWa4urPAAga2'] },
  { g: 'Get trained', t: 'Breakthrough 120', s: 'Register on the calendar', icon: '🚀', events: ['breakthrough'], why: 'Your jump start to building a business. Register for the next one.', link: ['Open the calendar', '#/calendar'] },
  { g: 'Build your plan', t: '30-60-90 day checklist', s: 'Your real estate foundation plan', icon: '✅', why: 'Print a copy and work through it with your coach, or take it as a course and have your progress saved.', links: [['Start the Road Map course', '#/course/38bebe92-3dcc-44dd-ac3b-325926067f15'], ['Print the 30-60-90 PDF', 'https://drive.google.com/file/d/1lD58B9sPSWA7lGMAyRws2vvnVfhtXXGi/view?usp=sharing']] },
]

export async function renderRoadmap(c) {
  const { sb, app, esc, d } = c
  const KEY = 'kwm_roadmap_done'
  let done = []; try { done = JSON.parse(localStorage.getItem(KEY) || '[]') } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)) } catch { } }
  const groups = [...new Set(STEPS.map(s => s.g))]
  const bar = () => { const p = Math.round(done.length / STEPS.length * 100); return `<div class="rm-bar"><div style="width:${p}%"></div></div><p class="muted small" style="margin:4px 0 0">${done.length} of ${STEPS.length} steps done${p === 100 ? ' 🎉 You are set up. Welcome to KW Memorial!' : ''}</p>` }
  app.innerHTML = `<div class="rm-hero"><p class="eyebrow">WELCOME TO KW MEMORIAL</p><h1>Your Road Map</h1><p>Eleven steps from signing on to running your own business. Tap a step to see what it is and do it, right here. Check it off when you are done.</p><div id="rmb">${bar()}</div></div>
    ${groups.map((g, gi) => `<section class="rm-sec"><h2><span class="rm-n">${gi + 1}</span>${esc(g)}</h2><div class="rm-steps">${STEPS.map((s, i) => ({ s, i })).filter(x => x.s.g === g).map(({ s, i }) => `<div class="rm-step ${done.includes(i) ? 'done' : ''}" data-i="${i}"><button type="button" class="rm-chk" data-c="${i}" aria-label="Mark ${esc(s.t)} done" aria-pressed="${done.includes(i)}">${done.includes(i) ? '✓' : ''}</button><button type="button" class="rm-open" data-o="${i}"><span class="rm-ic">${s.icon}</span><span><b>${esc(s.t)}</b><small>${esc(s.s)}</small></span><span class="rm-go">›</span></button></div>`).join('')}</div></section>`).join('')}
    <dialog id="rmd" class="rm-dlg"></dialog>`
  const dlg = document.getElementById('rmd')
  const refresh = () => { document.getElementById('rmb').innerHTML = bar(); document.querySelectorAll('.rm-step').forEach(el => { const i = +el.dataset.i, on = done.includes(i); el.classList.toggle('done', on); const b = el.querySelector('.rm-chk'); b.textContent = on ? '✓' : ''; b.setAttribute('aria-pressed', on) }) }
  const toggle = i => { done = done.includes(i) ? done.filter(x => x !== i) : [...done, i]; save(); refresh() }
  document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => toggle(+b.dataset.c))
  const lnk = ([t, h]) => `<a class="btn" href="${esc(h)}" ${/^https?:/.test(h) ? 'target="_blank" rel="noopener"' : ''}>${esc(t)}</a>`
  document.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
    const i = +b.dataset.o, s = STEPS[i]
    dlg.innerHTML = `<div class="rm-dh"><b>${s.icon} ${esc(s.t)}</b><button type="button" class="ghost" id="rmx" aria-label="Close">✕</button></div><div id="rmbody"><p>${esc(s.why)}</p></div>`
    dlg.showModal(); document.getElementById('rmx').onclick = () => dlg.close(); dlg.onclick = e => { if (e.target === dlg) dlg.close() }
    const body = document.getElementById('rmbody')
    if (s.page) { body.innerHTML += '<p class="muted small">Loading…</p>'; const { data } = await sb.from('site_pages').select('body').eq('slug', s.page).maybeSingle(); if (s.page === 'leadership') { const { data: st } = await sb.from('staff_roles').select('staff_group,staff_title,contacts!inner(first_name,last_name,photo_url)').eq('staff_group', 'Leadership').order('staff_order'); body.innerHTML = `<p>${esc(s.why)}</p><div class="pfigs">${(st || []).map(r => fig(esc, r.contacts, esc(r.staff_title || ''))).join('')}</div><p><a href="#/page/leadership" class="btn ghost">See the full team</a></p>` } else body.innerHTML = `<p>${esc(s.why)}</p><div class="prose rm-emb">${data?.body || ''}</div>` }
    if (s.events) { const q = s.events.map(k => `title.ilike.*${k}*`).join(','); const { data: ev } = await sb.from('calendar_events').select('title,starts_at,location').gte('ends_at', new Date().toISOString()).or(q).order('starts_at').limit(6); const seen = new Set(); const rows = (ev || []).filter(e => !/^private event/i.test(e.title)).slice(0, 5)
      body.innerHTML += `<h3 style="margin:14px 0 6px">Coming up</h3>${rows.map(e => `<div class="mt"><time>${esc(d(e.starts_at, { weekday: 'short', month: 'short', day: 'numeric' }))}<small>${esc(d(e.starts_at, { hour: 'numeric', minute: '2-digit' }))}</small></time><div><b>${esc(e.title)}</b>${e.location ? `<br><span class="muted small">${esc(e.location)}</span>` : ''}</div></div>`).join('') || '<p class="muted">No dates on the calendar yet. Check back soon.</p>'}` }
    const ls = s.links || (s.link ? [s.link] : [])
    if (ls.length) body.innerHTML += `<p class="rm-act">${ls.map(lnk).join(' ')}</p>`
    body.innerHTML += `<p><button type="button" class="ghost" id="rmdone">${done.includes(i) ? 'Mark not done' : '✓ Mark this step done'}</button></p>`
    document.getElementById('rmdone').onclick = () => { toggle(i); dlg.close() }
  })
}
