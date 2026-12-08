import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { CollectionName, Collections, Company, ID } from './types'
import { seedDemo } from './seed'
import type { PlanId, Subscription } from './billing'
import { addDays, today } from './util'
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
  /** devolve true quando o usuário precisa confirmar o e-mail antes de entrar */
  signUp(email: string, password: string, terms?: { version: string; acceptedAt: string }): Promise<boolean>
  resendConfirmation?(email: string): Promise<void>
  signOut(): Promise<void>
  listCompanies(): Promise<Company[]>
  saveCompany(c: Company): Promise<Company>
  list<K extends CollectionName>(name: K, companyId: ID): Promise<Collections[K][]>
  save<K extends CollectionName>(name: K, item: Collections[K]): Promise<Collections[K]>
  saveMany<K extends CollectionName>(name: K, items: Collections[K][]): Promise<void>
  remove(name: CollectionName, id: ID): Promise<void>
  /** envia agora o que ficou na fila offline (só no modo nuvem) */
  flush?(): Promise<void>
  getSubscription(companyId: ID): Promise<Subscription | null>
  isPlatformAdmin(): Promise<boolean>
  adminAccounts(): Promise<Account[]>
  adminSetSubscription(a: Account): Promise<void>
  companyUsers(companyId: ID): Promise<CompanyUser[]>
  inviteUser(companyId: ID, email: string, role: CompanyUser['role']): Promise<void>
  removeUser(companyId: ID, email: string): Promise<void>
  /** Gera a cobrança no Asaas e devolve o link da fatura */
  checkout(input: CheckoutInput): Promise<CheckoutResult>
}

export interface CheckoutInput {
  plan: PlanId
  name: string
  cpfCnpj: string
  phone?: string
}
export interface CheckoutResult {
  url: string | null
  value?: number
  alreadyPaid?: boolean
  demo?: boolean
}

export interface Account {
  userId: string
  email: string
  plan: PlanId
  status: Subscription['status']
  trialEnds: string
  paidUntil?: string
  extraUnits: number
  extraCompanies: number
  notes?: string
  createdAt?: string
  lastSignIn?: string
  companies: number
  units: number
  employees: number
  ok: boolean
}

export interface CompanyUser {
  email: string
  role: 'admin' | 'gestor' | 'tecnico' | 'leitura'
  pending: boolean
}

