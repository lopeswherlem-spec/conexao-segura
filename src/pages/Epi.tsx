import { useMemo, useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { deliveryCost, epiAlerts, nextSwaps } from '../lib/rules'
import { fichaEpiPdf } from '../lib/pdf'
import type { EpiDelivery, EpiItem } from '../lib/types'
import { daysBetween, fmtDate, fmtMoney, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat, useToast } from '../components/ui'

type Tab = 'alertas' | 'catalogo' | 'entregas' | 'colaboradores' | 'custos'

export default function EpiPage() {
  const { company, units } = useApp()
  const byUnit = useUnitFilter()
  const epis = useCollection('epis').items.sort((a, b) => a.name.localeCompare(b.name))
  const allDeliveries = useCollection('epiDeliveries').items
  const allEmployees = useCollection('employees').items
  const employees = byUnit(allEmployees)
  const empIds = new Set(employees.map((e) => e.id))
  const deliveries = allDeliveries.filter((d) => empIds.has(d.employeeId))
  const [tab, setTab] = useState<Tab>('alertas')
  const [editEpi, setEditEpi] = useState<EpiItem | null>(null)
  const [newDelivery, setNewDelivery] = useState(false)
  const toast = useToast()
  const alerts = epiAlerts(epis, deliveries, employees)
  const t = today()

  if (!company) return null
  const epiName = (id: string) => epis.find((e) => e.id === id)?.name ?? '—'
  const empName = (id: string) => allEmployees.find((e) => e.id === id)?.name ?? '—'

  const monthCost = deliveries.filter((d) => d.date.slice(0, 7) === t.slice(0, 7)).reduce((s, d) => s + deliveryCost(d, epis), 0)
  const yearCost = deliveries.filter((d) => d.date.slice(0, 4) === t.slice(0, 4)).reduce((s, d) => s + deliveryCost(d, epis), 0)
  const activeCount = employees.filter((e) => e.status !== 'desligado').length

  return (
    <Page
      title="EPI"
      subtitle="Validade de CA, próxima troca, estoque mínimo, custos e ficha NR-6."
      actions={
        <>
          <button className="btn ghost" onClick={() => setEditEpi({ id: uid(), companyId: company.id, name: '', stock: 0, minStock: 0 })}>Novo EPI</button>
          <button className="btn primary" onClick={() => setNewDelivery(true)}>Registrar entrega</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Alertas críticos" value={alerts.filter((a) => a.level === 'danger').length} tone={alerts.some((a) => a.level === 'danger') ? 'bad' : 'good'} />
        <Stat label="Atenção" value={alerts.filter((a) => a.level !== 'danger').length} tone="warn" />
        <Stat label="Custo no mês" value={fmtMoney(monthCost)} />
        <Stat label="Custo no ano" value={fmtMoney(yearCost)} hint={activeCount ? `${fmtMoney(yearCost / activeCount)} por colaborador` : undefined} />
      </div>

      <div className="tabs">
        {(
          [
            ['alertas', `Alertas (${alerts.length})`],
            ['catalogo', 'Catálogo e estoque'],
            ['entregas', 'Entregas'],
            ['colaboradores', 'Fichas NR-6'],
            ['custos', 'Custos'],
          ] as [Tab, string][]
        ).map(([k, l]) => (
          <button key={k} className={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'alertas' && (
        <Card>
          {alerts.length === 0 ? (
            <Empty>Nenhum alerta. CAs válidos, estoque acima do mínimo e trocas em dia.</Empty>
          ) : (
            <ul className="alerts">
              {alerts.map((a, i) => (
                <li key={i} className={a.level}>
                  <strong>{a.title}</strong>
                  <span>{a.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'catalogo' && (
        <Card actions={<ExportButtons name="epis" rows={() => epis.map((e) => ({ EPI: e.name, CA: e.ca, ValidadeCA: fmtDate(e.caValidity), VidaUtilDias: e.lifeDays, Custo: e.unitCost, Estoque: e.stock, Minimo: e.minStock }))} />}>
          <table className="table">
            <thead><tr><th>EPI</th><th>CA</th><th>Validade do CA</th><th>Troca a cada</th><th>Custo</th><th>Estoque</th></tr></thead>
            <tbody>
              {epis.map((e) => {
                const left = e.caValidity ? daysBetween(t, e.caValidity) : null
                return (
                  <tr key={e.id} className="clickable" onClick={() => setEditEpi(e)}>
                    <td>{e.name}</td>
                    <td>{e.ca ?? '—'}</td>
                    <td>{fmtDate(e.caValidity)} {left !== null && (left < 0 ? <Badge tone="bad">vencido</Badge> : left <= 60 ? <Badge tone="warn">{left} dias</Badge> : null)}</td>
                    <td>{e.lifeDays ? `${e.lifeDays} dias` : '—'}</td>
                    <td>{fmtMoney(e.unitCost)}</td>
                    <td>{e.stock} {e.stock <= e.minStock && <Badge tone={e.stock === 0 ? 'bad' : 'warn'}>mín. {e.minStock}</Badge>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'entregas' && (
        <Card actions={<ExportButtons name="entregas-epi" rows={() => deliveries.map((d) => ({ Data: fmtDate(d.date), Colaborador: empName(d.employeeId), EPI: epiName(d.epiId), CA: d.ca, Qtd: d.qty, Motivo: d.reason, Custo: deliveryCost(d, epis) }))} />}>
          <table className="table">
            <thead><tr><th>Data</th><th>Colaborador</th><th>EPI</th><th>CA</th><th>Qtd</th><th>Custo</th></tr></thead>
            <tbody>
              {[...deliveries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 200).map((d) => (
                <tr key={d.id}>
                  <td>{fmtDate(d.date)}</td><td>{empName(d.employeeId)}</td><td>{epiName(d.epiId)}</td><td>{d.ca ?? '—'}</td><td>{d.qty}</td><td>{fmtMoney(deliveryCost(d, epis))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'colaboradores' && <Fichas deliveries={deliveries} />}

      {tab === 'custos' && <Custos deliveries={deliveries} epis={epis} />}

      {editEpi && <EpiForm epi={editEpi} onClose={() => setEditEpi(null)} />}
      {newDelivery && <DeliveryForm onClose={() => setNewDelivery(false)} onSaved={() => toast.show('Entrega registrada e estoque atualizado')} />}
      {toast.node}
      {units.length === 0 && <Empty>Cadastre unidades em Administração.</Empty>}
    </Page>
  )
}

function Fichas({ deliveries }: { deliveries: EpiDelivery[] }) {
  const { company, units } = useApp()
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items).filter((e) => e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name))
  const epis = useCollection('epis').items
  const swaps = nextSwaps(epis, deliveries)
  const t = today()
  if (!company) return null
  return (
    <Card>
      <table className="table">
        <thead><tr><th>Colaborador</th><th>Função</th><th>Entregas</th><th>Próxima troca</th><th></th></tr></thead>
        <tbody>
          {employees.map((e) => {
            const mine = deliveries.filter((d) => d.employeeId === e.id)
            const next = swaps.filter((s) => s.employeeId === e.id).sort((a, b) => a.due.localeCompare(b.due))[0]
            const late = next && next.due < t
            return (
              <tr key={e.id}>
                <td>{e.name}</td>
                <td>{e.role}</td>
                <td>{mine.length}</td>
                <td>{next ? <>{fmtDate(next.due)} · {next.epi.name} {late && <Badge tone="bad">atrasada</Badge>}</> : '—'}</td>
                <td><button className="btn ghost" onClick={() => fichaEpiPdf(company, units.find((u) => u.id === e.unitId), e, mine, epis)}>Ficha PDF</button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}

function Custos({ deliveries, epis }: { deliveries: EpiDelivery[]; epis: EpiItem[] }) {
  const t = today()
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1 - (11 - i), 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const byMonth = months.map((m) => ({ m, v: deliveries.filter((d) => d.date.slice(0, 7) === m).reduce((s, d) => s + deliveryCost(d, epis), 0) }))
  const max = Math.max(1, ...byMonth.map((x) => x.v))
  const byEpi = useMemo(
    () =>
      epis
        .map((e) => ({ e, v: deliveries.filter((d) => d.epiId === e.id && d.date.slice(0, 4) === t.slice(0, 4)).reduce((s, d) => s + deliveryCost(d, epis), 0) }))
        .sort((a, b) => b.v - a.v),
    [epis, deliveries, t],
  )
  return (
    <div className="grid-2">
      <Card title="Custo mensal (12 meses)">
        <div className="bars">
          {byMonth.map((x) => (
            <div key={x.m} className="bar-col" title={`${x.m}: ${fmtMoney(x.v)}`}>
              <div className="bar" style={{ height: `${(x.v / max) * 100}%` }} />
              <span>{x.m.slice(5)}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card title={`Custo por EPI em ${t.slice(0, 4)}`}>
        <table className="table compact">
          <tbody>
            {byEpi.map(({ e, v }) => (
              <tr key={e.id}><td>{e.name}</td><td className="num">{fmtMoney(v)}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

function EpiForm({ epi, onClose }: { epi: EpiItem; onClose: () => void }) {
  const [e, setE] = useState(epi)
  const num = (v: string) => (v === '' ? undefined : Number(v))
  const save = async () => {
    if (!e.name.trim()) return
    await store.save('epis', e)
    onClose()
  }
  return (
    <Modal title={epi.name ? `Editar ${epi.name}` : 'Novo EPI'} onClose={onClose}>
      <div className="form">
        <Field label="Nome do EPI" full><input value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} /></Field>
        <Field label="Número do CA"><input value={e.ca ?? ''} onChange={(x) => setE({ ...e, ca: x.target.value })} /></Field>
        <Field label="Validade do CA"><input type="date" value={e.caValidity ?? ''} onChange={(x) => setE({ ...e, caValidity: x.target.value })} /></Field>
        <Field label="Trocar a cada (dias)"><input type="number" min={0} value={e.lifeDays ?? ''} onChange={(x) => setE({ ...e, lifeDays: num(x.target.value) })} /></Field>
        <Field label="Custo unitário (R$)"><input type="number" min={0} step="0.01" value={e.unitCost ?? ''} onChange={(x) => setE({ ...e, unitCost: num(x.target.value) })} /></Field>
        <Field label="Estoque atual"><input type="number" min={0} value={e.stock} onChange={(x) => setE({ ...e, stock: Number(x.target.value) })} /></Field>
        <Field label="Estoque mínimo"><input type="number" min={0} value={e.minStock} onChange={(x) => setE({ ...e, minStock: Number(x.target.value) })} /></Field>
      </div>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('epis', e.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}

function DeliveryForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { company } = useApp()
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items).filter((e) => e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name))
  const epis = useCollection('epis').items.sort((a, b) => a.name.localeCompare(b.name))
  const [empSel, setEmpSel] = useState<string[]>([])
  const [epiId, setEpiId] = useState('')
  const [date, setDate] = useState(today())
  const [qty, setQty] = useState(1)
  const [reason, setReason] = useState<EpiDelivery['reason']>('troca')
  const [err, setErr] = useState('')
  const epi = epis.find((e) => e.id === epiId)

  const save = async () => {
    if (!company || !epi || !empSel.length) return setErr('Escolha o EPI e pelo menos um colaborador.')
    if (epi.caValidity && epi.caValidity < date) return setErr(`O CA ${epi.ca} está vencido. Não entregue EPI com CA vencido.`)
    const items: EpiDelivery[] = empSel.map((employeeId) => ({ id: uid(), companyId: company.id, employeeId, epiId, date, qty, reason, unitCost: epi.unitCost, ca: epi.ca }))
    await store.saveMany('epiDeliveries', items)
    await store.save('epis', { ...epi, stock: Math.max(0, epi.stock - qty * empSel.length) })
    onSaved()
    onClose()
  }
  return (
    <Modal title="Registrar entrega de EPI" onClose={onClose} wide>
      <div className="form">
        <Field label="EPI" full>
          <select value={epiId} onChange={(e) => setEpiId(e.target.value)}>
            <option value="">Selecione…</option>
            {epis.map((e) => <option key={e.id} value={e.id}>{e.name} · CA {e.ca ?? '—'} · estoque {e.stock}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Quantidade por pessoa"><input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
        <Field label="Motivo">
          <select value={reason} onChange={(e) => setReason(e.target.value as EpiDelivery['reason'])}>
            <option value="admissao">Admissão</option><option value="troca">Troca</option><option value="perda">Perda</option><option value="dano">Dano</option><option value="outro">Outro</option>
          </select>
        </Field>
        <div className="full">
          <div className="row-between">
            <strong>Colaboradores ({empSel.length})</strong>
            <span>
              <button type="button" className="btn ghost" onClick={() => setEmpSel(employees.map((e) => e.id))}>Todos</button>
              <button type="button" className="btn ghost" onClick={() => setEmpSel([])}>Limpar</button>
            </span>
          </div>
          <div className="checks">
            {employees.map((e) => (
              <label key={e.id} className="check">
                <input type="checkbox" checked={empSel.includes(e.id)} onChange={() => setEmpSel(empSel.includes(e.id) ? empSel.filter((x) => x !== e.id) : [...empSel, e.id])} /> {e.name}
              </label>
            ))}
          </div>
        </div>
        {epi && empSel.length > 0 && <p className="full muted">Total: {qty * empSel.length} un. · {fmtMoney((epi.unitCost ?? 0) * qty * empSel.length)} · estoque após: {Math.max(0, epi.stock - qty * empSel.length)}</p>}
        {err && <div className="error full">{err}</div>}
      </div>
      <div className="modal-foot">
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Registrar</button>
      </div>
    </Modal>
  )
}
