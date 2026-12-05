import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { CollectionName, Collections, Company, ID } from './types'
import { seedDemo } from './seed'
import { storage } from './safeStorage'

/**
 * Camada de dados.
 * - Com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY definidos, usa Supabase (login real e banco na nuvem).
 * - Sem eles, roda em modo demonstração, salvando no navegador (localStorage).
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
export const isDemo = !supabase

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`)

type Listener = () => void
const listeners = new Set<Listener>()
export const subscribe = (fn: Listener) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
const emit = () => listeners.forEach((l) => l())

export interface User {
  id: string
  email: string
}

export interface DataStore {
  currentUser(): Promise<User | null>
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  listCompanies(): Promise<Company[]>
  saveCompany(c: Company): Promise<Company>
  list<K extends CollectionName>(name: K, companyId: ID): Promise<Collections[K][]>
  save<K extends CollectionName>(name: K, item: Collections[K]): Promise<Collections[K]>
  saveMany<K extends CollectionName>(name: K, items: Collections[K][]): Promise<void>
  remove(name: CollectionName, id: ID): Promise<void>
}

// ---------------------------------------------------------------- modo demonstração
const LS = 'conexao-segura:'
const read = <T,>(k: string): T[] => {
  try {
    return JSON.parse(storage.get(LS + k) || '[]')
  } catch {
    return []
  }
}
const write = (k: string, v: unknown) => storage.set(LS + k, JSON.stringify(v))

class LocalStore implements DataStore {
  constructor() {
    if (!storage.get(LS + 'seeded-v2')) {
      const data = seedDemo()
      for (const [k, v] of Object.entries(data)) write(k, v)
      storage.set(LS + 'seeded-v2', '1')
    }
  }
  async currentUser() {
    const raw = storage.get(LS + 'user')
    return raw ? (JSON.parse(raw) as User) : null
  }
  async signIn(email: string) {
    storage.set(LS + 'user', JSON.stringify({ id: 'demo', email }))
    emit()
  }
  async signUp(email: string) {
    return this.signIn(email)
  }
  async signOut() {
    storage.remove(LS + 'user')
    emit()
  }
  async listCompanies() {
    return read<Company>('companies')
  }
  async saveCompany(c: Company) {
    const all = read<Company>('companies')
    const i = all.findIndex((x) => x.id === c.id)
    if (i >= 0) all[i] = c
    else all.push(c)
    write('companies', all)
    emit()
    return c
  }
  async list<K extends CollectionName>(name: K, companyId: ID) {
    return read<Collections[K]>(name).filter((x) => x.companyId === companyId)
  }
  async save<K extends CollectionName>(name: K, item: Collections[K]) {
    const all = read<Collections[K]>(name)
    const now = new Date().toISOString()
    const next = { ...item, updatedAt: now, createdAt: item.createdAt ?? now }
    const i = all.findIndex((x) => x.id === item.id)
    if (i >= 0) all[i] = next
    else all.push(next)
    write(name, all)
    emit()
    return next
  }
  async saveMany<K extends CollectionName>(name: K, items: Collections[K][]) {
    const all = read<Collections[K]>(name)
    const now = new Date().toISOString()
    for (const item of items) {
      const next = { ...item, updatedAt: now, createdAt: item.createdAt ?? now }
      const i = all.findIndex((x) => x.id === item.id)
      if (i >= 0) all[i] = next
      else all.push(next)
    }
    write(name, all)
    emit()
  }
  async remove(name: CollectionName, id: ID) {
    write(
      name,
      read<{ id: ID }>(name).filter((x) => x.id !== id),
    )
    emit()
  }
}

// ---------------------------------------------------------------- Supabase
class SupabaseStore implements DataStore {
  private sb: SupabaseClient
  constructor(sb: SupabaseClient) {
    this.sb = sb
    sb.auth.onAuthStateChange(() => emit())
  }
  async currentUser() {
    const { data } = await this.sb.auth.getUser()
    return data.user ? { id: data.user.id, email: data.user.email ?? '' } : null
  }
  async signIn(email: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password })
    if (error) throw error
  }
  async signUp(email: string, password: string) {
    const { error } = await this.sb.auth.signUp({ email, password })
    if (error) throw error
  }
  async signOut() {
    await this.sb.auth.signOut()
  }
  async listCompanies() {
    const { data, error } = await this.sb.from('companies').select('*').order('name')
    if (error) throw error
    return (data ?? []) as Company[]
  }
  async saveCompany(c: Company) {
    const { data: existing } = await this.sb.from('companies').select('id').eq('id', c.id)
    if (existing && existing.length) {
      const { error } = await this.sb.from('companies').update(c).eq('id', c.id)
      if (error) throw error
    } else {
      const { error } = await this.sb.rpc('create_company', {
        p_id: c.id,
        p_name: c.name,
        p_cnpj: c.cnpj ?? null,
        p_cnae: c.cnae ?? null,
        p_rat: c.rat ?? null,
      })
      if (error) throw error
    }
    emit()
    return c
  }
  async list<K extends CollectionName>(name: K, companyId: ID) {
    const { data, error } = await this.sb
      .from('records')
      .select('data')
      .eq('company_id', companyId)
      .eq('collection', name)
    if (error) throw error
    return (data ?? []).map((r) => r.data as Collections[K])
  }
  async save<K extends CollectionName>(name: K, item: Collections[K]) {
    await this.saveMany(name, [item])
    return item
  }
  async saveMany<K extends CollectionName>(name: K, items: Collections[K][]) {
    const now = new Date().toISOString()
    const rows = items.map((item) => ({
      id: item.id,
      company_id: item.companyId,
      collection: name,
      data: { ...item, updatedAt: now, createdAt: item.createdAt ?? now },
      updated_at: now,
    }))
    const { error } = await this.sb.from('records').upsert(rows)
    if (error) throw error
    emit()
  }
  async remove(_name: CollectionName, id: ID) {
    const { error } = await this.sb.from('records').delete().eq('id', id)
    if (error) throw error
    emit()
  }
}

export const store: DataStore = supabase ? new SupabaseStore(supabase) : new LocalStore()

export function resetDemo() {
  storage.keys()
    .filter((k) => k.startsWith(LS) && !k.endsWith('user'))
    .forEach((k) => storage.remove(k))
  location.reload()
}
