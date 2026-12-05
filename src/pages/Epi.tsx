import { useMemo, useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { deliveryCost, epiAlerts, nextSwaps } from '../lib/rules'
import { fichaEpiPdf } from '../lib/pdf'
import type { Employee, EpiDelivery, EpiItem, EpiReceipt } from '../lib/types'
import { PhotoCapture, SignaturePad, useGeo } from '../components/capture'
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
        <Card actions={<ExportButtons name="entregas-epi" rows={() => deliveries.map((d) => ({ Data: fmtDate(d.date), Colaborador: empName(d.employeeId), EPI: epiName(d.epiId), CA: d.ca, Qtd: d.qty, Motivo: d.reason, Custo: deliveryCost(d, epis), Assinado: d.receiptId ? 'sim' : 'não' }))} />}>
          <table className="table">
            <thead><tr><th>Data</th><th>Colaborador</th><th>EPI</th><th>CA</th><th>Qtd</th><th>Custo</th><th>Comprovante</th></tr></thead>
            <tbody>
              {[...deliveries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 200).map((d) => (
                <tr key={d.id}>
                  <td>{fmtDate(d.date)}</td><td>{empName(d.employeeId)}</td><td>{epiName(d.epiId)}</td><td>{d.ca ?? '—'}</td><td>{d.qty}</td><td>{fmtMoney(deliveryCost(d, epis))}</td><td>{d.receiptId ? <Badge tone="good">assinado</Badge> : <Badge tone="warn">pendente</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'colaboradores' && <Fichas deliveries={deliveries} />}

      {tab === 'custos' && <Custos deliveries={deliveries} epis={epis} />}

      {editEpi && <EpiForm epi={editEpi} onClose={() => setEditEpi(null)} />}
      {newDelivery && <DeliveryForm onClose={() => setNewDelivery(false)} onSaved={(m) => toast.show(m)} />}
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
  const receipts = useCollection('epiReceipts').items
  const swaps = nextSwaps(epis, deliveries)
  const [signFor, setSignFor] = useState<Employee | null>(null)
  const [viewFor, setViewFor] = useState<Employee | null>(null)
  const toast = useToast()
  const t = today()
  if (!company) return null
  return (
    <Card>
      <table className="table">
        <thead><tr><th>Colaborador</th><th>Função</th><th>Entregas</th><th>Assinaturas</th><th>Próxima troca</th><th></th></tr></thead>
        <tbody>
          {employees.map((e) => {
            const mine = deliveries.filter((d) => d.employeeId === e.id)
            const pending = mine.filter((d) => !d.receiptId)
            const next = swaps.filter((s) => s.employeeId === e.id).sort((a, b) => a.due.localeCompare(b.due))[0]
            const late = next && next.due < t
            return (
              <tr key={e.id}>
                <td>{e.name}</td>
                <td>{e.role}</td>
                <td>{mine.length}</td>
                <td>{mine.length === 0 ? '—' : pending.length ? <Badge tone="warn">{pending.length} sem assinatura</Badge> : <Badge tone="good">todas assinadas</Badge>}</td>
                <td>{next ? <>{fmtDate(next.due)} · {next.epi.name} {late && <Badge tone="bad">atrasada</Badge>}</> : '—'}</td>
                <td className="nowrap">
                  {pending.length > 0 && <button className="btn primary" onClick={() => setSignFor(e)}>Colher assinatura</button>}
                  <button className="btn ghost" onClick={() => setViewFor(e)}>Comprovantes</button>
                  <button className="btn ghost" onClick={() => fichaEpiPdf(company, units.find((u) => u.id === e.unitId), e, mine, epis, receipts.filter((r) => r.employeeId === e.id))}>Ficha PDF</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {signFor && <SignPending employee={signFor} pending={deliveries.filter((d) => d.employeeId === signFor.id && !d.receiptId)} onClose={() => setSignFor(null)} onSaved={() => toast.show('Assinatura registrada')} />}
      {viewFor && <Receipts employee={viewFor} onClose={() => setViewFor(null)} />}
      {toast.node}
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

type Line = { epiId: string; qty: number; reason: EpiDelivery['reason'] }

function DeliveryForm({ onClose, onSaved }: { onClose: () => void; onSaved: (msg: string) => void }) {
  const { company, user } = useApp()
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items).filter((e) => e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name))
  const epis = useCollection('epis').items.sort((a, b) => a.name.localeCompare(b.name))
  const [mode, setMode] = useState<'individual' | 'coletiva'>('individual')
  const geoNow = useGeo()
  const [date, setDate] = useState(today())
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  // individual
  const [empId, setEmpId] = useState('')
  const [lines, setLines] = useState<Line[]>([{ epiId: '', qty: 1, reason: 'troca' }])
  const [signature, setSignature] = useState('')
  const [photo, setPhoto] = useState('')
  // coletiva
  const [empSel, setEmpSel] = useState<string[]>([])
  const [epiId, setEpiId] = useState('')
  const [qty, setQty] = useState(1)
  const [reason, setReason] = useState<EpiDelivery['reason']>('troca')
  const epi = epis.find((e) => e.id === epiId)

  const caCheck = (ids: string[]) => {
    for (const id of ids) {
      const e = epis.find((x) => x.id === id)
      if (e?.caValidity && e.caValidity < date) return `O CA ${e.ca} (${e.name}) está vencido. Não entregue EPI com CA vencido.`
    }
    return ''
  }

  const saveIndividual = async () => {
    const valid = lines.filter((l) => l.epiId && l.qty > 0)
    if (!company || !empId || !valid.length) return setErr('Escolha o colaborador e pelo menos um EPI.')
    const ca = caCheck(valid.map((l) => l.epiId))
    if (ca) return setErr(ca)
    if (!signature) return setErr('Peça para o colaborador assinar na tela antes de registrar.')
    setSaving(true)
    const receiptId = uid()
    const items: EpiDelivery[] = valid.map((l) => {
      const e = epis.find((x) => x.id === l.epiId)!
      return { id: uid(), companyId: company.id, employeeId: empId, epiId: l.epiId, date, qty: l.qty, reason: l.reason, unitCost: e.unitCost, ca: e.ca, receiptId }
    })
    const geo = await geoNow()
    const receipt: EpiReceipt = {
      id: receiptId, companyId: company.id, employeeId: empId, date, signedAt: new Date().toISOString(), signature, photo: photo || undefined, geo,
      deliveredBy: user?.email, device: navigator.userAgent.slice(0, 120), deliveryIds: items.map((d) => d.id),
    }
    await store.save('epiReceipts', receipt)
    await store.saveMany('epiDeliveries', items)
    for (const l of valid) {
      const e = epis.find((x) => x.id === l.epiId)!
      await store.save('epis', { ...e, stock: Math.max(0, e.stock - l.qty) })
    }
    onSaved(`Entrega de ${items.length} ${items.length === 1 ? 'item' : 'itens'} registrada com assinatura${photo ? ' e foto' : ''}`)
    onClose()
  }

  const saveColetiva = async () => {
    if (!company || !epi || !empSel.length) return setErr('Escolha o EPI e pelo menos um colaborador.')
    const ca = caCheck([epi.id])
    if (ca) return setErr(ca)
    setSaving(true)
    const items: EpiDelivery[] = empSel.map((employeeId) => ({ id: uid(), companyId: company.id, employeeId, epiId, date, qty, reason, unitCost: epi.unitCost, ca: epi.ca }))
    await store.saveMany('epiDeliveries', items)
    await store.save('epis', { ...epi, stock: Math.max(0, epi.stock - qty * empSel.length) })
    onSaved('Entregas registradas. Colha as assinaturas em "Fichas NR-6".')
    onClose()
  }

  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  const total = lines.reduce((s, l) => s + (epis.find((e) => e.id === l.epiId)?.unitCost ?? 0) * l.qty, 0)

  return (
    <Modal title="Registrar entrega de EPI" onClose={onClose} wide>
      <div className="mode-switch">
        <button className={`btn ${mode === 'individual' ? 'primary' : 'ghost'}`} onClick={() => setMode('individual')}>Entrega com assinatura (1 colaborador)</button>
        <button className={`btn ${mode === 'coletiva' ? 'primary' : 'ghost'}`} onClick={() => setMode('coletiva')}>Entrega coletiva (vários colaboradores)</button>
      </div>
      {mode === 'individual' ? (
        <div className="form">
          <Field label="Colaborador">
            <select value={empId} onChange={(e) => setEmpId(e.target.value)}>
              <option value="">Selecione…</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}
            </select>
          </Field>
          <Field label="Data"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="full">
            <strong>EPIs entregues agora</strong>
            <p className="muted small">Todos os itens desta lista ficam num único termo, com uma assinatura e uma foto.</p>
            <div className="epi-lines">
              {lines.map((l, i) => (
                <div key={i} className="epi-line">
                  <select value={l.epiId} onChange={(e) => setLine(i, { epiId: e.target.value })} aria-label="EPI">
                    <option value="">EPI…</option>
                    {epis.map((e) => <option key={e.id} value={e.id}>{e.name} · CA {e.ca ?? '—'} · estoque {e.stock}</option>)}
                  </select>
                  <input type="number" min={1} value={l.qty} onChange={(e) => setLine(i, { qty: Number(e.target.value) })} aria-label="Quantidade" />
                  <select value={l.reason} onChange={(e) => setLine(i, { reason: e.target.value as EpiDelivery['reason'] })} aria-label="Motivo">
                    <option value="admissao">Admissão</option><option value="troca">Troca</option><option value="perda">Perda</option><option value="dano">Dano</option><option value="outro">Outro</option>
                  </select>
                  <button type="button" className="btn ghost" onClick={() => setLines(lines.length > 1 ? lines.filter((_, k) => k !== i) : lines)} aria-label="Remover">✕</button>
                </div>
              ))}
            </div>
            <button type="button" className="btn ghost" onClick={() => setLines([...lines, { epiId: '', qty: 1, reason: lines[lines.length - 1]?.reason ?? 'troca' }])}>+ Adicionar EPI</button>
            {total > 0 && <span className="muted small"> Total: {fmtMoney(total)}</span>}
          </div>
          <div className="full">
            <strong>Assinatura do colaborador</strong>
            <p className="muted small">Ao assinar, o colaborador declara que recebeu os EPIs acima, foi orientado sobre uso, guarda e conservação (NR-6 e art. 158 da CLT).</p>
            <SignaturePad onChange={setSignature} />
          </div>
          <div className="full">
            <strong>Foto no ato da entrega</strong>
            <p className="muted small">Uma foto do colaborador com os EPIs. Data, hora e localização são gravadas junto.</p>
            <PhotoCapture value={photo} onChange={setPhoto} />
          </div>
        </div>
      ) : (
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
          <p className="full muted small">As entregas coletivas ficam como "assinatura pendente". Depois, em Fichas NR-6, cada colaborador assina uma vez para todos os itens pendentes.</p>
        </div>
      )}
      {err && <div className="error">{err}</div>}
      <div className="modal-foot">
        <span className="spacer" />
        <button className="btn primary" disabled={saving} onClick={mode === 'individual' ? saveIndividual : saveColetiva}>{saving ? 'Salvando…' : 'Registrar'}</button>
      </div>
    </Modal>
  )
}

/** Colhe uma assinatura (e foto) para todas as entregas pendentes de um colaborador */
function SignPending({ employee, pending, onClose, onSaved }: { employee: Employee; pending: EpiDelivery[]; onClose: () => void; onSaved: () => void }) {
  const { company, user } = useApp()
  const epis = useCollection('epis').items
  const [signature, setSignature] = useState('')
  const [photo, setPhoto] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const geoNow = useGeo()
  const save = async () => {
    if (!company) return
    if (!signature) return setErr('Peça para o colaborador assinar na tela.')
    setSaving(true)
    const receiptId = uid()
    const geo = await geoNow()
    await store.save('epiReceipts', {
      id: receiptId, companyId: company.id, employeeId: employee.id, date: today(), signedAt: new Date().toISOString(), signature, photo: photo || undefined, geo,
      deliveredBy: user?.email, device: navigator.userAgent.slice(0, 120), deliveryIds: pending.map((d) => d.id),
    })
    await store.saveMany('epiDeliveries', pending.map((d) => ({ ...d, receiptId })))
    onSaved()
    onClose()
  }
  return (
    <Modal title={`Assinatura de ${employee.name}`} onClose={onClose} wide>
      <table className="table">
        <thead><tr><th>Data</th><th>EPI</th><th>CA</th><th>Qtd</th></tr></thead>
        <tbody>
          {pending.map((d) => <tr key={d.id}><td>{fmtDate(d.date)}</td><td>{epis.find((e) => e.id === d.epiId)?.name ?? '—'}</td><td>{d.ca ?? '—'}</td><td>{d.qty}</td></tr>)}
        </tbody>
      </table>
      <p className="muted small">Declaro que recebi gratuitamente os EPIs acima, fui orientado(a) sobre uso, guarda e conservação, conforme a NR-6 e o art. 158 da CLT.</p>
      <SignaturePad onChange={setSignature} />
      <div style={{ marginTop: 12 }}><PhotoCapture value={photo} onChange={setPhoto} /></div>
      {err && <div className="error">{err}</div>}
      <div className="modal-foot">
        <span className="spacer" />
        <button className="btn primary" disabled={saving} onClick={save}>{saving ? 'Salvando…' : `Assinar ${pending.length} ${pending.length === 1 ? 'item' : 'itens'}`}</button>
      </div>
    </Modal>
  )
}

/** Termos assinados de um colaborador: foto, assinatura, data, hora e local */
function Receipts({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const receipts = useCollection('epiReceipts').items.filter((r) => r.employeeId === employee.id).sort((a, b) => b.signedAt.localeCompare(a.signedAt))
  const deliveries = useCollection('epiDeliveries').items
  const epis = useCollection('epis').items
  return (
    <Modal title={`Comprovantes de entrega · ${employee.name}`} onClose={onClose} wide>
      {receipts.length === 0 ? (
        <Empty>Nenhum termo assinado ainda.</Empty>
      ) : (
        receipts.map((r) => (
          <div key={r.id} className="receipt">
            {r.photo ? <img src={r.photo} alt="Foto da entrega" /> : <div className="photo-empty" style={{ width: 72, height: 72 }}>sem foto</div>}
            <img className="sig" src={r.signature} alt="Assinatura" />
            <div>
              <strong>{new Date(r.signedAt).toLocaleString('pt-BR')}</strong>
              <div className="muted small">
                {r.geo ? <a href={`https://maps.google.com/?q=${r.geo.lat},${r.geo.lng}`} target="_blank" rel="noreferrer">Local: {r.geo.lat}, {r.geo.lng}{r.geo.acc ? ` (±${r.geo.acc} m)` : ''}</a> : 'Localização não disponível'}
                {r.deliveredBy && <> · entregue por {r.deliveredBy}</>}
              </div>
              <ul className="small">
                {r.deliveryIds.map((id) => {
                  const d = deliveries.find((x) => x.id === id)
                  return d ? <li key={id}>{d.qty}× {epis.find((e) => e.id === d.epiId)?.name ?? '—'} · CA {d.ca ?? '—'}</li> : null
                })}
              </ul>
            </div>
          </div>
        ))
      )}
    </Modal>
  )
}
