import type { ActionItem, Benefit, DDS, Employee, EpiDelivery, EpiItem, Headcount, Inspection, Occurrence, Permit, TrainingRecord, TrainingType } from './types'
import { deliveryCost, OCCURRENCE_LABEL, pyramid } from './rules'
import { conformity, isLate } from './people'
import { PERMIT_LABEL } from './permits'
import { ESPECIE_SHORT } from './fap'
import { fmtMoney } from './util'
import { fmtHours, fmtRate, monthRates } from './rates'
import type { HhtMonth, Unit } from './types'

export interface ReportData {
  employees: Employee[]
  headcounts: Headcount[]
  occurrences: Occurrence[]
  dds: DDS[]
  epis: EpiItem[]
  deliveries: EpiDelivery[]
  trainingTypes: TrainingType[]
  trainings: TrainingRecord[]
  inspections: Inspection[]
  actions: ActionItem[]
  permits: Permit[]
  benefits: Benefit[]
  units: Unit[]
  hht: HhtMonth[]
}

export interface ReportSection {
  title: string
  rows: [string, string][]
}

/** Relatório mensal consolidado (mês no formato AAAA-MM) */
export function monthReport(month: string, d: ReportData): ReportSection[] {
  const inMonth = (date?: string) => !!date && date.slice(0, 7) === month
  const occ = d.occurrences.filter((o) => inMonth(o.date))
  const hc = d.headcounts.filter((h) => inMonth(h.date))
  const presencas = hc.reduce((s, h) => s + Object.values(h.entries).filter((v) => v === 'presente').length, 0)
  const lancadas = hc.reduce((s, h) => s + Object.keys(h.entries).length, 0)
  const faltas = hc.reduce((s, h) => s + Object.values(h.entries).filter((v) => v === 'falta' || v === 'atestado').length, 0)
  const dds = d.dds.filter((x) => inMonth(x.date))
  const dels = d.deliveries.filter((x) => inMonth(x.date))
  const tr = d.trainings.filter((x) => inMonth(x.date))
  const insp = d.inspections.filter((x) => inMonth(x.date))
  const conf = insp.length ? Math.round(insp.reduce((s, i) => s + conformity(i).pct, 0) / insp.length) : undefined
  const acts = d.actions.filter((a) => a.status !== 'cancelada')
  const perm = d.permits.filter((p) => inMonth(p.date))
  const afast = d.benefits.filter((b) => b.dib.slice(0, 7) <= month && (!b.dcb || b.dcb.slice(0, 7) >= month))
  const active = d.employees.filter((e) => e.status !== 'desligado')
  const permByKind = Object.entries(PERMIT_LABEL)
    .map(([k, l]) => [l, perm.filter((p) => p.kind === k).length] as const)
    .filter(([, n]) => n > 0)
  const pyr = pyramid(occ)

  return [
    {
      title: 'Efetivo',
      rows: [
        ['Colaboradores ativos (hoje)', String(active.length)],
        ['Dias com efetivo lançado', String(new Set(hc.map((h) => h.date)).size)],
        ['Presença média', lancadas ? `${Math.round((presencas / lancadas) * 100)}%` : '—'],
        ['Faltas e atestados', String(faltas)],
      ],
    },
    {
      title: 'Ocorrências e pirâmide',
      rows: [
        ...(Object.keys(OCCURRENCE_LABEL) as (keyof typeof OCCURRENCE_LABEL)[]).map((k) => [OCCURRENCE_LABEL[k], String(occ.filter((o) => o.type === k).length)] as [string, string]),
        ['Pirâmide (afast. / sem afast. / simples at. / incidente / desvio)', pyr.map((p) => p.value).join(' / ')],
        ['Envolvendo terceiros ou comunidade', String(occ.filter((o) => o.involved?.some((i) => i.kind !== 'proprio')).length)],
      ],
    },
    (() => {
      const r = monthRates(month, d.units, d.occurrences, d.hht, d.headcounts, d.employees)
      return {
        title: 'Taxas (NBR 14280)',
        rows: [
          ['HHT do mês', `${fmtHours(r.hht)} h (${r.source})`],
          ['Taxa de frequência com afastamento', fmtRate(r.tfCpt)],
          ['Taxa de frequência total', fmtRate(r.tfTotal)],
          ['Dias perdidos + debitados', `${r.lost} + ${r.debited}`],
          ['Taxa de gravidade', fmtRate(r.tg)],
        ] as [string, string][],
      }
    })(),
    {
      title: 'DDS e treinamentos',
      rows: [
        ['DDS realizados', String(dds.length)],
        ['Participações em DDS', String(dds.reduce((s, x) => s + x.participants.length, 0))],
        ['Treinamentos registrados', String(tr.length)],
        ['Horas de treinamento', String(tr.reduce((s, x) => s + (x.hours ?? d.trainingTypes.find((t) => t.id === x.typeId)?.hours ?? 0), 0))],
      ],
    },
    {
      title: 'EPI',
      rows: [
        ['Entregas', String(dels.length)],
        ['Itens entregues', String(dels.reduce((s, x) => s + x.qty, 0))],
        ['Custo no mês', fmtMoney(dels.reduce((s, x) => s + deliveryCost(x, d.epis), 0))],
        ['Entregas com assinatura do colaborador', `${dels.filter((x) => x.receiptId).length} de ${dels.length}`],
      ],
    },
    {
      title: 'Inspeções e plano de ação',
      rows: [
        ['Inspeções realizadas', String(insp.length)],
        ['Conformidade média', conf === undefined ? '—' : `${conf}%`],
        ['Ações abertas no mês', String(acts.filter((a) => inMonth(a.createdAt)).length)],
        ['Ações concluídas no mês', String(acts.filter((a) => inMonth(a.doneAt)).length)],
        ['Ações em atraso (hoje)', String(acts.filter((a) => isLate(a)).length)],
      ],
    },
    {
      title: 'APR e permissões de trabalho',
      rows: [['Permissões emitidas', String(perm.length)], ...permByKind.map(([l, n]) => [l, String(n)] as [string, string])],
    },
    {
      title: 'Afastados (INSS)',
      rows: [
        ['Afastados no mês', String(afast.length)],
        ...afast.map((b) => [b.employeeName, `${ESPECIE_SHORT[b.especie]}${b.ntep ? ' · NTEP' : ''}`] as [string, string]),
      ],
    },
  ]
}
