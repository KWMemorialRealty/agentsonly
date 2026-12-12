// docs-import: copies a Google Drive file (shared "anyone with the link") into the private "documents" bucket,
// so the file lives on the site. Admin only. POST { id } = one documents row.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const URL_ = Deno.env.get('SUPABASE_URL')!
const svc = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization, apikey', 'access-control-allow-methods': 'POST,OPTIONS' }
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } })
const EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'application/zip': 'zip' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  try {
    const auth = req.headers.get('authorization') || ''
    const user = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
    const { data: ok } = await user.rpc('is_admin')
    if (!ok) return json({ error: 'Admins only' }, 403)
    const { id } = await req.json()
    const { data: d } = await svc.from('documents').select('id,title,external_url,storage_path').eq('id', id).maybeSingle()
    if (!d) return json({ error: 'Not found' }, 404)
    if (d.storage_path) return json({ ok: true, skipped: 'already on the site' })
    const u = d.external_url || ''
    const f = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(u), g = /docs\.google\.com\/document\/d\/([\w-]+)/.exec(u)
    if (!f && !g) return json({ error: 'Not a single Drive file (folders cannot be copied)' }, 422)
    const src = f ? `https://drive.usercontent.google.com/download?id=${f[1]}&export=download&confirm=t` : `https://docs.google.com/document/d/${g![1]}/export?format=pdf`
    const r = await fetch(src, { redirect: 'follow' })
    const ct = (r.headers.get('content-type') || '').split(';')[0].trim()
    if (!r.ok || ct === 'text/html') return json({ error: 'Google would not share this file without sign-in. Set it to "Anyone with the link" and try again.' }, 422)
    const buf = new Uint8Array(await r.arrayBuffer())
    if (buf.length > 45 * 1024 * 1024) return json({ error: 'File is over 45 MB' }, 422)
    const cd = r.headers.get('content-disposition') || ''
    const named = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(cd)?.[1]
    let name = decodeURIComponent(named || '').replace(/[^\w. -]+/g, '_').trim()
    if (!name) name = d.title.replace(/[^\w. -]+/g, '_').slice(0, 80) + '.' + (g ? 'pdf' : EXT[ct] || 'bin')
    const path = `drive/${(f?.[1] || g![1])}/${name}`
    const up = await svc.storage.from('documents').upload(path, buf, { contentType: g ? 'application/pdf' : ct || undefined, upsert: true })
    if (up.error) return json({ error: up.error.message }, 500)
    await svc.from('documents').update({ storage_path: path, external_url: null, size_bytes: buf.length, mime: g ? 'application/pdf' : ct || null }).eq('id', d.id)
    return json({ ok: true, path, bytes: buf.length })
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500) }
})
