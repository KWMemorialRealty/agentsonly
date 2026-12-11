// push-send: web push for Agents Only.
//  GET  -> { publicKey } (creates the VAPID key pair on first use and keeps it in push_keys, service role only)
//  POST -> sends every pending row in push_outbox to active agents who turned notifications on.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'
import webpush from 'npm:web-push@3.6.7'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const SITE = (Deno.env.get('SITE_URL') || 'https://agentsonly.thememorialmarketcenter.workers.dev').replace(/\/$/, '')
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization, apikey', 'access-control-allow-methods': 'GET,POST,OPTIONS' }
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } })

async function keys() {
  const { data } = await sb.from('push_keys').select('public_key,private_key').eq('id', 1).maybeSingle()
  if (data) return { pub: data.public_key as string, priv: data.private_key as string }
  const k = webpush.generateVAPIDKeys()
  const { error } = await sb.from('push_keys').insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey })
  if (error) { const { data: d2 } = await sb.from('push_keys').select('public_key,private_key').eq('id', 1).maybeSingle(); if (d2) return { pub: d2.public_key as string, priv: d2.private_key as string }; throw error }
  return { pub: k.publicKey, priv: k.privateKey }
}

const KIND_COL: Record<string, string | null> = { announcement: 'announcements', approval: 'approvals', class: 'classes', manual: null, test: null }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  try {
    const k = await keys()
    if (req.method === 'GET') return json({ publicKey: k.pub })
    webpush.setVapidDetails('mailto:thememorialmarketcenter@gmail.com', k.pub, k.priv)
    const { data: rows } = await sb.from('push_outbox').select('*').eq('status', 'pending').order('created_at').limit(20)
    let total = 0
    for (const r of rows || []) {
      const { data: claimed } = await sb.from('push_outbox').update({ status: 'sending' }).eq('id', r.id).eq('status', 'pending').select('id')
      if (!claimed?.length) continue
      let q = sb.from('push_subscriptions').select('id,endpoint,p256dh,auth,contact_id,contacts!inner(label)').eq('contacts.label', 'active_agent')
      if (r.contact_id) q = q.eq('contact_id', r.contact_id)
      const { data: subs } = await q.limit(5000)
      let allowed = subs || []
      const col = KIND_COL[r.kind]
      if (col && allowed.length) {
        const { data: off } = await sb.from('push_settings').select('contact_id').eq(col, false)
        const offSet = new Set((off || []).map((x) => x.contact_id)); allowed = allowed.filter((s) => !offSet.has(s.contact_id))
      }
      const payload = JSON.stringify({ title: r.title, body: r.body || '', url: (r.url || '/').startsWith('http') ? r.url : SITE + (r.url || '/') })
      let sent = 0; const dead: string[] = []
      for (const s of allowed) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 }); sent++ }
        catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) dead.push(s.id) }
      }
      if (dead.length) await sb.from('push_subscriptions').delete().in('id', dead)
      await sb.from('push_outbox').update({ status: 'sent', sent_count: sent }).eq('id', r.id)
      total += sent
    }
    return json({ ok: true, sent: total })
  } catch (e) { return json({ ok: false, error: String((e as Error).message || e) }, 500) }
})
