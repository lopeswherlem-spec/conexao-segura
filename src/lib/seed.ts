import type { HhtMonth, Investigation, ActionItem, Apr, Aso, Inspection, Permit, TrainingRecord, TrainingType, Benefit, Committee, Extinguisher, TurnoverMonth, Company, DDS, Employee, EpiDelivery, EpiItem, FapOfficial, FapYear, Headcount, Occurrence, Unit } from './types'
import { addDays, today } from './util'
import { DDS_THEMES } from './ddsThemes'
import { addMonths, DEFAULT_TRAININGS, INSPECTION_TEMPLATES } from './people'
import { APR_TEMPLATES, PERMIT_CHECKS } from './permits'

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
    { id: 'o1', companyId, unitId: 'u1', date: addDays(t, -187), type: 'acidente_cpt', employeeId: 'e6', returnDate: addDays(t, -151), description: 'Corte na perna durante traçamento com motosserra.', action: 'Reciclagem de operação de motosserra e troca de calças de proteção.' },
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
  const extinguishers: Extinguisher[] = [
    { id: 'x1', companyId, unitId: 'u1', number: '01', type: 'PQS-ABC', capacity: '6 kg', location: 'Ônibus de apoio – frente de corte', rechargeDue: addDays(t, 200), hydroDue: addDays(t, 900), active: true, inspections: [{ id: 'xi1', date: addDays(t, -10), ok: true, failed: [], responsible: 'Técnico de Segurança' }] },
    { id: 'x2', companyId, unitId: 'u1', number: '02', type: 'PQS-BC', capacity: '4 kg', location: 'Trator florestal TF-03', rechargeDue: addDays(t, 18), hydroDue: addDays(t, 400), active: true, inspections: [{ id: 'xi2', date: addDays(t, -12), ok: true, failed: [], responsible: 'Técnico de Segurança' }] },
    { id: 'x3', companyId, unitId: 'u1', number: '03', type: 'AP', capacity: '10 L', location: 'Container de apoio / refeitório', rechargeDue: addDays(t, -6), hydroDue: addDays(t, 1200), active: true, inspections: [{ id: 'xi3', date: addDays(t, -40), ok: true, failed: [] }] },
    { id: 'x4', companyId, unitId: 'u2', number: '04', type: 'CO2', capacity: '6 kg', location: 'Casa de bombas', rechargeDue: addDays(t, 150), hydroDue: addDays(t, 45), active: true, inspections: [{ id: 'xi4', date: addDays(t, -3), ok: false, failed: ['Sinalização de parede e piso'], responsible: 'Brigadista' }] },
    { id: 'x5', companyId, unitId: 'u2', number: '05', type: 'PQS-ABC', capacity: '6 kg', location: 'Depósito de defensivos', rechargeDue: addDays(t, 300), hydroDue: addDays(t, 1500), active: true, inspections: [{ id: 'xi5', date: addDays(t, -5), ok: true, failed: [] }] },
  ]
  const mStart = addDays(t, -150)
  const committees: Committee[] = [
    {
      id: 'c1', companyId, unitId: 'u1', kind: 'CIPATR', electionDate: addDays(mStart, -20), mandateStart: mStart, mandateEnd: addDays(mStart, 729),
      members: [
        { employeeId: 'e5', name: nm('e5'), side: 'indicado', titular: true, role: 'presidente', trained: addDays(mStart, -5) },
        { employeeId: 'e1', name: nm('e1'), side: 'eleito', titular: true, role: 'vice', candidacy: addDays(mStart, -50), trained: addDays(mStart, -5) },
        { employeeId: 'e7', name: nm('e7'), side: 'eleito', titular: true, role: 'membro', candidacy: addDays(mStart, -48), trained: addDays(mStart, -5) },
        { employeeId: 'e9', name: nm('e9'), side: 'eleito', titular: false, role: 'membro', candidacy: addDays(mStart, -45) },
        { employeeId: 'e12', name: nm('e12'), side: 'indicado', titular: true, role: 'secretario', trained: addDays(mStart, -5) },
      ],
    },
    {
      id: 'c2', companyId, unitId: 'u2', kind: 'CIPA', electionDate: addDays(t, -330), mandateStart: addDays(t, -310), mandateEnd: addDays(t, 54),
      members: [
        { employeeId: 'e17', name: nm('e17'), side: 'indicado', titular: true, role: 'presidente', trained: addDays(t, -315) },
        { employeeId: 'e19', name: nm('e19'), side: 'eleito', titular: true, role: 'vice', candidacy: addDays(t, -360), trained: addDays(t, -315) },
        { employeeId: 'e21', name: nm('e21'), side: 'eleito', titular: false, role: 'membro', candidacy: addDays(t, -358), trained: addDays(t, -315) },
      ],
    },
    {
      id: 'c0', companyId, unitId: 'u2', kind: 'CIPA', electionDate: addDays(t, -700), mandateStart: addDays(t, -675), mandateEnd: addDays(t, -311),
      members: [{ employeeId: 'e20', name: nm('e20'), side: 'eleito', titular: true, role: 'vice', candidacy: addDays(t, -720), trained: addDays(t, -680) }],
    },
  ]
  const turnover: TurnoverMonth[] = []
  const curMonth = Number(t.slice(5, 7))
  for (const yr of [y - 2, y - 1, y]) {
    for (let m = 1; m <= 12; m++) {
      if (yr === y && m >= curMonth) break
      for (const [u, base] of [['u1', 150], ['u2', 40]] as const) {
        const k = (m * 7 + yr + (u === 'u1' ? 0 : 3)) % 9
        turnover.push({
          id: `to-${u}-${yr}-${m}`, companyId, unitId: u, month: `${yr}-${String(m).padStart(2, '0')}`,
          headcountStart: base + ((m + yr) % 6), admissoes: u === 'u1' ? 4 + (k % 5) : 1 + (k % 2),
          semJustaCausa: u === 'u1' ? 2 + (k % 3) : k % 2, fimContrato: u === 'u1' ? 1 + (k % 2) : 0, pedidoDemissao: k % 3 === 0 ? 1 : 0, justaCausa: k === 4 ? 1 : 0,
        })
      }
    }
  }
  // ------------------------------------------------ treinamentos e ASO
  const trainingTypes: TrainingType[] = DEFAULT_TRAININGS.map((x, i) => ({ ...x, id: `tt${i + 1}`, companyId }))
  const trainings: TrainingRecord[] = []
  const asos: Aso[] = []
  employees.forEach((e, i) => {
    trainingTypes.forEach((tt, k) => {
      const req = tt.requiredRoles.includes('*') || tt.requiredRoles.includes(e.role ?? '')
      if (!req) return
      if ((i + k) % 7 === 3) return // alguns faltando
      const ago = tt.validityMonths && (i + k) % 5 === 0 ? tt.validityMonths * 30 + 10 : 30 + ((i * 13 + k * 17) % 200)
      trainings.push({ id: `tr${i}-${k}`, companyId, employeeId: e.id, typeId: tt.id, date: addDays(t, -ago), hours: tt.hours, instructor: 'Técnico de Segurança' })
    })
    if (i % 9 === 4) return // sem ASO
    const date = addDays(t, -(i % 6 === 0 ? 380 : 40 + i * 11))
    asos.push({ id: `aso${i}`, companyId, employeeId: e.id, type: i % 4 === 0 ? 'admissional' : 'periodico', date, result: i === 11 ? 'apto_restricao' : 'apto', nextDue: addMonths(date, 12), doctor: 'Dra. Médica do Trabalho' })
  })

  // ------------------------------------------------ inspeções e plano de ação
  const tpl = (id: string) => INSPECTION_TEMPLATES.find((x) => x.id === id)!
  const mkInsp = (id: string, unitId: string, days: number, templateId: string, target: string, ncIdx: number[]): Inspection => {
    const tp = tpl(templateId)
    const answers: Record<string, 'c' | 'nc' | 'na'> = {}
    const ncNotes: Record<string, string> = {}
    tp.items.forEach((it, k) => {
      answers[it] = ncIdx.includes(k) ? 'nc' : 'c'
      if (ncIdx.includes(k)) ncNotes[it] = 'Corrigir conforme plano de ação.'
    })
    return { id, companyId, unitId, date: addDays(t, -days), templateId, title: tp.name, target, inspector: 'Técnico de Segurança', answers, ncNotes }
  }
  const inspections: Inspection[] = [
    mkInsp('in1', 'u1', 3, 'frente', 'Frente Norte · Talhão 12', [7, 9]),
    mkInsp('in2', 'u1', 10, 'veiculo', 'Ônibus ABC-1234', [5]),
    mkInsp('in3', 'u1', 18, 'maquina', 'Motosserra MS-07', []),
    mkInsp('in4', 'u2', 7, 'quimicos', 'Depósito do viveiro', [0, 4]),
    mkInsp('in5', 'u1', 40, 'alojamento', 'Alojamento Fazenda Boa Vista', [2]),
  ]
  const actions: ActionItem[] = [
    { id: 'ac1', companyId, unitId: 'u1', origin: 'inspecao', originId: 'in1', originLabel: 'Inspeção Frente Norte', what: 'Instalar sanitário químico na Frente Norte', why: 'NR-31: instalação sanitária na frente de trabalho', who: 'Encarregado de campo', due: addDays(t, 5), status: 'andamento', createdAt: addDays(t, -3) },
    { id: 'ac2', companyId, unitId: 'u1', origin: 'inspecao', originId: 'in1', originLabel: 'Inspeção Frente Norte', what: 'Providenciar rádio de comunicação para a equipe de corte', who: 'Supervisor', due: addDays(t, -2), status: 'aberta', createdAt: addDays(t, -3) },
    { id: 'ac3', companyId, unitId: 'u1', origin: 'inspecao', originId: 'in2', originLabel: 'Inspeção ônibus', what: 'Recarregar extintor do ônibus ABC-1234', who: 'Manutenção', due: addDays(t, -5), status: 'concluida', doneAt: addDays(t, -7), evidence: 'Nota fiscal da recarga', cost: 85, createdAt: addDays(t, -10) },
    { id: 'ac4', companyId, unitId: 'u2', origin: 'desvio', originId: 'o7', originLabel: 'Produto sem rótulo', what: 'Rotular todos os frascos e treinar equipe do viveiro', who: 'Líder do viveiro', due: addDays(t, 10), status: 'aberta', createdAt: addDays(t, -3) },
    { id: 'ac5', companyId, unitId: 'u1', origin: 'ocorrencia', originId: 'o8', originLabel: 'Atropelamento de motociclista', what: 'Placas de saída de veículos e vigia na estrada', who: 'Coordenação de transporte', due: addDays(t, -20), status: 'concluida', doneAt: addDays(t, -25), cost: 1200, createdAt: addDays(t, -32) },
  ]

  // ------------------------------------------------ APR e permissões
  const team = employees.filter((e) => e.unitId === 'u1').slice(0, 4).map((e) => e.id)
  const at = APR_TEMPLATES[0]
  const aprs: Apr[] = [
    { id: 'apr1', companyId, unitId: 'u1', number: 'APR-001', date: addDays(t, -1), activity: at.name, location: 'Frente Norte · Talhão 12', team, steps: at.steps, ppe: at.ppe, preparedBy: 'Técnico de Segurança', approvedBy: 'Supervisor de campo', status: 'aprovada' },
  ]
  const allOk = (k: keyof typeof PERMIT_CHECKS) => Object.fromEntries(PERMIT_CHECKS[k].map((c) => [c, true]))
  const permits: Permit[] = [
    { id: 'pt1', companyId, unitId: 'u1', kind: 'geral', number: 'PT-001', date: t, start: '07:00', end: '16:00', activity: 'Corte florestal com motosserra', location: 'Frente Norte · Talhão 12', aprId: 'apr1', workers: team, issuer: 'Técnico de Segurança', supervisor: 'Supervisor de campo', checks: allOk('geral'), status: 'aberta' },
    { id: 'pt2', companyId, unitId: 'u2', kind: 'pte', number: 'PTE-001', date: addDays(t, -4), start: '08:00', end: '10:00', activity: 'Limpeza interna da caixa d’água do viveiro', location: 'Viveiro', workers: employees.filter((e) => e.unitId === 'u2').slice(0, 2).map((e) => e.id), issuer: 'Técnico de Segurança', supervisor: 'Líder do viveiro', watcher: 'Vigia treinado', checks: allOk('pte'), gas: { o2: 20.8, lie: 0, h2s: 0, co: 2, time: '07:50' }, status: 'encerrada', closedAt: addDays(t, -4) },
  ]

  const investigations: Investigation[] = [
    {
      id: 'inv1', companyId, occurrenceId: 'o8', unitId: 'u1', openedAt: addDays(t, -32), deadline: addDays(t, -22), status: 'concluida', concludedAt: addDays(t, -24),
      team: ['Técnico de Segurança', 'Supervisor de transporte', 'Representante da CIPA', 'Motorista experiente'],
      narrative: 'Às 16h40, o caminhão de baldeio saiu do talhão carregado para a estrada vicinal. A saída fica após uma curva, sem visibilidade. Um motociclista morador da região vinha pela estrada e colidiu com a lateral do caminhão.',
      context: 'Fim de turno, horário de maior movimento na estrada (saída da escola e do trabalho). Estrada de terra com poeira. Sem sinalização de saída de veículos.',
      witnesses: [{ name: 'Ajudante de baldeio', role: 'Ajudante florestal', statement: 'O caminhão parou na saída, mas a poeira e a curva não deixavam ver quem vinha.' }],
      severityReal: 3, severityPotential: 5, probability: 4,
      ishikawa: {
        metodo: ['Sem procedimento de saída para a estrada', 'Sem vigia/sinaleiro'],
        mao_obra: ['Motorista terceirizado sem integração sobre a rota'],
        maquina: ['Caminhão sem câmera lateral'],
        material: [],
        meio_ambiente: ['Curva sem visibilidade', 'Poeira', 'Horário de pico na estrada'],
        medida: ['Rota não avaliada na APR de transporte'],
      },
      problem: 'Caminhão de baldeio atingiu motociclista na saída do talhão',
      whys: ['O motorista não viu o motociclista', 'A saída fica após uma curva e havia poeira', 'O ponto de saída foi escolhido só pela distância da carga', 'A APR de transporte não avalia a interface com a estrada pública', 'O modelo de APR não tem item de tráfego externo'],
      causes: [
        { kind: 'imediata', text: 'Saída de veículo sem visibilidade e sem sinaleiro' },
        { kind: 'contribuinte', text: 'Horário de pico e poeira' },
        { kind: 'raiz', text: 'APR de transporte não avalia a interface com a estrada pública' },
      ],
      lessons: 'Toda saída de talhão para estrada pública precisa de avaliação de visibilidade, sinalização e, em horário de pico, sinaleiro.',
      approvedBy: 'Gerente de operações',
    },
  ]
  actions.find((a) => a.id === 'ac5')!.origin = 'investigacao'
  actions.find((a) => a.id === 'ac5')!.originId = 'inv1'

  const hht: HhtMonth[] = [1, 2, 3].flatMap((k) => {
    const d = new Date(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1 - k, 1)
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return [
      { id: `hht-u1-${month}`, companyId, unitId: 'u1', month, hours: 2780 + k * 37 },
      { id: `hht-u2-${month}`, companyId, unitId: 'u2', month, hours: 1395 + k * 21 },
    ]
  })

  return { hht, investigations, companies, units, employees, occurrences, epis, epiDeliveries, dds, headcounts, benefits, fapYears, fapOfficial, extinguishers, committees, turnover, trainingTypes, trainings, asos, inspections, actions, aprs, permits }
}
