import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCollection, useUnitFilter } from '../lib/app'
import { epiAlerts, type Alert } from '../lib/rules'
import { committeeAlerts, extAlerts } from '../lib/controls'
import { actionAlerts, asoAlerts, trainingAlerts } from '../lib/people'
import { permitAlerts } from '../lib/permits'
import { investigationAlerts } from '../lib/investigation'
import { prazos } from './Beneficios'
import { daysBetween, fmtDate, today } from '../lib/util'
import { Card, Empty, ExportButtons, Page, Stat } from '../components/ui'

interface Item extends Alert {
  area: string
  to: string
}

const ORDER = { danger: 0, warning: 1, info: 2 }

export default function Pendencias() {
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items)
  const epis = useCollection('epis').items
  const deliveries = useCollection('epiDeliveries').items
  const exts = byUnit(useCollection('extinguishers').items)
  const committees = useCollection('committees').items
  const types = useCollection('trainingTypes').items
  const trainings = useCollection('trainings').items
  const asos = useCollection('asos').items
  const actions = byUnit(useCollection('actions').items)
  const permits = byUnit(useCollection('permits').items)
  const benefits = byUnit(useCollection('benefits').items)
  const occurrences = byUnit(useCollection('occurrences').items)
  const investigations = byUnit(useCollection('investigations').items)
  const [area, setArea] = useState('')
  const [level, setLevel] = useState('')

  const empIds = new Set(employees.map((e) => e.id))
  const t = today()
  const prazoAlerts: Alert[] = benefits
    .filter((b) => b.contestStatus !== 'nao_contestar' && b.contestStatus !== 'deferida')
    .flatMap((b) =>
      prazos(b)
        .filter((p) => !p.done)
        .map((p) => {
          const d = daysBetween(t, p.date)
          return {
            level: d < 0 ? 'danger' : d <= 5 ? 'danger' : 'warning',
            kind: 'troca',
            title: d < 0 ? `${p.label}: prazo vencido` : `${p.label}: faltam ${d} dias`,
            detail: `${b.employeeName} · prazo ${fmtDate(p.date)}`,
            date: p.date,
          } as Alert
        }),
    )

  const tag = (area: string, to: string) => (a: Alert): Item => ({ ...a, area, to })
  const all: Item[] = [
    ...prazoAlerts.map(tag('Contestação INSS', '/afastados')),
    ...investigationAlerts(occurrences, investigations).map(tag('Investigação', '/investigacoes')),
    ...epiAlerts(epis, deliveries.filter((d) => empIds.has(d.employeeId)), employees).map(tag('EPI', '/epi')),
    ...extAlerts(exts).map(tag('Extintores', '/extintores')),
    ...committeeAlerts(committees, employees).map(tag('CIPA', '/cipa')),
    ...trainingAlerts(types, employees, trainings).map(tag('Treinamentos', '/treinamentos')),
    ...asoAlerts(employees, asos).map(tag('ASO', '/aso')),
    ...actionAlerts(actions).map(tag('Plano de ação', '/plano-acao')),
    ...permitAlerts(permits).map(tag('Permissões', '/permissoes')),
  ].sort((a, b) => ORDER[a.level] - ORDER[b.level] || (a.date ?? '9').localeCompare(b.date ?? '9'))

  const areas = [...new Set(all.map((a) => a.area))]
  const list = all.filter((a) => (!area || a.area === area) && (!level || a.level === level))
  const count = (l: string) => all.filter((a) => a.level === l).length

  return (
    <Page
      title="Pendências"
      subtitle="Tudo o que precisa de atenção, de todos os módulos, em uma lista só."
      actions={<ExportButtons name="pendencias" rows={() => list.map((a) => ({ Área: a.area, Nível: a.level === 'danger' ? 'Crítico' : a.level === 'warning' ? 'Atenção' : 'Info', Pendência: a.title, Detalhe: a.detail, Data: a.date ? fmtDate(a.date) : '' }))} />}
    >
      <div className="stats">
        <Stat label="Críticas" value={count('danger')} tone={count('danger') ? 'bad' : 'good'} hint="Vencidas ou que travam a operação" />
        <Stat label="Atenção" value={count('warning')} tone={count('warning') ? 'warn' : 'good'} hint="Vencem em breve" />
        <Stat label="Informativas" value={count('info')} />
        <Stat label="Áreas com pendência" value={areas.length} />
      </div>
      <Card
        title={`${list.length} pendências`}
        actions={
          <>
            <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Área">
              <option value="">Todas as áreas</option>
              {areas.map((a) => <option key={a}>{a}</option>)}
            </select>
            <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Nível">
              <option value="">Todos os níveis</option>
              <option value="danger">Críticas</option>
              <option value="warning">Atenção</option>
              <option value="info">Informativas</option>
            </select>
          </>
        }
      >
        {list.length === 0 ? (
          <Empty>Nenhuma pendência. Tudo em dia.</Empty>
        ) : (
          <ul className="alerts">
            {list.map((a, i) => (
              <li key={i} className={a.level}>
                <strong>
                  <Link to={a.to} className="pend-area">{a.area}</Link> {a.title}
                </strong>
                <span>{a.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}
