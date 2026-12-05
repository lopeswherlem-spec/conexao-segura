import type {
  InvolvedKind,
  AttendanceStatus,
  Employee,
  EpiDelivery,
  EpiItem,
  Headcount,
  Occurrence,
  OccurrenceType,
  Unit,
} from './types'
import { addDays, daysBetween, fmtDate, parseDate, today, WEEKDAYS } from './util'

export const OCCURRENCE_LABEL: Record<OccurrenceType, string> = {
  acidente_cpt: 'Acidente com afastamento',
  acidente_spt: 'Acidente sem afastamento',
  primeiros_socorros: 'Acidente com simples atendimento',
  ambiental: 'Ocorrência ambiental',
  patrimonial: 'Ocorrência patrimonial',
  quase_acidente: 'Incidente (quase acidente)',
  desvio: 'Desvio',
}

/** Ocorrências: algo aconteceu (pessoas, meio ambiente ou patrimônio). */
export const OCORRENCIA_TYPES: OccurrenceType[] = ['acidente_cpt', 'acidente_spt', 'primeiros_socorros', 'ambiental', 'patrimonial']
/** Desvios e incidentes: sinais de alerta antes do acidente. */
export const DESVIO_TYPES: OccurrenceType[] = ['desvio', 'quase_acidente']

export const INVOLVED_LABEL: Record<InvolvedKind, string> = {
  proprio: 'Colaborador próprio',
  terceiro: 'Terceiro / prestador',
  comunidade: 'Comunidade / entorno',
}

export function occurrenceTone(t: OccurrenceType): 'bad' | 'warn' | 'info' {
  return t.startsWith('acidente') ? 'bad' : t === 'desvio' || t === 'quase_acidente' ? 'warn' : 'info'
}

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  presente: 'Presente',
  falta: 'Falta',
  atestado: 'Atestado',
  ferias: 'Férias',
  afastado: 'Afastado',
  folga: 'Folga',
}

// ---------------------------------------------------------------- Dias sem acidente
export interface Scoreboard {
  days: number
  since: string
  record: number
  lastAccident?: Occurrence
}

export function scoreboard(unit: Unit | undefined, occurrences: Occurrence[], ref = today()): Scoreboard {
  const accidents = occurrences
    .filter((o) => o.type === 'acidente_cpt' && (!unit || o.unitId === unit.id) && o.date <= ref)
    .sort((a, b) => a.date.localeCompare(b.date))
  const start = unit?.counterStart ?? accidents[0]?.date ?? addDays(ref, -1)
  const last = accidents[accidents.length - 1]
  const since = last ? last.date : start
  // recorde: maior intervalo entre acidentes (incluindo o período atual)
  let record = 0
  let prev = start
  for (const a of accidents) {
    record = Math.max(record, daysBetween(prev, a.date))
    prev = a.date
  }
  const days = Math.max(0, daysBetween(since, ref))
  record = Math.max(record, days)
  return { days, since, record, lastAccident: last }
}

// ---------------------------------------------------------------- Pirâmide de segurança
export function pyramid(occurrences: Occurrence[]) {
  const count = (t: OccurrenceType) => occurrences.filter((o) => o.type === t).length
  const sa = count('primeiros_socorros')
  const inc = count('quase_acidente')
  const dev = count('desvio')
  return [
    { label: 'Acidentes com afastamento', value: count('acidente_cpt') },
    { label: 'Acidentes sem afastamento', value: count('acidente_spt') },
    { label: 'Base: simples atendimento + incidente + desvio', value: sa + inc + dev, detail: `${sa} simples atendimentos · ${inc} incidentes · ${dev} desvios` },
  ] as { label: string; value: number; detail?: string }[]
}

// ---------------------------------------------------------------- Efetivo
export function headcountSummary(hc: Headcount, employees: Employee[]) {
  const byStatus: Record<AttendanceStatus, Employee[]> = {
    presente: [],
    falta: [],
    atestado: [],
    ferias: [],
    afastado: [],
    folga: [],
  }
  const byTeam: Record<string, { total: number; presentes: number }> = {}
  for (const e of employees) {
    const st = hc.entries[e.id]
    if (!st) continue
    byStatus[st].push(e)
    const t = e.team || 'Sem equipe'
    byTeam[t] ||= { total: 0, presentes: 0 }
    byTeam[t].total++
    if (st === 'presente') byTeam[t].presentes++
  }
  const total = Object.values(byStatus).reduce((s, l) => s + l.length, 0)
  return { total, byStatus, byTeam }
}

