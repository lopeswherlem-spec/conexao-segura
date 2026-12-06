import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { addMonths, ASO_LABEL, ASO_RESULT, asoAlerts, lastAso } from '../lib/people'
import type { Aso, AsoType } from '../lib/types'
import { daysBetween, fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat } from '../components/ui'

export default function AsoPage() {
  const { company } = useApp()
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items).filter((e) => e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name))
  const asos = useCollection('asos').items
  const [edit, setEdit] = useState<Aso | null>(null)
  if (!company) return null
  const t = today()
  const alerts = asoAlerts(employees, asos)
  const empIds = new Set(employees.map((e) => e.id))
  const mine = asos.filter((a) => empIds.has(a.employeeId))

  return (
    <Page
      title="ASO"
      subtitle="Atestados de saúde ocupacional (NR-7): último exame de cada colaborador, resultado e vencimento do periódico."
      actions={
        <>
          <ExportButtons name="aso" rows={() => mine.map((a) => ({ Colaborador: employees.find((e) => e.id === a.employeeId)?.name, Tipo: ASO_LABEL[a.type], Data: fmtDate(a.date), Resultado: ASO_RESULT[a.result], Proximo: fmtDate(a.nextDue), Medico: a.doctor }))} />
          <button className="btn primary" onClick={() => setEdit({ id: uid(), companyId: company.id, employeeId: employees[0]?.id ?? '', type: 'periodico', date: t, result: 'apto', nextDue: addMonths(t, 12) })}>Registrar ASO</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Colaboradores com ASO em dia" value={`${employees.filter((e) => { const a = lastAso(e.id, asos); return a && (!a.nextDue || a.nextDue >= t) && a.result !== 'inapto' }).length}/${employees.length}`} />
        <Stat label="Vencidos ou sem ASO" value={alerts.filter((a) => a.level === 'danger' || a.title.startsWith('Sem')).length} tone={alerts.length ? 'bad' : 'good'} />
        <Stat label="Vencem em 30 dias" value={alerts.filter((a) => a.title.startsWith('ASO periódico em')).length} tone="warn" />
      </div>
      <Card>
        {employees.length === 0 ? <Empty>Nenhum colaborador.</Empty> : (
          <table className="table">
            <thead><tr><th>Colaborador</th><th>Último ASO</th><th>Resultado</th><th>Próximo periódico</th><th></th></tr></thead>
            <tbody>
              {employees.map((e) => {
                const a = lastAso(e.id, asos)
                const d = a?.nextDue ? daysBetween(t, a.nextDue) : undefined
                return (
                  <tr key={e.id}>
                    <td>{e.name}<br /><span className="muted small">{e.role}</span></td>
                    <td>{a ? <span className="clickable" onClick={() => setEdit(a)}>{ASO_LABEL[a.type]} · {fmtDate(a.date)}</span> : <Badge tone="warn">sem ASO</Badge>}</td>
                    <td>{a ? <Badge tone={a.result === 'apto' ? 'good' : a.result === 'inapto' ? 'bad' : 'warn'}>{ASO_RESULT[a.result]}</Badge> : '—'}</td>
                    <td>{a?.nextDue ? <>{fmtDate(a.nextDue)} {d! < 0 ? <Badge tone="bad">vencido</Badge> : d! <= 30 ? <Badge tone="warn">{d} dias</Badge> : null}</> : '—'}</td>
                    <td><button className="btn ghost" onClick={() => setEdit({ id: uid(), companyId: company.id, employeeId: e.id, type: a ? 'periodico' : 'admissional', date: t, result: 'apto', nextDue: addMonths(t, 12) })}>Novo ASO</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <AsoForm aso={edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function AsoForm({ aso, onClose }: { aso: Aso; onClose: () => void }) {
  const employees = useCollection('employees').items.sort((a, b) => a.name.localeCompare(b.name))
  const [a, setA] = useState(aso)
  return (
    <Modal title="ASO" onClose={onClose}>
      <div className="form">
        <Field label="Colaborador" full>
          <select value={a.employeeId} onChange={(e) => setA({ ...a, employeeId: e.target.value })}>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </Field>
        <Field label="Tipo">
          <select value={a.type} onChange={(e) => setA({ ...a, type: e.target.value as AsoType })}>
            {Object.entries(ASO_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Data do exame"><input type="date" value={a.date} onChange={(e) => setA({ ...a, date: e.target.value, nextDue: a.type === 'demissional' ? undefined : addMonths(e.target.value, 12) })} /></Field>
        <Field label="Resultado">
          <select value={a.result} onChange={(e) => setA({ ...a, result: e.target.value as Aso['result'] })}>
            {Object.entries(ASO_RESULT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Próximo periódico"><input type="date" value={a.nextDue ?? ''} onChange={(e) => setA({ ...a, nextDue: e.target.value || undefined })} /></Field>
        <Field label="Médico / clínica" full><input value={a.doctor ?? ''} onChange={(e) => setA({ ...a, doctor: e.target.value })} /></Field>
        <Field label="Observações / restrições" full><input value={a.notes ?? ''} onChange={(e) => setA({ ...a, notes: e.target.value })} /></Field>
      </div>
      <p className="muted small">Periodicidade padrão de 12 meses; ajuste conforme o PCMSO.</p>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('asos', a.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        <button className="btn primary" onClick={async () => { if (a.employeeId) { await store.save('asos', a); onClose() } }}>Salvar</button>
      </div>
    </Modal>
  )
}
