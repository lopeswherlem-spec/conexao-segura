/**
 * Projeção do FAP conforme a Resolução CNPS nº 1.347/2021.
 *
 * - Vigência V usa o período-base de 1º/jan de V-3 a 31/dez de V-2 (ex.: vigência 2027 = 2024 e 2025).
 * - Eventos: B91, B92, B93, B94 acidentários (pela DDB) e CAT de óbito sem B93. Trajeto não conta.
 * - Frequência = eventos ÷ vínculos médios × 1.000
 * - Gravidade = (B91×0,10 + B92×0,30 + B93×0,50 + CAT óbito×0,50 + B94×0,10) ÷ vínculos médios × 1.000
 * - Custo = valores pagos pela Previdência ÷ massa salarial × 1.000
 * - IC = (0,50 × pct gravidade + 0,35 × pct frequência + 0,15 × pct custo) × 0,02, entre 0,5 e 2,0
 * - B91 do mesmo segurado com nova DIB em menos de 60 dias da DCB anterior conta como um só evento (reabertura)
 * - Sem eventos: FAP = 0,5000
 * - Trava: óbito ou invalidez permanente no 1º ano do período-base impede FAP abaixo de 1,0000
 * - Rotatividade média dos 2 anos acima de 75% impede FAP abaixo de 1,0000
 *
 * Os percentis oficiais dependem de todas as empresas da mesma subclasse CNAE, que só a Previdência conhece.
 * Por isso a projeção estima o percentil a partir do último FAP oficial informado (proporcional ao índice).
 */
import type { Benefit, Company, Especie, FapOfficial, FapYear } from './types'
import { parseDate } from './util'

export const ESPECIE_LABEL: Record<Especie, string> = {
  '91': 'B91 · Auxílio por incapacidade temporária acidentário',
  '92': 'B92 · Aposentadoria por incapacidade permanente acidentária',
  '93': 'B93 · Pensão por morte acidentária',
  '94': 'B94 · Auxílio-acidente',
  '31': 'B31 · Auxílio por incapacidade temporária (comum)',
  '32': 'B32 · Aposentadoria por incapacidade permanente (comum)',
  cat_obito: 'CAT de óbito sem B93',
}
export const ESPECIE_SHORT: Record<Especie, string> = { '91': 'B91', '92': 'B92', '93': 'B93', '94': 'B94', '31': 'B31', '32': 'B32', cat_obito: 'CAT óbito' }

export const GRAV_WEIGHT: Partial<Record<Especie, number>> = { '91': 0.1, '92': 0.3, '93': 0.5, '94': 0.1, cat_obito: 0.5 }

/** Duração padrão (meses) usada no custo quando não informada */
const DEFAULT_DURATION: Partial<Record<Especie, number>> = { '92': 12 * 25, '93': 12 * 20, '94': 12 * 25 }

export const countsForFap = (b: Benefit) => !b.trajeto && b.especie in GRAV_WEIGHT

export function eventDate(b: Benefit) {
  return b.ddb || b.dib
}

export function baseYears(vigencia: number): [number, number] {
  return [vigencia - 3, vigencia - 2]
}

/** Vigências em que o benefício pesa (pela data de despacho) */
export function vigenciasAfetadas(b: Benefit): number[] {
  if (!countsForFap(b)) return []
  const y = Number(eventDate(b).slice(0, 4))
  return [y + 2, y + 3]
}

function monthsInPeriod(start: string, end: string | undefined, pStart: string, pEnd: string) {
  const s = start > pStart ? start : pStart
  const e = !end || end > pEnd ? pEnd : end
  if (e < s) return 0
  return Math.max(0, (parseDate(e).getTime() - parseDate(s).getTime()) / (86400000 * 30.4375))
}

/** Valor estimado pago pela Previdência considerado no índice de custo */
export function benefitCost(b: Benefit, vigencia: number) {
  const rmi = b.rmi ?? 0
  if (b.especie === 'cat_obito') return 0
  if (b.especie === '91') {
    const [y1, y2] = baseYears(vigencia)
    return rmi * monthsInPeriod(b.dib, b.dcb, `${y1}-01-01`, `${y2}-12-31`)
  }
  return rmi * (b.duracaoMeses ?? DEFAULT_DURATION[b.especie] ?? 0)
}

const sameWorker = (a: Benefit, b: Benefit) =>
  (a.employeeId && a.employeeId === b.employeeId) || (!!a.employeeName && a.employeeName.trim().toLowerCase() === b.employeeName.trim().toLowerCase())

/** B91 anterior do mesmo segurado cuja alta foi há menos de 60 dias da nova DIB (o novo é reabertura) */
export function reaberturaDe(b: Benefit, benefits: Benefit[]): Benefit | undefined {
  if (b.especie !== '91') return undefined
  return benefits.find(
    (o) =>
      o.id !== b.id &&
      o.especie === '91' &&
      !o.trajeto &&
      sameWorker(o, b) &&
      !!o.dcb &&
      o.dib < b.dib &&
      o.dcb <= b.dib &&
      (parseDate(b.dib).getTime() - parseDate(o.dcb).getTime()) / 86400000 < 60,
  )
}

