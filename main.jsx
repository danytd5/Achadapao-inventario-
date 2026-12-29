import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useState } from 'react'
import { db, LOCAIS } from './lib'
import Count from './Count'
import Admin from './Admin'
import './index.css'

function Pin({ back }) {
  const [pin, setPin] = useState(''), [err, setErr] = useState('')
  const enter = async e => {
    e.preventDefault()
    const { error } = await db.auth.signInWithPassword({ email: 'admin@achadapao.app', password: pin })
    setErr(error ? 'Não foi possível entrar. Verifique o PIN e a ligação.' : '')
  }
  return <form onSubmit={enter} className="mx-auto flex max-w-sm flex-col gap-3 p-6">
    <input className="field text-center text-2xl" type="password" inputMode="numeric" placeholder="PIN da Gestão" value={pin} onChange={e => setPin(e.target.value)} />
    <button className="btn">Entrar</button>
    <button type="button" className="btn2" onClick={back}>Voltar</button>
    <p className="text-red-700">{err}</p>
  </form>
}

function Home({ role, leave }) {
  const [ready, setReady] = useState(false), [sessions, setSessions] = useState([]), [sid, setSid] = useState()
  const [data, setData] = useState({ products: [], counts: [], prices: [] })
  const load = useCallback(async () => {
    const [s, p] = await Promise.all([db.from('inventory_sessions').select().order('id', { ascending: false }), db.from('products').select().eq('active', true).order('code')])
    if (s.error || p.error) return
    const id = (role === 'admin' && sid) || s.data.find(x => x.status === 'open')?.id || (role === 'admin' ? s.data[0]?.id : null)
    const [c, pr] = id ? await Promise.all([
      db.from('inventory_counts').select().eq('session_id', id),
      role === 'admin' ? db.from('prices').select().eq('session_id', id) : { data: [] }]) : [{ data: [] }, { data: [] }]
    if (c.error || pr.error) return
    setReady(true); setSessions(s.data); setSid(id); setData({ products: p.data, counts: c.data, prices: pr.data })
  }, [sid, role])
  useEffect(() => {
    load()
    let t
    const later = () => { clearTimeout(t); t = setTimeout(load, 400) }
    const ch = db.channel('inv').on('postgres_changes', { event: '*', schema: 'public' }, later).subscribe()
    const timer = setInterval(load, 30000)
    addEventListener('online', later); addEventListener('focus', later)
    return () => { db.removeChannel(ch); clearInterval(timer); clearTimeout(t); removeEventListener('online', later); removeEventListener('focus', later) }
  }, [load])
  if (!ready) return <p className="p-6">A carregar… Se não avançar, verifique a ligação.</p>
  const props = { ...data, role, sessions, sid, setSid, load, session: sessions.find(s => s.id === sid) }
  return <main className="mx-auto max-w-3xl p-3">
    <header className="mb-3 flex items-center justify-between gap-2">
      <b className="text-blue-950">{LOCAIS[role] ?? 'Gestão'} · {props.session?.name ?? 'sem inventário aberto'}</b>
      <button className="btn2" onClick={leave}>{role === 'admin' ? 'Sair' : 'Mudar de local'}</button>
    </header>
    {role === 'admin' ? <Admin {...props} /> : <Count {...props} location={role} />}
  </main>
}

function App() {
  const [auth, setAuth] = useState(), [pin, setPin] = useState(false)
  const [local, setLocal] = useState(() => {
    const l = new URLSearchParams(location.search).get('local') || localStorage.getItem('local')
    return LOCAIS[l] ? l : null
  })
  useEffect(() => { const { data } = db.auth.onAuthStateChange((_, s) => { setAuth(s); setPin(false) }); return () => data.subscription.unsubscribe() }, [])
  const choose = l => { l ? localStorage.setItem('local', l) : localStorage.removeItem('local'); history.replaceState(null, '', '/'); setLocal(l) }
  if (auth === undefined) return null
  if (auth) return <Home key="admin" role="admin" leave={() => db.auth.signOut()} />
  if (pin) return <Pin back={() => setPin(false)} />
  if (local) return <Home key={local} role={local} leave={() => choose(null)} />
  return <div className="mx-auto flex max-w-sm flex-col gap-3 p-6">
    <h1 className="text-3xl font-black text-blue-950">Achadapão</h1>
    {Object.entries(LOCAIS).map(([k, v]) => <button key={k} className="btn py-5 text-lg" onClick={() => choose(k)}>{v}</button>)}
    <button className="btn2" onClick={() => setPin(true)}>Gestão</button>
  </div>
}
createRoot(document.getElementById('root')).render(<App />)
