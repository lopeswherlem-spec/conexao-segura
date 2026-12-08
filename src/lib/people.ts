import type { ActionItem, Aso, Employee, Inspection, TrainingRecord, TrainingType } from './types'
import type { Alert } from './rules'
import { daysBetween, fmtDate, normalize, today } from './util'

export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(y, m - 1 + months, d)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

// ---------------------------------------------------------------- Treinamentos
export const DEFAULT_TRAININGS: Omit<TrainingType, 'id' | 'companyId'>[] = [
  { name: 'Integração de segurança', nr: 'NR-01', hours: 4, requiredRoles: ['*'] },
  { name: 'Uso, guarda e conservação de EPI', nr: 'NR-06', hours: 2, validityMonths: 12, requiredRoles: ['*'] },
  { name: 'Operação segura de motosserra', nr: 'NR-12', hours: 16, validityMonths: 24, requiredRoles: ['Operador de motosserra'] },
  { name: 'Operação de máquinas agrícolas e florestais', nr: 'NR-31', hours: 24, validityMonths: 36, requiredRoles: ['Operador de máquinas'] },
  { name: 'Trabalho em altura', nr: 'NR-35', hours: 8, validityMonths: 24, requiredRoles: [] },
  { name: 'Segurança em eletricidade (básico)', nr: 'NR-10', hours: 40, validityMonths: 24, requiredRoles: [] },
  { name: 'Espaço confinado – trabalhador e vigia', nr: 'NR-33', hours: 16, validityMonths: 12, requiredRoles: [] },
  { name: 'Aplicação de agrotóxicos', nr: 'NR-31', hours: 20, validityMonths: 36, requiredRoles: ['Viveirista'] },
  { name: 'Brigada de incêndio', nr: 'NR-23', hours: 8, validityMonths: 12, requiredRoles: ['Encarregado'] },
  { name: 'Primeiros socorros', nr: 'NR-31', hours: 8, validityMonths: 12, requiredRoles: ['Encarregado'] },
  { name: 'Direção defensiva', nr: '—', hours: 8, validityMonths: 24, requiredRoles: ['Motorista'] },
  { name: 'Treinamento CIPA / CIPATR', nr: 'NR-05/31', hours: 20, requiredRoles: [] },
]

export const isRequired = (t: TrainingType, e: Employee) =>
  t.requiredRoles.includes('*') || (!!e.role && t.requiredRoles.some((r) => normalize(r) === normalize(e.role!)))

export type TrainingState = 'ok' | 'vencendo' | 'vencido' | 'faltando' | 'na'

export function trainingStatus(t: TrainingType, e: Employee, records: TrainingRecord[], ref = today()) {
  const last = records.filter((r) => r.employeeId === e.id && r.typeId === t.id).sort((a, b) => b.date.localeCompare(a.date))[0]
  const expires = last && t.validityMonths ? addMonths(last.date, t.validityMonths) : undefined
  let state: TrainingState = 'na'
  if (last) state = expires ? (expires < ref ? 'vencido' : daysBetween(ref, expires) <= 30 ? 'vencendo' : 'ok') : 'ok'
  else if (isRequired(t, e)) state = 'faltando'
  return { last, expires, state, required: isRequired(t, e) }
}

export function trainingAlerts(types: TrainingType[], employees: Employee[], records: TrainingRecord[], ref = today()): Alert[] {
  const out: Alert[] = []
  for (const e of employees.filter((x) => x.status !== 'desligado'))
    for (const t of types) {
      const s = trainingStatus(t, e, records, ref)
      if (!s.required && s.state !== 'vencido' && s.state !== 'vencendo') continue
      if (s.state === 'vencido') out.push({ level: 'danger', kind: 'troca', title: `Treinamento vencido: ${t.name}`, detail: `${e.name} · venceu em ${fmtDate(s.expires)}`, date: s.expires })
      else if (s.state === 'faltando') out.push({ level: 'danger', kind: 'troca', title: `Treinamento obrigatório não realizado: ${t.name}`, detail: `${e.name} (${e.role})` })
      else if (s.state === 'vencendo') out.push({ level: 'warning', kind: 'troca', title: `Treinamento vence em ${daysBetween(ref, s.expires!)} dias: ${t.name}`, detail: e.name, date: s.expires })
    }
  return out
}

// ---------------------------------------------------------------- ASO
export const ASO_LABEL: Record<string, string> = { admissional: 'Admissional', periodico: 'Periódico', retorno: 'Retorno ao trabalho', mudanca: 'Mudança de risco', demissional: 'Demissional' }
export const ASO_RESULT: Record<string, string> = { apto: 'Apto', inapto: 'Inapto', apto_restricao: 'Apto com restrição' }

export function lastAso(employeeId: string, asos: Aso[]) {
  return asos.filter((a) => a.employeeId === employeeId).sort((a, b) => b.date.localeCompare(a.date))[0]
}

