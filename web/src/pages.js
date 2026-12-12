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
    return body.replace('<!--ALC:ALC-->', `<div class="alc-two"><div><h2>Current ALC</h2>${grid('ALC')}</div><div><h2>ALC Academy</h2><p class="muted" style="margin-top:0">Future leaders training alongside the ALC.</p>${grid('ALC Academy')}</div></div>`).replace('<!--ALC:MEETINGS-->', `<h2>Upcoming committee meetings</h2>${meet}`)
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
    const pts = [...document.querySelectorAll('.cult-ol li')].map(x => x.textContent.trim()); const box = document.getElementById('cpick'); if (!box || !pts.length) return
    const show = () => { box.querySelector('q').textContent = pts[Math.floor(Math.random() * pts.length)] }
    show(); document.getElementById('cshuf').onclick = show
  }
  if (slug === 'mvvbp') document.querySelectorAll('.bel').forEach(b => b.onclick = () => { const o = b.classList.toggle('open'); b.setAttribute('aria-expanded', o) })
}

const STEPS = [
  { t: 'Book your tech orientation', s: 'A one-to-one virtual tour of the KW ecosystem', why: 'Book a private session so you can use KW Command and our tools from day one.', links: [['Book your tech orientation', 'https://kwbooking.as.me/KWMTech101']] },
  { t: 'Add the office calendar', s: 'See classes and events, and add them to your KW Google calendar', why: 'Every class, event and committee meeting is on the market center calendar. Add it to your own KW Google calendar so you never miss one.', links: [['Open the calendar', '#/calendar']] },
  { t: 'Schedule your headshot', s: 'Needed to be a featured agent on the site', why: 'Your photo shows in the agent directory and on your profile.', links: [['Schedule your headshot', 'https://book.usesession.com/s/UfdJAuvNT']] },
  { t: 'Download the Kastle app', s: '24/7 building access', why: 'Get into the office any time. Download the app for your phone.', links: [['Kastle for iPhone', 'https://apps.apple.com/us/app/kastlepresence/id1061078659'], ['Kastle for Android', 'https://play.google.com/store/apps/details?id=com.kastle.kastlePresence&hl=en_US&pli=1']] },
  { t: 'Call HAR', s: 'Dues, Matrix (MLS), Supra eKey', why: 'Call the Houston Association of Realtors to pay association dues, register for the Matrix MLS, and get your Supra eKey app and authentication code.', links: [['Call HAR: 713-629-1900', 'tel:713-629-1900'], ['HAR website', 'http://www.har.com/']] },
  { t: 'Say hello at the Agent Meet & Greet', s: 'A welcome event for agents who are new to Keller Williams', why: 'Meet the team and your peers. This is the easiest way to feel at home in the office.', events: ['meet & greet'], links: [['See all events', '#/events']] },
  { t: 'Attend New Associate Orientation', s: 'Learn how we work', why: 'Check the dates below, or take it as a course if you cannot make it.', events: ['orientation'], course: 'orient', links: [['Take the orientation course', '#/courses']] },
  { t: 'Take the HAR trainings', s: 'HAR Orientation and the 5-part Mastering Matrix series', why: 'Sign up for HAR Orientation and the 5-part Mastering Matrix series so you can use the MLS with confidence.', links: [['Watch how to access it', 'https://youtu.be/94Wflp5lDyQ?si=jSO4mWa4urPAAga2']] },
  { t: 'Register for Breakthrough 120', s: 'Your jump start to building a business', why: 'Register for the next one on the calendar.', events: ['breakthrough'], links: [['Open the calendar', '#/calendar']] },
  { t: 'Print your 30-60-90 day checklist', s: 'Your real estate foundation plan', why: 'Print a copy and work through it, or take it as a course and have your progress saved.', links: [['Print the 30-60-90 PDF', 'https://drive.google.com/file/d/1lD58B9sPSWA7lGMAyRws2vvnVfhtXXGi/view?usp=sharing'], ['Start the Road Map course', '#/course/38bebe92-3dcc-44dd-ac3b-325926067f15']] },
]
const ROAD_COURSE = '38bebe92-3dcc-44dd-ac3b-325926067f15'

