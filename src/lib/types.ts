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
  | 'quase_acidente'
  | 'desvio'

export interface Occurrence extends Base {
  unitId: ID
  date: string
  type: OccurrenceType
  employeeId?: ID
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

export interface Collections {
  units: Unit
  employees: Employee
  headcounts: Headcount
  occurrences: Occurrence
  dds: DDS
  epis: EpiItem
  epiDeliveries: EpiDelivery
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
]
