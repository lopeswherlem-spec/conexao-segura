import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { CAUSE_LABEL, investigationAlerts, needsInvestigation, newInvestigation, PROBABILITY, progress, riskLevel, SEVERITY, SIX_M } from '../lib/investigation'
import { OCCURRENCE_LABEL, OCORRENCIA_TYPES, occurrenceTone } from '../lib/rules'
import { ACTION_STATUS, isLate } from '../lib/people'
import { investigacaoPdf } from '../lib/pdf'
import type { ActionItem, CauseKind, Investigation, Ishikawa6M, Occurrence } from '../lib/types'
import { addDays, daysBetween, fmtDate, today } from '../lib/util'
import { involvedText } from './Ocorrencias'
import { ActionForm } from './PlanoAcao'
import { Badge, Card, Empty, ExportButtons, Field, Page, Stat, useToast } from '../components/ui'

const STATUS: Record<Investigation['status'], { label: string; tone: 'warn' | 'info' | 'good' }> = {
  aberta: { label: 'Aberta', tone: 'warn' },
  em_analise: { label: 'Em análise', tone: 'info' },
  concluida: { label: 'Concluída', tone: 'good' },
}

export default function Investigacoes() {
  const { company } = useApp()
  const byUnit = useUnitFilter()
  const occurrences = byUnit(useCollection('occurrences').items)
  const invCol = useCollection('investigations')
  const invs = byUnit(invCol.items)
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const openId = params.get('id')
  const occParam = params.get('occ')

  // "Investigar" vindo da tela de ocorrências: abre a existente ou cria uma nova
  useEffect(() => {
    if (!occParam || invCol.loading) return
    const o = occurrences.find((x) => x.id === occParam)
    if (!o) return
    const existing = invCol.items.find((i) => i.occurrenceId === o.id)
    if (existing) setParams({ id: existing.id }, { replace: true })
    else {
      const inv = newInvestigation(o, uid())
      store.save('investigations', inv).then(() => setParams({ id: inv.id }, { replace: true }))
    }
  }, [occParam, invCol.loading]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!company) return null
  const current = openId ? invCol.items.find((i) => i.id === openId) : undefined
  if (current) {
    const occ = occurrences.find((o) => o.id === current.occurrenceId)
    return <Editor key={current.id} inv={current} occ={occ} onBack={() => nav('/investigacoes')} />
  }

  const occOf = (i: Investigation) => occurrences.find((o) => o.id === i.occurrenceId)
  const alerts = investigationAlerts(occurrences, invs)
  const pendingOcc = occurrences
    .filter((o) => needsInvestigation(o) && !invCol.items.some((i) => i.occurrenceId === o.id))
    .sort((a, b) => b.date.localeCompare(a.date))
  const t = today()
  const open = invs.filter((i) => i.status !== 'concluida')
  const late = open.filter((i) => i.deadline < t)
  const done = invs.filter((i) => i.status === 'concluida')
  const withRoot = done.filter((i) => i.causes.some((c) => c.kind === 'raiz'))
  const list = [...invs].sort((a, b) => b.openedAt.localeCompare(a.openedAt))

  return (
    <Page
      title="Investigação de acidentes"
      subtitle="Espinha de peixe (6M), 5 porquês, escala de gravidade e potencial, causas e ações ligadas ao plano de ação."
      actions={<ExportButtons name="investigacoes" rows={() => list.map((i) => { const o = occOf(i); const r = riskLevel(i); return { Abertura: fmtDate(i.openedAt), Ocorrencia: o ? `${fmtDate(o.date)} · ${OCCURRENCE_LABEL[o.type]}` : '', Descricao: o?.description, Status: STATUS[i.status].label, Prazo: fmtDate(i.deadline), GravidadeReal: i.severityReal, GravidadePotencial: i.severityPotential, Probabilidade: i.probability, Risco: `${r.score} ${r.label}`, CausaRaiz: i.causes.filter((c) => c.kind === 'raiz').map((c) => c.text).join('; ') } })} />}
    >
      <div className="stats">
        <Stat label="Em andamento" value={open.length} tone={open.length ? 'warn' : 'good'} />
        <Stat label="Atrasadas" value={late.length} tone={late.length ? 'bad' : 'good'} />
        <Stat label="Acidentes sem investigação" value={pendingOcc.length} tone={pendingOcc.length ? 'bad' : 'good'} hint="Com afastamento, sem afastamento e ambiental" />
        <Stat label="Concluídas com causa raiz" value={done.length ? `${Math.round((withRoot.length / done.length) * 100)}%` : '—'} hint={`${done.length} concluídas`} />
      </div>

      {pendingOcc.length > 0 && (
        <Card title="Ocorrências aguardando investigação">
          <table className="table">
            <thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Envolvidos</th><th></th></tr></thead>
            <tbody>
              {pendingOcc.map((o) => (
                <tr key={o.id}>
                  <td>{fmtDate(o.date)}</td>
                  <td><Badge tone={occurrenceTone(o.type)}>{OCCURRENCE_LABEL[o.type]}</Badge></td>
                  <td>{o.description}</td>
                  <td className="small">{involvedText(o, []) || '—'}</td>
                  <td><button className="btn primary" onClick={() => setParams({ occ: o.id })}>Investigar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card title="Investigações" actions={<NewFromOccurrence occurrences={occurrences.filter((o) => !invCol.items.some((i) => i.occurrenceId === o.id))} onPick={(id) => setParams({ occ: id })} />}>
        {list.length === 0 ? (
          <Empty>Nenhuma investigação. Abra uma a partir de uma ocorrência.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Ocorrência</th><th>Status</th><th>Prazo</th><th>Risco de repetição</th><th>Andamento</th><th>Causa raiz</th></tr></thead>
            <tbody>
              {list.map((i) => {
                const o = occOf(i)
                const r = riskLevel(i)
                const p = progress(i)
                const isLateInv = i.status !== 'concluida' && i.deadline < t
                return (
                  <tr key={i.id} className="clickable" onClick={() => setParams({ id: i.id })}>
                    <td>{o ? <>{fmtDate(o.date)} · <Badge tone={occurrenceTone(o.type)}>{OCCURRENCE_LABEL[o.type]}</Badge><br /><span className="small">{o.description}</span></> : '—'}</td>
                    <td><Badge tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Badge></td>
                    <td>{fmtDate(i.deadline)} {isLateInv && <Badge tone="bad">atrasada</Badge>}</td>
                    <td><Badge tone={r.tone}>{r.score} · {r.label}</Badge></td>
                    <td>{p.done}/{p.total} etapas</td>
                    <td className="small">{i.causes.filter((c) => c.kind === 'raiz').map((c) => c.text).join('; ') || '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      {alerts.length > 0 && <p className="muted small">{alerts.length} pendências de investigação também aparecem em <Link to="/pendencias">Pendências</Link>.</p>}
    </Page>
  )
}

function NewFromOccurrence({ occurrences, onPick }: { occurrences: Occurrence[]; onPick: (id: string) => void }) {
  const types = [...OCORRENCIA_TYPES, 'quase_acidente']
  const list = occurrences.filter((o) => types.includes(o.type)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60)
  return (
    <select value="" onChange={(e) => e.target.value && onPick(e.target.value)} aria-label="Nova investigação">
      <option value="">+ Investigar outra ocorrência…</option>
      {list.map((o) => <option key={o.id} value={o.id}>{fmtDate(o.date)} · {OCCURRENCE_LABEL[o.type]} · {o.description.slice(0, 50)}</option>)}
    </select>
  )
}

// ---------------------------------------------------------------- editor
type Step = 'dados' | 'escala' | 'ishikawa' | 'porques' | 'conclusao'

function Editor({ inv: initial, occ, onBack }: { inv: Investigation; occ?: Occurrence; onBack: () => void }) {
  const { company, units } = useApp()
  const employees = useCollection('employees').items
  const actions = useCollection('actions').items.filter((a) => a.originId === initial.id)
  const [inv, setInv] = useState(initial)
  const [step, setStep] = useState<Step>('dados')
  const [dirty, setDirty] = useState(false)
  const [editAction, setEditAction] = useState<ActionItem | null>(null)
  const toast = useToast()
  const set = (patch: Partial<Investigation>) => {
    setInv({ ...inv, ...patch })
    setDirty(true)
  }
  const save = async (patch: Partial<Investigation> = {}, msg = 'Investigação salva') => {
    const next = { ...inv, ...patch }
    await store.save('investigations', next)
    setInv(next)
    setDirty(false)
    toast.show(msg)
  }
  if (!company) return null
  const r = riskLevel(inv)
  const p = progress(inv)
  const unit = units.find((u) => u.id === inv.unitId)
  const occLabel = occ ? `${OCCURRENCE_LABEL[occ.type]} · ${fmtDate(occ.date)}${occ.time ? ' ' + occ.time : ''}` : 'Ocorrência'

  const conclude = async () => {
    if (!inv.causes.some((c) => c.kind === 'raiz')) return toast.show('Defina pelo menos uma causa raiz antes de concluir.')
    if (!actions.length) return toast.show('Cadastre pelo menos uma ação para tratar a causa.')
    await save({ status: 'concluida', concludedAt: today() }, 'Investigação concluída')
  }

  const STEPS: [Step, string][] = [
    ['dados', '1. Equipe e relato'],
    ['escala', '2. Gravidade e potencial'],
    ['ishikawa', '3. Espinha de peixe'],
    ['porques', '4. 5 porquês'],
    ['conclusao', '5. Causas e ações'],
  ]

  return (
    <Page
      title="Investigação de acidente"
      subtitle={`${occLabel} · ${unit?.name ?? ''}`}
      actions={
        <>
          <button className="btn ghost" onClick={onBack}>← Voltar</button>
          <button className="btn ghost" onClick={() => occ && investigacaoPdf(company, inv, occ, actions, unit, employees)}>Relatório PDF</button>
          <button className="btn primary" disabled={!dirty} onClick={() => save()}>{dirty ? 'Salvar' : 'Salvo'}</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Status" value={STATUS[inv.status].label} hint={inv.concludedAt ? `Concluída em ${fmtDate(inv.concludedAt)}` : `Prazo ${fmtDate(inv.deadline)} (${daysBetween(today(), inv.deadline)} dias)`} tone={inv.status === 'concluida' ? 'good' : inv.deadline < today() ? 'bad' : 'warn'} />
        <Stat label="Risco de repetição" value={`${r.score} · ${r.label}`} hint={`Potencial ${inv.severityPotential} × probabilidade ${inv.probability}`} tone={r.tone === 'good' ? 'good' : r.tone === 'warn' ? 'warn' : 'bad'} />
        <Stat label="Andamento" value={`${p.done}/${p.total}`} hint="Equipe, relato, espinha, porquês, causa raiz" />
        <Stat label="Ações" value={actions.length} hint={`${actions.filter((a) => a.status === 'concluida').length} concluídas`} />
      </div>

      {occ && (
        <Card title="Ocorrência">
          <p>{occ.description}</p>
          <p className="muted small">{occ.location && <>Local: {occ.location} · </>}Envolvidos: {involvedText(occ, employees) || '—'}{occ.action && <> · Ação imediata: {occ.action}</>}</p>
        </Card>
      )}

      <div className="tabs">
        {STEPS.map(([k, l]) => <button key={k} className={`tab ${step === k ? 'on' : ''}`} onClick={() => setStep(k)}>{l}</button>)}
      </div>

      {step === 'dados' && (
        <Card>
          <div className="form">
            <Field label="Aberta em"><input type="date" value={inv.openedAt} onChange={(e) => set({ openedAt: e.target.value })} /></Field>
            <Field label="Prazo para concluir"><input type="date" value={inv.deadline} onChange={(e) => set({ deadline: e.target.value })} /></Field>
            <Field label="Equipe de investigação (uma pessoa por linha, com a função)" full>
              <textarea rows={3} value={inv.team.join('\n')} onChange={(e) => set({ team: e.target.value.split('\n') })} onBlur={() => set({ team: inv.team.map((x) => x.trim()).filter(Boolean) })} placeholder={'Técnico de Segurança\nSupervisor da área\nRepresentante da CIPA\nTrabalhador experiente na tarefa'} />
            </Field>
            <Field label="O que aconteceu (sequência dos fatos)" full>
              <textarea rows={5} value={inv.narrative ?? ''} onChange={(e) => set({ narrative: e.target.value })} placeholder="Descreva em ordem: o que estava sendo feito, o que mudou, o que deu errado, o que aconteceu depois." />
            </Field>
            <Field label="Contexto (tarefa, local, clima, turno, horas trabalhadas, APR/PT)" full>
              <textarea rows={3} value={inv.context ?? ''} onChange={(e) => set({ context: e.target.value })} />
            </Field>
          </div>
          <h3>Testemunhas e depoimentos</h3>
          {inv.witnesses.map((w, i) => (
            <div key={i} className="form witness">
              <Field label="Nome"><input value={w.name} onChange={(e) => set({ witnesses: inv.witnesses.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} /></Field>
              <Field label="Função"><input value={w.role ?? ''} onChange={(e) => set({ witnesses: inv.witnesses.map((x, k) => (k === i ? { ...x, role: e.target.value } : x)) })} /></Field>
              <Field label="Depoimento" full><textarea rows={3} value={w.statement} onChange={(e) => set({ witnesses: inv.witnesses.map((x, k) => (k === i ? { ...x, statement: e.target.value } : x)) })} /></Field>
              <button className="btn ghost danger" onClick={() => set({ witnesses: inv.witnesses.filter((_, k) => k !== i) })}>Remover testemunha</button>
            </div>
          ))}
          <button className="btn ghost" onClick={() => set({ witnesses: [...inv.witnesses, { name: '', statement: '' }] })}>+ Adicionar testemunha</button>
        </Card>
      )}

      {step === 'escala' && (
        <Card>
          <div className="grid-2">
            <ScaleBox title="Gravidade real (o que aconteceu)" scale={SEVERITY} value={inv.severityReal} onChange={(v) => set({ severityReal: v })} />
            <ScaleBox title="Gravidade potencial (o pior que poderia ter acontecido)" scale={SEVERITY} value={inv.severityPotential} onChange={(v) => set({ severityPotential: v })} />
          </div>
          <ScaleBox title="Probabilidade de se repetir se nada mudar" scale={PROBABILITY} value={inv.probability} onChange={(v) => set({ probability: v })} />
          <h3>Matriz de risco (gravidade potencial × probabilidade)</h3>
          <RiskMatrix sev={inv.severityPotential} prob={inv.probability} />
          <p className={`risk-rule ${r.tone}`}><strong>Risco {r.label} ({r.score}).</strong> {r.rule}.</p>
          <p className="muted small">Um quase acidente com gravidade potencial 5 merece a mesma investigação de um acidente grave. É o potencial que define o nível de investigação, não só o resultado.</p>
        </Card>
      )}

      {step === 'ishikawa' && (
        <Card>
          <Field label="Efeito (cabeça do peixe)" full>
            <input value={inv.problem ?? ''} onChange={(e) => set({ problem: e.target.value })} placeholder={occ?.description.slice(0, 80)} />
          </Field>
          <Fishbone inv={inv} fallback={occ?.description} onChange={(k, list) => set({ ishikawa: { ...inv.ishikawa, [k]: list } })} />
          <p className="muted small">Liste todas as causas possíveis em cada categoria. Depois, nos 5 porquês, aprofunde as mais prováveis até chegar na causa raiz.</p>
        </Card>
      )}

      {step === 'porques' && (
        <Card>
          <Field label="Problema" full>
            <input value={inv.problem ?? ''} onChange={(e) => set({ problem: e.target.value })} placeholder={occ?.description.slice(0, 80)} />
          </Field>
          <div className="whys">
            {inv.whys.map((w, i) => (
              <div key={i} className="why">
                <span className="why-n">Por quê {i + 1}?</span>
                <input value={w} onChange={(e) => set({ whys: inv.whys.map((x, k) => (k === i ? e.target.value : x)) })} placeholder={i === 0 ? 'Por que isso aconteceu?' : `Por que "${inv.whys[i - 1] || '…'}"?`} />
              </div>
            ))}
          </div>
          <div className="row-between">
            <button className="btn ghost" onClick={() => set({ whys: [...inv.whys, ''] })}>+ Mais um porquê</button>
            <button className="btn primary" disabled={!inv.whys.filter((w) => w.trim()).length} onClick={() => {
              const last = [...inv.whys].reverse().find((w) => w.trim())
              if (last) set({ causes: [...inv.causes, { text: last.trim(), kind: 'raiz' }] })
              setStep('conclusao')
            }}>Usar o último porquê como causa raiz</button>
          </div>
          <p className="muted small">Pare quando a resposta for algo que a gestão pode corrigir (procedimento, treinamento, manutenção, supervisão, projeto). "Falta de atenção" não é causa raiz: pergunte por quê de novo.</p>
        </Card>
      )}

      {step === 'conclusao' && (
        <>
          <Card title="Causas">
            {inv.causes.map((c, i) => (
              <div key={i} className="cause-row">
                <select value={c.kind} onChange={(e) => set({ causes: inv.causes.map((x, k) => (k === i ? { ...x, kind: e.target.value as CauseKind } : x)) })} aria-label="Tipo de causa">
                  {Object.entries(CAUSE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <input value={c.text} onChange={(e) => set({ causes: inv.causes.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })} />
                <button className="btn icon" aria-label="Remover" onClick={() => set({ causes: inv.causes.filter((_, k) => k !== i) })}>✕</button>
              </div>
            ))}
            <div className="row-between">
              <span>
                <button className="btn ghost" onClick={() => set({ causes: [...inv.causes, { text: '', kind: 'imediata' }] })}>+ Causa imediata</button>
                <button className="btn ghost" onClick={() => set({ causes: [...inv.causes, { text: '', kind: 'contribuinte' }] })}>+ Fator contribuinte</button>
                <button className="btn ghost" onClick={() => set({ causes: [...inv.causes, { text: '', kind: 'raiz' }] })}>+ Causa raiz</button>
              </span>
            </div>
            {Object.values(inv.ishikawa).flat().length > 0 && (
              <p className="muted small">Da espinha de peixe: {SIX_M.map((m) => inv.ishikawa[m.key].length ? `${m.label}: ${inv.ishikawa[m.key].join(', ')}` : '').filter(Boolean).join(' · ')}</p>
            )}
          </Card>

          <Card title="Ações (vão para o Plano de ação)" actions={<button className="btn primary" onClick={() => setEditAction({ id: uid(), companyId: company.id, unitId: inv.unitId, origin: 'investigacao', originId: inv.id, originLabel: `Investigação: ${occ?.description.slice(0, 60) ?? ''}`, what: '', why: inv.causes.find((c) => c.kind === 'raiz')?.text, status: 'aberta', due: addDays(today(), 15) })}>Nova ação</button>}>
            {actions.length === 0 ? (
              <Empty>Nenhuma ação ainda. Cada causa raiz precisa de pelo menos uma ação.</Empty>
            ) : (
              <table className="table">
                <thead><tr><th>O quê</th><th>Quem</th><th>Prazo</th><th>Status</th></tr></thead>
                <tbody>
                  {actions.map((a) => (
                    <tr key={a.id} className="clickable" onClick={() => setEditAction(a)}>
                      <td>{a.what}{a.why && <><br /><span className="muted small">Causa: {a.why}</span></>}</td>
                      <td>{a.who ?? '—'}</td>
                      <td>{fmtDate(a.due)} {isLate(a) && <Badge tone="bad">atrasada</Badge>}</td>
                      <td>{ACTION_STATUS[a.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="Conclusão">
            <div className="form">
              <Field label="Lições aprendidas (para o DDS e outras unidades)" full>
                <textarea rows={3} value={inv.lessons ?? ''} onChange={(e) => set({ lessons: e.target.value })} />
              </Field>
              <Field label="Aprovada por"><input value={inv.approvedBy ?? ''} onChange={(e) => set({ approvedBy: e.target.value })} /></Field>
              <Field label="Status">
                <select value={inv.status} onChange={(e) => set({ status: e.target.value as Investigation['status'] })}>
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </Field>
            </div>
            {inv.status !== 'concluida' && <button className="btn primary" onClick={conclude}>Concluir investigação</button>}
          </Card>
        </>
      )}

      <div className="page-back">
        <button className="btn ghost" onClick={onBack}>← Voltar para investigações</button>
        <button className="btn primary" disabled={!dirty} onClick={() => save()}>{dirty ? 'Salvar' : 'Salvo'}</button>
      </div>

      {editAction && <ActionForm a={editAction} onClose={() => setEditAction(null)} />}
      {toast.node}
    </Page>
  )
}

function ScaleBox({ title, scale, value, onChange }: { title: string; scale: { v: number; label: string; hint: string }[]; value: number; onChange: (v: number) => void }) {
  return (
    <div className="scale">
      <strong>{title}</strong>
      {scale.map((s) => (
        <label key={s.v} className={`scale-opt ${value === s.v ? 'on' : ''} s${s.v}`}>
          <input type="radio" checked={value === s.v} onChange={() => onChange(s.v)} />
          <span className="scale-n">{s.v}</span>
          <span><b>{s.label}</b><br /><small className="muted">{s.hint}</small></span>
        </label>
      ))}
    </div>
  )
}

function RiskMatrix({ sev, prob }: { sev: number; prob: number }) {
  const tone = (n: number) => (n >= 15 ? 'crit' : n >= 10 ? 'high' : n >= 5 ? 'med' : 'low')
  return (
    <table className="riskm">
      <thead>
        <tr><th>Gravidade ↓ / Probabilidade →</th>{PROBABILITY.map((p) => <th key={p.v}>{p.v} {p.label}</th>)}</tr>
      </thead>
      <tbody>
        {[...SEVERITY].reverse().map((s) => (
          <tr key={s.v}>
            <th>{s.v} {s.label}</th>
            {PROBABILITY.map((p) => (
              <td key={p.v} className={`${tone(s.v * p.v)} ${s.v === sev && p.v === prob ? 'here' : ''}`}>{s.v * p.v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Fishbone({ inv, fallback, onChange }: { inv: Investigation; fallback?: string; onChange: (k: Ishikawa6M, list: string[]) => void }) {
  const top = SIX_M.slice(0, 3)
  const bottom = SIX_M.slice(3)
  const Box = ({ m }: { m: (typeof SIX_M)[number] }) => <BoneBox m={m} items={inv.ishikawa[m.key]} onChange={(l) => onChange(m.key, l)} />
  return (
    <div className="fishbone">
      <div className="fb-row">{top.map((m) => <Box key={m.key} m={m} />)}</div>
      <div className="fb-spine">
        <div className="fb-line" />
        <div className="fb-head">{inv.problem || fallback || 'Efeito / acidente'}</div>
      </div>
      <div className="fb-row">{bottom.map((m) => <Box key={m.key} m={m} />)}</div>
    </div>
  )
}

function BoneBox({ m, items, onChange }: { m: (typeof SIX_M)[number]; items: string[]; onChange: (l: string[]) => void }) {
  const [txt, setTxt] = useState('')
  const add = () => {
    if (!txt.trim()) return
    onChange([...items, txt.trim()])
    setTxt('')
  }
  return (
    <div className="fb-box">
      <strong>{m.label}</strong>
      <small className="muted">{m.hint}</small>
      <ul>
        {items.map((it, i) => (
          <li key={i}>{it} <button className="btn icon" aria-label="Remover" onClick={() => onChange(items.filter((_, k) => k !== i))}>✕</button></li>
        ))}
      </ul>
      <div className="fb-add">
        <input value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Adicionar causa…" aria-label={`Causa em ${m.label}`} />
        <button className="btn ghost" onClick={add}>+</button>
      </div>
    </div>
  )
}
