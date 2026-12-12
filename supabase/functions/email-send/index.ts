// email-send: sends queued rows from email_outbox through Resend, and handles unsubscribe.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const KEY = Deno.env.get('RESEND_API_KEY') || ''
const LIVE = Deno.env.get('EMAIL_LIVE') === 'true'
const FROM = Deno.env.get('EMAIL_FROM') || 'KW Memorial Agents Only <onboarding@resend.dev>'
const TEST_TO = Deno.env.get('TEST_TO') || 'thememorialmarketcenter@gmail.com'
const SITE = (Deno.env.get('SITE_URL') || 'https://agentsonly.thememorialmarketcenter.workers.dev').replace(/\/$/, '')
const FN = `${Deno.env.get('SUPABASE_URL')}/functions/v1/email-send`
const BULK = new Set(['daily_digest', 'education_update', 'agent_message', 'leadership_message'])
const FROM_ADDR = (FROM.match(/<([^>]+)>/) || [, FROM])[1]
const CAT: Record<string, string> = { agent_message: 'agent', leadership_message: 'leader' }
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization, apikey', 'access-control-allow-methods': 'POST, OPTIONS' }

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const tz = 'America/Chicago'
const fDay = (t: string) => new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: tz })
const fTime = (t: string) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz })
const when = (a: string, b?: string) => `${fDay(a)}, ${fTime(a)}${b ? ' – ' + fTime(b) : ''}`
const money = (n: unknown) => (n == null || n === '' ? '' : '$' + Number(n).toLocaleString('en-US'))
const link = (path: string, text: string) => `<a href="${SITE}/${path}" style="display:inline-block;background:#c8102e;color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:12px 22px;margin:0 6px 6px 0">${esc(text)}</a>`
const h2 = (t: string) => `<h2 style="font-size:12px;letter-spacing:.09em;text-transform:uppercase;margin:26px 0 8px;color:#c8102e;font-weight:700">${esc(t)}</h2>`
const li = (s: string) => `<li style="margin:0 0 10px">${s}</li>`
const ul = (items: string[]) => (items.length ? `<ul style="padding-left:18px;margin:0">${items.join('')}</ul>` : '')
const p = (s: string) => `<p style="margin:0 0 12px">${s}</p>`

