import { useState } from 'react'
import { useApp, useCollection } from '../lib/app'
import { mergeTurnover } from '../lib/turnover'
import { store, uid } from '../lib/store'
import {
  chance,
  CHECKLIST,
  CONTEST_STATUS_LABEL,
  countsForFap,
  ESPECIE_LABEL,
  ESPECIE_SHORT,
  impactoBeneficio,
  PRAZO_NTEP_DIAS,
  prazoNtep,
  reaberturaDe,
  PRAZO_RECURSO_DIAS,
  TIMELINE_LABEL,
  vigenciasAfetadas,
} from '../lib/fap'
import { dossiePdf } from '../lib/pdf'
import type { Benefit, ContestStatus, Especie, TimelineEvent, TimelineKind } from '../lib/types'
import { addDays, daysBetween, fmtDate, fmtMoney, normalize, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat } from '../components/ui'

export interface Prazo {
  label: string
  date: string
  done: boolean
}

/** Prazos derivados da linha do tempo */
export function prazos(b: Benefit): Prazo[] {
  const tl = [...b.timeline].sort((x, y) => x.date.localeCompare(y.date))
  const out: Prazo[] = []
  const ciencia = tl.find((e) => e.kind === 'ciencia_empresa')
  if (!b.trajeto && (b.ntep || b.especie === '91' || b.especie === '92' || b.especie === '94') && (b.ntep || ciencia)) {
    const protocolo = tl.find((e) => e.kind === 'protocolo_inss')
    const pz = prazoNtep(b.dib, ciencia?.date)
    out.push({ label: `Contestação do nexo (${pz.base})`, date: pz.date, done: !!protocolo })
  }
  const decisao = [...tl].reverse().find((e) => e.kind === 'decisao' && e.outcome !== 'deferida')
  if (decisao) {
    const recurso = tl.find((e) => e.kind === 'recurso' && e.date >= decisao.date)
    out.push({ label: 'Recurso ao CRPS', date: addDays(decisao.date, PRAZO_RECURSO_DIAS), done: !!recurso })
  }
  return out
}

function nextPrazo(b: Benefit) {
  if (b.contestStatus === 'nao_contestar' || b.contestStatus === 'deferida') return undefined
  return prazos(b).filter((p) => !p.done).sort((a, c) => a.date.localeCompare(c.date))[0]
}

