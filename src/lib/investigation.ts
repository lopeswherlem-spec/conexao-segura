import type { Alert } from './rules'
import type { CauseKind, Investigation, Ishikawa6M, Occurrence, OccurrenceType } from './types'
import { addDays, daysBetween, fmtDate, today } from './util'

/** Espinha de peixe (Ishikawa) pelos 6M, com perguntas que ajudam a equipe */
export const SIX_M: { key: Ishikawa6M; label: string; hint: string }[] = [
  { key: 'metodo', label: 'Método', hint: 'Procedimento existia? Estava claro? Foi seguido? APR/PT feita?' },
  { key: 'mao_obra', label: 'Mão de obra', hint: 'Treinamento, experiência, fadiga, pressa, comunicação, supervisão' },
  { key: 'maquina', label: 'Máquina', hint: 'Equipamento, ferramenta, proteções, manutenção, falha' },
  { key: 'material', label: 'Material', hint: 'EPI, insumos, produto químico, peça inadequada ou com defeito' },
  { key: 'meio_ambiente', label: 'Meio ambiente', hint: 'Terreno, clima, iluminação, ruído, organização do local' },
  { key: 'medida', label: 'Medição', hint: 'Inspeção, checklist, medição de gases, controle que falhou ou não existia' },
]

export const emptyIshikawa = (): Record<Ishikawa6M, string[]> => ({ metodo: [], mao_obra: [], maquina: [], material: [], meio_ambiente: [], medida: [] })

export const CAUSE_LABEL: Record<CauseKind, string> = { imediata: 'Causa imediata', contribuinte: 'Fator contribuinte', raiz: 'Causa raiz' }

/** Escala de gravidade (real e potencial) */
export const SEVERITY: { v: number; label: string; hint: string }[] = [
  { v: 1, label: 'Insignificante', hint: 'Sem lesão ou dano desprezível' },
  { v: 2, label: 'Leve', hint: 'Simples atendimento / primeiros socorros, dano pequeno' },
  { v: 3, label: 'Moderada', hint: 'Lesão sem afastamento ou com restrição, dano ambiental ou material contido' },
  { v: 4, label: 'Grave', hint: 'Lesão com afastamento, dano ambiental ou material relevante' },
  { v: 5, label: 'Gravíssima', hint: 'Fatalidade, amputação, incapacidade permanente, dano de grande porte' },
]

export const PROBABILITY: { v: number; label: string; hint: string }[] = [
  { v: 1, label: 'Rara', hint: 'Só em circunstâncias excepcionais' },
  { v: 2, label: 'Improvável', hint: 'Pode acontecer, mas não é esperado' },
  { v: 3, label: 'Possível', hint: 'Já aconteceu na empresa ou no setor' },
  { v: 4, label: 'Provável', hint: 'Deve se repetir se nada mudar' },
  { v: 5, label: 'Quase certa', hint: 'Acontece com frequência' },
]

/** Risco de repetição = gravidade potencial × probabilidade */
export function riskLevel(inv: Pick<Investigation, 'severityPotential' | 'probability'>) {
  const score = inv.severityPotential * inv.probability
  if (score >= 15) return { score, label: 'Crítico', tone: 'bad' as const, rule: 'Investigação completa com a liderança, ações imediatas e comunicação à diretoria' }
  if (score >= 10) return { score, label: 'Alto', tone: 'bad' as const, rule: 'Investigação completa com análise de causa raiz e ações com prazo curto' }
  if (score >= 5) return { score, label: 'Médio', tone: 'warn' as const, rule: 'Análise de causas pela equipe local e ações no plano' }
  return { score, label: 'Baixo', tone: 'good' as const, rule: 'Registro simplificado e orientação da equipe' }
}

/** Quais ocorrências pedem investigação e em quantos dias */
export const INVESTIGATE_DAYS: Partial<Record<OccurrenceType, number>> = {
  acidente_cpt: 7,
  acidente_spt: 10,
  ambiental: 10,
  patrimonial: 15,
  primeiros_socorros: 15,
  quase_acidente: 15,
}

export const needsInvestigation = (o: Occurrence) => o.type === 'acidente_cpt' || o.type === 'acidente_spt' || o.type === 'ambiental'

/** Gravidade real sugerida pelo tipo de ocorrência */
export const defaultSeverity = (t: OccurrenceType) => (t === 'acidente_cpt' ? 4 : t === 'acidente_spt' ? 3 : t === 'primeiros_socorros' ? 2 : t === 'ambiental' || t === 'patrimonial' ? 3 : 1)

export function newInvestigation(o: Occurrence, id: string): Investigation {
  const opened = today()
  return {
    id,
    companyId: o.companyId,
    occurrenceId: o.id,
    unitId: o.unitId,
    openedAt: opened,
    deadline: addDays(o.date > opened ? o.date : opened, INVESTIGATE_DAYS[o.type] ?? 15),
    status: 'aberta',
    team: [],
    narrative: o.description,
    witnesses: [],
    severityReal: defaultSeverity(o.type),
    severityPotential: Math.min(5, defaultSeverity(o.type) + 1),
    probability: 3,
    ishikawa: emptyIshikawa(),
    whys: ['', '', '', '', ''],
    causes: [],
  }
}

/** Quanto da investigação está preenchido */
export function progress(inv: Investigation) {
  const steps = [
    inv.team.length > 0,
    !!inv.narrative?.trim(),
    Object.values(inv.ishikawa).some((l) => l.length > 0),
    inv.whys.filter((w) => w.trim()).length >= 3,
    inv.causes.some((c) => c.kind === 'raiz'),
  ]
  return { done: steps.filter(Boolean).length, total: steps.length }
}

export function investigationAlerts(occ: Occurrence[], invs: Investigation[], ref = today()): Alert[] {
  const out: Alert[] = []
  const byOcc = new Set(invs.map((i) => i.occurrenceId))
  for (const o of occ)
    if (needsInvestigation(o) && !byOcc.has(o.id) && daysBetween(o.date, ref) <= 180)
      out.push({ level: daysBetween(o.date, ref) > 2 ? 'danger' : 'warning', kind: 'troca', title: 'Acidente sem investigação aberta', detail: `${fmtDate(o.date)} · ${o.description.slice(0, 80)}`, date: o.date })
  for (const i of invs)
    if (i.status !== 'concluida') {
      const d = daysBetween(ref, i.deadline)
      if (d < 0) out.push({ level: 'danger', kind: 'troca', title: 'Investigação atrasada', detail: `Prazo era ${fmtDate(i.deadline)}`, date: i.deadline })
      else if (d <= 3) out.push({ level: 'warning', kind: 'troca', title: `Investigação vence em ${d} dias`, detail: `Prazo ${fmtDate(i.deadline)}`, date: i.deadline })
    }
  return out
}