export function whatsappMessage(opts: {
  companyName: string
  unit: Unit
  hc: Headcount
  employees: Employee[]
  board: Scoreboard
  ddsTitle?: string
}) {
  const { companyName, unit, hc, employees, board, ddsTitle } = opts
  const s = headcountSummary(hc, employees)
  const d = parseDate(hc.date)
  const pct = s.total ? Math.round((s.byStatus.presente.length / s.total) * 100) : 0
  const lines: string[] = []
  lines.push(`*EFETIVO DIÁRIO – ${unit.name.toUpperCase()}*`)
  lines.push(`${companyName}`)
  lines.push(`📅 ${fmtDate(hc.date)} (${WEEKDAYS[d.getDay()]})`)
  lines.push('')
  lines.push(`👷 Efetivo total: *${s.total}*`)
  lines.push(`✅ Presentes: *${s.byStatus.presente.length}* (${pct}%)`)
  const absent: [AttendanceStatus, string][] = [
    ['falta', '❌ Faltas'],
    ['atestado', '🏥 Atestados'],
    ['afastado', '🩹 Afastados'],
    ['ferias', '🏖️ Férias'],
    ['folga', '😴 Folga'],
  ]
  for (const [k, label] of absent) if (s.byStatus[k].length) lines.push(`${label}: ${s.byStatus[k].length}`)
  const teams = Object.entries(s.byTeam).sort((a, b) => a[0].localeCompare(b[0]))
  if (teams.length > 1) {
    lines.push('')
    lines.push('*Por equipe*')
    for (const [t, v] of teams) lines.push(`• ${t}: ${v.presentes}/${v.total}`)
  }
  const names = (k: AttendanceStatus) => s.byStatus[k].map((e) => e.name.split(' ').slice(0, 2).join(' '))
  if (s.byStatus.falta.length) {
    lines.push('')
    lines.push(`*Faltas:* ${names('falta').join(', ')}`)
  }
  if (s.byStatus.atestado.length) lines.push(`*Atestados:* ${names('atestado').join(', ')}`)
  lines.push('')
  if (ddsTitle) lines.push(`🗣️ DDS do dia: ${ddsTitle}`)
  lines.push(`🦺 *${board.days} dias sem acidente com afastamento* (recorde: ${board.record})`)
  if (hc.notes) {
    lines.push('')
    lines.push(`📝 ${hc.notes}`)
  }
  lines.push('')
  lines.push('_Segurança em primeiro lugar!_')
  return lines.join('\n')
}

// ---------------------------------------------------------------- EPI
export type AlertLevel = 'danger' | 'warning' | 'info'
export interface Alert {
  level: AlertLevel
  kind: 'ca' | 'estoque' | 'troca'
  title: string
  detail: string
  date?: string
}

export function epiAlerts(epis: EpiItem[], deliveries: EpiDelivery[], employees: Employee[], ref = today()): Alert[] {
  const out: Alert[] = []
  for (const e of epis) {
    if (e.caValidity) {
      const left = daysBetween(ref, e.caValidity)
      if (left < 0)
        out.push({ level: 'danger', kind: 'ca', title: `CA vencido: ${e.name}`, detail: `CA ${e.ca ?? '—'} venceu em ${fmtDate(e.caValidity)}`, date: e.caValidity })
      else if (left <= 60)
        out.push({ level: 'warning', kind: 'ca', title: `CA vence em ${left} dias: ${e.name}`, detail: `CA ${e.ca ?? '—'} válido até ${fmtDate(e.caValidity)}`, date: e.caValidity })
    }
    if (e.stock <= e.minStock)
      out.push({
        level: e.stock === 0 ? 'danger' : 'warning',
        kind: 'estoque',
        title: `Estoque baixo: ${e.name}`,
        detail: `${e.stock} em estoque (mínimo ${e.minStock})`,
      })
  }
  const active = new Map(employees.filter((e) => e.status !== 'desligado').map((e) => [e.id, e]))
  for (const n of nextSwaps(epis, deliveries)) {
    const emp = active.get(n.employeeId)
    if (!emp) continue
    const left = daysBetween(ref, n.due)
    if (left < 0)
      out.push({ level: 'danger', kind: 'troca', title: `Troca atrasada: ${n.epi.name}`, detail: `${emp.name} – prevista para ${fmtDate(n.due)}`, date: n.due })
    else if (left <= 15)
      out.push({ level: 'info', kind: 'troca', title: `Troca em ${left} dias: ${n.epi.name}`, detail: `${emp.name} – ${fmtDate(n.due)}`, date: n.due })
  }
  const order: Record<AlertLevel, number> = { danger: 0, warning: 1, info: 2 }
  return out.sort((a, b) => order[a.level] - order[b.level] || (a.date ?? '').localeCompare(b.date ?? ''))
}

/** Última entrega de cada EPI por colaborador + data prevista de troca */
export function nextSwaps(epis: EpiItem[], deliveries: EpiDelivery[]) {
  const epiMap = new Map(epis.map((e) => [e.id, e]))
  const last = new Map<string, EpiDelivery>()
  for (const d of deliveries) {
    const k = `${d.employeeId}|${d.epiId}`
    const cur = last.get(k)
    if (!cur || cur.date < d.date) last.set(k, d)
  }
  const out: { employeeId: string; epi: EpiItem; last: string; due: string }[] = []
  for (const d of last.values()) {
    const epi = epiMap.get(d.epiId)
    if (!epi?.lifeDays) continue
    out.push({ employeeId: d.employeeId, epi, last: d.date, due: addDays(d.date, epi.lifeDays) })
  }
  return out
}

export function deliveryCost(d: EpiDelivery, epis: EpiItem[]) {
  const unit = d.unitCost ?? epis.find((e) => e.id === d.epiId)?.unitCost ?? 0
  return unit * d.qty
}