/** Erro lançado ao tentar gravar com a assinatura bloqueada */
export class ReadOnlyError extends Error {
  constructor() {
    super('Assinatura inativa: o sistema está em modo consulta.')
    this.name = 'ReadOnlyError'
  }
}
let readOnly = false
export const setReadOnly = (v: boolean) => {
  readOnly = v
}
const guard = () => {
  if (readOnly) {
    const e = new ReadOnlyError()
    window.dispatchEvent(new CustomEvent('cs:readonly'))
    throw e
  }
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
    if (!storage.get(LS + 'seeded-v6')) {
      const data = seedDemo()
      for (const [k, v] of Object.entries(data)) write(k, v)
      storage.set(LS + 'seeded-v6', '1')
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
    await this.signIn(email)
    return false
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
    guard()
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
    guard()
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
    guard()
    write(
      name,
      read<{ id: ID }>(name).filter((x) => x.id !== id),
    )
    emit()
  }
  async getSubscription() {
    const raw = storage.get(LS + 'sub')
    if (raw) return JSON.parse(raw) as Subscription
    const sub: Subscription = { plan: 'profissional', status: 'trial', trialEnds: addDays(today(), 7), isOwner: true, ownerCompanies: 1 }
    storage.set(LS + 'sub', JSON.stringify(sub))
    return sub
  }
  async isPlatformAdmin() {
    return true
  }
  async adminAccounts(): Promise<Account[]> {
    const sub = await this.getSubscription()
    const user = await this.currentUser()
    const emps = read<{ status?: string }>('employees').filter((e) => e.status !== 'desligado').length
    const me: Account = { userId: 'demo', email: user?.email ?? 'demo', plan: sub.plan, status: sub.status, trialEnds: sub.trialEnds, paidUntil: sub.paidUntil, extraUnits: sub.extraUnits ?? 0, extraCompanies: sub.extraCompanies ?? 0, notes: sub.notes, companies: read('companies').length, units: read('units').length, employees: emps, ok: true }
    const t = today()
    const fake: Account[] = [
      { userId: 'f1', email: 'tecnico.exemplo@empresa.com', plan: 'essencial', status: 'ativa', trialEnds: addDays(t, -40), paidUntil: addDays(t, 22), extraUnits: 0, extraCompanies: 0, companies: 1, units: 1, employees: 38, ok: true, notes: 'Cliente de exemplo' },
      { userId: 'f2', email: 'consultoria.exemplo@sst.com', plan: 'consultoria', status: 'ativa', trialEnds: addDays(t, -90), paidUntil: addDays(t, -3), extraUnits: 0, extraCompanies: 2, companies: 12, units: 19, employees: 640, ok: true, notes: 'Cliente de exemplo' },
      { userId: 'f3', email: 'filial.exemplo@industria.com', plan: 'profissional', status: 'trial', trialEnds: addDays(t, -2), extraUnits: 0, extraCompanies: 0, companies: 1, units: 2, employees: 85, ok: false, notes: 'Cliente de exemplo' },
    ]
    return [me, ...fake]
  }
  async adminSetSubscription(a: Account) {
    if (a.userId !== 'demo') return
    const sub = await this.getSubscription()
    storage.set(LS + 'sub', JSON.stringify({ ...sub, plan: a.plan, status: a.status, trialEnds: a.trialEnds, paidUntil: a.paidUntil, extraUnits: a.extraUnits, extraCompanies: a.extraCompanies, notes: a.notes }))
    emit()
  }
  async companyUsers(companyId: ID) {
    const user = await this.currentUser()
    const extra = read<CompanyUser & { companyId: ID }>('users').filter((u) => u.companyId === companyId)
    return [{ email: user?.email ?? 'demo', role: 'admin' as const, pending: false }, ...extra]
  }
  async inviteUser(companyId: ID, email: string, role: CompanyUser['role']) {
    const all = read<CompanyUser & { companyId: ID }>('users').filter((u) => !(u.companyId === companyId && u.email === email))
    write('users', [...all, { companyId, email: email.trim().toLowerCase(), role, pending: true }])
    emit()
  }
  async removeUser(companyId: ID, email: string) {
    write('users', read<CompanyUser & { companyId: ID }>('users').filter((u) => !(u.companyId === companyId && u.email === email)))
    emit()
  }  async checkout(): Promise<CheckoutResult> {
    return { url: null, demo: true }
  }
}

// ---------------------------------------------------------------- Supabase (com modo offline)
/*
 * Funciona sem internet:
 * - toda leitura bem-sucedida fica guardada no aparelho (cache);
 * - sem sinal, as leituras vêm do cache e as gravações entram numa fila (outbox);
 * - quando o sinal volta, a fila é enviada na ordem em que foi gravada.
 */
type Row = { id: ID; company_id: ID; collection: CollectionName; data: unknown; updated_at: string }
type Op = { kind: 'upsert'; rows: Row[] } | { kind: 'delete'; id: ID }

