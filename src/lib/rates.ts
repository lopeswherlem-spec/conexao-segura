import type { Employee, Headcount, HhtMonth, Occurrence, Unit } from './types'
import { daysBetween, today } from './util'

/**
 * Taxas de frequência e gravidade conforme a ABNT NBR 14280.
 * TF = nº de acidentes × 1.000.000 / HHT
 * TG = (dias perdidos + dias debitados) × 1.000.000 / HHT
 */
export const MILLION = 1_000_000
export const DEFAULT_HOURS_PER_DAY = 8.8
/** Média de horas por mês para estimativa quando não há HHT nem efetivo (44 h × 52 semanas / 12) */
export const HOURS_PER_MONTH = 190.7

/** Dias debitados mais usados (Quadro 1 da NBR 14280). Confira na norma os demais casos. */
export const DEBITED_OPTIONS: { label: string; days: number }[] = [
  { label: 'Morte', days: 6000 },
  { label: 'Incapacidade total e permanente', days: 6000 },
  { label: 'Perda da visão dos dois olhos', days: 6000 },
  { label: 'Perda da visão de um olho', days: 1800 },
  { label: 'Perda da audição dos dois ouvidos', days: 3000 },
  { label: 'Perda da audição de um ouvido', days: 600 },
  { label: 'Perda de uma mão', days: 3000 },
  { label: 'Perda de um pé', days: 2400 },
]

/** Dias perdidos: do dia seguinte ao acidente até a véspera do retorno (ou até hoje, se ainda afastado) */
export function lostDays(o: Occurrence, ref = today()) {
  if (o.type !== 'acidente_cpt') return 0
  if (o.lostDays !== undefined && o.lostDays !== null) return o.lostDays
  const end = o.returnDate ?? ref
  return Math.max(0, daysBetween(o.date, end) - (o.returnDate ? 1 : 0))
}

export type HhtSource = 'informado' | 'efetivo' | 'estimado'

export interface MonthRates {
  month: string
  hht: number
  source: HhtSource
  cpt: number
  spt: number
  lost: number
  debited: number
  tfCpt: number
  tfSpt: number
  tfTotal: number
  tg: number
}

const rate = (n: number, hht: number) => (hht > 0 ? (n * MILLION) / hht : 0)

/** HHT do mês de uma unidade: informado > calculado pelo efetivo > estimado pelos ativos */
export function hhtFor(unit: Unit, month: string, manual: HhtMonth[], headcounts: Headcount[], employees: Employee[]): { hours: number; source: HhtSource } {
  const m = manual.find((h) => h.unitId === unit.id && h.month === month)
  if (m) return { hours: m.hours, source: 'informado' }
  const hc = headcounts.filter((h) => h.unitId === unit.id && h.date.slice(0, 7) === month)
  const perDay = unit.hoursPerDay ?? DEFAULT_HOURS_PER_DAY
  if (hc.length >= 10) {
    // efetivo lançado na maior parte do mês: presenças × horas por dia, extrapolado para os dias úteis sem lançamento
    const presencas = hc.reduce((s, h) => s + Object.values(h.entries).filter((v) => v === 'presente').length, 0)
    const workdays = workdaysIn(month)
    const factor = hc.length < workdays ? workdays / hc.length : 1
    return { hours: Math.round(presencas * perDay * factor), source: 'efetivo' }
  }
  const [y, mm] = month.split('-').map(Number)
  const end = `${month}-${String(new Date(y, mm, 0).getDate()).padStart(2, '0')}`
  const active = employees.filter((e) => e.unitId === unit.id && (e.admission ?? '0000') <= end && e.status !== 'desligado' && e.status !== 'afastado').length
  return { hours: Math.round(active * HOURS_PER_MONTH), source: 'estimado' }
}

export function workdaysIn(month: string) {
  const [y, m] = month.split('-').map(Number)
  const days = new Date(y, m, 0).getDate()
  let n = 0
  for (let d = 1; d <= days; d++) {
    const wd = new Date(y, m - 1, d).getDay()
    if (wd !== 0 && wd !== 6) n++
  }
  return n
}

export function monthRates(month: string, units: Unit[], occurrences: Occurrence[], manual: HhtMonth[], headcounts: Headcount[], employees: Employee[]): MonthRates {
  let hht = 0
  const sources = new Set<HhtSource>()
  for (const u of units) {
    const h = hhtFor(u, month, manual, headcounts, employees)
    hht += h.hours
    sources.add(h.source)
  }
  const unitIds = new Set(units.map((u) => u.id))
  const occ = occurrences.filter((o) => unitIds.has(o.unitId) && o.date.slice(0, 7) === month)
  const cpt = occ.filter((o) => o.type === 'acidente_cpt')
  const spt = occ.filter((o) => o.type === 'acidente_spt')
  const lost = cpt.reduce((s, o) => s + lostDays(o), 0)
  const debited = cpt.reduce((s, o) => s + (o.debitedDays ?? 0), 0)
  const source: HhtSource = sources.has('estimado') ? 'estimado' : sources.has('efetivo') ? 'efetivo' : 'informado'
  return {
    month,
    hht,
    source,
    cpt: cpt.length,
    spt: spt.length,
    lost,
    debited,
    tfCpt: rate(cpt.length, hht),
    tfSpt: rate(spt.length, hht),
    tfTotal: rate(cpt.length + spt.length, hht),
    tg: rate(lost + debited, hht),
  }
}

/** Soma vários meses e recalcula as taxas do período */
export function sumRates(list: MonthRates[]): Omit<MonthRates, 'month' | 'source'> {
  const t = list.reduce(
    (a, m) => ({ hht: a.hht + m.hht, cpt: a.cpt + m.cpt, spt: a.spt + m.spt, lost: a.lost + m.lost, debited: a.debited + m.debited }),
    { hht: 0, cpt: 0, spt: 0, lost: 0, debited: 0 },
  )
  return { ...t, tfCpt: rate(t.cpt, t.hht), tfSpt: rate(t.spt, t.hht), tfTotal: rate(t.cpt + t.spt, t.hht), tg: rate(t.lost + t.debited, t.hht) }
}

export const fmtRate = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fmtHours = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })

/** Últimos n meses (AAAA-MM), do mais antigo para o mais recente */
export function lastMonths(n: number, ref = today()) {
  const [y, m] = ref.split('-').map(Number)
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}
