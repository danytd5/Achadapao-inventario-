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

function NewProduct({ onAdded }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const add = async e => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    setBusy(true)
    const { data, error } = await db.rpc('add_product', { p_description: f.description, p_category: f.category, p_unit: f.unit })
    setBusy(false)
    if (error) return alert('Não foi possível adicionar: ' + error.message)
    setOpen(false)
    onAdded(data)
  }
  if (!open) return <button className="btn mb-2 w-full" onClick={() => setOpen(true)}>+ Novo artigo</button>
  return <form onSubmit={add} className="mb-2 grid gap-2 rounded-lg bg-white p-3">
    <input className="field" name="description" placeholder="Descrição do artigo" required />
    <label>Categoria<select className="field w-full" name="category"><option>M</option><option>P</option></select></label>
    <label>Unidade<select className="field w-full" name="unit"><option>Unidade</option><option>Kg</option></select></label>
    <button className="btn" disabled={busy}>Adicionar</button>
    <button type="button" className="btn2" onClick={() => setOpen(false)}>Cancelar</button>
  </form>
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
    <NewProduct onAdded={async code => { await load(); setQ(String(code)); setCat(''); setFilter('todos') }} />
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