export async function renderRoadmap(c) {
  const { sb, app, esc, d } = c
  const KEY = 'kwm_roadmap_done'
  let done = []; try { done = JSON.parse(localStorage.getItem(KEY) || '[]') } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)) } catch { } }
  const [{ data: team }, { data: mv }, { data: ev }, { data: courses }] = await Promise.all([
    sb.from('staff_roles').select('contact_id,staff_group,staff_title,staff_order,contacts!inner(first_name,last_name,photo_url,show_in_directory)').eq('contacts.show_in_directory', true).order('staff_order'),
    sb.from('site_pages').select('body').eq('slug', 'mvvbp').maybeSingle(),
    sb.from('calendar_events').select('title,starts_at,location').gte('ends_at', new Date().toISOString()).or('title.ilike.*meet & greet*,title.ilike.*orientation*,title.ilike.*breakthrough*').order('starts_at').limit(60),
    sb.from('courses').select('id,title,description,required').eq('published', true).or('title.ilike.*orientation*,title.ilike.*road map*').order('sort_order')])
  const seen = new Set(); const people = (team || []).filter(r => { if (seen.has(r.contact_id)) return false; seen.add(r.contact_id); return true })
  const lead = people.filter(r => r.staff_group === 'Leadership'), rest = people.filter(r => r.staff_group !== 'Leadership')
  const evFor = keys => { const out = []; const sn = new Set(); (ev || []).forEach(e => { const t = e.title.toLowerCase(); if (keys.some(k => t.includes(k)) && !sn.has(e.title + e.starts_at)) { sn.add(e.title + e.starts_at); out.push(e) } }); return out.slice(0, 4) }
  const bar = () => { const p = Math.round(done.length / STEPS.length * 100); return `<div class="rm-bar"><div style="width:${p}%"></div></div><p class="muted small" style="margin:4px 0 0">${done.length} of ${STEPS.length} steps done${p === 100 ? '. You are set up. Welcome to KW Memorial!' : ''}</p>` }
  const lnk = ([t, h]) => `<a class="btn" href="${esc(h)}" ${/^https?:/.test(h) ? 'target="_blank" rel="noopener"' : ''}>${esc(t)}</a>`
  const evHtml = list => list.length ? `<div class="rm-ev"><b>Coming up</b>${list.map(e => `<div class="mt"><time>${esc(d(e.starts_at, { weekday: 'short', month: 'short', day: 'numeric' }))}<small>${esc(d(e.starts_at, { hour: 'numeric', minute: '2-digit' }))}</small></time><div><b>${esc(e.title.replace(/^📌\s*/, ''))}</b>${e.location ? `<br><span class="muted small">${esc(e.location)}</span>` : ''}</div></div>`).join('')}</div>` : ''
  const mvText = (() => { const t = document.createElement('div'); t.innerHTML = mv?.body || ''; return t })()
  const bels = [...mvText.querySelectorAll('.bel')].map(b => `<span class="chip"><b>${esc(b.querySelector('b')?.textContent || '')}</b> ${esc(b.querySelector('span')?.textContent || '')}</span>`).join('')
  const person = r => `<figure class="pfig">${r.contacts.photo_url ? `<img src="${esc(r.contacts.photo_url)}" alt="" loading="lazy">` : `<div class="ph">${esc(initials(r.contacts))}</div>`}<figcaption><b>${esc(r.contacts.first_name)} ${esc(r.contacts.last_name)}</b><span>${esc(r.staff_title || r.staff_group)}</span></figcaption></figure>`
  app.innerHTML = `<div class="rm-hero"><p class="eyebrow">WELCOME TO KW MEMORIAL</p><h1>Your Road Map</h1><p>Everything a new agent needs, in one place: who we are, who to call, how to get set up and what to do in your first 90 days. Check off each step as you go.</p><div id="rmb">${bar()}</div></div>
    <div class="rm-course"><div><b>Take the Road Map as a course</b><p class="muted" style="margin:2px 0 0">Your 30-60-90 day road map is a step-by-step course. Check off each step and your progress is saved.</p></div><div class="rm-act"><a class="btn" href="#/course/${ROAD_COURSE}">Start the Road Map course</a>${(courses || []).filter(x => x.id !== ROAD_COURSE).map(x => `<a class="btn ghost" href="#/course/${esc(x.id)}">${esc(x.title)}</a>`).join('')}<a class="btn ghost" href="https://drive.google.com/file/d/1lD58B9sPSWA7lGMAyRws2vvnVfhtXXGi/view?usp=sharing" target="_blank" rel="noopener">Download the 30-60-90 PDF</a></div></div>
    <section class="rm-sec"><h2><span class="rm-n">1</span>Who we are</h2><div class="rm-two"><div class="card"><b>Mission</b><p style="margin:4px 0 0">To build careers worth having, businesses worth owning, lives worth living, experiences worth giving, and legacies worth leaving.</p></div><div class="card"><b>Vision</b><p style="margin:4px 0 0">To be the real estate company of choice for agents and their customers.</p></div><div class="card"><b>Values</b><p style="margin:4px 0 0">God, family, then business.</p></div><div class="card"><b>Perspective</b><p style="margin:4px 0 0">A technology company that provides the real estate platform our agents' buyers and sellers prefer.</p></div></div><p style="margin:12px 0 6px"><b>Beliefs (WI4C2TES)</b></p><div class="chips">${bels}</div><p><a href="#/page/mvvbp"><u>Read the full MVVBP</u></a></p></section>
    <section class="rm-sec"><h2><span class="rm-n">2</span>Meet your team</h2><p class="muted" style="margin-top:0">Leadership first, then the people who support your business every day.</p><div class="pfigs">${lead.map(person).join('')}</div><h3 style="margin:16px 0 6px">Support team</h3><div class="pfigs">${rest.map(person).join('')}</div><p><a href="#/page/leadership"><u>See who to call for what</u></a></p></section>
    <section class="rm-sec"><h2><span class="rm-n">3</span>Get started</h2><div class="rm-steps">${STEPS.map((s, i) => `<details class="rm-step ${done.includes(i) ? 'done' : ''}" data-i="${i}"><summary><button type="button" class="rm-chk" data-c="${i}" aria-label="Mark step ${i + 1} done" aria-pressed="${done.includes(i)}">${done.includes(i) ? '✓' : i + 1}</button><span class="rm-t"><b>${esc(s.t)}</b><small>${esc(s.s)}</small></span></summary><div class="rm-body"><p>${esc(s.why)}</p>${s.events ? evHtml(evFor(s.events)) : ''}<p class="rm-act">${s.links.map(lnk).join('')}</p></div></details>`).join('')}</div></section>
    <section class="rm-sec"><h2><span class="rm-n">4</span>Find your way around the office</h2><div class="rm-two"><div class="card"><b>Office</b><p style="margin:4px 0 0">1220 Augusta Drive, Suite 300<br>Houston, TX 77057<br>Open Monday to Friday, 8:30 am to 5:30 pm</p></div><div class="card"><b>Phones</b><p style="margin:4px 0 0">Front desk: <a href="tel:713-461-9393"><u>713-461-9393</u></a><br>Contracts hotline: <a href="tel:281-408-0214"><u>281-408-0214</u></a><br>Fax: 713-467-5273</p></div><div class="card"><b>Brokerage</b><p style="margin:4px 0 0">Memorial Realty LTD<br>Broker code 9000862<br>MLS code for KWM: KWPT01</p></div><div class="card"><b>Boards</b><p style="margin:4px 0 0">Houston, Austin, San Antonio, Brazoria County, Galveston, Corpus Christi, Bryan-College Station, Collin County, Greater Tyler, Beaumont, Lufkin.</p></div></div><p><a href="#/page/office"><u>Wi-Fi, door code and more on Office Information</u></a> · <a href="#/page/brokerage"><u>Full brokerage details</u></a></p></section>`
  const refresh = () => { document.getElementById('rmb').innerHTML = bar(); document.querySelectorAll('.rm-step').forEach(el => { const i = +el.dataset.i, on = done.includes(i); el.classList.toggle('done', on); const b = el.querySelector('.rm-chk'); b.textContent = on ? '✓' : i + 1; b.setAttribute('aria-pressed', on) }) }
  document.querySelectorAll('[data-c]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); const i = +b.dataset.c; done = done.includes(i) ? done.filter(x => x !== i) : [...done, i]; save(); refresh() })
}
