// Internal badges (Capper, Luxury, Mentor…): icon + colored text, made by admins.
let cache = null
export async function loadBadges(sb) {
  if (cache) return cache
  const { data } = await sb.from('badges').select('name,icon,color')
  cache = Object.fromEntries((data || []).map(b => [b.name, b]))
  return cache
}
export const resetBadges = () => { cache = null }
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const safeColor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#e11d48'
export function badgeChip(name, map) {
  const b = map?.[name] || { icon: '🏷️', color: '#e11d48' }, c = safeColor(b.color)
  return `<span class="badge" style="color:${c};background:${c}1a;border-color:${c}55"><span class="bi">${esc(b.icon)}</span>${esc(name)}</span>`
}
export const badgeChips = (names, map) => (names || []).map(n => badgeChip(n, map)).join('')
