import { useState } from 'react'
import * as XLSX from 'xlsx'
import Count from './Count'
import { db, LOCAIS, parseNum, fmt, match, check } from './lib'

export default function Admin(props) {
  const { products, counts, prices, sessions, session, sid, setSid, load } = props
  const [tab, setTab] = useState('rever'), [loc, setLoc] = useState('fabrica')
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [all, setAll] = useState(false)
  const open = session?.status === 'open'
  const price = new Map(prices.map(x => [x.product_id, Number(x.price)]))
  const qty = (p, l) => counts.find(c => c.product_id === p.id && c.location === l)
  const total = p => Math.round(counts.filter(c => c.product_id === p.id).reduce((s, c) => s + Number(c.quantity), 0) * 1000) / 1000
  const run = async query => { check(await query); await load() }

  const setPrice = (p, text) => {
    const n = parseNum(text)
    if (Number.isNaN(n)) return alert('Preço inválido')
    run(n === null ? db.from('prices').delete().match({ session_id: sid, product_id: p.id })
      : db.from('prices').upsert({ session_id: sid, product_id: p.id, price: n }))
  }
  const update = (p, patch) => run(db.from('products').update(patch).eq('id', p.id))
  const copyPrevious = () => {
    const rows = products.filter(p => p.prev_price != null && !price.has(p.id)).map(p => ({ session_id: sid, product_id: p.id, price: p.prev_price }))
    if (rows.length && confirm(`Preencher ${rows.length} preços vazios com os anteriores?`)) run(db.from('prices').upsert(rows))
  }
  const newSession = () => {
    const name = prompt('Nome (ex.: Teste, Inventário 2027)')
    if (name) db.rpc('open_session', { p_name: name }).then(r => { check(r); setSid(undefined) })
  }
  const add = async e => {
    e.preventDefault()
    const form = e.target, f = Object.fromEntries(new FormData(form))
    const code = Number(f.code)
    const found = check(await db.from('products').select('id').eq('code', code))
    if (found.length) return alert('Esse código já existe.')
    await run(db.from('products').insert({ code, number_code: String(code), description: f.description.trim(), category: f.category, unit: f.unit, iva: Number(f.iva) }))
    form.reset()
  }
  const exportar = contab => {
    const list = products.filter(p => all || total(p) > 0)
    const missing = list.filter(p => !p.unit || (contab && (!price.has(p.id) || p.iva == null)))
    if (missing.length && !confirm(`${missing.length} artigos com dados em falta (ex.: ${missing[0].code} ${missing[0].description}). Exportar mesmo assim?`)) return
    const head = ['ProductCategory', 'ProductCode', 'ProductDescription', 'ProductNumberCode', 'ClosingStockQuantity', 'UnitOfMeasure', ...(contab ? ['Preço unit', 'Taxa Iva'] : [])]
    const rows = list.map(p => [p.category, p.code, p.description, /^\d+$/.test(p.number_code) ? Number(p.number_code) : p.number_code, total(p), p.unit,
      ...(contab ? [price.get(p.id) ?? null, p.iva == null ? null : Number(p.iva)] : [])])
    const ws = XLSX.utils.aoa_to_sheet([head, ...rows])
    ws['!cols'] = head.map((h, i) => ({ wch: i === 2 ? 42 : 20 }))
    // formato das células: o valor continua numérico (0,06 aparece como 6%)
    if (contab) rows.forEach((_, i) => [[6, '#,##0.00## "€"'], [7, '0%']].forEach(([c, z]) => {
      const cell = ws[XLSX.utils.encode_cell({ r: i + 1, c })]
      if (cell?.t === 'n') cell.z = z
    }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Folha1')
    XLSX.writeFile(wb, `Inventário ${contab ? 'contabilidade' : 'AT'} ${session.name}.xlsx`)
  }
  const next = Math.max(1000, ...products.map(p => p.code)) + 1

  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">
      <select className="field" value={sid ?? ''} onChange={e => setSid(Number(e.target.value))}>
        {sessions.map(s => <option key={s.id} value={s.id}>{s.name} ({s.status === 'open' ? 'aberto' : 'fechado'})</option>)}
      </select>
      {open ? <button className="btn2" onClick={() => confirm('Fechar? Deixa de ser possível alterar contagens e preços.') && run(db.from('inventory_sessions').update({ status: 'closed' }).eq('id', sid))}>Fechar</button>
        : <button className="btn2" onClick={() => run(db.from('inventory_sessions').update({ status: 'open' }).eq('id', sid))}>Reabrir</button>}
      <button className="btn2" onClick={newSession}>Novo inventário</button>
    </div>
    <nav className="flex gap-2">{['rever', 'contar', 'novo artigo'].map(t => <button key={t} className={`btn2 ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{t}</button>)}</nav>

    {tab === 'contar' && <>
      <select className="field w-full" value={loc} onChange={e => setLoc(e.target.value)}>{Object.entries(LOCAIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <Count {...props} location={loc} />
    </>}

    {tab === 'novo artigo' && <form onSubmit={add} className="grid gap-2">
      <label>Código (sugerido: {next})<input className="field w-full" name="code" type="number" defaultValue={next} key={next} required /></label>
      <input className="field" name="description" placeholder="Descrição" required />
      <select className="field" name="category"><option>M</option><option>P</option></select>
      <select className="field" name="unit"><option>Unidade</option><option>Kg</option></select>
      <select className="field" name="iva" defaultValue="0.06">{[0, 0.06, 0.13, 0.23].map(v => <option key={v} value={v}>IVA {v * 100}%</option>)}</select>
      <button className="btn">Adicionar artigo</button>
    </form>}

    {tab === 'rever' && <>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn" onClick={() => exportar(false)}>Exportar AT</button>
        <button className="btn" onClick={() => exportar(true)}>Exportar contabilidade</button>
        <label><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /> incluir quantidade zero</label>
        {open && <><button className="btn2" onClick={copyPrevious}>Copiar preços anteriores</button>
          <button className="btn2" onClick={() => confirm('Apagar todos os preços deste inventário?') && run(db.from('prices').delete().eq('session_id', sid))}>Limpar preços</button></>}
      </div>
      <div className="flex gap-2">
        <input className="field min-w-0 flex-1" type="search" placeholder="Procurar" value={q} onChange={e => setQ(e.target.value)} />
        <select className="field" value={cat} onChange={e => setCat(e.target.value)}><option value="">M e P</option><option>M</option><option>P</option></select>
      </div>
      {products.filter(p => match(p, q, cat)).map(p => <div key={`${sid}-${p.id}`} className="rounded-lg bg-white p-3">
        <b>{p.code} {p.description}</b> <small>{p.category}</small>
        <div className="my-1 grid grid-cols-4 text-center text-sm">
          {Object.keys(LOCAIS).map(l => <div key={l}>{LOCAIS[l].replace('Loja ', '').split(' /')[0]}<br />{qty(p, l) ? fmt(Number(qty(p, l).quantity)) : '–'}</div>)}
          <div className="font-bold">Total<br />{fmt(total(p))}</div>
        </div>
        <div className="flex gap-2">
          <label className="flex-1 text-xs">Preço unit (ant. {p.prev_price == null ? '–' : fmt(Number(p.prev_price))})
            <input key={price.get(p.id) ?? ''} className="field w-full" inputMode="decimal" disabled={!open} defaultValue={fmt(price.get(p.id))}
              onBlur={e => e.target.value !== fmt(price.get(p.id)) && setPrice(p, e.target.value)} /></label>
          <label className="text-xs">Taxa Iva<select className="field block" disabled={!open} value={p.iva == null ? '' : Number(p.iva)} onChange={e => update(p, { iva: e.target.value === '' ? null : Number(e.target.value) })}>
            <option value="">–</option>{[0, 0.06, 0.13, 0.23].map(v => <option key={v} value={v}>{v * 100}%</option>)}</select></label>
          <label className="text-xs">Unidade<select className="field block" disabled={!open} value={p.unit ?? ''} onChange={e => update(p, { unit: e.target.value || null })}>
            <option value="">–</option><option>Unidade</option><option>Kg</option></select></label>
        </div>
      </div>)}
    </>}
  </div>
}
