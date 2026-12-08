import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { conformity, INSPECTION_TEMPLATES } from '../lib/people'
import type { ActionItem, Answer, Inspection } from '../lib/types'
import { addDays, fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat, useToast } from '../components/ui'
import { PhotoCapture } from '../components/capture'
import { inspecaoPdf } from '../lib/pdf'

export default function Inspecoes() {
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const list = byUnit(useCollection('inspections').items).sort((a, b) => b.date.localeCompare(a.date))
  const [edit, setEdit] = useState<Inspection | null>(null)
  const toast = useToast()
  if (!company) return null
  const t = today()
  const month = list.filter((i) => i.date.slice(0, 7) === t.slice(0, 7))
  const avg = month.length ? Math.round(month.reduce((s, i) => s + conformity(i).pct, 0) / month.length) : undefined

  const start = (templateId: string) => {
    const tpl = INSPECTION_TEMPLATES.find((x) => x.id === templateId)!
    setEdit({ id: uid(), companyId: company.id, unitId: unitId || units[0]?.id || '', date: t, templateId, title: tpl.name, answers: Object.fromEntries(tpl.items.map((i) => [i, 'c' as Answer])), ncNotes: {} })
  }

  return (
    <Page
      title="Inspeções"
      subtitle="Checklists de campo, veículos, máquinas, alojamento e químicos. Cada não conformidade pode virar ação no plano."
      actions={<ExportButtons name="inspecoes" rows={() => list.map((i) => ({ Data: fmtDate(i.date), Unidade: units.find((u) => u.id === i.unitId)?.name, Tipo: i.title, Alvo: i.target, Inspetor: i.inspector, Conformidade: `${conformity(i).pct}%`, NaoConformidades: conformity(i).nc }))} />}
    >
      <div className="stats">
        <Stat label="Inspeções no mês" value={month.length} />
        <Stat label="Conformidade média no mês" value={avg !== undefined ? `${avg}%` : '—'} tone={avg === undefined ? undefined : avg >= 90 ? 'good' : avg >= 75 ? 'warn' : 'bad'} />
        <Stat label="Não conformidades no mês" value={month.reduce((s, i) => s + conformity(i).nc, 0)} tone="warn" />
      </div>
      <Card title="Nova inspeção">
        <div className="tpl-grid">
          {INSPECTION_TEMPLATES.map((tpl) => (
            <button key={tpl.id} className="tpl" onClick={() => start(tpl.id)}>
              <strong>{tpl.name}</strong>
              <span className="muted small">{tpl.items.length} itens</span>
            </button>
          ))}
        </div>
      </Card>
      <Card title="Inspeções realizadas">
        {list.length === 0 ? <Empty>Nenhuma inspeção registrada.</Empty> : (
          <table className="table">
            <thead><tr><th>Data</th><th>Inspeção</th><th>Unidade</th><th>Inspetor</th><th>Conformidade</th></tr></thead>
            <tbody>
              {list.map((i) => {
                const c = conformity(i)
                return (
                  <tr key={i.id} className="clickable" onClick={() => setEdit(i)}>
                    <td>{fmtDate(i.date)}</td>
                    <td>{i.title}{i.target && <span className="muted small"> · {i.target}</span>}</td>
                    <td>{units.find((u) => u.id === i.unitId)?.name}</td>
                    <td>{i.inspector ?? '—'}</td>
                    <td><Badge tone={c.pct >= 90 ? 'good' : c.pct >= 75 ? 'warn' : 'bad'}>{c.pct}%</Badge> {c.nc > 0 && <span className="muted small">{c.nc} NC</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <InspectionForm insp={edit} onClose={() => setEdit(null)} onSaved={(n) => toast.show(n ? `Inspeção salva e ${n} ação(ões) criada(s) no plano` : 'Inspeção salva')} />}
      {toast.node}
    </Page>
  )
}

function InspectionForm({ insp, onClose, onSaved }: { insp: Inspection; onClose: () => void; onSaved: (n: number) => void }) {
  const { units, company } = useApp()
  const [i, setI] = useState(insp)
  const [createActions, setCreateActions] = useState(true)
  const actions = useCollection('actions').items
  const c = conformity(i)
  const items = Object.keys(i.answers)
  const set = (item: string, a: Answer) => setI({ ...i, answers: { ...i.answers, [item]: a } })

  const save = async () => {
    await store.save('inspections', i)
    let n = 0
    if (createActions) {
      const existing = new Set(actions.filter((a) => a.originId === i.id).map((a) => a.what))
      const news: ActionItem[] = items
        .filter((it) => i.answers[it] === 'nc')
        .map((it) => ({ what: `Corrigir: ${it}${i.ncNotes[it] ? ` (${i.ncNotes[it]})` : ''}`, it }))
        .filter((x) => !existing.has(x.what))
        .map((x) => ({
          id: uid(),
          companyId: i.companyId,
          unitId: i.unitId,
          origin: 'inspecao',
          originId: i.id,
          originLabel: `${i.title} · ${fmtDate(i.date)}`,
          what: x.what,
          why: 'Não conformidade em inspeção',
          due: addDays(i.date, 15),
          status: 'aberta',
          photo: i.ncPhotos?.[x.it],
        }))
      if (news.length) await store.saveMany('actions', news)
      n = news.length
    }
    onSaved(n)
    onClose()
  }
  return (
    <Modal title={i.title} onClose={onClose} wide>
      <div className="form">
        <Field label="Unidade">
          <select value={i.unitId} onChange={(e) => setI({ ...i, unitId: e.target.value })}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" value={i.date} onChange={(e) => setI({ ...i, date: e.target.value })} /></Field>
        <Field label="O que foi inspecionado"><input value={i.target ?? ''} onChange={(e) => setI({ ...i, target: e.target.value })} placeholder="Ex.: ônibus placa ABC-1234, equipe de corte 2" /></Field>
        <Field label="Inspetor"><input value={i.inspector ?? ''} onChange={(e) => setI({ ...i, inspector: e.target.value })} /></Field>
      </div>
      <table className="table compact checklist">
        <thead><tr><th>Item</th><th>Situação</th></tr></thead>
        <tbody>
          {items.map((it) => (
            <tr key={it}>
              <td>
                {it}
                {i.answers[it] === 'nc' && (
                  <>
                    <input className="nc-note" placeholder="Descreva a não conformidade" value={i.ncNotes[it] ?? ''} onChange={(e) => setI({ ...i, ncNotes: { ...i.ncNotes, [it]: e.target.value } })} />
                    <div className="nc-photo">
                      <PhotoCapture
                        facing="environment"
                        label="📷 Foto da não conformidade"
                        value={i.ncPhotos?.[it]}
                        onChange={(url) => setI({ ...i, ncPhotos: { ...i.ncPhotos, [it]: url } })}
                        onRemove={() => { const ph = { ...i.ncPhotos }; delete ph[it]; setI({ ...i, ncPhotos: ph }) }}
                      />
                    </div>
                  </>
                )}
              </td>
              <td>
                <div className="seg">
                  {([['c', 'Conforme', 'presente'], ['nc', 'Não conforme', 'falta'], ['na', 'N/A', 'folga']] as const).map(([k, l, cls]) => (
                    <button key={k} className={`seg-btn ${cls} ${i.answers[it] === k ? 'on' : ''}`} onClick={() => set(it, k)}>{l}</button>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Field label="Observações gerais" full><textarea rows={2} value={i.notes ?? ''} onChange={(e) => setI({ ...i, notes: e.target.value })} /></Field>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('inspections', i.id); onClose() }}>Excluir</button>
        <Badge tone={c.pct >= 90 ? 'good' : c.pct >= 75 ? 'warn' : 'bad'}>{c.pct}% conforme · {c.nc} NC</Badge>
        <span className="spacer" />
        {c.nc > 0 && <label className="check"><input type="checkbox" checked={createActions} onChange={(e) => setCreateActions(e.target.checked)} /> Criar ações no plano</label>}
        <button className="btn ghost" onClick={() => company && inspecaoPdf(company, i, units.find((u) => u.id === i.unitId))}>PDF</button>
        <button className="btn primary" onClick={save}>Salvar inspeção</button>
      </div>
    </Modal>
  )
}
