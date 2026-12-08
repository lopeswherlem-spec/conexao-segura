import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { ACTION_ORIGIN, ACTION_STATUS, isLate } from '../lib/people'
import type { ActionItem, ActionStatus } from '../lib/types'
import { addDays, fmtDate, fmtMoney, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat } from '../components/ui'
import { PhotoCapture } from '../components/capture'

const TONE: Record<ActionStatus, 'info' | 'warn' | 'good' | 'neutral'> = { aberta: 'info', andamento: 'warn', concluida: 'good', cancelada: 'neutral' }

export default function PlanoAcao() {
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const all = byUnit(useCollection('actions').items)
  const [status, setStatus] = useState<'abertas' | ActionStatus | ''>('abertas')
  const [edit, setEdit] = useState<ActionItem | null>(null)
  if (!company) return null
  const t = today()
  const open = all.filter((a) => a.status === 'aberta' || a.status === 'andamento')
  const late = open.filter((a) => isLate(a))
  const doneMonth = all.filter((a) => a.status === 'concluida' && a.doneAt?.slice(0, 7) === t.slice(0, 7))
  const list = all
    .filter((a) => (status === 'abertas' ? a.status === 'aberta' || a.status === 'andamento' : !status || a.status === status))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))

  return (
    <Page
      title="Plano de ação"
      subtitle="O que fazer, por quê, como, quem e até quando. Recebe ações de inspeções, ocorrências e desvios."
      actions={
        <>
          <ExportButtons name="plano-de-acao" rows={() => list.map((a) => ({ Origem: ACTION_ORIGIN[a.origin], Referencia: a.originLabel, OQue: a.what, PorQue: a.why, Como: a.how, Quem: a.who, Prazo: fmtDate(a.due), Custo: a.cost, Status: ACTION_STATUS[a.status], ConcluidaEm: fmtDate(a.doneAt), Evidencia: a.evidence }))} />
          <button className="btn primary" onClick={() => setEdit({ id: uid(), companyId: company.id, unitId: unitId || undefined, origin: 'outro', what: '', status: 'aberta', due: addDays(t, 15) })}>Nova ação</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Ações abertas" value={open.length} />
        <Stat label="Atrasadas" value={late.length} tone={late.length ? 'bad' : 'good'} />
        <Stat label="Concluídas no mês" value={doneMonth.length} tone="good" />
        <Stat label="Eficácia (no prazo)" value={(() => { const done = all.filter((a) => a.status === 'concluida' && a.due); return done.length ? `${Math.round((done.filter((a) => (a.doneAt ?? '') <= a.due!).length / done.length) * 100)}%` : '—' })()} />
      </div>
      <div className="toolbar">
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="abertas">Abertas e em andamento</option>
          <option value="">Todas</option>
          {Object.entries(ACTION_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Card>
        {list.length === 0 ? <Empty>Nenhuma ação.</Empty> : (
          <table className="table">
            <thead><tr><th>O que fazer</th><th>Origem</th><th>Quem</th><th>Prazo</th><th>Status</th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className="clickable" onClick={() => setEdit(a)}>
                  <td>{a.what}{a.unitId && <span className="muted small"> · {units.find((u) => u.id === a.unitId)?.name}</span>}</td>
                  <td>{ACTION_ORIGIN[a.origin]}{a.originLabel && <><br /><span className="muted small">{a.originLabel}</span></>}</td>
                  <td>{a.who ?? '—'}</td>
                  <td>{fmtDate(a.due)} {isLate(a) && <Badge tone="bad">atrasada</Badge>}</td>
                  <td><Badge tone={TONE[a.status]}>{ACTION_STATUS[a.status]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <ActionForm a={edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

export function ActionForm({ a: initial, onClose }: { a: ActionItem; onClose: () => void }) {
  const { units } = useApp()
  const [a, setA] = useState(initial)
  const save = async () => {
    if (!a.what.trim()) return
    const next = { ...a, doneAt: a.status === 'concluida' ? a.doneAt ?? today() : undefined }
    await store.save('actions', next)
    onClose()
  }
  return (
    <Modal title={initial.what ? 'Ação' : 'Nova ação'} onClose={onClose}>
      <div className="form">
        <Field label="O que fazer" full><textarea rows={2} value={a.what} onChange={(e) => setA({ ...a, what: e.target.value })} /></Field>
        <Field label="Por quê" full><input value={a.why ?? ''} onChange={(e) => setA({ ...a, why: e.target.value })} /></Field>
        <Field label="Como" full><input value={a.how ?? ''} onChange={(e) => setA({ ...a, how: e.target.value })} /></Field>
        <Field label="Responsável"><input value={a.who ?? ''} onChange={(e) => setA({ ...a, who: e.target.value })} /></Field>
        <Field label="Prazo"><input type="date" value={a.due ?? ''} onChange={(e) => setA({ ...a, due: e.target.value || undefined })} /></Field>
        <Field label="Origem">
          <select value={a.origin} onChange={(e) => setA({ ...a, origin: e.target.value as ActionItem['origin'] })}>
            {Object.entries(ACTION_ORIGIN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Unidade">
          <select value={a.unitId ?? ''} onChange={(e) => setA({ ...a, unitId: e.target.value || undefined })}>
            <option value="">—</option>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Custo previsto (R$)"><input type="number" min={0} value={a.cost ?? ''} onChange={(e) => setA({ ...a, cost: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
        <Field label="Status">
          <select value={a.status} onChange={(e) => setA({ ...a, status: e.target.value as ActionStatus })}>
            {Object.entries(ACTION_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        {a.status === 'concluida' && <Field label="Concluída em"><input type="date" value={a.doneAt ?? today()} onChange={(e) => setA({ ...a, doneAt: e.target.value })} /></Field>}
        <Field label="Evidência" full><input value={a.evidence ?? ''} onChange={(e) => setA({ ...a, evidence: e.target.value })} placeholder="Ex.: sinalização instalada no local" /></Field>
        <div className="full photo-pair">
          {a.photo && (
            <div>
              <span className="muted small">Antes (não conformidade)</span>
              <img className="photo-view" src={a.photo} alt="Foto da não conformidade" />
            </div>
          )}
          <div>
            <span className="muted small">{a.photo ? 'Depois (correção)' : 'Foto da evidência'}</span>
            <PhotoCapture facing="environment" label="📷 Foto da correção" value={a.evidencePhoto} onChange={(url) => setA({ ...a, evidencePhoto: url })} onRemove={() => setA({ ...a, evidencePhoto: undefined })} />
          </div>
        </div>
        {a.originLabel && <p className="muted small full">Origem: {a.originLabel}{a.cost ? ` · ${fmtMoney(a.cost)}` : ''}</p>}
      </div>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('actions', a.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}
