import { createClient } from '@supabase/supabase-js'
export const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
export const LOCAIS = { fabrica: 'Fábrica / Padaria', memmartins: 'Loja Mem Martins', merces: 'Loja Mercês' }
export const parseNum = s => { const t = String(s).trim().replace(',', '.'); return t === '' ? null : /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN }
export const fmt = n => n == null ? '' : String(n).replace('.', ',')
export const norm = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const match = (p, q, cat) => (!cat || p.category === cat) && norm(`${p.code} ${p.description}`).includes(norm(q))
export const check = ({ data, error }) => { if (error) { alert('Erro: ' + error.message); throw error } return data }
