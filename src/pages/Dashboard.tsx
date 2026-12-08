import { Link } from 'react-router-dom'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { epiAlerts, headcountSummary, OCCURRENCE_LABEL, occurrenceTone, pyramid, scoreboard } from '../lib/rules'
import { daysBetween, fmtDate, today } from '../lib/util'
import { committeeAlerts, extAlerts } from '../lib/controls'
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
  const exts = byUnit(useCollection('extinguishers').items)
  const committees = useCollection('committees').items
  const otherAlerts = [...extAlerts(exts).filter((a) => a.level !== 'info'), ...committeeAlerts(committees, employees)]

  const t = today()
  const boards = (unit ? [unit] : units).map((u) => ({ u, b: scoreboard(u, occurrences) }))
  const active = employees.filter((e) => e.status !== 'desligado')
  const empIds = new Set(employees.map((e) => e.id))
  const alerts = epiAlerts(epis, deliveries.filter((d) => empIds.has(d.employeeId)), employees)
  const last30 = occurrences.filter((o) => daysBetween(o.date, t) <= 30)
  const pyr = pyramid(occurrences.filter((o) => daysBetween(o.date, t) <= 365))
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
        <Card title="Pirâmide de segurança (12 meses)" actions={<Link className="btn ghost" to="/desvios">Registrar desvio</Link>}>
          <div className="pyramid">
            {pyr.map((p, i) => (
              <div key={p.label} className="pyr-row">
                <div className={`pyr-bar l${i}`} style={{ width: `${22 + i * 19.5}%` }}>
                  <strong>{p.value}</strong>
                </div>
                <span>{p.label}{p.detail && <small className="muted"><br />{p.detail}</small>}</span>
              </div>
            ))}
          </div>
          <p className="muted small">Tratar a base (simples atendimentos, incidentes e desvios) é o que evita o acidente grave no topo.</p>
        </Card>
      </div>

      {otherAlerts.length > 0 && (
        <Card title="Extintores e CIPA" actions={<><Link className="btn ghost" to="/extintores">Extintores</Link><Link className="btn ghost" to="/cipa">CIPA</Link></>}>
          <ul className="alerts">
            {otherAlerts.slice(0, 6).map((a, i) => <li key={i} className={a.level}><strong>{a.title}</strong><span>{a.detail}</span></li>)}
          </ul>
        </Card>
      )}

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
                  <td><Badge tone={occurrenceTone(o.type)}>{OCCURRENCE_LABEL[o.type]}</Badge></td>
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
