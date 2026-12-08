import type { FapYear, TurnoverMonth } from './types'

export const n = (v?: number) => v ?? 0

export function desligamentos(m: TurnoverMonth) {
  return n(m.semJustaCausa) + n(m.fimContrato) + n(m.pedidoDemissao) + n(m.justaCausa) + n(m.acordo) + n(m.outros)
}
/** Rescisões que contam para a rotatividade do FAP: sem justa causa por iniciativa da empresa e fim de contrato a prazo */
export function rescisoesFap(m: TurnoverMonth) {
  return n(m.semJustaCausa) + n(m.fimContrato)
}
/** Taxa de rotatividade geral do mês (padrão de mercado): média de entradas e saídas ÷ quadro no início × 100 */
export function taxaMensal(m: TurnoverMonth) {
  if (!m.headcountStart) return undefined
  return (((n(m.admissoes) + desligamentos(m)) / 2) / m.headcountStart) * 100
}

export interface TurnoverYear {
  year: number
  vinculosInicio?: number
  admissoes: number
  desligamentos: number
  rescisoesFap: number
  /** Taxa do FAP: menor entre admissões e rescisões que contam ÷ vínculos em 1º de janeiro × 100 */
  taxaFap?: number
  taxaGeral?: number
  months: number
}

export function yearSummary(list: TurnoverMonth[], year: number): TurnoverYear | undefined {
  const ms = list.filter((m) => m.month.startsWith(`${year}-`))
  if (!ms.length) return undefined
  const jan = ms.filter((m) => m.month === `${year}-01`)
  const vinculosInicio = jan.length ? jan.reduce((s, m) => s + n(m.headcountStart), 0) || undefined : undefined
  const admissoes = ms.reduce((s, m) => s + n(m.admissoes), 0)
  const des = ms.reduce((s, m) => s + desligamentos(m), 0)
  const resc = ms.reduce((s, m) => s + rescisoesFap(m), 0)
  const avgHc = (() => {
    const byMonth = new Map<string, number>()
    for (const m of ms) byMonth.set(m.month, (byMonth.get(m.month) ?? 0) + n(m.headcountStart))
    const v = [...byMonth.values()].filter(Boolean)
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined
  })()
  return {
    year,
    vinculosInicio,
    admissoes,
    desligamentos: des,
    rescisoesFap: resc,
    taxaFap: vinculosInicio ? (Math.min(admissoes, resc) / vinculosInicio) * 100 : undefined,
    taxaGeral: avgHc ? (((admissoes + des) / 2) / avgHc) * 100 : undefined,
    months: new Set(ms.map((m) => m.month)).size,
  }
}

/** Junta os dados anuais do FAP com o controle mensal de rotatividade (o controle mensal prevalece quando existir). */
export function mergeTurnover(years: FapYear[], turnover: TurnoverMonth[], companyId: string): FapYear[] {
  const out = years.map((y) => ({ ...y }))
  const ys = new Set(turnover.map((m) => Number(m.month.slice(0, 4))))
  for (const year of ys) {
    const s = yearSummary(turnover, year)
    if (!s) continue
    let y = out.find((x) => x.year === year)
    if (!y) {
      y = { id: `t-${year}`, companyId, year }
      out.push(y)
    }
    if (s.vinculosInicio) y.vinculosInicio = s.vinculosInicio
    y.admissoes = s.admissoes
    y.rescisoes = s.rescisoesFap
  }
  return out
}