const OUTBOX = LS + 'outbox'
const cacheKey = (companyId: ID, name: string) => `${LS}cache:${companyId}:${name}`
const readJson = <T,>(k: string, fallback: T): T => {
  try {
    const raw = storage.get(k)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
const isNetworkError = (e: unknown) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const msg = String((e as { message?: string })?.message ?? e)
  return /fetch|network|Failed to fetch|Load failed|timeout/i.test(msg)
}

export interface SyncState {
  online: boolean
  pending: number
  syncing: boolean
  lastSync?: string
  error?: string
}
let sync: SyncState = { online: typeof navigator === 'undefined' ? true : navigator.onLine, pending: readJson<Op[]>(OUTBOX, []).length, syncing: false }
export const syncState = () => sync
const setSync = (patch: Partial<SyncState>) => {
  sync = { ...sync, ...patch }
  emit()
}

class SupabaseStore implements DataStore {
  private sb: SupabaseClient
  constructor(sb: SupabaseClient) {
    this.sb = sb
    sb.auth.onAuthStateChange(() => emit())
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        setSync({ online: true })
        this.flush()
      })
      window.addEventListener('offline', () => setSync({ online: false }))
      setInterval(() => this.flush(), 30000)
      setTimeout(() => this.flush(), 1500)
    }
  }
  private outbox() {
    return readJson<Op[]>(OUTBOX, [])
  }
  private setOutbox(ops: Op[]) {
    storage.set(OUTBOX, JSON.stringify(ops))
    setSync({ pending: ops.length })
  }
  /** Envia a fila pendente. Para no primeiro erro de rede e tenta de novo depois. */
  async flush() {
    if (sync.syncing) return
    let ops = this.outbox()
    if (!ops.length) return
    setSync({ syncing: true, error: undefined })
    try {
      while (ops.length) {
        const op = ops[0]
        const { error } = op.kind === 'upsert' ? await this.sb.from('records').upsert(op.rows) : await this.sb.from('records').delete().eq('id', op.id)
        if (error) {
          if (isNetworkError(error)) throw error
          // erro de dados (ex.: permissão): registra e descarta para não travar a fila
          setSync({ error: error.message })
        }
        ops = ops.slice(1)
        this.setOutbox(ops)
      }
      setSync({ online: true, lastSync: new Date().toISOString() })
    } catch {
      setSync({ online: false })
    } finally {
      setSync({ syncing: false })
    }
  }
  private updateCache(rows: Row[], removeId?: ID) {
    const groups = new Map<string, Row[]>()
    for (const r of rows) {
      const k = cacheKey(r.company_id, r.collection)
      groups.set(k, [...(groups.get(k) ?? []), r])
    }
    for (const [k, list] of groups) {
      const cur = readJson<{ id: ID }[]>(k, [])
      const map = new Map(cur.map((x) => [x.id, x]))
      for (const r of list) map.set(r.id, r.data as { id: ID })
      storage.set(k, JSON.stringify([...map.values()]))
    }
    if (removeId)
      for (const k of storage.keys().filter((x) => x.startsWith(LS + 'cache:'))) {
        const cur = readJson<{ id: ID }[]>(k, [])
        if (cur.some((x) => x.id === removeId)) storage.set(k, JSON.stringify(cur.filter((x) => x.id !== removeId)))
      }
  }
  async currentUser() {
    const { data } = await this.sb.auth.getSession()
    const u = data.session?.user
    return u ? { id: u.id, email: u.email ?? '' } : null
  }
  async signIn(email: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password })
    if (error) throw error
  }
  async signUp(email: string, password: string, terms?: { version: string; acceptedAt: string }) {
    const { data, error } = await this.sb.auth.signUp({
      email,
      password,
      options: { data: terms ? { terms } : undefined, emailRedirectTo: location.origin + location.pathname },
    })
    if (error) throw error
    return !data.session
  }
  async resendConfirmation(email: string) {
    const { error } = await this.sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + location.pathname } })
    if (error) throw error
  }
  async signOut() {
    await this.sb.auth.signOut()
  }
  async listCompanies() {
    try {
      await this.sb.rpc('accept_invites').then(() => undefined, () => undefined)
      const { data, error } = await this.sb.from('companies').select('*').order('name')
      if (error) throw error
      storage.set(LS + 'cache:companies', JSON.stringify(data ?? []))
      return (data ?? []) as Company[]
    } catch (e) {
      if (!isNetworkError(e)) throw e
      setSync({ online: false })
      return readJson<Company[]>(LS + 'cache:companies', [])
    }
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
    let items: Collections[K][]
    try {
      const { data, error } = await this.sb.from('records').select('data').eq('company_id', companyId).eq('collection', name)
      if (error) throw error
      items = (data ?? []).map((r) => r.data as Collections[K])
      storage.set(cacheKey(companyId, name), JSON.stringify(items))
    } catch (e) {
      if (!isNetworkError(e)) throw e
      setSync({ online: false })
      items = readJson<Collections[K][]>(cacheKey(companyId, name), [])
    }
    // aplica o que ainda está na fila, para a tela mostrar o que foi gravado offline
    const map = new Map(items.map((x) => [x.id, x]))
    for (const op of this.outbox()) {
      if (op.kind === 'delete') map.delete(op.id)
      else for (const r of op.rows) if (r.collection === name && r.company_id === companyId) map.set(r.id, r.data as Collections[K])
    }
    return [...map.values()]
  }
  async save<K extends CollectionName>(name: K, item: Collections[K]) {
    guard()
    await this.saveMany(name, [item])
    return item
  }
  async saveMany<K extends CollectionName>(name: K, items: Collections[K][]) {
    guard()
    const now = new Date().toISOString()
    const rows: Row[] = items.map((item) => ({
      id: item.id,
      company_id: item.companyId,
      collection: name,
      data: { ...item, updatedAt: now, createdAt: item.createdAt ?? now },
      updated_at: now,
    }))
    await this.write({ kind: 'upsert', rows })
    this.updateCache(rows)
    emit()
  }
  async remove(_name: CollectionName, id: ID) {
    guard()
    await this.write({ kind: 'delete', id })
    this.updateCache([], id)
    emit()
  }
  async getSubscription(companyId: ID): Promise<Subscription | null> {
    const key = `${LS}cache:sub:${companyId}`
    try {
      const { data, error } = await this.sb.rpc('company_subscription', { cid: companyId })
      if (error) throw error
      const r = (data ?? [])[0]
      if (!r || !r.plan) return null
      const sub: Subscription = { plan: r.plan, status: r.status, trialEnds: r.trial_ends, paidUntil: r.paid_until ?? undefined, extraUnits: r.extra_units, extraCompanies: r.extra_companies, ownerCompanies: r.owner_companies, isOwner: r.is_owner }
      storage.set(key, JSON.stringify(sub))
      return sub
    } catch (e) {
      if (!isNetworkError(e)) throw e
      return readJson<Subscription | null>(key, null)
    }
  }
  async isPlatformAdmin() {
    try {
      const { data } = await this.sb.rpc('is_platform_admin')
      return !!data
    } catch {
      return false
    }
  }
  async adminAccounts(): Promise<Account[]> {
    const { data, error } = await this.sb.rpc('admin_accounts')
    if (error) throw error
    return (data ?? []).map((r: Record<string, never>) => ({
      userId: r.user_id, email: r.email, plan: r.plan, status: r.status, trialEnds: r.trial_ends, paidUntil: r.paid_until ?? undefined,
      extraUnits: r.extra_units, extraCompanies: r.extra_companies, notes: r.notes ?? undefined, createdAt: r.created_at,
      companies: r.companies, units: r.units, employees: r.employees, ok: r.ok, lastSignIn: r.last_sign_in ?? undefined,
    }))
  }
  async adminSetSubscription(a: Account) {
    const { error } = await this.sb.rpc('admin_set_subscription', {
      p_user: a.userId, p_plan: a.plan, p_status: a.status, p_trial_ends: a.trialEnds, p_paid_until: a.paidUntil ?? null,
      p_extra_units: a.extraUnits, p_extra_companies: a.extraCompanies, p_notes: a.notes ?? null,
    })
    if (error) throw error
    emit()
  }
  async companyUsers(companyId: ID) {
    const { data, error } = await this.sb.rpc('company_users', { cid: companyId })
    if (error) throw error
    return (data ?? []) as CompanyUser[]
  }
  async inviteUser(companyId: ID, email: string, role: CompanyUser['role']) {
    const { error } = await this.sb.rpc('invite_user', { cid: companyId, p_email: email, p_role: role })
    if (error) throw error
    emit()
  }
  async removeUser(companyId: ID, email: string) {
    const { error } = await this.sb.rpc('remove_user', { cid: companyId, p_email: email })
    if (error) throw error
    emit()
  }
  async checkout(input: CheckoutInput): Promise<CheckoutResult> {
    const { data, error } = await this.sb.functions.invoke('asaas-checkout', { body: input })
    if (error) {
      const ctx = (error as { context?: Response }).context
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null
      throw new Error(body?.error || 'Não foi possível gerar a cobrança agora. Tente de novo em instantes.')
    }
    return data as CheckoutResult
  }
  /** Grava direto se houver sinal e a fila estiver vazia; senão entra na fila. */
  private async write(op: Op) {
    const queue = this.outbox()
    if (!queue.length && sync.online !== false) {
      try {
        const { error } = op.kind === 'upsert' ? await this.sb.from('records').upsert(op.rows) : await this.sb.from('records').delete().eq('id', op.id)
        if (!error) return
        if (!isNetworkError(error)) throw error
      } catch (e) {
        if (!isNetworkError(e)) throw e
      }
      setSync({ online: false })
    }
    this.setOutbox([...queue, op])
  }
}

export const store: DataStore = supabase ? new SupabaseStore(supabase) : new LocalStore()

export function resetDemo() {
  storage.keys()
    .filter((k) => k.startsWith(LS) && !k.endsWith('user'))
    .forEach((k) => storage.remove(k))
  location.reload()
}
