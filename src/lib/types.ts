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

export interface Collections {
  units: Unit
  employees: Employee
  headcounts: Headcount
  occurrences: Occurrence
  dds: DDS
  epis: EpiItem
  epiDeliveries: EpiDelivery
  benefits: Benefit
  fapYears: FapYear
  fapOfficial: FapOfficial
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
  'benefits',
  'fapYears',
  'fapOfficial',
]
