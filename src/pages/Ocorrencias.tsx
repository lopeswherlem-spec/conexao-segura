import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { OCCURRENCE_LABEL } from '../lib/rules'
import type { Occurrence, OccurrenceType } from '../lib/types'
import { fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page } from '../components/ui'

export default function Ocorrencias() {
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const list = byUnit(useCollection('occurrences').items).sort((a, b) => b.date.localeCompare(a.date))
  const employees = useCollection('employees').items
  const [edit, setEdit] = useState<Occurrence | null>(null)
  const [type, setType] = useState<OccurrenceType | ''>('')
  if (!company) return null
  const shown = list.filter((o) => !type || o.type === type)
  const empName = (id?: string) => employees.find((e) => e.id === id)?.name ?? ''

  return (
    <Page
      title="Ocorrências e desvios"
      subtitle="Acidentes zeram o placar; desvios e quase acidentes alimentam a pirâmide de segurança."
      actions={
        <>
          <ExportButtons name="ocorrencias" rows={() => shown.map((o) => ({ Data: fmtDate(o.date), Unidade: units.find((u) => u.id === o.unitId)?.name, Tipo: OCCURRENCE_LABEL[o.type], Colaborador: empName(o.employeeId), Descricao: o.description, Acao: o.action }))} />
          <button className="btn primary" onClick={() => setEdit({ id: uid(), companyId: company.id, unitId: unitId || units[0]?.id || '', date: today(), type: 'desvio', description: '' })}>Registrar</button>
        </>
      }
    >
      <div className="toolbar">
        <select value={type} onChange={(e) => setType(e.target.value as OccurrenceType | '')}>
          <option value="">Todos os tipos</option>
          {Object.entries(OCCURRENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Card>
        {shown.length === 0 ? (
          <Empty>Nenhuma ocorrência registrada.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Data</th><th>Tipo</th><th>Unidade</th><th>Descrição</th><th>Ação</th></tr></thead>
            <tbody>
              {shown.map((o) => (
                <tr key={o.id} className="clickable" onClick={() => setEdit(o)}>
                  <td>{fmtDate(o.date)}</td>
                  <td><Badge tone={o.type.startsWith('acidente') ? 'bad' : o.type === 'desvio' ? 'warn' : 'info'}>{OCCURRENCE_LABEL[o.type]}</Badge></td>
                  <td>{units.find((u) => u.id === o.unitId)?.name}</td>
                  <td>{o.description}{o.employeeId && <span className="muted small"> · {empName(o.employeeId)}</span>}</td>
                  <td>{o.action ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <OccurrenceForm occ={edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function OccurrenceForm({ occ, onClose }: { occ: Occurrence; onClose: () => void }) {
  const { units } = useApp()
  const employees = useCollection('employees').items
  const [o, setO] = useState(occ)
  const save = async () => {
    if (!o.description.trim()) return
    await store.save('occurrences', o)
    onClose()
  }
  return (
    <Modal title="Ocorrência" onClose={onClose}>
      <div className="form">
        <Field label="Tipo">
          <select value={o.type} onChange={(e) => setO({ ...o, type: e.target.value as OccurrenceType })}>
            {Object.entries(OCCURRENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" value={o.date} onChange={(e) => setO({ ...o, date: e.target.value })} /></Field>
        <Field label="Unidade">
          <select value={o.unitId} onChange={(e) => setO({ ...o, unitId: e.target.value })}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Colaborador envolvido">
          <select value={o.employeeId ?? ''} onChange={(e) => setO({ ...o, employeeId: e.target.value || undefined })}>
            <option value="">—</option>
            {employees.filter((e) => e.unitId === o.unitId).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </Field>
        <Field label="O que aconteceu" full><textarea rows={3} value={o.description} onChange={(e) => setO({ ...o, description: e.target.value })} /></Field>
        <Field label="Ação tomada" full><textarea rows={2} value={o.action ?? ''} onChange={(e) => setO({ ...o, action: e.target.value })} /></Field>
        {o.type === 'acidente_cpt' && <p className="note full">Acidente com afastamento zera o placar de dias sem acidente desta unidade.</p>}
      </div>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('occurrences', o.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}