export interface FapProjection {
  vigencia: number
  base: [number, number]
  events: Benefit[]
  freqIdx: number
  gravIdx: number
  custoIdx: number
  freqPct: number
  gravPct: number
  custoPct: number
  ic: number
  fap: number
  fapSemTravas: number
  trava: boolean
  travaRotatividade: boolean
  rotatividade?: number
  vinculos?: number
  folha?: number
  ratAjustado?: number
  custoRatAno?: number
  economiaVsNeutro?: number
  calibrated: boolean
  missing: string[]
}

const pctFrom = (idx: number, refIdx?: number, refPct?: number) => {
  if (idx <= 0) return 0
  if (refIdx && refIdx > 0 && refPct !== undefined) return Math.min(100, (refPct * idx) / refIdx)
  return 50
}

export function rotatividadeAno(y?: FapYear) {
  if (!y?.vinculosInicio) return undefined
  return (Math.min(y.admissoes ?? 0, y.rescisoes ?? 0) / y.vinculosInicio) * 100
}

export function projectFap(vigencia: number, benefits: Benefit[], years: FapYear[], official: FapOfficial[], company: Company | null, exclude?: string): FapProjection {
  const base = baseYears(vigencia)
  const missing: string[] = []
  const pool = benefits.filter((b) => b.id !== exclude)
  const events = pool.filter((b) => countsForFap(b) && base.includes(Number(eventDate(b).slice(0, 4))) && !reaberturaDe(b, pool))
  const yrs = base.map((y) => years.find((x) => x.year === y))
  const vinc = yrs.map((y) => y?.vinculos).filter((v): v is number => !!v)
  const vinculos = vinc.length ? vinc.reduce((a, b) => a + b, 0) / vinc.length : undefined
  const fol = yrs.map((y) => y?.folha).filter((v): v is number => !!v)
  const folhaBase = fol.length === 2 ? fol[0] + fol[1] : fol.length === 1 ? fol[0] * 2 : undefined
  if (!vinculos) missing.push(`vínculos médios de ${base.join(' e ')}`)
  if (!folhaBase) missing.push(`massa salarial de ${base.join(' e ')}`)

  const freqIdx = vinculos ? (events.length / vinculos) * 1000 : 0
  const gravIdx = vinculos ? (events.reduce((s, b) => s + (GRAV_WEIGHT[b.especie] ?? 0), 0) / vinculos) * 1000 : 0
  const custoTotal = events.reduce((s, b) => s + benefitCost(b, vigencia), 0)
  const custoIdx = folhaBase ? (custoTotal / folhaBase) * 1000 : 0

  const ref = [...official].filter((o) => o.freqIdx || o.gravIdx || o.custoIdx).sort((a, b) => b.vigencia - a.vigencia)[0]
  const calibrated = !!ref
  const freqPct = pctFrom(freqIdx, ref?.freqIdx, ref?.freqPct)
  const gravPct = pctFrom(gravIdx, ref?.gravIdx, ref?.gravPct)
  const custoPct = pctFrom(custoIdx, ref?.custoIdx, ref?.custoPct)

  let ic = (0.5 * gravPct + 0.35 * freqPct + 0.15 * custoPct) * 0.02
  ic = Math.min(2, Math.max(0.5, ic))
  let fap = events.length === 0 ? 0.5 : ic
  const fapSemTravas = fap

  const trava = events.some((b) => (b.especie === '92' || b.especie === '93' || b.especie === 'cat_obito') && Number(eventDate(b).slice(0, 4)) === base[0])
  const rots = yrs.map(rotatividadeAno).filter((v): v is number => v !== undefined)
  const rotatividade = rots.length ? rots.reduce((a, b) => a + b, 0) / rots.length : undefined
  const travaRotatividade = rotatividade !== undefined && rotatividade > 75 && fap < 1
  if ((trava || travaRotatividade) && fap < 1) fap = 1

  const folhaAno = years.find((y) => y.year === vigencia)?.folha ?? [...years].sort((a, b) => b.year - a.year).find((y) => y.folha)?.folha
  const rat = company?.rat
  const ratAjustado = rat ? rat * fap : undefined
  const custoRatAno = rat && folhaAno ? (folhaAno * rat * fap) / 100 : undefined
  const economiaVsNeutro = rat && folhaAno ? (folhaAno * rat * (1 - fap)) / 100 : undefined
  if (!rat) missing.push('alíquota RAT da empresa')
  if (!folhaAno) missing.push(`folha anual prevista para ${vigencia}`)

  return {
    vigencia,
    base,
    events,
    freqIdx,
    gravIdx,
    custoIdx,
    freqPct,
    gravPct,
    custoPct,
    ic,
    fap: Math.round(fap * 10000) / 10000,
    fapSemTravas: Math.round(fapSemTravas * 10000) / 10000,
    trava,
    travaRotatividade,
    rotatividade,
    vinculos,
    folha: folhaAno,
    ratAjustado,
    custoRatAno,
    economiaVsNeutro,
    calibrated,
    missing,
  }
}