// deno-lint-ignore no-explicit-any
function body(kind: string, d: any): string {
  const where = `${esc(d.address || 'the listing')}${d.city ? ', ' + esc(d.city) : ''}`
  switch (kind) {
    case 'oh_request_received': return p(`We got your request to host the open house at <b>${where}</b>.`) + p(`${esc(when(d.starts_at, d.ends_at))}`) + p('The listing agent will approve or decline it, and you will get an email either way.') + link('#/openhouses/mine', 'See my requests')
    case 'oh_request_owner': return p(`<b>${esc(d.requester)}</b> asked to host the open house at <b>${where}</b>.`) + p(esc(when(d.starts_at, d.ends_at))) + (d.message ? p(`Their note: “${esc(d.message)}”`) : '') + link('#/openhouses/mine', 'Review the request')
    case 'oh_approved': return p(`You are confirmed to host the open house at <b>${where}</b>.`) + p(esc(when(d.starts_at, d.ends_at))) + link('#/openhouses/mine', 'See my open houses')
    case 'oh_covered': return p(`<b>${esc(d.requester)}</b> will host your open house at <b>${where}</b>.`) + p(esc(when(d.starts_at, d.ends_at))) + link('#/openhouses/mine', 'See details')
    case 'oh_declined': return p(`Your request to host the open house at <b>${where}</b> (${esc(when(d.starts_at, d.ends_at))}) was not approved this time.`) + p('Other open house times are waiting for a host.') + link('#/openhouses', 'Browse open houses')
    case 'oh_released': return p(`The host released the open house slot at <b>${where}</b>.`) + p(esc(when(d.starts_at, d.ends_at))) + p('It is open for another agent to request.') + link('#/openhouses/mine', 'See my listings')
    case 'oh_updated': return p(`The open house at <b>${where}</b> moved.`) + p(`New time: <b>${esc(when(d.starts_at, d.ends_at))}</b>${d.old_starts_at ? `<br>Was: ${esc(when(d.old_starts_at))}` : ''}`) + link('#/openhouses/mine', 'See my requests')
    case 'card_alert': return p('A new card authorization form was submitted.') + p('Open the card forms inbox to process it. Card details are never sent by email.') + link('#/cards', 'Open the card forms inbox')
    case 'daily_digest': {
      // deno-lint-ignore no-explicit-any
      const nl = (d.new_listings || []).map((x: any) => li(`<b>${esc(x.address)}</b>${x.city ? ', ' + esc(x.city) : ''}${x.price ? ' · ' + money(x.price) + (x.rental ? '/mo' : '') : ''}`))
      // deno-lint-ignore no-explicit-any
      const sl = (d.open_slots || []).map((x: any) => li(`${esc(when(x.starts_at, x.ends_at))} · <b>${esc(x.address)}</b>${x.city ? ', ' + esc(x.city) : ''}`))
      // deno-lint-ignore no-explicit-any
      const om = (d.off_market || []).map((x: any) => {
        // deno-lint-ignore no-explicit-any
        const k = ({ off_market: 'Off market', coming_soon: 'Coming soon', needs_push: 'Price reduction', buyer: 'Buyer need', new_listing: 'New listing', price_reduction: 'Price reduction' } as any)[x.kind] || String(x.kind || '').replace(/_/g, ' ')
        const pr = x.new_price ? `${money(x.old_price)} → ${money(x.new_price)}` : x.price_low ? money(x.price_low) + (x.price_high ? '–' + money(x.price_high) : '') : ''
        const loc = x.neighborhood || (x.neighborhoods || []).join(', ') || x.zip || ''
        return li(`<b>${esc(k)}</b>${loc ? ' · ' + esc(loc) : ''}${pr ? ' · ' + esc(pr) : ''}${x.beds ? ` · ${esc(x.beds)} bd` : ''}${x.note ? `<br><span style="color:#5f6270">${esc(x.note)}</span>` : ''}`)
      })
      return (nl.length ? h2('New open house listings') + ul(nl) : '') + (sl.length ? h2('Open houses that need a host') + ul(sl) : '') + (om.length ? h2('New exclusives') + ul(om) : '') +
        `<p style="margin:22px 0 0">${link('#/openhouses', 'Open House Exchange')}${link('#/offmarket', 'Exclusives')}</p>`
    }
    case 'education_update': {
      const items = d.items || []
      // deno-lint-ignore no-explicit-any
      const t = items.filter((x: any) => x.today), w = items.filter((x: any) => !x.today)
      // deno-lint-ignore no-explicit-any
      const row = (x: any) => li(`${esc(when(x.starts_at, x.ends_at))} · ${x.url ? `<a href="${esc(x.url)}" style="color:#14151a"><b>${esc(x.title)}</b></a>` : `<b>${esc(x.title)}</b>`}${x.location ? `<br><span style="color:#5f6270">${esc(x.location)}</span>` : ''}`)
      return (t.length ? h2('Today') + ul(t.map(row)) : '') + (w.length ? h2('Later this week') + ul(w.map(row)) : '') + `<p style="margin:22px 0 0">${link('#/calendar', 'Full calendar')}</p>`
    }
    case 'agent_message':
    case 'leadership_message': {
      const html = esc(d.body).replace(/\n/g, '<br>')
      return p(`<b>${esc(d.sender_name)}</b>${d.sender_title ? ' · ' + esc(d.sender_title) : ''} wrote:`) + `<div style="border-left:4px solid #c8102e;padding:2px 0 2px 14px;margin:0 0 16px">${html}</div>` + ((d.links || []).length ? `<p style="margin:0 0 12px">${(d.links as { label: string; url: string }[]).map((l) => `<a href="${esc(String(l.url).startsWith('#/') ? SITE + '/' + l.url : l.url)}" style="display:inline-block;background:#c8102e;color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:11px 20px;margin:0 6px 8px 0">${esc(l.label)}</a>`).join('')}</p>` : '') + p(`<span style="color:#5f6270">${d.reply_to ? 'Hit reply to respond.' : `Hit reply to answer ${esc(d.sender_name)} directly.`}</span>`)
    }
  }
  return p('You have a new message from KW Memorial Agents Only.')
}

function page(kind: string, d: unknown, subject: string, unsub: string): string {
  const head = kind === 'daily_digest' ? 'Open House Exchange & Exclusives' : kind === 'education_update' ? 'myKW Education Update' : subject
  const foot = kind === 'agent_message' ? 'An agent at KW Memorial sent this to all active agents. The market center does not review these.' : kind === 'leadership_message' ? 'Sent by KW Memorial leadership to active agents.' : 'You get these emails as an active agent or team member of Keller Williams Memorial.'
  return `<!doctype html><html><body style="margin:0;background:#f5f3ef;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#14151a"><div style="max-width:560px;margin:0 auto;padding:20px 14px"><div style="padding:4px 6px 14px"><a href="${SITE}/"><img src="${SITE}/logo.png" alt="KW Memorial Agents Only" height="42" style="height:42px;width:auto;display:block;border:0"></a></div><div style="background:#fff;border-radius:18px;padding:26px 24px;font-size:15px;line-height:1.5;border-top:4px solid #c8102e"><h1 style="font-size:22px;line-height:1.25;margin:0 0 16px">${esc(head)}</h1>${body(kind, d)}</div><p style="font-size:12px;color:#5f6270;text-align:center;margin:16px 0 0">${foot}<br><a href="${SITE}/#/settings" style="color:#5f6270">Email settings</a> · <a href="${unsub}" style="color:#5f6270">Unsubscribe</a></p></div></body></html>`
}

