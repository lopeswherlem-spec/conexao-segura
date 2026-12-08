export type ID = string

export interface Base {
  id: ID
  companyId: ID
  createdAt?: string
  updatedAt?: string
}

export interface Company {
  id: ID
  name: string
  cnpj?: string
  cnae?: string
  /** Grau de risco (1 a 4) – usado no FAP/RAT */
  rat?: number
}

export interface Unit extends Base {
  name: string
  city?: string
  /** Data de início do contador de dias sem acidente, quando não há acidente registrado */
  counterStart?: string
  /** Horas de trabalho por dia de presença (para calcular o HHT pelo efetivo). Padrão 8,8 h (44 h semanais) */
  hoursPerDay?: number
}

export type EmployeeStatus = 'ativo' | 'afastado' | 'ferias' | 'desligado'

export interface Employee extends Base {
  unitId: ID
  name: string
  cpf?: string
  role?: string
  team?: string
  phone?: string
  admission?: string
  status: EmployeeStatus
}

export type AttendanceStatus = 'presente' | 'falta' | 'atestado' | 'ferias' | 'afastado' | 'folga'

export interface Headcount extends Base {
  unitId: ID
  date: string
  entries: Record<ID, AttendanceStatus>
  notes?: string
}

export type OccurrenceType =
  | 'acidente_cpt'
  | 'acidente_spt'
  | 'primeiros_socorros'
  | 'ambiental'
  | 'patrimonial'
  | 'quase_acidente'
  | 'desvio'

export type InvolvedKind = 'proprio' | 'terceiro' | 'comunidade'

export interface Involved {
  kind: InvolvedKind
  employeeId?: ID
  name: string
  /** Empresa do terceiro */
  company?: string
  injury?: string
}

export interface Occurrence extends Base {
  unitId: ID
  date: string
  time?: string
  type: OccurrenceType
  /** legado: colaborador próprio envolvido */
  employeeId?: ID
  involved?: Involved[]
  location?: string
  description: string
  action?: string
  /** NBR 14280: data de retorno ao trabalho (acidente com afastamento) */
  returnDate?: string
  /** NBR 14280: dias perdidos informados manualmente (sobrepõe o cálculo pela data de retorno) */
  lostDays?: number
  /** NBR 14280: dias debitados (morte, incapacidade permanente) */
  debitedDays?: number
  debitedReason?: string
}

/** Horas-homem trabalhadas informadas (folha/ponto) para um mês de uma unidade */
export interface HhtMonth extends Base {
  unitId: ID
  /** AAAA-MM */
  month: string
  hours: number
  notes?: string
}

export interface DDS extends Base {
  unitId: ID
  date: string
  themeId?: string
  title: string
  nr?: string
  facilitator?: string
  participants: ID[]
  notes?: string
}

export interface EpiItem extends Base {
  name: string
  ca?: string
  caValidity?: string
  /** Vida útil em dias até a próxima troca */
  lifeDays?: number
  unitCost?: number
  stock: number
  minStock: number
}

export interface EpiDelivery extends Base {
  employeeId: ID
  epiId: ID
  date: string
  qty: number
  reason: 'admissao' | 'troca' | 'perda' | 'dano' | 'outro'
  unitCost?: number
  ca?: string
  /** Termo de entrega assinado que cobre esta entrega */
  receiptId?: ID
}

/** Termo de entrega de EPI: uma assinatura e uma foto para todos os itens entregues de uma vez */
export interface EpiReceipt extends Base {
  employeeId: ID
  date: string
  /** data e hora ISO da assinatura */
  signedAt: string
  /** assinatura desenhada na tela (PNG em data URL) */
  signature: string
  /** foto do colaborador no ato da entrega (JPEG em data URL) */
  photo?: string
  geo?: { lat: number; lng: number; acc?: number }
  deliveredBy?: string
  device?: string
  deliveryIds: ID[]
}

// ---------------------------------------------------------------- FAP e benefícios
export type Especie = '91' | '92' | '93' | '94' | '31' | '32' | 'cat_obito'

export type TimelineKind =
  | 'concessao'
  | 'alteracao_especie'
  | 'ciencia_empresa'
  | 'envio_juridico'
  | 'retorno_juridico'
  | 'protocolo_inss'
  | 'decisao'
  | 'recurso'
  | 'outro'

export interface TimelineEvent {
  id: ID
  date: string
  kind: TimelineKind
  description: string
  responsible?: string
  protocol?: string
  /** Para alteração de espécie */
  fromEspecie?: Especie
  toEspecie?: Especie
  /** Para decisão */
  outcome?: 'deferida' | 'indeferida' | 'parcial'
  documents?: string
}

