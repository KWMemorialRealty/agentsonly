// Type-ahead tag input: type to search suggestions, Enter/comma/click adds a bubble, x removes it.
// The chosen values live in a hidden input (comma separated) so existing save code keeps working.
export const tagInput = (name, values, esc, placeholder = 'Start typing a city or area…') =>
  `<div class="tgi" data-tgi="${esc(name)}"><div class="tgb"></div><input type="text" class="tgt" autocomplete="off" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}"><div class="tgs" hidden></div><input type="hidden" name="${esc(name)}" value="${esc((values || []).join(', '))}"></div>`

export function wireTags(root, name, suggestions) {
  const box = root.querySelector(`[data-tgi="${name}"]`); if (!box) return
  const hid = box.querySelector('input[type=hidden]'), txt = box.querySelector('.tgt'), bub = box.querySelector('.tgb'), sg = box.querySelector('.tgs')
  const uniq = a => [...new Map(a.map(x => [x.toLowerCase(), x])).values()]
  const have = () => hid.value.split(',').map(x => x.trim()).filter(Boolean)
  const src = suggestions || []
  let all = []; const rebuild = () => { all = uniq(src.map(x => String(x).trim()).filter(Boolean)).sort((a, b) => a.localeCompare(b)) }; rebuild()
  const set = v => { hid.value = uniq(v).join(', '); paint() }
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const paint = () => { bub.innerHTML = have().map(v => `<span class="tgc">${E(v)}<button type="button" data-rm="${E(v)}" aria-label="Remove ${E(v)}">×</button></span>`).join('') }
  const add = v => { v = (v || '').trim().replace(/,+$/, ''); if (!v) return; const m = all.find(x => x.toLowerCase() === v.toLowerCase()); set([...have(), m || v]); txt.value = ''; show() }
  let idx = -1
  const show = () => {
    const q = txt.value.trim().toLowerCase(), mine = have().map(x => x.toLowerCase())
    const list = all.filter(x => !mine.includes(x.toLowerCase()) && (!q || x.toLowerCase().includes(q))).sort((a, b) => (b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q)) || a.localeCompare(b)).slice(0, 300)
    const exact = all.some(x => x.toLowerCase() === q) || mine.includes(q)
    sg.innerHTML = list.map((x, i) => `<button type="button" data-add="${E(x)}" class="${i === idx ? 'on' : ''}">${E(x)}</button>`).join('') + (q && !exact ? `<button type="button" data-add="${E(txt.value.trim())}" class="new">Add “${E(txt.value.trim())}”</button>` : '')
    sg.hidden = !sg.innerHTML || document.activeElement !== txt
  }
  txt.addEventListener('input', () => { idx = -1; if (txt.value.includes(',')) { txt.value.split(',').forEach(add); txt.value = '' } else show() })
  txt.addEventListener('focus', show); txt.addEventListener('blur', () => setTimeout(() => { sg.hidden = true }, 150))
  txt.addEventListener('keydown', e => {
    const opts = [...sg.querySelectorAll('button')]
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(-1, Math.min(opts.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1))); opts.forEach((b, i) => b.classList.toggle('on', i === idx)); opts[idx]?.scrollIntoView({ block: 'nearest' }) }
    else if (e.key === 'Enter') { e.preventDefault(); add(idx >= 0 && opts[idx] ? opts[idx].dataset.add : txt.value) }
    else if (e.key === 'Backspace' && !txt.value && have().length) set(have().slice(0, -1))
  })
  sg.addEventListener('mousedown', e => { const b = e.target.closest('[data-add]'); if (b) { e.preventDefault(); add(b.dataset.add) } })
  bub.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) set(have().filter(x => x !== b.dataset.rm)) })
  box.addEventListener('click', e => { if (e.target === box || e.target === bub) txt.focus() })
  paint()
  return { addSuggestions: a => { src.push(...a); rebuild() } }
}

// every market area already used by an agent plus the office's own list
export async function areaSuggestions(sb) {
  const [a, b] = await Promise.all([sb.from('credential_options').select('name').eq('kind', 'market_area'), sb.from('contacts').select('market_areas').not('market_areas', 'is', null).limit(2000)])
  return [...(a.data || []).map(x => x.name), ...(b.data || []).flatMap(x => x.market_areas || [])]
}
