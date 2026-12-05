import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { APR_TEMPLATES, gasOk, PERMIT_CHECKS, PERMIT_LABEL, permitAlerts, RISK_LABEL, trainingGaps } from '../lib/permits'
import { aprPdf, permitPdf } from '../lib/pdf'
import type { Apr, AprStep, Permit, PermitKind } from '../lib/types'
import { fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat } from '../components/ui'

const nextNumber = (prefix: string, list: { number: string }[]) => `${prefix}-${today().slice(0, 4)}-${String(list.length + 1).padStart(3, '0')}`

export default function Permissoes() {
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const aprs = byUnit(useCollection('aprs').items).sort((a, b) => b.date.localeCompare(a.date))
  const permits = byUnit(useCollection('permits').items).sort((a, b) => b.date.localeCompare(a.date))
  const [tab, setTab] = useState<'pt' | 'apr'>('pt')
  const [editApr, setEditApr] = useState<Apr | null>(null)
  const [editPt, setEditPt] = useState<Permit | null>(null)
  if (!company) return null
  const t = today()
  const open = permits.filter((p) => p.status === 'aberta')
  const alerts = permitAlerts(permits)
  const uName = (id: string) => units.find((u) => u.id === id)?.name

  const newApr = (tplIdx?: number) => {
    const tpl = tplIdx !== undefined ? APR_TEMPLATES[tplIdx] : undefined
    setEditApr({ id: uid(), companyId: company.id, unitId: unitId || units[0]?.id || '', number: nextNumber('APR', aprs), date: t, activity: tpl?.name ?? '', team: [], steps: tpl ? tpl.steps.map((s) => ({ ...s })) : [{ step: '', hazards: '', controls: '', risk: 2 }], ppe: tpl?.ppe ?? [], status: 'rascunho' })
  }
  const newPt = (kind: PermitKind) =>
    setEditPt({ id: uid(), companyId: company.id, unitId: unitId || units[0]?.id || '', kind, number: nextNumber(kind === 'pte' ? 'PTE' : 'PT', permits), date: t, start: '07:00', end: '17:00', activity: '', workers: [], checks: {}, status: 'aberta' })

  return (
    <Page title="APR e Permissões de Trabalho" subtitle="Análise Preliminar de Risco e permissões para atividades críticas: altura, espaço confinado, a quente, eletricidade, escavação e içamento.">
      <div className="stats">
        <Stat label="Permissões abertas" value={open.length} tone={open.length ? 'warn' : 'good'} />
        <Stat label="Permissões no mês" value={permits.filter((p) => p.date.slice(0, 7) === t.slice(0, 7)).length} />
        <Stat label="APRs aprovadas" value={aprs.filter((a) => a.status === 'aprovada').length} />
        <Stat label="Pendências" value={alerts.length} tone={alerts.length ? 'bad' : 'good'} />
      </div>
      {alerts.length > 0 && <ul className="alerts" style={{ marginBottom: 14 }}>{alerts.map((a, i) => <li key={i} className={a.level}><strong>{a.title}</strong><span>{a.detail}</span></li>)}</ul>}
      <div className="tabs">
        <button className={`tab ${tab === 'pt' ? 'on' : ''}`} onClick={() => setTab('pt')}>Permissões de Trabalho</button>
        <button className={`tab ${tab === 'apr' ? 'on' : ''}`} onClick={() => setTab('apr')}>APR</button>
      </div>

      {tab === 'pt' && (
        <>
          <Card title="Emitir permissão">
            <div className="tpl-grid">
              {(Object.keys(PERMIT_LABEL) as PermitKind[]).map((k) => (
                <button key={k} className="tpl" onClick={() => newPt(k)}><strong>{PERMIT_LABEL[k]}</strong><span className="muted small">{PERMIT_CHECKS[k].length} verificações</span></button>
              ))}
            </div>
          </Card>
          <Card actions={<ExportButtons name="permissoes" rows={() => permits.map((p) => ({ Numero: p.number, Tipo: PERMIT_LABEL[p.kind], Data: fmtDate(p.date), Inicio: p.start, Fim: p.end, Atividade: p.activity, Local: p.location, Unidade: uName(p.unitId), Executantes: p.workers.length, Emitente: p.issuer, Status: p.status }))} />}>
            {permits.length === 0 ? <Empty>Nenhuma permissão emitida.</Empty> : (
              <table className="table">
                <thead><tr><th>Nº</th><th>Tipo</th><th>Data</th><th>Atividade</th><th>Executantes</th><th>Status</th></tr></thead>
                <tbody>
                  {permits.map((p) => (
                    <tr key={p.id} className="clickable" onClick={() => setEditPt(p)}>
                      <td><strong>{p.number}</strong></td><td>{PERMIT_LABEL[p.kind]}</td><td>{fmtDate(p.date)} {p.start}–{p.end}</td>
                      <td>{p.activity}<br /><span className="muted small">{p.location} · {uName(p.unitId)}</span></td>
                      <td>{p.workers.length}</td>
                      <td><Badge tone={p.status === 'aberta' ? 'warn' : p.status === 'encerrada' ? 'good' : 'neutral'}>{p.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}

      {tab === 'apr' && (
        <>
          <Card title="Nova APR">
            <div className="tpl-grid">
              <button className="tpl" onClick={() => newApr()}><strong>APR em branco</strong><span className="muted small">monte as etapas</span></button>
              {APR_TEMPLATES.map((tpl, i) => <button key={tpl.name} className="tpl" onClick={() => newApr(i)}><strong>{tpl.name}</strong><span className="muted small">modelo com {tpl.steps.length} etapas</span></button>)}
            </div>
          </Card>
          <Card>
            {aprs.length === 0 ? <Empty>Nenhuma APR.</Empty> : (
              <table className="table">
                <thead><tr><th>Nº</th><th>Atividade</th><th>Data</th><th>Etapas</th><th>Maior risco</th><th>Status</th></tr></thead>
                <tbody>
                  {aprs.map((a) => {
                    const max = Math.max(1, ...a.steps.map((s) => s.risk)) as 1 | 2 | 3
                    return (
                      <tr key={a.id} className="clickable" onClick={() => setEditApr(a)}>
                        <td><strong>{a.number}</strong></td><td>{a.activity}<br /><span className="muted small">{a.location} · {uName(a.unitId)}</span></td><td>{fmtDate(a.date)}</td><td>{a.steps.length}</td>
                        <td><Badge tone={max === 3 ? 'bad' : max === 2 ? 'warn' : 'good'}>{RISK_LABEL[max]}</Badge></td>
                        <td><Badge tone={a.status === 'aprovada' ? 'good' : a.status === 'rascunho' ? 'warn' : 'neutral'}>{a.status}</Badge></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
      {editApr && <AprForm a={editApr} onClose={() => setEditApr(null)} />}
      {editPt && <PermitForm p={editPt} aprs={aprs} onClose={() => setEditPt(null)} />}
    </Page>
  )
}

function TeamPicker({ unitId, value, onChange }: { unitId: string; value: string[]; onChange: (v: string[]) => void }) {
  const employees = useCollection('employees').items.filter((e) => e.unitId === unitId && e.status === 'ativo').sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="checks">
      {employees.map((e) => (
        <label key={e.id} className="check"><input type="checkbox" checked={value.includes(e.id)} onChange={() => onChange(value.includes(e.id) ? value.filter((x) => x !== e.id) : [...value, e.id])} /> {e.name}</label>
      ))}
    </div>
  )
}

function AprForm({ a: initial, onClose }: { a: Apr; onClose: () => void }) {
  const { company, units } = useApp()
  const employees = useCollection('employees').items
  const [a, setA] = useState(initial)
  const setStep = (i: number, patch: Partial<AprStep>) => setA({ ...a, steps: a.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  return (
    <Modal title={`${a.number} · ${a.activity || 'Nova APR'}`} onClose={onClose} wide>
      <div className="form">
        <Field label="Atividade" full><input value={a.activity} onChange={(e) => setA({ ...a, activity: e.target.value })} /></Field>
        <Field label="Unidade">
          <select value={a.unitId} onChange={(e) => setA({ ...a, unitId: e.target.value })}>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        </Field>
        <Field label="Local"><input value={a.location ?? ''} onChange={(e) => setA({ ...a, location: e.target.value })} /></Field>
        <Field label="Data"><input type="date" value={a.date} onChange={(e) => setA({ ...a, date: e.target.value })} /></Field>
        <Field label="Status">
          <select value={a.status} onChange={(e) => setA({ ...a, status: e.target.value as Apr['status'] })}><option value="rascunho">Rascunho</option><option value="aprovada">Aprovada</option><option value="encerrada">Encerrada</option></select>
        </Field>
        <Field label="Elaborada por"><input value={a.preparedBy ?? ''} onChange={(e) => setA({ ...a, preparedBy: e.target.value })} /></Field>
        <Field label="Aprovada por"><input value={a.approvedBy ?? ''} onChange={(e) => setA({ ...a, approvedBy: e.target.value })} /></Field>
      </div>
      <h3>Etapas, perigos e controles</h3>
      <div className="scroll">
        <table className="table compact apr">
          <thead><tr><th>Etapa</th><th>Perigos e riscos</th><th>Medidas de controle</th><th>Risco</th><th></th></tr></thead>
          <tbody>
            {a.steps.map((s, i) => (
              <tr key={i}>
                <td><textarea rows={2} value={s.step} onChange={(e) => setStep(i, { step: e.target.value })} /></td>
                <td><textarea rows={2} value={s.hazards} onChange={(e) => setStep(i, { hazards: e.target.value })} /></td>
                <td><textarea rows={2} value={s.controls} onChange={(e) => setStep(i, { controls: e.target.value })} /></td>
                <td><select value={s.risk} onChange={(e) => setStep(i, { risk: Number(e.target.value) as 1 | 2 | 3 })}><option value={1}>Baixo</option><option value={2}>Médio</option><option value={3}>Alto</option></select></td>
                <td><button className="btn icon" aria-label="Remover etapa" onClick={() => setA({ ...a, steps: a.steps.filter((_, j) => j !== i) })}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn ghost" onClick={() => setA({ ...a, steps: [...a.steps, { step: '', hazards: '', controls: '', risk: 2 }] })}>+ Etapa</button>
      <div className="form" style={{ marginTop: 12 }}>
        <Field label="EPIs obrigatórios (separe por vírgula)" full><input value={a.ppe.join(', ')} onChange={(e) => setA({ ...a, ppe: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
        <div className="full"><strong>Equipe ciente da APR ({a.team.length})</strong><TeamPicker unitId={a.unitId} value={a.team} onChange={(team) => setA({ ...a, team })} /></div>
      </div>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('aprs', a.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        {company && <button className="btn ghost" onClick={() => aprPdf(company, a, employees, units.find((u) => u.id === a.unitId))}>PDF para assinatura</button>}
        <button className="btn primary" onClick={async () => { if (a.activity.trim()) { await store.save('aprs', a); onClose() } }}>Salvar</button>
      </div>
    </Modal>
  )
}

function PermitForm({ p: initial, aprs, onClose }: { p: Permit; aprs: Apr[]; onClose: () => void }) {
  const { company, units } = useApp()
  const employees = useCollection('employees').items
  const types = useCollection('trainingTypes').items
  const records = useCollection('trainings').items
  const [p, setP] = useState(initial)
  const checks = PERMIT_CHECKS[p.kind]
  const missing = checks.filter((c) => !p.checks[c])
  const gaps = trainingGaps(p, employees, types, records)
  const gas = p.kind === 'pte' ? gasOk(p.gas) : undefined
  const blocked = missing.length > 0 || gaps.length > 0 || (p.kind === 'pte' && (!p.gas || (gas?.length ?? 0) > 0 || !p.watcher))
  const num = (v: string) => (v === '' ? undefined : Number(v.replace(',', '.')))
  const save = async (status = p.status) => {
    if (!p.activity.trim()) return
    await store.save('permits', { ...p, status, closedAt: status === 'encerrada' ? new Date().toISOString() : p.closedAt })
    onClose()
  }
  return (
    <Modal title={`${p.number} · ${PERMIT_LABEL[p.kind]}`} onClose={onClose} wide>
      <div className="form">
        <Field label="Atividade" full><input value={p.activity} onChange={(e) => setP({ ...p, activity: e.target.value })} /></Field>
        <Field label="Unidade"><select value={p.unitId} onChange={(e) => setP({ ...p, unitId: e.target.value, workers: [] })}>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></Field>
        <Field label="Local"><input value={p.location ?? ''} onChange={(e) => setP({ ...p, location: e.target.value })} /></Field>
        <Field label="Data"><input type="date" value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} /></Field>
        <Field label="Horário"><span className="row-between"><input type="time" value={p.start ?? ''} onChange={(e) => setP({ ...p, start: e.target.value })} /> até <input type="time" value={p.end ?? ''} onChange={(e) => setP({ ...p, end: e.target.value })} /></span></Field>
        <Field label="APR vinculada">
          <select value={p.aprId ?? ''} onChange={(e) => setP({ ...p, aprId: e.target.value || undefined })}><option value="">—</option>{aprs.map((a) => <option key={a.id} value={a.id}>{a.number} · {a.activity}</option>)}</select>
        </Field>
        <Field label="Emitente"><input value={p.issuer ?? ''} onChange={(e) => setP({ ...p, issuer: e.target.value })} /></Field>
        <Field label="Supervisor / responsável"><input value={p.supervisor ?? ''} onChange={(e) => setP({ ...p, supervisor: e.target.value })} /></Field>
        {p.kind === 'pte' && <Field label="Vigia"><input value={p.watcher ?? ''} onChange={(e) => setP({ ...p, watcher: e.target.value })} /></Field>}
      </div>
      <h3>Verificações antes da liberação</h3>
      {checks.map((c) => <label key={c} className="check"><input type="checkbox" checked={!!p.checks[c]} onChange={(e) => setP({ ...p, checks: { ...p.checks, [c]: e.target.checked } })} /> {c}</label>)}
      {p.kind === 'pte' && (
        <>
          <h3>Medição de gases</h3>
          <div className="form four">
            <Field label="O₂ (%)"><input value={p.gas?.o2 ?? ''} onChange={(e) => setP({ ...p, gas: { ...p.gas, o2: num(e.target.value) } })} placeholder="19,5–23" /></Field>
            <Field label="LIE (%)"><input value={p.gas?.lie ?? ''} onChange={(e) => setP({ ...p, gas: { ...p.gas, lie: num(e.target.value) } })} placeholder="< 10" /></Field>
            <Field label="H₂S (ppm)"><input value={p.gas?.h2s ?? ''} onChange={(e) => setP({ ...p, gas: { ...p.gas, h2s: num(e.target.value) } })} placeholder="≤ 8" /></Field>
            <Field label="CO (ppm)"><input value={p.gas?.co ?? ''} onChange={(e) => setP({ ...p, gas: { ...p.gas, co: num(e.target.value) } })} placeholder="≤ 39" /></Field>
          </div>
          {gas && gas.length > 0 && <p className="error">Atmosfera fora dos limites: {gas.join(', ')}. Não libere a entrada.</p>}
        </>
      )}
      <h3>Executantes ({p.workers.length})</h3>
      <TeamPicker unitId={p.unitId} value={p.workers} onChange={(workers) => setP({ ...p, workers })} />
      {gaps.length > 0 && <p className="error">Treinamento pendente: {gaps.join('; ')}.</p>}
      <Field label="Observações" full><input value={p.notes ?? ''} onChange={(e) => setP({ ...p, notes: e.target.value })} /></Field>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('permits', p.id); onClose() }}>Excluir</button>
        {blocked ? <Badge tone="bad">Não liberada: {missing.length} verificação(ões) pendente(s){gaps.length ? ', treinamento' : ''}</Badge> : <Badge tone="good">Pronta para liberar</Badge>}
        <span className="spacer" />
        {company && <button className="btn ghost" onClick={() => permitPdf(company, p, employees, units.find((u) => u.id === p.unitId), aprs.find((a) => a.id === p.aprId))}>PDF</button>}
        {p.status === 'aberta' && initial.activity && <button className="btn ghost" onClick={() => save('encerrada')}>Encerrar</button>}
        <button className="btn primary" onClick={() => save()}>Salvar</button>
      </div>
    </Modal>
  )
}
