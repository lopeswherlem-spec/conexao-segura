import { useEffect, useMemo, useState } from 'react'
import { useApp, useCollection } from '../lib/app'
import { store, uid } from '../lib/store'
import { ATTENDANCE_LABEL, headcountSummary, scoreboard, whatsappMessage } from '../lib/rules'
import type { AttendanceStatus, Employee, Headcount } from '../lib/types'
import { fmtDate, groupBy, today } from '../lib/util'
import { Card, Empty, ExportButtons, Page, useToast } from '../components/ui'

const STATUSES: AttendanceStatus[] = ['presente', 'falta', 'atestado', 'ferias', 'afastado', 'folga']

function defaultStatus(e: Employee): AttendanceStatus {
  return e.status === 'afastado' ? 'afastado' : e.status === 'ferias' ? 'ferias' : 'presente'
}

export default function Efetivo() {
  const { company, units, unitId: globalUnit } = useApp()
  const [unitId, setUnitId] = useState(globalUnit || units[0]?.id || '')
  const [date, setDate] = useState(today())
  const allEmployees = useCollection('employees').items
  const headcounts = useCollection('headcounts').items
  const occurrences = useCollection('occurrences').items
  const dds = useCollection('dds').items
  const toast = useToast()

  useEffect(() => {
    if (globalUnit) setUnitId(globalUnit)
  }, [globalUnit])

  const unit = units.find((u) => u.id === unitId)
  const employees = useMemo(
    () => allEmployees.filter((e) => e.unitId === unitId && e.status !== 'desligado').sort((a, b) => a.name.localeCompare(b.name)),
    [allEmployees, unitId],
  )
  const saved = headcounts.find((h) => h.unitId === unitId && h.date === date)
  const [entries, setEntries] = useState<Headcount['entries']>({})
  const [notes, setNotes] = useState('')

  useEffect(() => {
    const base: Headcount['entries'] = {}
    for (const e of employees) base[e.id] = saved?.entries[e.id] ?? defaultStatus(e)
    setEntries(base)
    setNotes(saved?.notes ?? '')
  }, [saved, employees])

  if (!company || !unit) return <Page title="Efetivo diário"><Empty>Cadastre uma unidade em Administração.</Empty></Page>

  const hc: Headcount = { id: saved?.id ?? uid(), companyId: company.id, unitId, date, entries, notes, createdAt: saved?.createdAt }
  const summary = headcountSummary(hc, employees)
  const board = scoreboard(unit, occurrences, date)
  const ddsToday = dds.find((d) => d.unitId === unitId && d.date === date)
  const msg = whatsappMessage({ companyName: company.name, unit, hc, employees, board, ddsTitle: ddsToday?.title })
  const teams = groupBy(employees, (e) => e.team || 'Sem equipe')

  const save = async () => {
    await store.save('headcounts', hc)
    toast.show('Efetivo salvo')
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg)
      toast.show('Mensagem copiada')
    } catch {
      toast.show('Não foi possível copiar. Selecione o texto e copie manualmente.')
    }
  }
  const whatsUrl = `https://wa.me/?text=${encodeURIComponent(msg)}`
  const sendWhats = () => {
    store.save('headcounts', hc)
  }
  const setAll = (st: AttendanceStatus) => {
    const next = { ...entries }
    for (const e of employees) if (st !== 'presente' || (next[e.id] !== 'afastado' && next[e.id] !== 'ferias')) next[e.id] = st
    setEntries(next)
  }

  const history = headcounts
    .filter((h) => h.unitId === unitId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10)

  return (
    <Page
      title="Efetivo diário"
      subtitle="Marque a presença da equipe e envie o resumo no grupo do WhatsApp."
      actions={
        <ExportButtons
          name="efetivo"
          rows={() =>
            headcounts
              .filter((h) => h.unitId === unitId)
              .flatMap((h) =>
                allEmployees
                  .filter((e) => h.entries[e.id])
                  .map((e) => ({ Data: fmtDate(h.date), Unidade: unit.name, Colaborador: e.name, Equipe: e.team ?? '', Funcao: e.role ?? '', Situacao: ATTENDANCE_LABEL[h.entries[e.id]] })),
              )
          }
        />
      }
    >
      <div className="toolbar">
        <select value={unitId} onChange={(e) => setUnitId(e.target.value)} aria-label="Unidade">
          {units.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Data" />
        <button className="btn ghost" onClick={() => setAll('presente')}>Todos presentes</button>
        {saved ? <span className="badge good">Salvo</span> : <span className="badge warn">Não salvo</span>}
        <span className="spacer" />
        <a className="btn whats" href={whatsUrl} target="_blank" rel="noopener noreferrer" onClick={sendWhats}>Enviar no WhatsApp</a>
      </div>

      <div className="grid-2 wide-left">
        <Card title={`Chamada · ${summary.byStatus.presente.length}/${summary.total} presentes`} actions={<button className="btn primary" onClick={save}>Salvar</button>}>
          {employees.length === 0 && <Empty>Nenhum colaborador ativo nesta unidade.</Empty>}
          {Object.entries(teams).map(([team, list]) => (
            <div key={team} className="team">
              <h3>{team} <span className="muted">({list.filter((e) => entries[e.id] === 'presente').length}/{list.length})</span></h3>
              {list.map((e) => (
                <div key={e.id} className="att-row">
                  <div>
                    <strong>{e.name}</strong>
                    <span className="muted small">{e.role}</span>
                  </div>
                  <div className="seg">
                    {STATUSES.map((s) => (
                      <button key={s} className={`seg-btn ${s} ${entries[e.id] === s ? 'on' : ''}`} onClick={() => setEntries({ ...entries, [e.id]: s })}>
                        {ATTENDANCE_LABEL[s]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
          <label className="field full">
            <span>Observações do dia</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: chuva atrasou início às 8h" />
          </label>
        </Card>

        <div className="stack">
          <Card title="Mensagem para o WhatsApp" actions={<><button className="btn ghost" onClick={copy}>Copiar</button><a className="btn whats" href={whatsUrl} target="_blank" rel="noopener noreferrer" onClick={sendWhats}>Enviar no WhatsApp</a></>}>
            <pre className="whats-preview">{msg}</pre>
          </Card>
          <Card title="Últimos lançamentos">
            {history.length === 0 ? (
              <Empty>Nenhum efetivo lançado.</Empty>
            ) : (
              <table className="table compact">
                <thead><tr><th>Data</th><th>Presentes</th><th>Faltas</th><th>Atestados</th></tr></thead>
                <tbody>
                  {history.map((h) => {
                    const s = headcountSummary(h, allEmployees)
                    return (
                      <tr key={h.id} className="clickable" onClick={() => setDate(h.date)}>
                        <td>{fmtDate(h.date)}</td>
                        <td>{s.byStatus.presente.length}/{s.total}</td>
                        <td>{s.byStatus.falta.length}</td>
                        <td>{s.byStatus.atestado.length}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      </div>
      {toast.node}
    </Page>
  )
}
