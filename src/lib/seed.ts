import type { Benefit, Company, DDS, Employee, EpiDelivery, EpiItem, FapOfficial, FapYear, Headcount, Occurrence, Unit } from './types'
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
    { id: 'o2', companyId, unitId: 'u1', date: addDays(t, -40), type: 'acidente_spt', employeeId: 'e3', involved: [{ kind: 'proprio', employeeId: 'e3', name: '', injury: 'Entorse de tornozelo' }], description: 'Entorse de tornozelo em terreno irregular.' },
    { id: 'o11', companyId, unitId: 'u1', date: addDays(t, -2), type: 'desvio', description: 'Operador sem viseira durante traçamento.' },
    { id: 'o12', companyId, unitId: 'u1', date: addDays(t, -6), type: 'quase_acidente', description: 'Trator deslizou em rampa molhada, sem contato com pessoas.' },
    { id: 'o3', companyId, unitId: 'u1', date: addDays(t, -20), type: 'quase_acidente', description: 'Galho caiu próximo ao ajudante durante derrubada.' },
    { id: 'o8', companyId, unitId: 'u1', date: addDays(t, -33), time: '16:40', type: 'acidente_spt', location: 'Estrada vicinal de acesso à Frente Norte', description: 'Caminhão de baldeio atingiu motociclista morador da região na saída do talhão. Motorista terceirizado e motociclista com escoriações.', action: 'Sinalização de saída de veículos e vigia na estrada nos horários de pico.', involved: [ { kind: 'terceiro', name: 'Roberto Lima', company: 'Transportes Demo Ltda', injury: 'Escoriações no braço' }, { kind: 'comunidade', name: 'Morador da região (motociclista)', injury: 'Escoriações e fratura no punho' } ] },
    { id: 'o9', companyId, unitId: 'u2', date: addDays(t, -15), type: 'ambiental', location: 'Área de preparo de calda', description: 'Vazamento de cerca de 20 litros de óleo hidráulico no solo.', action: 'Contenção com kit de emergência e remoção do solo contaminado.' },
    { id: 'o10', companyId, unitId: 'u1', date: addDays(t, -8), type: 'patrimonial', description: 'Tombamento de carreta florestal em curva, sem vítimas.', action: 'Revisão do plano de rotas.' },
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
  // nome real do colaborador no envolvido legado
  for (const o of occurrences) for (const i of o.involved ?? []) if (i.employeeId) i.name = employees.find((e) => e.id === i.employeeId)?.name ?? ''

  const y = Number(t.slice(0, 4))
  const fapYears: FapYear[] = [y - 3, y - 2, y - 1, y, y + 1].map((yr, i) => ({
    id: `fy${yr}`,
    companyId,
    year: yr,
    vinculos: 180 + i * 10,
    folha: (180 + i * 10) * 12 * 3100,
    vinculosInicio: 175 + i * 10,
    admissoes: 60 + i * 8,
    rescisoes: 52 + i * 6,
  }))
  const fapOfficial: FapOfficial[] = [{ id: 'fo1', companyId, vigencia: y, fap: 0.8231, freqIdx: 11.1111, freqPct: 38.5, gravIdx: 1.6667, gravPct: 40.2, custoIdx: 0.9876, custoPct: 35.1 }]
  const nm = (id: string) => employees.find((e) => e.id === id)?.name ?? ''
  const benefits: Benefit[] = [
    {
      id: 'b1', companyId, unitId: 'u1', employeeId: 'e6', employeeName: nm('e6'), nb: '6123456789', especie: '91', cid: 'S81.8', dib: addDays(t, -170), ddb: addDays(t, -160), retornoPrevisto: addDays(t, 10), rmi: 2450, contestStatus: 'nao_contestar',
      timeline: [
        { id: 't1', date: addDays(t, -187), kind: 'concessao', description: 'CAT emitida pela empresa no dia do acidente (corte com motosserra).', responsible: 'SESMT' },
        { id: 't2', date: addDays(t, -160), kind: 'ciencia_empresa', description: 'Concessão do B91 vista no eSocial.', responsible: 'RH' },
        { id: 't3', date: addDays(t, -158), kind: 'retorno_juridico', description: 'Acidente típico com CAT: nexo reconhecido, não há base para contestar.', responsible: 'Jurídico' },
      ],
    },
    {
      id: 'b2', companyId, unitId: 'u1', employeeId: 'e11', employeeName: nm('e11'), nb: '6198765432', especie: '91', especieOriginal: '31', cid: 'M54.5', dib: addDays(t, -25), ddb: addDays(t, -12), retornoPrevisto: addDays(t, 35), rmi: 2100, ntep: true, contestStatus: 'com_juridico',
      checklist: { nexo_so_epidemiologico: true, aso_sem_queixa: true, epi_treinamento: true, fora_empresa: true },
      timeline: [
        { id: 't4', date: addDays(t, -25), kind: 'concessao', description: 'Afastamento pedido como B31 (lombalgia).' },
        { id: 't5', date: addDays(t, -12), kind: 'alteracao_especie', fromEspecie: '31', toEspecie: '91', description: 'INSS aplicou o NTEP (CID M54.5 × CNAE 0210-1/07) e converteu para B91.' },
        { id: 't6', date: addDays(t, -9), kind: 'ciencia_empresa', description: 'Empresa soube pela consulta no Meu INSS Empregador.', responsible: 'Ana (RH)' },
        { id: 't7', date: addDays(t, -8), kind: 'envio_juridico', description: 'Enviado com ASOs, PGR, fichas de EPI e treinamentos.', responsible: 'Técnico de Segurança', documents: 'ASOs.pdf, PGR.pdf, fichas EPI.pdf' },
      ],
    },
    {
      id: 'b3', companyId, unitId: 'u2', employeeId: 'e18', employeeName: nm('e18'), nb: '6011122233', especie: '94', cid: 'S62.6', dib: `${y - 1}-03-10`, ddb: `${y - 1}-03-22`, rmi: 760, duracaoMeses: 300, contestStatus: 'nao_avaliado',
      timeline: [{ id: 't8', date: `${y - 1}-03-25`, kind: 'ciencia_empresa', description: 'Auxílio-acidente concedido após consolidação de fratura no dedo.' }],
    },
    {
      id: 'b4', companyId, unitId: 'u1', employeeId: 'e2', employeeName: nm('e2'), nb: '6055544433', especie: '31', cid: 'J11', dib: addDays(t, -6), retornoPrevisto: addDays(t, 4), rmi: 1900, contestStatus: 'nao_avaliado', timeline: [],
    },
  ]
  return { companies, units, employees, occurrences, epis, epiDeliveries, dds, headcounts, benefits, fapYears, fapOfficial }
}
