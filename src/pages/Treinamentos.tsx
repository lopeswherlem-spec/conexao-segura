import { useEffect, useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { DEFAULT_TRAININGS, addMonths, trainingAlerts, trainingStatus, type TrainingState } from '../lib/people'
import type { TrainingRecord, TrainingType } from '../lib/types'
import { fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat, useToast } from '../components/ui'

const STATE: Record<TrainingState, { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral' }> = {
  ok: { label: 'em dia', tone: 'good' },
  vencendo: { label: 'vencendo', tone: 'warn' },
  vencido: { label: 'vencido', tone: 'bad' },
  faltando: { label: 'faltando', tone: 'bad' },
  na: { label: '—', tone: 'neutral' },
}

export default function Treinamentos() {
  const { company } = useApp()
  const byUnit = useUnitFilter()
  const typesCol = useCollection('trainingTypes')
  const types = typesCol.items.sort((a, b) => a.name.localeCompare(b.name))
  const records = useCollection('trainings').items
  const employees = byUnit(useCollection('employees').items).filter((e) => e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name))
  const [tab, setTab] = useState<'matriz' | 'registros' | 'catalogo'>('matriz')
  const [register, setRegister] = useState<TrainingRecord | null>(null)
  const [editType, setEditType] = useState<TrainingType | null>(null)
  const toast = useToast()

  // cria o catálogo padrão na primeira vez
  useEffect(() => {
    if (company && !typesCol.loading && typesCol.items.length === 0)
      store.saveMany('trainingTypes', DEFAULT_TRAININGS.map((t) => ({ ...t, id: uid(), companyId: company.id })))
  }, [company, typesCol.loading, typesCol.items.length])

  if (!company) return null
  const alerts = trainingAlerts(types, employees, records)
  const empIds = new Set(employees.map((e) => e.id))
  const myRecords = records.filter((r) => empIds.has(r.employeeId)).sort((a, b) => b.date.localeCompare(a.date))
  const typeName = (id: string) => types.find((t) => t.id === id)?.name ?? '—'
  const empName = (id: string) => employees.find((e) => e.id === id)?.name ?? '—'
  const shownTypes = types.filter((t) => employees.some((e) => trainingStatus(t, e, records).state !== 'na'))

  return (
    <Page
      title="Treinamentos"
      subtitle="Matriz de treinamentos por função, validade por NR e alertas de vencimento."
      actions={
        <>
          <ExportButtons
            name="treinamentos"
            rows={() => myRecords.map((r) => { const t = types.find((x) => x.id === r.typeId); return { Data: fmtDate(r.date), Colaborador: empName(r.employeeId), Treinamento: t?.name, NR: t?.nr, Horas: r.hours ?? t?.hours, Instrutor: r.instructor, Validade: t?.validityMonths ? fmtDate(addMonths(r.date, t.validityMonths)) : 'Não vence' } })}
          />
          <button className="btn primary" onClick={() => setRegister({ id: '', companyId: company.id, employeeId: '', typeId: types[0]?.id ?? '', date: today() })}>Registrar treinamento</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Treinamentos registrados" value={myRecords.length} />
        <Stat label="Vencidos ou faltando" value={alerts.filter((a) => a.level === 'danger').length} tone={alerts.some((a) => a.level === 'danger') ? 'bad' : 'good'} />
        <Stat label="Vencem em 30 dias" value={alerts.filter((a) => a.level === 'warning').length} tone="warn" />
      </div>
      <div className="tabs">
        {([['matriz', 'Matriz'], ['registros', 'Registros'], ['catalogo', 'Catálogo e obrigatoriedade']] as const).map(([k, l]) => (
          <button key={k} className={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'matriz' && (
        <Card>
          {employees.length === 0 ? <Empty>Nenhum colaborador.</Empty> : (
            <div className="scroll">
              <table className="table compact matrix">
                <thead><tr><th>Colaborador</th>{shownTypes.map((t) => <th key={t.id} title={t.name}>{t.nr} {t.name.length > 18 ? t.name.slice(0, 18) + '…' : t.name}</th>)}</tr></thead>
                <tbody>
                  {employees.map((e) => (
                    <tr key={e.id}>
                      <td>{e.name}<br /><span className="muted small">{e.role}</span></td>
                      {shownTypes.map((t) => {
                        const s = trainingStatus(t, e, records)
                        return <td key={t.id}>{s.state === 'na' ? <span className="muted">—</span> : <Badge tone={STATE[s.state].tone}>{s.state === 'ok' && s.expires ? `até ${fmtDate(s.expires)}` : STATE[s.state].label}</Badge>}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'registros' && (
        <Card>
          {myRecords.length === 0 ? <Empty>Nenhum treinamento registrado.</Empty> : (
            <table className="table">
              <thead><tr><th>Data</th><th>Colaborador</th><th>Treinamento</th><th>Instrutor</th><th>Validade</th></tr></thead>
              <tbody>
                {myRecords.slice(0, 300).map((r) => {
                  const t = types.find((x) => x.id === r.typeId)
                  return (
                    <tr key={r.id} className="clickable" onClick={() => setRegister(r)}>
                      <td>{fmtDate(r.date)}</td><td>{empName(r.employeeId)}</td><td>{typeName(r.typeId)}</td><td>{r.instructor ?? '—'}</td>
                      <td>{t?.validityMonths ? fmtDate(addMonths(r.date, t.validityMonths)) : 'Não vence'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === 'catalogo' && (
        <Card actions={<button className="btn ghost" onClick={() => setEditType({ id: uid(), companyId: company.id, name: '', requiredRoles: [] })}>Novo treinamento</button>}>
          <table className="table">
            <thead><tr><th>Treinamento</th><th>NR</th><th>Carga horária</th><th>Validade</th><th>Obrigatório para</th></tr></thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => setEditType(t)}>
                  <td>{t.name}</td><td>{t.nr ?? '—'}</td><td>{t.hours ? `${t.hours} h` : '—'}</td><td>{t.validityMonths ? `${t.validityMonths} meses` : 'Não vence'}</td>
                  <td>{t.requiredRoles.includes('*') ? 'Todos' : t.requiredRoles.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">Ajuste validades e cargas horárias conforme a NR vigente e o PGR da empresa.</p>
        </Card>
      )}

      {register && <RegisterForm rec={register} types={types} onClose={() => setRegister(null)} onSaved={(n) => toast.show(`${n} registro(s) salvo(s)`)} />}
      {editType && <TypeForm t={editType} onClose={() => setEditType(null)} />}
      {toast.node}
    </Page>
  )
}

function RegisterForm({ rec, types, onClose, onSaved }: { rec: TrainingRecord; types: TrainingType[]; onClose: () => void; onSaved: (n: number) => void }) {
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items).filter((e) => e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name))
  const editing = !!rec.id
  const [r, setR] = useState(rec)
  const [sel, setSel] = useState<string[]>(rec.employeeId ? [rec.employeeId] : [])
  const save = async () => {
    if (!r.typeId || !sel.length) return
    if (editing) await store.save('trainings', { ...r, employeeId: sel[0] })
    else await store.saveMany('trainings', sel.map((employeeId) => ({ ...r, id: uid(), employeeId })))
    onSaved(sel.length)
    onClose()
  }
  return (
    <Modal title={editing ? 'Editar treinamento' : 'Registrar treinamento (turma)'} onClose={onClose} wide>
      <div className="form">
        <Field label="Treinamento" full>
          <select value={r.typeId} onChange={(e) => setR({ ...r, typeId: e.target.value })}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.nr ? `${t.nr} · ` : ''}{t.name}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" value={r.date} onChange={(e) => setR({ ...r, date: e.target.value })} /></Field>
        <Field label="Instrutor"><input value={r.instructor ?? ''} onChange={(e) => setR({ ...r, instructor: e.target.value })} /></Field>
        <div className="full">
          <div className="row-between">
            <strong>Participantes ({sel.length})</strong>
            {!editing && <span><button className="btn ghost" onClick={() => setSel(employees.map((e) => e.id))}>Todos</button><button className="btn ghost" onClick={() => setSel([])}>Limpar</button></span>}
          </div>
          <div className="checks">
            {employees.map((e) => (
              <label key={e.id} className="check">
                <input type="checkbox" checked={sel.includes(e.id)} onChange={() => setSel(editing ? [e.id] : sel.includes(e.id) ? sel.filter((x) => x !== e.id) : [...sel, e.id])} /> {e.name}
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="modal-foot">
        {editing && <button className="btn danger ghost" onClick={async () => { await store.remove('trainings', r.id); onClose() }}>Excluir</button>}
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}

function TypeForm({ t: initial, onClose }: { t: TrainingType; onClose: () => void }) {
  const roles = Array.from(new Set(useCollection('employees').items.map((e) => e.role).filter(Boolean) as string[])).sort()
  const [t, setT] = useState(initial)
  const num = (v: string) => (v === '' ? undefined : Number(v))
  const toggle = (role: string) => setT({ ...t, requiredRoles: t.requiredRoles.includes(role) ? t.requiredRoles.filter((r) => r !== role) : [...t.requiredRoles.filter((r) => r !== '*'), role] })
  return (
    <Modal title={initial.name || 'Novo treinamento'} onClose={onClose}>
      <div className="form">
        <Field label="Nome" full><input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} /></Field>
        <Field label="NR"><input value={t.nr ?? ''} onChange={(e) => setT({ ...t, nr: e.target.value })} /></Field>
        <Field label="Carga horária (h)"><input type="number" min={0} value={t.hours ?? ''} onChange={(e) => setT({ ...t, hours: num(e.target.value) })} /></Field>
        <Field label="Validade (meses, vazio = não vence)"><input type="number" min={0} value={t.validityMonths ?? ''} onChange={(e) => setT({ ...t, validityMonths: num(e.target.value) })} /></Field>
        <div className="full">
          <strong>Obrigatório para</strong>
          <label className="check"><input type="checkbox" checked={t.requiredRoles.includes('*')} onChange={(e) => setT({ ...t, requiredRoles: e.target.checked ? ['*'] : [] })} /> Todos os colaboradores</label>
          {!t.requiredRoles.includes('*') && (
            <div className="checks">
              {roles.map((r) => <label key={r} className="check"><input type="checkbox" checked={t.requiredRoles.includes(r)} onChange={() => toggle(r)} /> {r}</label>)}
            </div>
          )}
        </div>
      </div>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('trainingTypes', t.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        <button className="btn primary" onClick={async () => { if (t.name.trim()) { await store.save('trainingTypes', t); onClose() } }}>Salvar</button>
      </div>
    </Modal>
  )
}