/** Quanto a empresa deixaria de pagar de RAT (somando as vigências afetadas) se o benefício fosse afastado do FAP */
export function impactoBeneficio(b: Benefit, benefits: Benefit[], years: FapYear[], official: FapOfficial[], company: Company | null) {
  return vigenciasAfetadas(b).map((v) => {
    const com = projectFap(v, benefits, years, official, company)
    const sem = projectFap(v, benefits, years, official, company, b.id)
    return {
      vigencia: v,
      fapCom: com.fap,
      fapSem: sem.fap,
      economia: com.custoRatAno !== undefined && sem.custoRatAno !== undefined ? com.custoRatAno - sem.custoRatAno : undefined,
    }
  })
}

// ---------------------------------------------------------------- Contestação
export const TIMELINE_LABEL: Record<string, string> = {
  concessao: 'Concessão do benefício',
  alteracao_especie: 'Alteração de espécie',
  ciencia_empresa: 'Empresa tomou ciência',
  envio_juridico: 'Enviado ao jurídico',
  retorno_juridico: 'Retorno do jurídico',
  protocolo_inss: 'Protocolo no INSS',
  decisao: 'Decisão',
  recurso: 'Recurso',
  outro: 'Outro',
}

export const CONTEST_STATUS_LABEL: Record<string, string> = {
  nao_avaliado: 'Não avaliado',
  nao_contestar: 'Não contestar',
  em_analise: 'Em análise',
  com_juridico: 'Com o jurídico',
  protocolada: 'Protocolada',
  deferida: 'Deferida',
  indeferida: 'Indeferida',
  em_recurso: 'Em recurso',
}

export const CHECKLIST: { key: string; label: string; weight: number }[] = [
  { key: 'nexo_so_epidemiologico', label: 'Nexo veio só do NTEP (sem CAT emitida pela empresa)', weight: 2 },
  { key: 'cid_sem_relacao', label: 'A doença (CID) não tem relação com a atividade exercida', weight: 3 },
  { key: 'aso_sem_queixa', label: 'ASOs admissional e periódicos sem queixa relacionada', weight: 2 },
  { key: 'pgr_sem_risco', label: 'PGR/PCMSO não apontam o risco que causaria a doença', weight: 2 },
  { key: 'epi_treinamento', label: 'EPI entregue e treinamentos em dia, com fichas assinadas', weight: 1 },
  { key: 'laudo_assistente', label: 'Há laudo médico ou parecer de assistente técnico', weight: 2 },
  { key: 'fora_empresa', label: 'Há indícios de causa fora do trabalho (atividade paralela, doença prévia)', weight: 2 },
]

export function chance(checklist: Record<string, boolean> | undefined, noPrazo: boolean) {
  const max = CHECKLIST.reduce((s, c) => s + c.weight, 0)
  const got = CHECKLIST.reduce((s, c) => s + (checklist?.[c.key] ? c.weight : 0), 0)
  const pct = Math.round((got / max) * 100)
  if (!noPrazo) return { pct, label: 'Prazo vencido', tone: 'bad' as const }
  if (pct >= 60) return { pct, label: 'Boa chance', tone: 'good' as const }
  if (pct >= 35) return { pct, label: 'Chance média', tone: 'warn' as const }
  return { pct, label: 'Chance baixa', tone: 'bad' as const }
}

export const PRAZO_NTEP_DIAS = 15
export const PRAZO_RECURSO_DIAS = 30
export const PRAZO_CONTESTACAO_FAP_DIAS = 30

/**
 * Prazo do art. 337 do Decreto 3.048/1999:
 * - § 8º: 15 dias contados da data para entrega da declaração (GFIP/eSocial) que registra o afastamento.
 *   Com eSocial/DCTFWeb, a entrega da competência vence no dia 15 do mês seguinte.
 * - § 9º: se a empresa só soube do diagnóstico depois, 15 dias da ciência da decisão do INSS.
 */
export function prazoNtep(dib: string, ciencia?: string) {
  const inicio = parseDate(dib)
  inicio.setDate(inicio.getDate() - 15) // afastamento começa ~15 dias antes da DIB do B91
  const entrega = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 15)
  const d8 = new Date(entrega.getTime() + PRAZO_NTEP_DIAS * 86400000)
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const p8 = iso(d8)
  if (ciencia && ciencia > p8) {
    const c = parseDate(ciencia)
    return { date: iso(new Date(c.getTime() + PRAZO_NTEP_DIAS * 86400000)), base: '§ 9º, 15 dias da ciência' }
  }
  return { date: p8, base: '§ 8º, 15 dias após o vencimento do eSocial/GFIP' }
}
