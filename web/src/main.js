import { createClient } from '@supabase/supabase-js'

const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
const app = document.getElementById('app')
const nav = document.getElementById('nav')
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const fmt = d => new Date(d).toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'medium', timeStyle: 'short' })

let session = null
let member = false // true once the login is linked to an active agent contact

async function refresh() {
  const { data } = await sb.auth.getSession()
  session = data.session
  member = false
  if (session) {
    const { data: ok, error } = await sb.rpc('claim_contact')
    member = !error && !!ok
  }
  nav.innerHTML = member
    ? `<a href="#/events">Events</a><a href="#/partners">Partners</a><a href="#/videos">Videos</a><a href="#/wall">Wall of Value</a><a href="#" id="out">Sign out</a>`
    : `<a href="#/events">Events</a><a href="#/login">Sign in</a>`
  document.getElementById('out')?.addEventListener('click', async e => { e.preventDefault(); await sb.auth.signOut(); location.hash = '#/'; refresh().then(route) })
}

const gate = () => {
  app.innerHTML = `<div class="card"><h2>Members only</h2><p>Please <a href="#/login">sign in</a> with your KW email.</p></div>`
}

const routes = {
  async '/'() {
    const { data: ev } = await sb.from('events').select('slug,title,starts_at,location,image_url').gte('starts_at', new Date().toISOString()).order('starts_at').limit(6)
    app.innerHTML = `<h1>KW Memorial agent hub</h1>
      ${member ? '<p class="muted">Welcome back.</p>' : '<div class="card"><b>Agents:</b> <a href="#/login">sign in</a> to see partners, training videos and the Wall of Value.</div>'}
      <h2>Upcoming events</h2><div class="grid">${(ev || []).map(e => `<a class="card" href="#/event/${esc(e.slug)}"><b>${esc(e.title)}</b><br><span class="muted">${fmt(e.starts_at)}<br>${esc(e.location || '')}</span></a>`).join('') || '<p class="muted">No events scheduled yet.</p>'}</div>`
  },
  async '/events'() { return routes['/']() },
  async '/event'(slug) {
    const { data: e } = await sb.from('events').select('*').eq('slug', slug).maybeSingle()
    if (!e) { app.innerHTML = '<p>Event not found.</p>'; return }
    app.innerHTML = `<div class="card"><h1>${esc(e.title)}</h1><p class="muted">${fmt(e.starts_at)} · ${esc(e.location || '')}</p>
      <div>${esc(e.description || '').replace(/\n/g, '<br>')}</div>
      ${e.rsvp_open ? (member ? '<p><button id="rsvp">RSVP</button> <button class="ghost" id="cancel">Cancel RSVP</button></p>' : '<p><a class="btn" href="#/login">Sign in to RSVP</a></p>') : '<p class="muted">RSVP is closed.</p>'}
      <p id="msg"></p></div>`
    const msg = t => (document.getElementById('msg').textContent = t)
    document.getElementById('rsvp')?.addEventListener('click', async () => {
      const { data, error } = await sb.rpc('rsvp_to_event', { p_event: e.id }); msg(error ? error.message : data === 'waitlist' ? 'You are on the waitlist.' : data === 'pending_payment' ? 'Payment needed to confirm.' : "You're going!")
    })
    document.getElementById('cancel')?.addEventListener('click', async () => {
      const { error } = await sb.rpc('cancel_rsvp', { p_event: e.id }); msg(error ? error.message : 'RSVP canceled.')
    })
  },
  async '/login'() {
    app.innerHTML = `<div class="card"><h2>Sign in</h2>
      <p><button id="g">Continue with Google</button></p>
      <p class="muted">Or get a sign-in link by email:</p>
      <p><input id="em" type="email" placeholder="you@kw.com"> <button class="ghost" id="ml">Email me a link</button></p><p id="msg"></p></div>`
    document.getElementById('g').onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
    document.getElementById('ml').onclick = async () => {
      const email = document.getElementById('em').value.trim().toLowerCase()
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } })
      document.getElementById('msg').textContent = error ? 'That email is not on the active agent list. Contact the front desk.' : 'Check your email for the sign-in link.'
    }
  },
  async '/partners'() {
    if (!member) return gate()
    const { data } = await sb.from('partners').select('name,category,contact_name,email,phone,website,offer,description,logo_url').eq('active', true).order('sort_order').order('name')
    app.innerHTML = `<h1>Preferred Partners</h1><div class="grid">${(data || []).map(p => `<div class="card"><b>${esc(p.name)}</b> <span class="tag">${esc(p.category || '')}</span><p>${esc(p.offer || p.description || '')}</p><p class="muted">${esc(p.contact_name || '')} ${p.phone ? '· ' + esc(p.phone) : ''}</p>${p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>` : ''}</div>`).join('')}</div>`
  },
  async '/videos'() {
    if (!member) return gate()
    const { data } = await sb.from('training_videos').select('title,youtube_url,thumbnail_url,category,tags,published_at').eq('active', true).order('published_at', { ascending: false }).limit(60)
    app.innerHTML = `<h1>Training videos</h1><div class="grid">${(data || []).map(v => `<a class="card" href="${esc(v.youtube_url)}" target="_blank" rel="noopener"><img class="th" loading="lazy" src="${esc(v.thumbnail_url)}" alt=""><b>${esc(v.title)}</b><br><span class="tag">${esc(v.category || '')}</span></a>`).join('')}</div>`
  },
  async '/wall'() {
    if (!member) return gate()
    const [{ data: cats }, { data: links }] = await Promise.all([
      sb.from('wall_of_value_categories').select('id,name,sort_order').order('sort_order'),
      sb.from('wall_of_value_links').select('category_id,title,url,description').eq('active', true).order('sort_order')])
    app.innerHTML = `<h1>Wall of Value</h1>${(cats || []).map(c => `<h3>${esc(c.name)}</h3><div class="grid">${(links || []).filter(l => l.category_id === c.id).map(l => `<a class="card" href="${esc(l.url)}"><b>${esc(l.title)}</b><br><span class="muted">${esc(l.description || '')}</span></a>`).join('')}</div>`).join('')}`
  }
}

async function route() {
  const [, base, arg] = location.hash.replace(/^#/, '').split('/')
  const fn = routes['/' + (base || '')]
  try { await (fn || routes['/'])(arg) } catch (e) { app.innerHTML = `<p class="err">Something went wrong. ${esc(e.message)}</p>` }
}
window.addEventListener('hashchange', route)
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') refresh().then(route) })
refresh().then(route)
