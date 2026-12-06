import { DEBITED_OPTIONS, lostDays } from '../lib/rates'
import { useNavigate } from 'react-router-dom'
import { needsInvestigation } from '../lib/investigation'
import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { DESVIO_TYPES, INVOLVED_LABEL, OCCURRENCE_LABEL, OCORRENCIA_TYPES, occurrenceTone } from '../lib/rules'
import type { Employee, Involved, InvolvedKind, Occurrence, OccurrenceType } from '../lib/types'
import { fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat } from '../components/ui'

type Mode = 'ocorrencias' | 'desvios'

const CONFIG: Record<Mode, { title: string; subtitle: string; types: OccurrenceType[]; def: OccurrenceType; button: string }> = {
  ocorrencias: {
    title: 'Ocorrências',
    subtitle: 'Acidentes (com afastamento, sem afastamento, simples atendimento), ocorrências ambientais e patrimoniais, com colaboradores próprios, terceiros e comunidade.',
    types: OCORRENCIA_TYPES,
    def: 'acidente_spt',
    button: 'Registrar ocorrência',
  },
  desvios: {
    title: 'Desvios e incidentes',
    subtitle: 'Desvios e incidentes (quase acidentes) entram na base da pirâmide junto com os simples atendimentos.',
    types: DESVIO_TYPES,
    def: 'desvio',
    button: 'Registrar desvio ou incidente',
  },
}

export function involvedText(o: Occurrence, employees: Employee[]) {
  const list: Involved[] = o.involved?.length
    ? o.involved
    : o.employeeId
      ? [{ kind: 'proprio', employeeId: o.employeeId, name: employees.find((e) => e.id === o.employeeId)?.name ?? '' }]
      : []
  return list.map((i) => `${i.name || '—'} (${INVOLVED_LABEL[i.kind].split(' ')[0].toLowerCase()}${i.company ? ', ' + i.company : ''})`).join('; ')
}

