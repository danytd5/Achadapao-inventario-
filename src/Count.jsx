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

function ProductForm({ product, onDone, onCancel }) {
  const [busy, setBusy] = useState(false)
  const call = async (fn, args) => {
    setBusy(true)
    const { data, error } = await db.rpc(fn, args)
    setBusy(false)
    if (error) alert(error.message)
    else await onDone(data)
  }
  const submit = e => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    const args = { p_description: f.description, p_category: f.category, p_unit: f.unit }
    product ? call('edit_product', { p_id: product.id, ...args }) : call('add_product', args)
  }
  return <form onSubmit={submit} className="my-2 grid gap-2 rounded-lg bg-white p-3">
    <input className="field" name="description" placeholder="Descrição do artigo" defaultValue={product?.description} required />
    <label>Categoria<select className="field w-full" name="category" defaultValue={product?.category}><option>M</option><option>P</option></select></label>
    <label>Unidade<select className="field w-full" name="unit" defaultValue={product?.unit ?? 'Unidade'}><option>Unidade</option><option>Kg</option></select></label>
    <button className="btn" disabled={busy}>{product ? 'Guardar alterações' : 'Adicionar'}</button>
    <button type="button" className="btn2" onClick={onCancel}>Cancelar</button>
    {product && <button type="button" className="btn2 text-red-700" disabled={busy}
      onClick={() => confirm(`Apagar "${product.description}" em TODOS os locais?`) && call('delete_product', { p_id: product.id })}>Apagar artigo</button>}
  </form>
}

export default function Count({ products, counts, session, sid, location, load }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [filter, setFilter] = useState('todos')
  const [editing, setEditing] = useState(null)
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
    {editing === 'new'
      ? <ProductForm onCancel={() => setEditing(null)} onDone={async code => { await load(); setEditing(null); setQ(String(code)); setCat(''); setFilter('todos') }} />
      : <button className="btn mb-2 w-full" onClick={() => setEditing('new')}>+ Novo artigo</button>}
    <div className="sticky top-0 z-10 space-y-2 bg-slate-100 py-2">
      <input className="field w-full" type="search" placeholder="Procurar nome ou código" value={q} onChange={e => setQ(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {['por contar', 'contados', 'todos'].map(f => <button key={f} className={`btn2 ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>{f}</button>)}
        <select className="field" value={cat} onChange={e => setCat(e.target.value)}><option value="">M e P</option><option>M</option><option>P</option></select>
      </div>
      <p className="text-sm">{products.filter(p => mine.has(p.id)).length} de {products.length} contados</p>
    </div>
    {list.map(p => <div key={`${sid}-${location}-${p.id}`} className="border-b border-slate-300 py-2">
      <div className="flex items-center gap-3">
        <div className="flex-1"><b>{p.description}</b><div className="text-sm text-slate-600">{p.code}, {p.category}, {p.unit || 'sem unidade'}</div>
          <button className="py-1 text-sm font-medium text-blue-900 underline" onClick={() => setEditing(p.id)}>Editar ou apagar</button></div>
        <Qty value={mine.get(p.id)} disabled={session?.status !== 'open'} onSave={n => save(p, n)} />
      </div>
      {editing === p.id && <ProductForm product={p} onCancel={() => setEditing(null)} onDone={async () => { await load(); setEditing(null) }} />}
    </div>)}
  </>
}