export type ContestStatus = 'nao_avaliado' | 'nao_contestar' | 'em_analise' | 'com_juridico' | 'protocolada' | 'deferida' | 'indeferida' | 'em_recurso'

export interface Benefit extends Base {
  unitId?: ID
  employeeId?: ID
  employeeName: string
  nb?: string
  especie: Especie
  especieOriginal?: Especie
  cid?: string
  /** Data de início do benefício */
  dib: string
  /** Data de despacho do benefício (conta para o FAP) */
  ddb?: string
  /** Data de cessação (alta) */
  dcb?: string
  /** Data prevista de retorno / perícia */
  retornoPrevisto?: string
  /** Renda mensal inicial (R$) */
  rmi?: number
  /** Duração estimada em meses (B92, B93, B94) */
  duracaoMeses?: number
  trajeto?: boolean
  ntep?: boolean
  contestStatus: ContestStatus
  checklist?: Record<string, boolean>
  timeline: TimelineEvent[]
  notes?: string
}

/** Dados anuais do estabelecimento usados no FAP */
export interface FapYear extends Base {
  year: number
  vinculos?: number
  folha?: number
  vinculosInicio?: number
  admissoes?: number
  rescisoes?: number
}

/** FAP oficial publicado (para calibrar a projeção) */
export interface FapOfficial extends Base {
  vigencia: number
  fap?: number
  freqIdx?: number
  freqPct?: number
  gravIdx?: number
  gravPct?: number
  custoIdx?: number
  custoPct?: number
}

// ---------------------------------------------------------------- Extintores
export type ExtType = 'AP' | 'PQS-BC' | 'PQS-ABC' | 'CO2' | 'ESPUMA' | 'OUTRO'

export interface ExtInspection {
  id: ID
  date: string
  ok: boolean
  /** itens reprovados */
  failed: string[]
  responsible?: string
  notes?: string
}

export interface Extinguisher extends Base {
  unitId: ID
  number: string
  type: ExtType
  capacity?: string
  location: string
  /** Validade da recarga (manutenção nível 2) */
  rechargeDue?: string
  /** Próximo teste hidrostático (nível 3) */
  hydroDue?: string
  inspections: ExtInspection[]
  active: boolean
}

// ---------------------------------------------------------------- CIPA / CIPATR
export type CommitteeRole = 'presidente' | 'vice' | 'secretario' | 'membro'

export interface CommitteeMember {
  employeeId?: ID
  name: string
  side: 'eleito' | 'indicado'
  titular: boolean
  role: CommitteeRole
  /** Data do registro da candidatura (início da estabilidade dos eleitos) */
  candidacy?: string
  trained?: string
}

export interface Committee extends Base {
  unitId?: ID
  kind: 'CIPA' | 'CIPATR'
  electionDate?: string
  mandateStart: string
  mandateEnd: string
  members: CommitteeMember[]
  notes?: string
}

// ---------------------------------------------------------------- Rotatividade
export interface TurnoverMonth extends Base {
  unitId: ID
  /** AAAA-MM */
  month: string
  headcountStart?: number
  admissoes?: number
  /** Sem justa causa por iniciativa da empresa (inclui rescisão antecipada de contrato a prazo) */
  semJustaCausa?: number
  /** Término de contrato por prazo determinado / experiência */
  fimContrato?: number
  pedidoDemissao?: number
  justaCausa?: number
  acordo?: number
  outros?: number
}

// ---------------------------------------------------------------- Treinamentos e ASO
export interface TrainingType extends Base {
  name: string
  nr?: string
  hours?: number
  /** Validade em meses (vazio = não vence) */
  validityMonths?: number
  /** Funções que exigem este treinamento (vazio = ninguém obrigatório) */
  requiredRoles: string[]
}

export interface TrainingRecord extends Base {
  employeeId: ID
  typeId: ID
  date: string
  hours?: number
  instructor?: string
  notes?: string
}

export type AsoType = 'admissional' | 'periodico' | 'retorno' | 'mudanca' | 'demissional'

export interface Aso extends Base {
  employeeId: ID
  type: AsoType
  date: string
  result: 'apto' | 'inapto' | 'apto_restricao'
  nextDue?: string
  doctor?: string
  notes?: string
}

// ---------------------------------------------------------------- Inspeções e plano de ação
export type Answer = 'c' | 'nc' | 'na'