export default function Ocorrencias({ mode }: { mode: Mode }) {
  const cfg = CONFIG[mode]
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const all = byUnit(useCollection('occurrences').items).filter((o) => cfg.types.includes(o.type))
  const list = all.sort((a, b) => b.date.localeCompare(a.date))
  const employees = useCollection('employees').items
  const invs = useCollection('investigations').items
  const nav = useNavigate()
  const [edit, setEdit] = useState<Occurrence | null>(null)
  const [type, setType] = useState<OccurrenceType | ''>('')
  const [who, setWho] = useState<InvolvedKind | ''>('')
  if (!company) return null
  const kinds = (o: Occurrence) => new Set((o.involved ?? (o.employeeId ? [{ kind: 'proprio' }] : [])).map((i) => i.kind))
  const shown = list.filter((o) => (!type || o.type === type) && (!who || kinds(o).has(who)))
  const year = today().slice(0, 4)

  return (
    <Page
      title={cfg.title}
      subtitle={cfg.subtitle}
      actions={
        <>
          <ExportButtons
            name={mode}
            rows={() =>
              shown.map((o) => ({
                Data: fmtDate(o.date),
                Hora: o.time,
                Unidade: units.find((u) => u.id === o.unitId)?.name,
                Tipo: OCCURRENCE_LABEL[o.type],
                Local: o.location,
                Envolvidos: involvedText(o, employees),
                Descricao: o.description,
                Acao: o.action,
              }))
            }
          />
          <button className="btn primary" onClick={() => setEdit({ id: uid(), companyId: company.id, unitId: unitId || units[0]?.id || '', date: today(), type: cfg.def, description: '', involved: [] })}>{cfg.button}</button>
        </>
      }
    >
      <div className="stats">
        {cfg.types.map((t) => (
          <Stat key={t} label={`${OCCURRENCE_LABEL[t]} em ${year}`} value={list.filter((o) => o.type === t && o.date.startsWith(year)).length} tone={occurrenceTone(t) === 'bad' ? 'bad' : occurrenceTone(t) === 'warn' ? 'warn' : undefined} />
        ))}
      </div>
      <div className="toolbar">
        <select value={type} onChange={(e) => setType(e.target.value as OccurrenceType | '')}>
          <option value="">Todos os tipos</option>
          {cfg.types.map((k) => <option key={k} value={k}>{OCCURRENCE_LABEL[k]}</option>)}
        </select>
        {mode === 'ocorrencias' && (
          <select value={who} onChange={(e) => setWho(e.target.value as InvolvedKind | '')}>
            <option value="">Todos os envolvidos</option>
            {Object.entries(INVOLVED_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        )}
      </div>
      <Card>
        {shown.length === 0 ? (
          <Empty>Nada registrado.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Data</th><th>Tipo</th><th>Unidade</th><th>Descrição</th><th>Envolvidos</th><th>Ação</th><th>Investigação</th></tr></thead>
            <tbody>
              {shown.map((o) => (
                <tr key={o.id} className="clickable" onClick={() => setEdit(o)}>
                  <td>{fmtDate(o.date)}{o.time && <span className="muted small"> {o.time}</span>}</td>
                  <td><Badge tone={occurrenceTone(o.type)}>{OCCURRENCE_LABEL[o.type]}</Badge></td>
                  <td>{units.find((u) => u.id === o.unitId)?.name}</td>
                  <td>{o.description}{o.location && <span className="muted small"> · {o.location}</span>}</td>
                  <td className="small">{involvedText(o, employees) || '—'}</td>
                  <td>{o.action ?? '—'}</td>
                  <td>
                    {(() => {
                      const inv = invs.find((i) => i.occurrenceId === o.id)
                      if (inv) return <button className="btn ghost" onClick={(e) => { e.stopPropagation(); nav(`/investigacoes?id=${inv.id}`) }}>{inv.status === 'concluida' ? 'Concluída' : 'Em andamento'}</button>
                      return <button className={`btn ${needsInvestigation(o) ? 'primary' : 'ghost'}`} onClick={(e) => { e.stopPropagation(); nav(`/investigacoes?occ=${o.id}`) }}>Investigar</button>
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <OccurrenceForm occ={edit} types={cfg.types} withInvolved={mode === 'ocorrencias'} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function OccurrenceForm({ occ, types, withInvolved: withInvolvedProp, onClose }: { occ: Occurrence; types: OccurrenceType[]; withInvolved: boolean; onClose: () => void }) {
  const { units } = useApp()
  const employees = useCollection('employees').items
  const legacy: Involved[] = occ.employeeId ? [{ kind: 'proprio', employeeId: occ.employeeId, name: employees.find((e) => e.id === occ.employeeId)?.name ?? '' }] : []
  const [o, setO] = useState<Occurrence>({ ...occ, involved: occ.involved ?? legacy })
  const inv = o.involved ?? []
  const withInvolved = withInvolvedProp
  const setInv = (i: number, patch: Partial<Involved>) => setO({ ...o, involved: inv.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const save = async () => {
    if (!o.description.trim()) return
    const own = inv.find((i) => i.kind === 'proprio' && i.employeeId)
    await store.save('occurrences', { ...o, employeeId: own?.employeeId })
    onClose()
  }
  return (
    <Modal title={OCCURRENCE_LABEL[o.type]} onClose={onClose} wide={withInvolved}>
      <div className="form">
        <Field label="Tipo">
          <select value={o.type} onChange={(e) => setO({ ...o, type: e.target.value as OccurrenceType })}>
            {types.map((k) => <option key={k} value={k}>{OCCURRENCE_LABEL[k]}</option>)}
          </select>
        </Field>
        <Field label="Unidade">
          <select value={o.unitId} onChange={(e) => setO({ ...o, unitId: e.target.value })}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" value={o.date} onChange={(e) => setO({ ...o, date: e.target.value })} /></Field>
        <Field label="Hora"><input type="time" value={o.time ?? ''} onChange={(e) => setO({ ...o, time: e.target.value })} /></Field>
        <Field label="Local" full><input value={o.location ?? ''} onChange={(e) => setO({ ...o, location: e.target.value })} placeholder="Ex.: estrada de acesso, talhão 12" /></Field>
        <Field label={withInvolved ? 'O que aconteceu' : 'O que foi observado'} full><textarea rows={3} value={o.description} onChange={(e) => setO({ ...o, description: e.target.value })} /></Field>

        {o.type === 'acidente_cpt' && (
          <>
            <Field label="Retorno ao trabalho (deixe vazio se ainda afastado)"><input type="date" value={o.returnDate ?? ''} onChange={(e) => setO({ ...o, returnDate: e.target.value || undefined })} /></Field>
            <Field label={`Dias perdidos (automático: ${lostDays({ ...o, lostDays: undefined })})`}><input type="number" min={0} value={o.lostDays ?? ''} placeholder="automático" onChange={(e) => setO({ ...o, lostDays: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
            <Field label="Dias debitados (NBR 14280)">
              <select value={o.debitedReason ?? ''} onChange={(e) => { const opt = DEBITED_OPTIONS.find((x) => x.label === e.target.value); setO({ ...o, debitedReason: e.target.value || undefined, debitedDays: opt ? opt.days : e.target.value === 'Outro' ? o.debitedDays : undefined }) }}>
                <option value="">Nenhum (lesão temporária)</option>
                {DEBITED_OPTIONS.map((x) => <option key={x.label} value={x.label}>{x.label} · {x.days.toLocaleString('pt-BR')} dias</option>)}
                <option value="Outro">Outra perda (informar dias do Quadro 1)</option>
              </select>
            </Field>
            {o.debitedReason === 'Outro' && <Field label="Dias debitados"><input type="number" min={0} value={o.debitedDays ?? ''} onChange={(e) => setO({ ...o, debitedDays: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>}
          </>
        )}

        {withInvolved && (
          <div className="full">
            <div className="row-between">
              <strong>Envolvidos ({inv.length})</strong>
              <span>
                {(Object.keys(INVOLVED_LABEL) as InvolvedKind[]).map((k) => (
                  <button key={k} type="button" className="btn ghost" onClick={() => setO({ ...o, involved: [...inv, { kind: k, name: '' }] })}>+ {INVOLVED_LABEL[k].split(' /')[0]}</button>
                ))}
              </span>
            </div>
            {inv.length === 0 && <p className="muted small">Nenhum envolvido. Em ocorrência ambiental ou patrimonial pode ficar vazio.</p>}
            {inv.map((p, i) => (
              <div key={i} className="involved">
                <Badge tone={p.kind === 'proprio' ? 'good' : p.kind === 'terceiro' ? 'info' : 'warn'}>{INVOLVED_LABEL[p.kind]}</Badge>
                {p.kind === 'proprio' ? (
                  <select value={p.employeeId ?? ''} onChange={(e) => setInv(i, { employeeId: e.target.value, name: employees.find((x) => x.id === e.target.value)?.name ?? '' })}>
                    <option value="">Selecione o colaborador…</option>
                    {employees.filter((e) => e.unitId === o.unitId || e.id === p.employeeId).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                ) : (
                  <input placeholder="Nome" value={p.name} onChange={(e) => setInv(i, { name: e.target.value })} />
                )}
                {p.kind === 'terceiro' && <input placeholder="Empresa" value={p.company ?? ''} onChange={(e) => setInv(i, { company: e.target.value })} />}
                <input placeholder="Lesão / dano" value={p.injury ?? ''} onChange={(e) => setInv(i, { injury: e.target.value })} />
                <button type="button" className="btn icon" aria-label="Remover" onClick={() => setO({ ...o, involved: inv.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
          </div>
        )}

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
