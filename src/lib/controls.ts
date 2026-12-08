import type { Committee, CommitteeMember, Employee, Extinguisher } from './types'
import { addDays, daysBetween, fmtDate, today } from './util'
import type { Alert } from './rules'

export const EXT_TYPE_LABEL: Record<string, string> = {
  AP: 'Água pressurizada (A)',
  'PQS-BC': 'Pó químico BC',
  'PQS-ABC': 'Pó químico ABC',
  CO2: 'CO₂ (BC)',
  ESPUMA: 'Espuma mecânica (AB)',
  OUTRO: 'Outro',
}

export const EXT_CHECKLIST = [
  'Lacre e pino intactos',
  'Manômetro na faixa verde',
  'Sinalização de parede e piso',
  'Acesso desobstruído',
  'Mangueira e difusor sem danos',
  'Suporte / altura corretos',
  'Selo do Inmetro e etiqueta legíveis',
  'Cilindro sem corrosão ou amassado',
]

export function lastInspection(e: Extinguisher) {
  return [...e.inspections].sort((a, b) => b.date.localeCompare(a.date))[0]
}

export function extAlerts(list: Extinguisher[], ref = today()): (Alert & { extId: string })[] {
  const out: (Alert & { extId: string })[] = []
  for (const e of list.filter((x) => x.active)) {
    const tag = `Extintor ${e.number} · ${e.location}`
    if (e.rechargeDue) {
      const d = daysBetween(ref, e.rechargeDue)
      if (d < 0) out.push({ extId: e.id, level: 'danger', kind: 'ca', title: 'Recarga vencida', detail: `${tag} · venceu em ${fmtDate(e.rechargeDue)}`, date: e.rechargeDue })
      else if (d <= 30) out.push({ extId: e.id, level: 'warning', kind: 'ca', title: `Recarga vence em ${d} dias`, detail: tag, date: e.rechargeDue })
    }
    if (e.hydroDue) {
      const d = daysBetween(ref, e.hydroDue)
      if (d < 0) out.push({ extId: e.id, level: 'danger', kind: 'ca', title: 'Teste hidrostático vencido', detail: `${tag} · venceu em ${fmtDate(e.hydroDue)}`, date: e.hydroDue })
      else if (d <= 60) out.push({ extId: e.id, level: 'warning', kind: 'ca', title: `Teste hidrostático em ${d} dias`, detail: tag, date: e.hydroDue })
    }
    const li = lastInspection(e)
    if (!li || daysBetween(li.date, ref) > 30)
      out.push({ extId: e.id, level: 'info', kind: 'troca', title: 'Inspeção mensal pendente', detail: `${tag} · última: ${li ? fmtDate(li.date) : 'nunca'}`, date: li?.date })
    else if (!li.ok) out.push({ extId: e.id, level: 'danger', kind: 'troca', title: 'Reprovado na última inspeção', detail: `${tag} · ${li.failed.join(', ')}`, date: li.date })
  }
  const order = { danger: 0, warning: 1, info: 2 }
  return out.sort((a, b) => order[a.level] - order[b.level])
}

// ---------------------------------------------------------------- CIPA
export const ROLE_LABEL: Record<string, string> = { presidente: 'Presidente', vice: 'Vice-presidente', secretario: 'Secretário(a)', membro: 'Membro' }

/** Mandato padrão em meses: CIPA (NR-5) 1 ano; CIPATR (NR-31) 2 anos */
export const MANDATE_MONTHS = { CIPA: 12, CIPATR: 24 }

/**
 * Estabilidade: membros eleitos (titulares e suplentes) não podem ser dispensados sem justa causa
 * desde o registro da candidatura até 1 ano após o fim do mandato (ADCT art. 10, II, "a"; Súmula 339 do TST).
 * Indicados pela empresa não têm estabilidade.
 */
export function stability(c: Committee, m: CommitteeMember) {
  if (m.side !== 'eleito') return null
  const start = m.candidacy ?? c.electionDate ?? c.mandateStart
  const end = addDays(c.mandateEnd, 365)
  return { start, end }
}

export interface StableEmployee {
  employeeId?: string
  name: string
  committee: Committee
  member: CommitteeMember
  start: string
  end: string
}

export function stableList(committees: Committee[], ref = today()): StableEmployee[] {
  const out: StableEmployee[] = []
  for (const c of committees)
    for (const m of c.members) {
      const s = stability(c, m)
      if (s && s.end >= ref && s.start <= ref) out.push({ employeeId: m.employeeId, name: m.name, committee: c, member: m, ...s })
    }
  return out.sort((a, b) => a.end.localeCompare(b.end))
}

export function stabilityOf(employeeId: string, committees: Committee[], ref = today()) {
  return stableList(committees, ref).find((s) => s.employeeId === employeeId)
}

export function committeeAlerts(committees: Committee[], employees: Employee[], ref = today()): Alert[] {
  const out: Alert[] = []
  const current = committees.filter((c) => c.mandateEnd >= ref)
  for (const c of current) {
    const left = daysBetween(ref, c.mandateEnd)
    if (left <= 60) out.push({ level: left <= 30 ? 'danger' : 'warning', kind: 'ca', title: `${c.kind}: mandato termina em ${left} dias`, detail: `Fim em ${fmtDate(c.mandateEnd)}. Publique o edital da nova eleição (NR-5: 60 dias antes do término).`, date: c.mandateEnd })
    for (const m of c.members.filter((x) => !x.trained))
      out.push({ level: 'warning', kind: 'troca', title: `${c.kind}: treinamento pendente`, detail: `${m.name} (${m.side}, ${m.titular ? 'titular' : 'suplente'})`, date: c.mandateStart })
  }
  for (const s of stableList(committees, ref)) {
    const emp = employees.find((e) => e.id === s.employeeId)
    if (emp?.status === 'desligado')
      out.push({ level: 'danger', kind: 'troca', title: 'Cipeiro com estabilidade marcado como desligado', detail: `${s.name} tem estabilidade até ${fmtDate(s.end)}. Confira com o jurídico.`, date: s.end })
  }
  return out
}
