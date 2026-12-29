import { useState } from 'react'
import { db, parseNum, fmt, match } from './lib'

function Qty({ value, disabled, onSave }) {
  const [draft, setDraft] = useState(null), [state, setState] = useState('')
  const save = async () => {
    if (draft === null) return
    const n = parseNum(draft)
    if (Number.isNaN(n)) return setState('Número inválido')
    if (n === (value ?? null)) return setDraft(null)
    setState('A guardar…')
    if (await onSave(n)) { setDraft(null); setState('Guardado') } else setState('NÃO guardado. Toque e saia para repetir')
  }
  return <div className="w-32 text-right">
    <input className="field w-full text-right text-2xl font-bold" inputMode="decimal" enterKeyHint="done" disabled={disabled}
      value={draft ?? fmt(value)} onChange={e => { setDraft(e.target.value); setState('') }}
      onBlur={save} onKeyDown={e => e.key === 'Enter' && e.target.blur()} />
    <small>{state}</small>
  </div>
}

export default function Count({ products, counts, session, sid, location, load }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [filter, setFilter] = useState('todos')
  const mine = new Map(counts.filter(c => c.location === location).map(c => [c.product_id, Number(c.quantity)]))
  const list = products.filter(p => match(p, q, cat) && (filter === 'todos' || mine.has(p.id) === (filter === 'contados')))
  const save = async (p, n) => {
    const key = { session_id: sid, product_id: p.id, location }
    const { error } = n === null ? await db.from('inventory_counts').delete().match(key)
      : await db.from('inventory_counts').upsert({ ...key, quantity: n, updated_at: new Date().toISOString() })
    if (!error) await load()
    return !error
  }
  return <>
    <div className="sticky top-0 z-10 space-y-2 bg-slate-100 py-2">
      <input className="field w-full" type="search" placeholder="Procurar nome ou código" value={q} onChange={e => setQ(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {['por contar', 'contados', 'todos'].map(f => <button key={f} className={`btn2 ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>{f}</button>)}
        <select className="field" value={cat} onChange={e => setCat(e.target.value)}><option value="">M e P</option><option>M</option><option>P</option></select>
      </div>
      <p className="text-sm">{products.filter(p => mine.has(p.id)).length} de {products.length} contados</p>
    </div>
    {list.map(p => <div key={`${sid}-${location}-${p.id}`} className="flex items-center gap-3 border-b border-slate-300 py-2">
      <div className="flex-1"><b>{p.description}</b><div className="text-sm text-slate-600">{p.code}, {p.category}, {p.unit || 'sem unidade'}</div></div>
      <Qty value={mine.get(p.id)} disabled={session?.status !== 'open'} onSave={n => save(p, n)} />
    </div>)}
  </>
}
