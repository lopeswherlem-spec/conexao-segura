import { Link } from 'react-router-dom'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { epiAlerts, headcountSummary, OCCURRENCE_LABEL, pyramid, scoreboard } from '../lib/rules'
import { daysBetween, fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, Page, Stat } from '../components/ui'

export default function Dashboard() {
  const { unit, units, company } = useApp()
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items)
  const occurrences = byUnit(useCollection('occurrences').items)
  const headcounts = byUnit(useCollection('headcounts').items)
  const dds = byUnit(useCollection('dds').items)
  const epis = useCollection('epis').items
  const deliveries = useCollection('epiDeliveries').items

  const t = today()
  const boards = (unit ? [unit] : units).map((u) => ({ u, b: scoreboard(u, occurrences) }))
  const active = employees.filter((e) => e.status !== 'desligado')
  const empIds = new Set(employees.map((e) => e.id))
  const alerts = epiAlerts(epis, deliveries.filter((d) => empIds.has(d.employeeId)), employees)
  const last30 = occurrences.filter((o) => daysBetween(o.date, t) <= 30)
  const pyr = pyramid(occurrences.filter((o) => daysBetween(o.date, t) <= 365))
  const maxPyr = Math.max(1, ...pyr.map((p) => p.value))
  const ddsMonth = dds.filter((d) => d.date.slice(0, 7) === t.slice(0, 7))
  const latestHc = [...headcounts].sort((a, b) => b.date.localeCompare(a.date))
  const lastDate = latestHc[0]?.date
  const hcToday = latestHc.filter((h) => h.date === lastDate)
  const presentes = hcToday.reduce((s, h) => s + headcountSummary(h, employees).byStatus.presente.length, 0)
  const totalHc = hcToday.reduce((s, h) => s + headcountSummary(h, employees).total, 0)

  return (
    <Page title="Painel" subtitle={`${company?.name} · ${unit?.name ?? 'Todas as unidades'}`}>
      <div className="scoreboards">
        {boards.map(({ u, b }) => (
          <div key={u.id} className="scoreboard">
            <span className="sb-unit">{u.name}</span>
            <strong className="sb-days">{b.days}</strong>
            <span className="sb-label">dias sem acidente com afastamento</span>
            <span className="sb-record">Recorde: {b.record} dias{b.lastAccident ? ` · último em ${fmtDate(b.lastAccident.date)}` : ''}</span>
          </div>
        ))}
      </div>

      <div className="stats">
        <Stat label="Colaboradores ativos" value={active.filter((e) => e.status === 'ativo').length} hint={`${active.filter((e) => e.status === 'afastado').length} afastados · ${active.filter((e) => e.status === 'ferias').length} em férias`} />
        <Stat label={`Presentes ${lastDate ? `(${fmtDate(lastDate)})` : ''}`} value={totalHc ? `${presentes}/${totalHc}` : '—'} hint={lastDate === t ? 'Efetivo de hoje' : 'Último efetivo lançado'} tone={lastDate === t ? 'good' : 'warn'} />
        <Stat label="DDS no mês" value={ddsMonth.length} hint={`${ddsMonth.reduce((s, d) => s + d.participants.length, 0)} participações`} />
        <Stat label="Alertas de EPI" value={alerts.length} hint={`${alerts.filter((a) => a.level === 'danger').length} críticos`} tone={alerts.some((a) => a.level === 'danger') ? 'bad' : alerts.length ? 'warn' : 'good'} />
      </div>

      <div className="grid-2">
        <Card title="Alertas de EPI" actions={<Link className="btn ghost" to="/epi">Ver todos</Link>}>
          {alerts.length === 0 ? (
            <Empty>Nenhum alerta. Tudo em dia.</Empty>
          ) : (
            <ul className="alerts">
              {alerts.slice(0, 7).map((a, i) => (
                <li key={i} className={a.level}>
                  <strong>{a.title}</strong>
                  <span>{a.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Pirâmide de segurança (12 meses)" actions={<Link className="btn ghost" to="/ocorrencias">Registrar</Link>}>
          <div className="pyramid">
            {pyr.map((p, i) => (
              <div key={p.label} className="pyr-row">
                <div className={`pyr-bar l${i}`} style={{ width: `${30 + (70 * p.value) / maxPyr}%` }}>
                  <strong>{p.value}</strong>
                </div>
                <span>{p.label}</span>
              </div>
            ))}
          </div>
          <p className="muted small">Quanto mais larga a base (desvios e quase acidentes registrados), mais chance de agir antes do acidente.</p>
        </Card>
      </div>

      <Card title="Ocorrências recentes (30 dias)">
        {last30.length === 0 ? (
          <Empty>Nenhuma ocorrência nos últimos 30 dias.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Data</th><th>Tipo</th><th>Descrição</th></tr>
            </thead>
            <tbody>
              {[...last30].sort((a, b) => b.date.localeCompare(a.date)).map((o) => (
                <tr key={o.id}>
                  <td>{fmtDate(o.date)}</td>
                  <td><Badge tone={o.type.startsWith('acidente') ? 'bad' : o.type === 'desvio' ? 'warn' : 'info'}>{OCCURRENCE_LABEL[o.type]}</Badge></td>
                  <td>{o.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </Page>
  )
}
