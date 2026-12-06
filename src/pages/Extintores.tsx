import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { EXT_CHECKLIST, EXT_TYPE_LABEL, extAlerts, lastInspection } from '../lib/controls'
import type { ExtInspection, ExtType, Extinguisher } from '../lib/types'
import { addDays, daysBetween, fmtDate, normalize, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat, useToast } from '../components/ui'

function dueBadge(date: string | undefined, warnDays: number) {
  if (!date) return <span className="muted">—</span>
  const d = daysBetween(today(), date)
  return (
    <>
      {fmtDate(date)} {d < 0 ? <Badge tone="bad">vencido</Badge> : d <= warnDays ? <Badge tone="warn">{d} dias</Badge> : null}
    </>
  )
}

export default function Extintores() {
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const list = byUnit(useCollection('extinguishers').items).sort((a, b) => a.number.localeCompare(b.number, 'pt-BR', { numeric: true }))
  const [edit, setEdit] = useState<Extinguisher | null>(null)
  const [inspect, setInspect] = useState<Extinguisher | null>(null)
  const [q, setQ] = useState('')
  const toast = useToast()
  if (!company) return null
  const active = list.filter((e) => e.active)
  const alerts = extAlerts(list)
  const t = today()
  const inspectedMonth = active.filter((e) => lastInspection(e)?.date.slice(0, 7) === t.slice(0, 7)).length
  const shown = list.filter((e) => !q || normalize(`${e.number} ${e.location} ${e.type}`).includes(normalize(q)))

  return (
    <Page
      title="Extintores"
      subtitle="Recarga, teste hidrostático, inspeção mensal e localização de cada extintor (NR-23)."
      actions={
        <>
          <ExportButtons
            name="extintores"
            rows={() =>
              list.map((e) => ({
                Numero: e.number,
                Unidade: units.find((u) => u.id === e.unitId)?.name,
                Local: e.location,
                Tipo: EXT_TYPE_LABEL[e.type],
                Capacidade: e.capacity,
                Recarga: fmtDate(e.rechargeDue),
                TesteHidrostatico: fmtDate(e.hydroDue),
                UltimaInspecao: fmtDate(lastInspection(e)?.date),
                Situacao: e.active ? 'Ativo' : 'Baixado',
              }))
            }
          />
          <button className="btn primary" onClick={() => setEdit({ id: uid(), companyId: company.id, unitId: unitId || units[0]?.id || '', number: '', type: 'PQS-ABC', location: '', inspections: [], active: true })}>Novo extintor</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Extintores ativos" value={active.length} />
        <Stat label="Inspecionados no mês" value={`${inspectedMonth}/${active.length}`} tone={inspectedMonth === active.length ? 'good' : 'warn'} />
        <Stat label="Vencidos ou reprovados" value={alerts.filter((a) => a.level === 'danger').length} tone={alerts.some((a) => a.level === 'danger') ? 'bad' : 'good'} />
        <Stat label="Vencem em breve" value={alerts.filter((a) => a.level === 'warning').length} tone="warn" />
      </div>

      {alerts.filter((a) => a.level !== 'info').length > 0 && (
        <Card title="Alertas">
          <ul className="alerts">
            {alerts.filter((a) => a.level !== 'info').map((a, i) => (
              <li key={i} className={a.level}><strong>{a.title}</strong><span>{a.detail}</span></li>
            ))}
          </ul>
        </Card>
      )}

      <div className="toolbar">
        <input placeholder="Buscar número, local, tipo…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {shown.length === 0 ? (
          <Empty>Nenhum extintor cadastrado.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Nº</th><th>Local</th><th>Tipo</th><th>Recarga</th><th>Teste hidrostático</th><th>Inspeção mensal</th><th></th></tr></thead>
            <tbody>
              {shown.map((e) => {
                const li = lastInspection(e)
                const late = !li || daysBetween(li.date, t) > 30
                return (
                  <tr key={e.id} className={e.active ? '' : 'muted'}>
                    <td className="clickable" onClick={() => setEdit(e)}><strong>{e.number}</strong></td>
                    <td className="clickable" onClick={() => setEdit(e)}>{e.location}<br /><span className="muted small">{units.find((u) => u.id === e.unitId)?.name}</span></td>
                    <td>{EXT_TYPE_LABEL[e.type]}{e.capacity && <span className="muted small"> · {e.capacity}</span>}</td>
                    <td>{dueBadge(e.rechargeDue, 30)}</td>
                    <td>{dueBadge(e.hydroDue, 60)}</td>
                    <td>
                      {li ? fmtDate(li.date) : '—'} {li && !li.ok ? <Badge tone="bad">reprovado</Badge> : late ? <Badge tone="warn">pendente</Badge> : <Badge tone="good">ok</Badge>}
                    </td>
                    <td>{e.active && <button className="btn ghost" onClick={() => setInspect(e)}>Inspecionar</button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      <p className="muted small">Referências: recarga anual e teste hidrostático a cada 5 anos (ABNT NBR 12962); inspeção visual mensal recomendada.</p>
      {edit && <ExtForm ext={edit} onClose={() => setEdit(null)} />}
      {inspect && <InspectForm ext={inspect} onClose={() => setInspect(null)} onSaved={() => toast.show('Inspeção registrada')} />}
      {toast.node}
    </Page>
  )
}

function ExtForm({ ext, onClose }: { ext: Extinguisher; onClose: () => void }) {
  const { units } = useApp()
  const [e, setE] = useState(ext)
  const save = async () => {
    if (!e.number.trim() || !e.location.trim()) return
    await store.save('extinguishers', e)
    onClose()
  }
  const hist = [...e.inspections].sort((a, b) => b.date.localeCompare(a.date))
  return (
    <Modal title={ext.number ? `Extintor ${ext.number}` : 'Novo extintor'} onClose={onClose} wide>
      <div className="form">
        <Field label="Número / patrimônio"><input value={e.number} onChange={(x) => setE({ ...e, number: x.target.value })} /></Field>
        <Field label="Unidade">
          <select value={e.unitId} onChange={(x) => setE({ ...e, unitId: x.target.value })}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Local" full><input value={e.location} onChange={(x) => setE({ ...e, location: x.target.value })} placeholder="Ex.: refeitório, porta de saída" /></Field>
        <Field label="Tipo">
          <select value={e.type} onChange={(x) => setE({ ...e, type: x.target.value as ExtType })}>
            {Object.entries(EXT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Capacidade"><input value={e.capacity ?? ''} onChange={(x) => setE({ ...e, capacity: x.target.value })} placeholder="6 kg, 10 L…" /></Field>
        <Field label="Validade da recarga">
          <input type="date" value={e.rechargeDue ?? ''} onChange={(x) => setE({ ...e, rechargeDue: x.target.value || undefined })} />
        </Field>
        <Field label="Próximo teste hidrostático"><input type="date" value={e.hydroDue ?? ''} onChange={(x) => setE({ ...e, hydroDue: x.target.value || undefined })} /></Field>
        <div className="full actions">
          <button type="button" className="btn ghost" onClick={() => setE({ ...e, rechargeDue: addDays(today(), 365) })}>Recarregado hoje (+1 ano)</button>
          <button type="button" className="btn ghost" onClick={() => setE({ ...e, hydroDue: addDays(today(), 365 * 5) })}>Teste hidrostático hoje (+5 anos)</button>
          <label className="check"><input type="checkbox" checked={!e.active} onChange={(x) => setE({ ...e, active: !x.target.checked })} /> Baixado / fora de uso</label>
        </div>
        {hist.length > 0 && (
          <div className="full">
            <strong>Histórico de inspeções</strong>
            <table className="table compact">
              <tbody>
                {hist.map((i) => (
                  <tr key={i.id}><td>{fmtDate(i.date)}</td><td>{i.ok ? <Badge tone="good">aprovado</Badge> : <Badge tone="bad">reprovado</Badge>}</td><td>{i.failed.join(', ')}</td><td>{i.responsible}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('extinguishers', e.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}

function InspectForm({ ext, onClose, onSaved }: { ext: Extinguisher; onClose: () => void; onSaved: () => void }) {
  const [failed, setFailed] = useState<string[]>([])
  const [date, setDate] = useState(today())
  const [responsible, setResponsible] = useState('')
  const [notes, setNotes] = useState('')
  const save = async () => {
    const ins: ExtInspection = { id: uid(), date, ok: failed.length === 0, failed, responsible, notes }
    await store.save('extinguishers', { ...ext, inspections: [...ext.inspections, ins] })
    onSaved()
    onClose()
  }
  return (
    <Modal title={`Inspeção mensal · extintor ${ext.number}`} onClose={onClose}>
      <p className="muted">{ext.location} · {EXT_TYPE_LABEL[ext.type]}</p>
      <p className="small">Desmarque o que estiver irregular:</p>
      {EXT_CHECKLIST.map((item) => (
        <label key={item} className="check">
          <input type="checkbox" checked={!failed.includes(item)} onChange={(e) => setFailed(e.target.checked ? failed.filter((f) => f !== item) : [...failed, item])} /> {item}
        </label>
      ))}
      <div className="form" style={{ marginTop: 12 }}>
        <Field label="Data"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Responsável"><input value={responsible} onChange={(e) => setResponsible(e.target.value)} /></Field>
        <Field label="Observações" full><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      <div className="modal-foot">
        {failed.length > 0 ? <Badge tone="bad">Reprovado: {failed.length} item(ns)</Badge> : <Badge tone="good">Aprovado</Badge>}
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Registrar inspeção</button>
      </div>
    </Modal>
  )
}