export interface Inspection extends Base {
  unitId: ID
  date: string
  templateId: string
  title: string
  target?: string
  inspector?: string
  answers: Record<string, Answer>
  ncNotes: Record<string, string>
  /** fotos das não conformidades, por item (JPEG reduzido) */
  ncPhotos?: Record<string, string>
  notes?: string
}

export type ActionStatus = 'aberta' | 'andamento' | 'concluida' | 'cancelada'

export interface ActionItem extends Base {
  unitId?: ID
  origin: 'inspecao' | 'ocorrencia' | 'investigacao' | 'desvio' | 'dds' | 'auditoria' | 'outro'
  originId?: ID
  originLabel?: string
  what: string
  why?: string
  how?: string
  who?: string
  due?: string
  cost?: number
  status: ActionStatus
  doneAt?: string
  evidence?: string
  /** foto do problema (ex.: não conformidade da inspeção) */
  photo?: string
  /** foto da correção */
  evidencePhoto?: string
}

// ---------------------------------------------------------------- APR e Permissões de Trabalho
export interface AprStep {
  step: string
  hazards: string
  controls: string
  /** 1 baixo · 2 médio · 3 alto */
  risk: 1 | 2 | 3
}

export interface Apr extends Base {
  unitId: ID
  number: string
  date: string
  activity: string
  location?: string
  team: ID[]
  steps: AprStep[]
  ppe: string[]
  preparedBy?: string
  approvedBy?: string
  status: 'rascunho' | 'aprovada' | 'encerrada'
}

export type PermitKind = 'geral' | 'altura' | 'pte' | 'quente' | 'eletrica' | 'escavacao' | 'icamento'

export interface Permit extends Base {
  unitId: ID
  kind: PermitKind
  number: string
  date: string
  start?: string
  end?: string
  activity: string
  location?: string
  aprId?: ID
  workers: ID[]
  issuer?: string
  supervisor?: string
  watcher?: string
  checks: Record<string, boolean>
  gas?: { o2?: number; lie?: number; h2s?: number; co?: number; time?: string }
  status: 'aberta' | 'encerrada' | 'cancelada'
  closedAt?: string
  notes?: string
}

// ---------------------------------------------------------------- Investigação de acidentes
export type Ishikawa6M = 'metodo' | 'mao_obra' | 'maquina' | 'material' | 'meio_ambiente' | 'medida'
export type CauseKind = 'imediata' | 'contribuinte' | 'raiz'

export interface Witness {
  name: string
  role?: string
  statement: string
}

export interface Investigation extends Base {
  occurrenceId: ID
  unitId: ID
  openedAt: string
  deadline: string
  status: 'aberta' | 'em_analise' | 'concluida'
  /** comissão / equipe de investigação */
  team: string[]
  /** o que aconteceu, em ordem cronológica */
  narrative?: string
  /** tarefa que estava sendo feita, condições do local, clima, turno */
  context?: string
  witnesses: Witness[]
  /** escala 1 a 5 */
  severityReal: number
  severityPotential: number
  probability: number
  ishikawa: Record<Ishikawa6M, string[]>
  /** problema que abre os 5 porquês */
  problem?: string
  whys: string[]
  causes: { text: string; kind: CauseKind }[]
  lessons?: string
  concludedAt?: string
  approvedBy?: string
}

export interface Collections {
  units: Unit
  employees: Employee
  headcounts: Headcount
  occurrences: Occurrence
  dds: DDS
  epis: EpiItem
  epiDeliveries: EpiDelivery
  epiReceipts: EpiReceipt
  benefits: Benefit
  fapYears: FapYear
  fapOfficial: FapOfficial
  extinguishers: Extinguisher
  committees: Committee
  turnover: TurnoverMonth
  trainingTypes: TrainingType
  trainings: TrainingRecord
  asos: Aso
  inspections: Inspection
  actions: ActionItem
  aprs: Apr
  permits: Permit
  investigations: Investigation
  hht: HhtMonth
}

export type CollectionName = keyof Collections

export const COLLECTIONS: CollectionName[] = [
  'units',
  'employees',
  'headcounts',
  'occurrences',
  'dds',
  'epis',
  'epiDeliveries',
  'epiReceipts',
  'benefits',
  'fapYears',
  'fapOfficial',
  'extinguishers',
  'committees',
  'turnover',
  'trainingTypes',
  'trainings',
  'asos',
  'inspections',
  'actions',
  'aprs',
  'permits',
  'investigations',
  'hht',
]