export default function Beneficios() {
  const { company, unitId } = useApp()
  const benefits = useCollection('benefits').items
  const rawYears = useCollection('fapYears').items
  const turnover = useCollection('turnover').items
  const official = useCollection('fapOfficial').items
  const employees = useCollection('employees').items
  const [edit, setEdit] = useState<Benefit | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'todos' | 'ativos' | 'fap' | 'prazo'>('todos')
  const t = today()
  if (!company) return null
  const years = mergeTurnover(rawYears, turnover, company.id)

  const list = benefits
    .filter((b) => !unitId || !b.unitId || b.unitId === unitId)
    .filter((b) => !q || normalize(`${b.employeeName} ${b.nb} ${b.cid}`).includes(normalize(q)))
    .filter((b) => (filter === 'ativos' ? !b.dcb || b.dcb >= t : filter === 'fap' ? countsForFap(b) : filter === 'prazo' ? !!nextPrazo(b) : true))
    .sort((a, b) => b.dib.localeCompare(a.dib))

  const afastados = benefits.filter((b) => (b.especie === '91' || b.especie === '31') && (!b.dcb || b.dcb >= t))
  const urgentes = benefits.filter((b) => {
    const p = nextPrazo(b)
    return p && daysBetween(t, p.date) <= 5
  })
  const retornos = afastados.filter((b) => b.retornoPrevisto && daysBetween(t, b.retornoPrevisto) <= 15)

  const novo = () =>
    setEdit({ id: uid(), companyId: company.id, unitId: unitId || undefined, employeeName: '', especie: '91', dib: t, contestStatus: 'nao_avaliado', timeline: [] })

  return (
    <Page
      title="Afastados e contestação"
      subtitle="Benefícios do INSS, linha do tempo de cada caso, prazos de contestação do NTEP e impacto no FAP."
      actions={
        <>
          <ExportButtons
            name="beneficios"
            rows={() =>
              list.map((b) => ({
                Colaborador: b.employeeName,
                NB: b.nb,
                Especie: ESPECIE_SHORT[b.especie],
                EspecieOriginal: b.especieOriginal ? ESPECIE_SHORT[b.especieOriginal] : '',
                CID: b.cid,
                DIB: fmtDate(b.dib),
                DDB: fmtDate(b.ddb),
                Cessacao: fmtDate(b.dcb),
                Contestacao: CONTEST_STATUS_LABEL[b.contestStatus],
                VigenciasFAP: vigenciasAfetadas(b).join(', '),
              }))
            }
          />
          <button className="btn primary" onClick={novo}>Novo benefício</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Afastados agora" value={afastados.length} hint={`${afastados.filter((b) => b.especie === '91').length} acidentários (B91)`} />
        <Stat label="Retornos em até 15 dias" value={retornos.length} tone={retornos.length ? 'warn' : 'good'} />
        <Stat label="Prazos vencendo (5 dias)" value={urgentes.length} tone={urgentes.length ? 'bad' : 'good'} />
        <Stat label="Pesam no FAP" value={benefits.filter(countsForFap).length} hint="B91, B92, B93, B94 e CAT de óbito" />
      </div>

      <div className="toolbar">
        <input placeholder="Buscar colaborador, NB, CID…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="todos">Todos</option>
          <option value="ativos">Afastados agora</option>
          <option value="fap">Pesam no FAP</option>
          <option value="prazo">Com prazo aberto</option>
        </select>
      </div>

      <Card>
        {list.length === 0 ? (
          <Empty>Nenhum benefício cadastrado.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Colaborador</th><th>Espécie</th><th>CID</th><th>Início</th><th>Retorno / alta</th><th>FAP</th><th>Contestação</th><th>Próximo prazo</th></tr>
            </thead>
            <tbody>
              {list.map((b) => {
                const p = nextPrazo(b)
                const left = p ? daysBetween(t, p.date) : null
                return (
                  <tr key={b.id} className="clickable" onClick={() => setEdit(b)}>
                    <td>{b.employeeName || employees.find((e) => e.id === b.employeeId)?.name}</td>
                    <td>
                      <Badge tone={countsForFap(b) ? 'bad' : 'neutral'}>{ESPECIE_SHORT[b.especie]}</Badge>
                      {b.especieOriginal && b.especieOriginal !== b.especie && <span className="muted small"> era {ESPECIE_SHORT[b.especieOriginal]}</span>}
                    </td>
                    <td>{b.cid ?? '—'}</td>
                    <td>{fmtDate(b.dib)}</td>
                    <td>{b.dcb ? `Alta ${fmtDate(b.dcb)}` : b.retornoPrevisto ? fmtDate(b.retornoPrevisto) : '—'}</td>
                    <td>{reaberturaDe(b, benefits) ? <Badge tone="info">Reabertura · não conta de novo</Badge> : vigenciasAfetadas(b).length ? vigenciasAfetadas(b).join(' e ') : '—'}</td>
                    <td>{CONTEST_STATUS_LABEL[b.contestStatus]}</td>
                    <td>{p ? <Badge tone={left! < 0 ? 'bad' : left! <= 5 ? 'warn' : 'info'}>{p.label.split(' (')[0]}: {left! < 0 ? 'vencido' : `${left} dias`}</Badge> : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      <p className="muted small">
        Prazos usados (art. 337 do Decreto 3.048/1999): contestação do nexo em {PRAZO_NTEP_DIAS} dias após o vencimento da declaração do eSocial/GFIP que registra o afastamento (§ 8º), ou {PRAZO_NTEP_DIAS} dias da ciência quando a empresa só soube depois (§ 9º); recurso ao CRPS em {PRAZO_RECURSO_DIAS} dias da decisão. B91 com nova DIB em menos de 60 dias da alta anterior aparece como reabertura e conta uma vez só no FAP. Confirme sempre com o jurídico.
      </p>

      {edit && <BenefitModal b={edit} onClose={() => setEdit(null)} impacto={impactoBeneficio(edit, benefits, years, official, company)} />}
    </Page>
  )
}

const KINDS: TimelineKind[] = ['concessao', 'alteracao_especie', 'ciencia_empresa', 'envio_juridico', 'retorno_juridico', 'protocolo_inss', 'decisao', 'recurso', 'outro']
const ESPECIES: Especie[] = ['91', '92', '93', '94', '31', '32', 'cat_obito']

function BenefitModal({ b: initial, onClose, impacto }: { b: Benefit; onClose: () => void; impacto: ReturnType<typeof impactoBeneficio> }) {
  const { company, units } = useApp()
  const employees = useCollection('employees').items
  const [b, setB] = useState<Benefit>(initial)
  const [tab, setTab] = useState<'dados' | 'linha' | 'parecer'>(initial.employeeName ? 'linha' : 'dados')
  const [ev, setEv] = useState<TimelineEvent>({ id: uid(), date: today(), kind: 'ciencia_empresa', description: '' })
  const num = (v: string) => (v === '' ? undefined : Number(v))
  const pz = prazos(b)
  const open = pz.filter((p) => !p.done)
  const noPrazo = open.length === 0 ? pz.length === 0 || pz.every((p) => p.done) : open.some((p) => p.date >= today())
  const ch = chance(b.checklist, noPrazo)

  const save = async (next = b) => {
    if (!next.employeeName.trim() || !next.dib) return setTab('dados')
    await store.save('benefits', next)
  }
  const addEvent = async () => {
    if (!ev.date) return
    const next: Benefit = { ...b, timeline: [...b.timeline, ev] }
    if (ev.kind === 'alteracao_especie' && ev.toEspecie) {
      next.especieOriginal = b.especieOriginal ?? ev.fromEspecie ?? b.especie
      next.especie = ev.toEspecie
    }
    if (ev.kind === 'envio_juridico') next.contestStatus = 'com_juridico'
    if (ev.kind === 'protocolo_inss') next.contestStatus = 'protocolada'
    if (ev.kind === 'decisao') next.contestStatus = ev.outcome === 'deferida' ? 'deferida' : 'indeferida'
    if (ev.kind === 'recurso') next.contestStatus = 'em_recurso'
    setB(next)
    await save(next)
    setEv({ id: uid(), date: today(), kind: 'outro', description: '' })
  }
  const removeEvent = async (id: string) => {
    const next = { ...b, timeline: b.timeline.filter((e) => e.id !== id) }
    setB(next)
    await save(next)
  }
  const timeline = [...b.timeline].sort((x, y) => x.date.localeCompare(y.date))

  return (
    <Modal title={b.employeeName ? `${b.employeeName} · ${ESPECIE_SHORT[b.especie]}` : 'Novo benefício'} onClose={onClose} wide>
      <div className="tabs">
        <button className={`tab ${tab === 'dados' ? 'on' : ''}`} onClick={() => setTab('dados')}>Dados do benefício</button>
        <button className={`tab ${tab === 'linha' ? 'on' : ''}`} onClick={() => setTab('linha')}>Linha do tempo ({b.timeline.length})</button>
        <button className={`tab ${tab === 'parecer' ? 'on' : ''}`} onClick={() => setTab('parecer')}>Parecer e impacto</button>
      </div>

      {tab === 'dados' && (
        <div className="form">
          <Field label="Colaborador">
            <input
              list="emps"
              value={b.employeeName}
              onChange={(e) => {
                const emp = employees.find((x) => x.name === e.target.value)
                setB({ ...b, employeeName: e.target.value, employeeId: emp?.id, unitId: emp?.unitId ?? b.unitId })
              }}
            />
            <datalist id="emps">{employees.map((e) => <option key={e.id} value={e.name} />)}</datalist>
          </Field>
          <Field label="Unidade">
            <select value={b.unitId ?? ''} onChange={(e) => setB({ ...b, unitId: e.target.value || undefined })}>
              <option value="">—</option>
              {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </Field>
          <Field label="Espécie atual">
            <select value={b.especie} onChange={(e) => setB({ ...b, especie: e.target.value as Especie })}>
              {ESPECIES.map((x) => <option key={x} value={x}>{ESPECIE_LABEL[x]}</option>)}
            </select>
          </Field>
          <Field label="Espécie pedida / original">
            <select value={b.especieOriginal ?? ''} onChange={(e) => setB({ ...b, especieOriginal: (e.target.value || undefined) as Especie | undefined })}>
              <option value="">Igual à atual</option>
              {ESPECIES.map((x) => <option key={x} value={x}>{ESPECIE_SHORT[x]}</option>)}
            </select>
          </Field>
          <Field label="Número do benefício (NB)"><input value={b.nb ?? ''} onChange={(e) => setB({ ...b, nb: e.target.value })} /></Field>
          <Field label="CID"><input value={b.cid ?? ''} onChange={(e) => setB({ ...b, cid: e.target.value.toUpperCase() })} placeholder="M54.5" /></Field>
          <Field label="Início do benefício (DIB)"><input type="date" value={b.dib} onChange={(e) => setB({ ...b, dib: e.target.value })} /></Field>
          <Field label="Despacho (DDB) – conta para o FAP"><input type="date" value={b.ddb ?? ''} onChange={(e) => setB({ ...b, ddb: e.target.value || undefined })} /></Field>
          <Field label="Retorno / próxima perícia"><input type="date" value={b.retornoPrevisto ?? ''} onChange={(e) => setB({ ...b, retornoPrevisto: e.target.value || undefined })} /></Field>
          <Field label="Cessação (alta)"><input type="date" value={b.dcb ?? ''} onChange={(e) => setB({ ...b, dcb: e.target.value || undefined })} /></Field>
          <Field label="Valor mensal (RMI, R$)"><input type="number" min={0} step="0.01" value={b.rmi ?? ''} onChange={(e) => setB({ ...b, rmi: num(e.target.value) })} /></Field>
          {['92', '93', '94'].includes(b.especie) && (
            <Field label="Duração estimada (meses)"><input type="number" min={0} value={b.duracaoMeses ?? ''} onChange={(e) => setB({ ...b, duracaoMeses: num(e.target.value) })} placeholder={b.especie === '93' ? '240' : '300'} /></Field>
          )}
          <label className="check full"><input type="checkbox" checked={!!b.ntep} onChange={(e) => setB({ ...b, ntep: e.target.checked })} /> Nexo aplicado pelo NTEP (cruzamento CID × CNAE)</label>
          <label className="check full"><input type="checkbox" checked={!!b.trajeto} onChange={(e) => setB({ ...b, trajeto: e.target.checked })} /> Acidente de trajeto (não entra no FAP)</label>
          <Field label="Situação da contestação">
            <select value={b.contestStatus} onChange={(e) => setB({ ...b, contestStatus: e.target.value as ContestStatus })}>
              {Object.entries(CONTEST_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Observações" full><textarea rows={2} value={b.notes ?? ''} onChange={(e) => setB({ ...b, notes: e.target.value })} /></Field>
        </div>
      )}

      {tab === 'linha' && (
        <div>
          {pz.length > 0 && (
            <div className="prazos">
              {pz.map((p) => {
                const left = daysBetween(today(), p.date)
                return (
                  <div key={p.label} className={`prazo ${p.done ? 'ok' : left < 0 ? 'late' : left <= 5 ? 'soon' : ''}`}>
                    <strong>{p.label}</strong>
                    <span>até {fmtDate(p.date)} · {p.done ? 'cumprido' : left < 0 ? `vencido há ${-left} dias` : `faltam ${left} dias`}</span>
                  </div>
                )
              })}
            </div>
          )}
          {timeline.length === 0 ? (
            <Empty>Nenhum evento ainda. Registre abaixo quando a empresa soube do benefício.</Empty>
          ) : (
            <ol className="timeline">
              {timeline.map((e) => (
                <li key={e.id} className={e.kind}>
                  <span className="tl-date">{fmtDate(e.date)}</span>
                  <div>
                    <strong>{TIMELINE_LABEL[e.kind]}</strong>
                    {e.kind === 'alteracao_especie' && e.toEspecie && <span> · {e.fromEspecie ? ESPECIE_SHORT[e.fromEspecie] : '?'} → {ESPECIE_SHORT[e.toEspecie]}</span>}
                    {e.kind === 'decisao' && e.outcome && <Badge tone={e.outcome === 'deferida' ? 'good' : 'bad'}>{e.outcome}</Badge>}
                    {e.description && <p>{e.description}</p>}
                    <span className="muted small">
                      {[e.responsible && `Responsável: ${e.responsible}`, e.protocol && `Protocolo: ${e.protocol}`, e.documents && `Documentos: ${e.documents}`].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <button className="btn icon" aria-label="Remover" onClick={() => removeEvent(e.id)}>✕</button>
                </li>
              ))}
            </ol>
          )}
          <div className="form boxed">
            <Field label="O que aconteceu">
              <select value={ev.kind} onChange={(e) => setEv({ ...ev, kind: e.target.value as TimelineKind })}>
                {KINDS.map((k) => <option key={k} value={k}>{TIMELINE_LABEL[k]}</option>)}
              </select>
            </Field>
            <Field label="Data"><input type="date" value={ev.date} onChange={(e) => setEv({ ...ev, date: e.target.value })} /></Field>
            {ev.kind === 'alteracao_especie' && (
              <>
                <Field label="De">
                  <select value={ev.fromEspecie ?? b.especie} onChange={(e) => setEv({ ...ev, fromEspecie: e.target.value as Especie })}>
                    {ESPECIES.map((x) => <option key={x} value={x}>{ESPECIE_SHORT[x]}</option>)}
                  </select>
                </Field>
                <Field label="Para">
                  <select value={ev.toEspecie ?? ''} onChange={(e) => setEv({ ...ev, toEspecie: e.target.value as Especie, fromEspecie: ev.fromEspecie ?? b.especie })}>
                    <option value="">Selecione…</option>
                    {ESPECIES.map((x) => <option key={x} value={x}>{ESPECIE_SHORT[x]}</option>)}
                  </select>
                </Field>
              </>
            )}
            {ev.kind === 'decisao' && (
              <Field label="Resultado">
                <select value={ev.outcome ?? ''} onChange={(e) => setEv({ ...ev, outcome: (e.target.value || undefined) as TimelineEvent['outcome'] })}>
                  <option value="">Selecione…</option><option value="deferida">Deferida</option><option value="indeferida">Indeferida</option><option value="parcial">Parcial</option>
                </select>
              </Field>
            )}
            <Field label="Responsável"><input value={ev.responsible ?? ''} onChange={(e) => setEv({ ...ev, responsible: e.target.value })} placeholder="Quem recebeu / quem respondeu" /></Field>
            {(ev.kind === 'protocolo_inss' || ev.kind === 'recurso' || ev.kind === 'decisao') && (
              <Field label="Número do protocolo"><input value={ev.protocol ?? ''} onChange={(e) => setEv({ ...ev, protocol: e.target.value })} /></Field>
            )}
            <Field label="Descrição / retorno" full><textarea rows={2} value={ev.description} onChange={(e) => setEv({ ...ev, description: e.target.value })} placeholder={ev.kind === 'ciencia_empresa' ? 'Por onde soube: eSocial, Meu INSS, carta, colaborador…' : ev.kind === 'retorno_juridico' ? 'Parecer: contestar ou não, e por quê' : ''} /></Field>
            <Field label="Documentos anexados" full><input value={ev.documents ?? ''} onChange={(e) => setEv({ ...ev, documents: e.target.value })} placeholder="Ex.: comunicado INSS.pdf, parecer jurídico.pdf" /></Field>
            <div className="full row-between">
              <span className="muted small">{b.employeeName ? '' : 'Preencha os dados do benefício antes.'}</span>
              <button className="btn primary" disabled={!b.employeeName} onClick={addEvent}>Adicionar à linha do tempo</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'parecer' && (
        <div className="grid-2 tight">
          <div>
            <h3>Elementos para recorrer</h3>
            {CHECKLIST.map((c) => (
              <label key={c.key} className="check">
                <input type="checkbox" checked={!!b.checklist?.[c.key]} onChange={(e) => setB({ ...b, checklist: { ...b.checklist, [c.key]: e.target.checked } })} /> {c.label}
              </label>
            ))}
            <div className={`chance ${ch.tone}`}>
              <strong>{ch.label}</strong>
              <span>{ch.pct}% dos elementos favoráveis presentes</span>
            </div>
            <p className="muted small">Indicador de apoio à decisão. A decisão final de contestar é do jurídico.</p>
          </div>
          <div>
            <h3>Impacto no FAP</h3>
            {impacto.length === 0 ? (
              <p className="muted">Esta espécie não entra no cálculo do FAP{b.trajeto ? ' (acidente de trajeto)' : ''}.</p>
            ) : (
              <table className="table compact">
                <thead><tr><th>Vigência</th><th>FAP com</th><th>FAP sem</th><th>RAT a mais</th></tr></thead>
                <tbody>
                  {impacto.map((i) => (
                    <tr key={i.vigencia}><td>{i.vigencia}</td><td>{i.fapCom.toFixed(4)}</td><td>{i.fapSem.toFixed(4)}</td><td>{i.economia !== undefined ? fmtMoney(i.economia) : '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            {impacto.some((i) => i.economia !== undefined) && (
              <p><strong>Total em jogo: {fmtMoney(impacto.reduce((s, i) => s + (i.economia ?? 0), 0))}</strong> de RAT nas duas vigências, se o benefício for afastado do FAP.</p>
            )}
            {b.especieOriginal === '31' && b.especie === '91' && <p className="note">O benefício foi pedido como B31 e virou B91. Se a conversão foi pelo NTEP, a empresa pode pedir a não aplicação do nexo.</p>}
          </div>
        </div>
      )}

      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('benefits', b.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        {company && b.employeeName && <button className="btn ghost" onClick={() => dossiePdf(company, b, impacto, prazos(b), ch)}>Dossiê PDF</button>}
        <button className="btn primary" onClick={async () => { await save(); onClose() }}>Salvar</button>
      </div>
    </Modal>
  )
}
