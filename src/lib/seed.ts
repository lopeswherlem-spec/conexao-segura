import type { Company, DDS, Employee, EpiDelivery, EpiItem, Headcount, Occurrence, Unit } from './types'
import { addDays, today } from './util'
import { DDS_THEMES } from './ddsThemes'

/** Dados fictícios para o ambiente de demonstração. */
export function seedDemo() {
  const t = today()
  const companyId = 'demo-empresa'
  const companies: Company[] = [
    { id: companyId, name: 'Empresa Demonstração SST', cnpj: '00.000.000/0001-00', cnae: '0210-1/07', rat: 3 },
  ]
  const units: Unit[] = [
    { id: 'u1', companyId, name: 'Frente Norte', city: 'São Mateus/ES', counterStart: addDays(t, -400) },
    { id: 'u2', companyId, name: 'Viveiro Central', city: 'Aracruz/ES', counterStart: addDays(t, -400) },
  ]
  const first = ['Carlos', 'Ana', 'João', 'Marcos', 'Pedro', 'Luiz', 'José', 'Rafael', 'Paulo', 'Bruno', 'Maria', 'Tiago', 'Sérgio', 'André', 'Lucas', 'Fernanda', 'Diego', 'Márcio']
  const last = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Costa', 'Ferreira', 'Almeida', 'Rodrigues', 'Gomes']
  const roles = ['Operador de motosserra', 'Ajudante florestal', 'Operador de máquinas', 'Motorista', 'Encarregado', 'Viveirista']
  const employees: Employee[] = []
  for (let i = 0; i < 24; i++) {
    const unitId = i < 16 ? 'u1' : 'u2'
    employees.push({
      id: `e${i + 1}`,
      companyId,
      unitId,
      name: `${first[i % first.length]} ${last[(i * 3) % last.length]} ${last[(i * 7 + 1) % last.length]}`,
      role: unitId === 'u2' ? 'Viveirista' : roles[i % 5],
      team: unitId === 'u2' ? 'Viveiro' : i % 2 ? 'Equipe Corte' : 'Equipe Baldeio',
      admission: addDays(t, -60 - i * 37),
      status: i === 5 ? 'afastado' : i === 9 ? 'ferias' : 'ativo',
      cpf: '',
    })
  }
  const occurrences: Occurrence[] = [
    { id: 'o1', companyId, unitId: 'u1', date: addDays(t, -187), type: 'acidente_cpt', employeeId: 'e6', description: 'Corte na perna durante traçamento com motosserra.', action: 'Reciclagem de operação de motosserra e troca de calças de proteção.' },
    { id: 'o2', companyId, unitId: 'u1', date: addDays(t, -40), type: 'acidente_spt', employeeId: 'e3', description: 'Entorse de tornozelo em terreno irregular.' },
    { id: 'o3', companyId, unitId: 'u1', date: addDays(t, -20), type: 'quase_acidente', description: 'Galho caiu próximo ao ajudante durante derrubada.' },
    { id: 'o4', companyId, unitId: 'u1', date: addDays(t, -12), type: 'desvio', description: 'Ajudante sem perneira na roçada.' },
    { id: 'o5', companyId, unitId: 'u1', date: addDays(t, -9), type: 'desvio', description: 'Abastecimento de motosserra com motor quente.' },
    { id: 'o6', companyId, unitId: 'u2', date: addDays(t, -5), type: 'primeiros_socorros', description: 'Pequeno corte na mão com tesoura de poda.' },
    { id: 'o7', companyId, unitId: 'u2', date: addDays(t, -3), type: 'desvio', description: 'Produto químico sem rótulo na bancada.' },
  ]
  const epis: EpiItem[] = [
    { id: 'p1', companyId, name: 'Capacete com viseira e abafador', ca: '31469', caValidity: addDays(t, 300), lifeDays: 365, unitCost: 189.9, stock: 6, minStock: 4 },
    { id: 'p2', companyId, name: 'Calça de proteção para motosserra', ca: '40122', caValidity: addDays(t, 25), lifeDays: 180, unitCost: 420, stock: 2, minStock: 3 },
    { id: 'p3', companyId, name: 'Luva de vaqueta', ca: '28776', caValidity: addDays(t, 500), lifeDays: 30, unitCost: 18.5, stock: 40, minStock: 20 },
    { id: 'p4', companyId, name: 'Botina de segurança', ca: '37455', caValidity: addDays(t, -10), lifeDays: 180, unitCost: 129, stock: 8, minStock: 5 },
    { id: 'p5', companyId, name: 'Perneira de proteção', ca: '35210', caValidity: addDays(t, 700), lifeDays: 365, unitCost: 65, stock: 0, minStock: 4 },
    { id: 'p6', companyId, name: 'Protetor auricular tipo plug', ca: '19578', caValidity: addDays(t, 900), lifeDays: 15, unitCost: 2.4, stock: 150, minStock: 50 },
  ]
  const epiDeliveries: EpiDelivery[] = []
  let n = 0
  for (const e of employees.slice(0, 16)) {
    for (const p of epis) {
      const back = p.lifeDays ? Math.max(1, Math.round(p.lifeDays * (0.3 + ((n * 37) % 80) / 100))) : 30
      epiDeliveries.push({ id: `d${++n}`, companyId, employeeId: e.id, epiId: p.id, date: addDays(t, -back), qty: 1, reason: 'troca', unitCost: p.unitCost, ca: p.ca })
    }
  }
  const dds: DDS[] = []
  const team1 = employees.filter((e) => e.unitId === 'u1').map((e) => e.id)
  for (let i = 0; i < 14; i++) {
    const th = DDS_THEMES[(i * 5) % DDS_THEMES.length]
    dds.push({ id: `dds${i}`, companyId, unitId: 'u1', date: addDays(t, -i * 2 - 1), themeId: th.id, title: th.title, nr: th.nr, facilitator: 'Técnico de Segurança', participants: team1.filter((_, j) => (j + i) % 7 !== 0) })
  }
  const headcounts: Headcount[] = []
  for (let back = 1; back <= 5; back++) {
    const entries: Headcount['entries'] = {}
    employees.forEach((e, i) => {
      entries[e.id] = e.status === 'afastado' ? 'afastado' : e.status === 'ferias' ? 'ferias' : (i + back) % 11 === 0 ? 'falta' : (i + back) % 13 === 0 ? 'atestado' : 'presente'
    })
    for (const u of units) {
      const ent: Headcount['entries'] = {}
      employees.filter((e) => e.unitId === u.id).forEach((e) => (ent[e.id] = entries[e.id]))
      headcounts.push({ id: `hc-${u.id}-${back}`, companyId, unitId: u.id, date: addDays(t, -back), entries: ent })
    }
  }
  return { companies, units, employees, occurrences, epis, epiDeliveries, dds, headcounts }
}
