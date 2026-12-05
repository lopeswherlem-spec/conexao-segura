import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { setReadOnly, store, subscribe, type User } from './store'
import { access, type Subscription } from './billing'
import { storage } from './safeStorage'
import type { CollectionName, Collections, Company, Unit } from './types'

interface AppState {
  user: User | null
  loading: boolean
  companies: Company[]
  company: Company | null
  setCompanyId: (id: string) => void
  units: Unit[]
  unitId: string // '' = todas
  setUnitId: (id: string) => void
  unit: Unit | undefined
  subscription: Subscription | null
  access: ReturnType<typeof access>
  platformAdmin: boolean
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [companies, setCompanies] = useState<Company[]>([])
  const [companyId, setCompanyIdState] = useState(storage.get('cs:company') ?? '')
  const [units, setUnits] = useState<Unit[]>([])
  const [unitId, setUnitIdState] = useState(storage.get('cs:unit') ?? '')
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [platformAdmin, setPlatformAdmin] = useState(false)

  const load = useCallback(async () => {
    const u = await store.currentUser()
    setUser(u)
    if (u) {
      const cs = await store.listCompanies()
      setCompanies(cs)
      const cid = cs.find((c) => c.id === companyId)?.id ?? cs[0]?.id ?? ''
      if (cid !== companyId) setCompanyIdState(cid)
      setUnits(cid ? (await store.list('units', cid)).sort((a, b) => a.name.localeCompare(b.name)) : [])
      const sub = cid ? await store.getSubscription(cid).catch(() => null) : null
      setSubscription(sub)
      setReadOnly(!access(sub).canWrite)
      setPlatformAdmin(await store.isPlatformAdmin())
    }
    setLoading(false)
  }, [companyId])

  useEffect(() => {
    load()
    return subscribe(load)
  }, [load])

  const setCompanyId = (id: string) => {
    storage.set('cs:company', id)
    setCompanyIdState(id)
    setUnitId('')
  }
  const setUnitId = (id: string) => {
    storage.set('cs:unit', id)
    setUnitIdState(id)
  }
  const company = companies.find((c) => c.id === companyId) ?? null
  const unit = units.find((u) => u.id === unitId)
  return (
    <Ctx.Provider value={{ user, loading, companies, company, setCompanyId, units, unitId: unit ? unitId : '', setUnitId, unit, subscription, access: access(subscription), platformAdmin }}>
      {children}
    </Ctx.Provider>
  )
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp fora do AppProvider')
  return v
}

/** Lista uma coleção da empresa atual e recarrega quando algo muda. */
export function useCollection<K extends CollectionName>(name: K) {
  const { company } = useApp()
  const [items, setItems] = useState<Collections[K][]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!company) return
    let alive = true
    const load = () =>
      store.list(name, company.id).then((r) => {
        if (alive) {
          setItems(r)
          setLoading(false)
        }
      })
    load()
    const off = subscribe(load)
    return () => {
      alive = false
      off()
    }
  }, [name, company])
  return { items, loading }
}

/** Filtra itens pela unidade selecionada (quando houver). */
export function useUnitFilter() {
  const { unitId } = useApp()
  return <T extends { unitId?: string }>(items: T[]) => (unitId ? items.filter((i) => i.unitId === unitId) : items)
}
