import { useState } from 'react'
import { useApp, useCollection } from '../lib/app'
import { store, uid } from '../lib/store'
import { committeeAlerts, MANDATE_MONTHS, ROLE_LABEL, stability, stableList } from '../lib/controls'
import type { Committee, CommitteeMember, CommitteeRole } from '../lib/types'
import { daysBetween, fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat } from '../components/ui'

function addMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(y, m - 1 + months, d)
  dt.setDate(dt.getDate() - 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export default function Cipa() {
  const { company, units, unitId } = useApp()
  const all = useCollection('committees').items
  const employees = useCollection('employees').items
  const committees = all.filter((c) => !unitId || !c.unitId || c.unitId === unitId).sort((a, b) => b.mandateStart.localeCompare(a.mandateStart))
  const [edit, setEdit] = useState<Committee | null>(null)
  if (!company) return null
  const t = today()
  const current = committees.filter((c) => c.mandateStart <= t && c.mandateEnd >= t)
  const stable = stableList(committees)
  const alerts = committeeAlerts(committees, employees)

  const novo = (kind: 'CIPA' | 'CIPATR') =>
    setEdit({ id: uid(), companyId: company.id, unitId: unitId || undefined, kind, mandateStart: t, mandateEnd: addMonths(t, MANDATE_MONTHS[kind]), members: [] })

  return (
    <Page
      title="CIPA e CIPATR"
      subtitle="Mandatos, membros eleitos e indicados, treinamento e estabilidade dos cipeiros eleitos."
      actions={
        <>
          <ExportButtons
            name="estabilidade-cipa"
            rows={() => stable.map((s) => ({ Nome: s.name, Comissao: s.committee.kind, Representacao: s.member.side, Titular: s.member.titular ? 'Titular' : 'Suplente', Cargo: ROLE_LABEL[s.member.role], InicioEstabilidade: fmtDate(s.start), FimEstabilidade: fmtDate(s.end) }))}
          />
          <button className="btn ghost" onClick={() => novo('CIPATR')}>Nova CIPATR</button>
          <button className="btn primary" onClick={() => novo('CIPA')}>Nova CIPA</button>
        </>
      }
    >
      <div className="stats">
        <Stat label="Comissões em mandato" value={current.length} hint={current.map((c) => c.kind).join(' · ') || 'nenhuma'} />
        <Stat label="Com estabilidade hoje" value={stable.length} hint="eleitos, titulares e suplentes" tone="warn" />
        <Stat label="Alertas" value={alerts.length} tone={alerts.some((a) => a.level === 'danger') ? 'bad' : alerts.length ? 'warn' : 'good'} />
      </div>

      <div className="grid-2">
        <Card title="Quem tem estabilidade">
          {stable.length === 0 ? (
            <Empty>Ninguém com estabilidade de CIPA/CIPATR hoje.</Empty>
          ) : (
            <table className="table compact">
              <thead><tr><th>Nome</th><th>Comissão</th><th>Até</th></tr></thead>
              <tbody>
                {stable.map((s, i) => (
                  <tr key={i}>
                    <td>{s.name}<br /><span className="muted small">{s.member.titular ? 'Titular' : 'Suplente'} · {ROLE_LABEL[s.member.role]}</span></td>
                    <td><Badge tone="info">{s.committee.kind}</Badge></td>
                    <td>{fmtDate(s.end)} <span className="muted small">({daysBetween(t, s.end)} dias)</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="muted small">Eleitos (titulares e suplentes) não podem ser dispensados sem justa causa do registro da candidatura até 1 ano após o fim do mandato (ADCT art. 10, II, "a"; Súmula 339 do TST). Indicados pela empresa não têm estabilidade.</p>
        </Card>
        <Card title="Alertas">
          {alerts.length === 0 ? (
            <Empty>Tudo em dia.</Empty>
          ) : (
            <ul className="alerts">
              {alerts.map((a, i) => <li key={i} className={a.level}><strong>{a.title}</strong><span>{a.detail}</span></li>)}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Comissões">
        {committees.length === 0 ? (
          <Empty>Nenhuma comissão cadastrada.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Comissão</th><th>Unidade</th><th>Mandato</th><th>Membros</th><th>Situação</th></tr></thead>
            <tbody>
              {committees.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => setEdit(c)}>
                  <td><Badge tone="info">{c.kind}</Badge></td>
                  <td>{units.find((u) => u.id === c.unitId)?.name ?? 'Empresa toda'}</td>
                  <td>{fmtDate(c.mandateStart)} a {fmtDate(c.mandateEnd)}</td>
                  <td>{c.members.filter((m) => m.side === 'eleito').length} eleitos · {c.members.filter((m) => m.side === 'indicado').length} indicados</td>
                  <td>{c.mandateEnd < t ? <Badge>encerrado</Badge> : c.mandateStart > t ? <Badge tone="info">futuro</Badge> : <Badge tone="good">em mandato</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <CommitteeForm c={edit} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function CommitteeForm({ c: initial, onClose }: { c: Committee; onClose: () => void }) {
  const { units } = useApp()
  const employees = useCollection('employees').items.filter((e) => e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name))
  const [c, setC] = useState(initial)
  const setM = (i: number, patch: Partial<CommitteeMember>) => setC({ ...c, members: c.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) })
  const add = (side: 'eleito' | 'indicado') => setC({ ...c, members: [...c.members, { name: '', side, titular: true, role: 'membro', candidacy: side === 'eleito' ? c.electionDate : undefined }] })
  const save = async () => {
    await store.save('committees', { ...c, members: c.members.filter((m) => m.name.trim()) })
    onClose()
  }
  return (
    <Modal title={`${c.kind} · mandato ${fmtDate(c.mandateStart)} a ${fmtDate(c.mandateEnd)}`} onClose={onClose} wide>
      <div className="form">
        <Field label="Tipo">
          <select value={c.kind} onChange={(e) => { const kind = e.target.value as Committee['kind']; setC({ ...c, kind, mandateEnd: addMonths(c.mandateStart, MANDATE_MONTHS[kind]) }) }}>
            <option value="CIPA">CIPA (NR-5) · mandato de 1 ano</option>
            <option value="CIPATR">CIPATR (NR-31, rural) · mandato de 2 anos</option>
          </select>
        </Field>
        <Field label="Unidade">
          <select value={c.unitId ?? ''} onChange={(e) => setC({ ...c, unitId: e.target.value || undefined })}>
            <option value="">Empresa toda</option>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Data da eleição"><input type="date" value={c.electionDate ?? ''} onChange={(e) => setC({ ...c, electionDate: e.target.value || undefined })} /></Field>
        <Field label="Início do mandato (posse)"><input type="date" value={c.mandateStart} onChange={(e) => setC({ ...c, mandateStart: e.target.value, mandateEnd: addMonths(e.target.value, MANDATE_MONTHS[c.kind]) })} /></Field>
        <Field label="Fim do mandato"><input type="date" value={c.mandateEnd} onChange={(e) => setC({ ...c, mandateEnd: e.target.value })} /></Field>
      </div>

      <div className="row-between" style={{ marginTop: 14 }}>
        <strong>Membros ({c.members.length})</strong>
        <span>
          <button className="btn ghost" onClick={() => add('eleito')}>+ Eleito (empregados)</button>
          <button className="btn ghost" onClick={() => add('indicado')}>+ Indicado (empresa)</button>
        </span>
      </div>
      <div className="scroll">
        <table className="table compact input-table">
          <thead><tr><th>Nome</th><th>Representação</th><th>Titular</th><th>Cargo</th><th>Registro da candidatura</th><th>Treinado em</th><th>Estabilidade até</th><th></th></tr></thead>
          <tbody>
            {c.members.map((m, i) => {
              const s = stability(c, m)
              return (
                <tr key={i}>
                  <td>
                    <select value={m.employeeId ?? ''} onChange={(e) => setM(i, { employeeId: e.target.value || undefined, name: employees.find((x) => x.id === e.target.value)?.name ?? m.name })}>
                      <option value="">{m.name || 'Selecione…'}</option>
                      {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                    </select>
                  </td>
                  <td><Badge tone={m.side === 'eleito' ? 'good' : 'neutral'}>{m.side}</Badge></td>
                  <td>
                    <select value={m.titular ? 't' : 's'} onChange={(e) => setM(i, { titular: e.target.value === 't' })}>
                      <option value="t">Titular</option><option value="s">Suplente</option>
                    </select>
                  </td>
                  <td>
                    <select value={m.role} onChange={(e) => setM(i, { role: e.target.value as CommitteeRole })}>
                      {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td>{m.side === 'eleito' ? <input type="date" value={m.candidacy ?? ''} onChange={(e) => setM(i, { candidacy: e.target.value || undefined })} /> : '—'}</td>
                  <td><input type="date" value={m.trained ?? ''} onChange={(e) => setM(i, { trained: e.target.value || undefined })} /></td>
                  <td>{s ? fmtDate(s.end) : <span className="muted">sem estabilidade</span>}</td>
                  <td><button className="btn icon" aria-label="Remover" onClick={() => setC({ ...c, members: c.members.filter((_, j) => j !== i) })}>✕</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small">O presidente é indicado pela empresa e o vice-presidente é escolhido entre os eleitos (NR-5). Treinamento antes da posse.</p>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={async () => { await store.remove('committees', c.id); onClose() }}>Excluir</button>
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}