async function unsubscribe(token: string, cat = '') {
  const patch = cat === 'agent' ? { agent_msgs: false } : cat === 'leader' ? { leader_msgs: false } : { status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }
  const { data } = await sb.from('email_preferences').update(patch).eq('unsub_token', token).select('contact_id')
  return !!(data && data.length)
}

async function processOutbox() {
  const { data: rows } = await sb.from('email_outbox').select('*').eq('status', 'pending').order('id').limit(100)
  if (!rows?.length) return { sent: 0 }
  const day = new Date().toISOString().slice(0, 10)
  const { data: prefs } = await sb.from('email_preferences').select('contact_id,status,unsub_token,agent_msgs,leader_msgs').in('contact_id', [...new Set(rows.map((r) => r.to_contact_id))])
  const pm = new Map((prefs || []).map((x) => [x.contact_id, x]))
  const skip: Record<string, number[]> = {}
  const addSkip = (why: string, id: number) => (skip[why] ||= []).push(id)
  const soldKinds = new Set<string>()
  if (!LIVE) for (const k of BULK) { const { count } = await sb.from('email_outbox').select('id', { count: 'exact', head: true }).eq('kind', k).eq('status', 'sent').gte('sent_at', day); if (count) soldKinds.add(k) }
  const seenBulk = new Set<string>()
  // deno-lint-ignore no-explicit-any
  const batch: { row: any; payload: any }[] = []
  for (const r of rows) {
    const pref = pm.get(r.to_contact_id)
    const cat = CAT[r.kind]
    if (!pref || (cat === 'agent' ? !pref.agent_msgs : cat === 'leader' ? !pref.leader_msgs : pref.status !== 'subscribed')) { addSkip('unsubscribed', r.id); continue }
    let to = r.to_email, subject = r.subject
    if (!LIVE) {
      if (BULK.has(r.kind)) {
        if (seenBulk.has(r.kind) || soldKinds.has(r.kind)) { addSkip('test mode: one sample sent', r.id); continue }
        seenBulk.add(r.kind)
      }
      subject = `[TEST for ${r.to_email}] ${subject}`; to = TEST_TO
    }
    const cq = cat ? `&c=${cat}` : ''
    const unsub = `${SITE}/#/unsubscribe?t=${pref.unsub_token}${cq}`
    const person = cat && r.data?.sender_name ? { from: `${String(r.data.sender_name).replace(/[<>"]/g, '')} via KW Memorial <${FROM_ADDR}>`, reply_to: r.data.reply_to || r.data.sender_email } : {}
    batch.push({ row: r, payload: { from: FROM, ...person, to: [to], subject, html: page(r.kind, r.data, r.subject, unsub), headers: { 'List-Unsubscribe': `<${FN}?t=${pref.unsub_token}${cq}>, <${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } })
  }
  for (const [why, ids] of Object.entries(skip)) await sb.from('email_outbox').update({ status: 'skipped', error: why }).in('id', ids)
  let sent = 0
  for (let i = 0; i < batch.length; i += 50) {
    const chunk = batch.slice(i, i + 50)
    const res = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(chunk.map((c) => c.payload)) })
    const j = await res.json().catch(() => ({}))
    const now = new Date().toISOString()
    if (res.ok && Array.isArray(j.data)) {
      await Promise.all(chunk.map((c, k) => sb.from('email_outbox').update({ status: 'sent', sent_at: now, resend_id: j.data[k]?.id ?? null, attempts: c.row.attempts + 1 }).eq('id', c.row.id)))
      sent += chunk.length
    } else {
      await Promise.all(chunk.map((c) => sb.from('email_outbox').update({ status: c.row.attempts >= 2 ? 'failed' : 'pending', attempts: c.row.attempts + 1, error: JSON.stringify(j).slice(0, 300) }).eq('id', c.row.id)))
    }
  }
  return { sent, skipped: Object.values(skip).flat().length }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  const url = new URL(req.url)
  const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } })
  if (req.method !== 'POST') return json({ ok: true })
  const qt = url.searchParams.get('t')
  if (qt) return json({ ok: await unsubscribe(qt, url.searchParams.get('c') || '') })
  const b = await req.json().catch(() => ({}))
  if (b.action === 'unsubscribe' && b.token) return json({ ok: await unsubscribe(String(b.token), String(b.cat || '')) })
  if (b.action === 'resubscribe' && b.token) {
    const { data } = await sb.from('email_preferences').update({ status: 'subscribed', unsubscribed_at: null }).eq('unsub_token', String(b.token)).select('contact_id')
    return json({ ok: !!(data && data.length) })
  }
  if (!KEY) return json({ error: 'RESEND_API_KEY missing' }, 503)
  return json(await processOutbox())
})
