import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { monthReport } from '../lib/reports'
import { relatorioMensalPdf } from '../lib/pdf'
import { MONTHS, today } from '../lib/util'
import { Card, ExportButtons, Page } from '../components/ui'

export default function Relatorios() {
  const { company, unit, units } = useApp()
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items)
  const empIds = new Set(employees.map((e) => e.id))
  const data = {
    employees,
    headcounts: byUnit(useCollection('headcounts').items),
    occurrences: byUnit(useCollection('occurrences').items),
    dds: byUnit(useCollection('dds').items),
    epis: useCollection('epis').items,
    deliveries: useCollection('epiDeliveries').items.filter((d) => empIds.has(d.employeeId)),
    trainingTypes: useCollection('trainingTypes').items,
    trainings: useCollection('trainings').items.filter((t) => empIds.has(t.employeeId)),
    inspections: byUnit(useCollection('inspections').items),
    actions: byUnit(useCollection('actions').items),
    permits: byUnit(useCollection('permits').items),
    benefits: byUnit(useCollection('benefits').items),
    units: unit ? [unit] : units,
    hht: useCollection('hht').items,
  }
  const [month, setMonth] = useState(today().slice(0, 7))
  if (!company) return null
  const sections = monthReport(month, data)
  const [y, m] = month.split('-').map(Number)
  const label = `${MONTHS[m - 1]} de ${y}`
  const scope = unit?.name ?? 'Todas as unidades'

  return (
    <Page
      title="Relatórios"
      subtitle="Resumo mensal de SST para a diretoria, o cliente ou a auditoria. Os relatórios de cada módulo (ficha de EPI, DDS, dossiê do INSS, APR e PT) ficam nas próprias telas."
      actions={
        <>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês" />
          <ExportButtons name={`relatorio-sst-${month}`} rows={() => sections.flatMap((s) => s.rows.map(([k, v]) => ({ Seção: s.title, Indicador: k, Valor: v })))} />
          <button className="btn primary" onClick={() => relatorioMensalPdf(company, scope, label, sections)}>Gerar PDF</button>
        </>
      }
    >
      <p className="muted">{company.name} · {scope} · {label}</p>
      <div className="grid-2">
        {sections.map((s) => (
          <Card key={s.title} title={s.title}>
            <table className="table">
              <tbody>
                {s.rows.map(([k, v], i) => (
                  <tr key={i}><td>{k}</td><td style={{ textAlign: 'right', fontWeight: 600 }}>{v}</td></tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}
      </div>
    </Page>
  )
}