export function asoAlerts(employees: Employee[], asos: Aso[], ref = today()): Alert[] {
  const out: Alert[] = []
  for (const e of employees.filter((x) => x.status === 'ativo')) {
    const a = lastAso(e.id, asos)
    if (!a) {
      out.push({ level: 'warning', kind: 'ca', title: 'Sem ASO registrado', detail: e.name })
      continue
    }
    if (a.result === 'inapto') out.push({ level: 'danger', kind: 'ca', title: 'Último ASO inapto', detail: `${e.name} · ${fmtDate(a.date)}`, date: a.date })
    if (a.nextDue) {
      const d = daysBetween(ref, a.nextDue)
      if (d < 0) out.push({ level: 'danger', kind: 'ca', title: 'ASO periódico vencido', detail: `${e.name} · venceu em ${fmtDate(a.nextDue)}`, date: a.nextDue })
      else if (d <= 30) out.push({ level: 'warning', kind: 'ca', title: `ASO periódico em ${d} dias`, detail: e.name, date: a.nextDue })
    }
  }
  return out
}

// ---------------------------------------------------------------- Inspeções
export interface InspectionTemplate {
  id: string
  name: string
  items: string[]
}

export const INSPECTION_TEMPLATES: InspectionTemplate[] = [
  { id: 'frente', name: 'Frente de trabalho / campo', items: ['Equipe usando todos os EPIs exigidos', 'APR/permissão de trabalho preenchida', 'DDS realizado no dia', 'Área isolada e sinalizada', 'Distância segura entre equipes de corte', 'Água potável disponível', 'Abrigo para refeição e chuva', 'Instalação sanitária disponível', 'Kit de primeiros socorros completo', 'Rádio ou meio de comunicação de emergência', 'Resíduos descartados corretamente'] },
  { id: 'veiculo', name: 'Veículo de transporte de trabalhadores', items: ['Documentação e autorização em dia', 'Cintos de segurança em todos os assentos', 'Pneus em bom estado', 'Faróis, setas e luz de freio funcionando', 'Ferramentas em compartimento separado', 'Extintor válido', 'Motorista habilitado e treinado', 'Limpeza e conservação interna'] },
  { id: 'maquina', name: 'Máquina / trator / motosserra', items: ['Proteções e guardas instaladas', 'Botão de emergência funcionando', 'Estrutura de proteção na capotagem e cinto', 'Sem vazamentos de óleo ou combustível', 'Freio de corrente / pino pega-corrente (motosserra)', 'Check-list diário preenchido', 'Operador habilitado e treinado', 'Manutenção preventiva em dia'] },
  { id: 'alojamento', name: 'Alojamento / área de vivência', items: ['Camas com colchão e roupa de cama', 'Armários individuais', 'Instalações sanitárias limpas e suficientes', 'Água potável e bebedouro', 'Iluminação e ventilação adequadas', 'Separação por sexo', 'Extintor e rota de fuga sinalizada', 'Coleta de lixo e limpeza diária', 'Local para refeições limpo'] },
  { id: 'ferramentas', name: 'Ferramentas manuais e elétricas', items: ['Cabos e empunhaduras sem danos', 'Ferramentas cortantes com proteção', 'Cabos elétricos e plugues íntegros', 'Ferramentas identificadas e guardadas', 'Sem ferramentas improvisadas'] },
  { id: 'quimicos', name: 'Depósito de produtos químicos', items: ['Produtos rotulados', 'FISPQ/FDS disponível', 'Ventilação adequada', 'Bacia de contenção', 'Kit de emergência para vazamento', 'Acesso restrito e sinalizado', 'Chuveiro e lava-olhos (quando exigido)'] },
]

export function conformity(i: Inspection) {
  const v = Object.values(i.answers)
  const c = v.filter((a) => a === 'c').length
  const nc = v.filter((a) => a === 'nc').length
  return { c, nc, pct: c + nc ? Math.round((c / (c + nc)) * 100) : 100 }
}

// ---------------------------------------------------------------- Plano de ação
export const ACTION_STATUS: Record<string, string> = { aberta: 'Aberta', andamento: 'Em andamento', concluida: 'Concluída', cancelada: 'Cancelada' }
export const ACTION_ORIGIN: Record<string, string> = { inspecao: 'Inspeção', ocorrencia: 'Ocorrência', investigacao: 'Investigação de acidente', desvio: 'Desvio / incidente', dds: 'DDS', auditoria: 'Auditoria', outro: 'Outro' }

export const isLate = (a: ActionItem, ref = today()) => (a.status === 'aberta' || a.status === 'andamento') && !!a.due && a.due < ref

export function actionAlerts(actions: ActionItem[], ref = today()): Alert[] {
  return actions
    .filter((a) => a.status === 'aberta' || a.status === 'andamento')
    .filter((a) => a.due && daysBetween(ref, a.due) <= 7)
    .map((a) => ({
      level: a.due! < ref ? ('danger' as const) : ('warning' as const),
      kind: 'troca' as const,
      title: a.due! < ref ? 'Ação atrasada' : `Ação vence em ${daysBetween(ref, a.due!)} dias`,
      detail: `${a.what}${a.who ? ' · ' + a.who : ''} · prazo ${fmtDate(a.due)}`,
      date: a.due,
    }))
}
