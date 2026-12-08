import type { AprStep, Employee, Permit, PermitKind, TrainingRecord, TrainingType } from './types'
import { trainingStatus } from './people'
import type { Alert } from './rules'
import { fmtDate, normalize, today } from './util'

export const PERMIT_LABEL: Record<PermitKind, string> = {
  geral: 'PT geral',
  altura: 'PT trabalho em altura (NR-35)',
  pte: 'PET/PTE espaço confinado (NR-33)',
  quente: 'PT trabalho a quente',
  eletrica: 'PT serviço em eletricidade (NR-10)',
  escavacao: 'PT escavação',
  icamento: 'PT içamento de cargas',
}

/** NR cujo treinamento os executantes precisam ter em dia */
export const PERMIT_NR: Partial<Record<PermitKind, string>> = { altura: 'NR-35', pte: 'NR-33', eletrica: 'NR-10' }

export const PERMIT_CHECKS: Record<PermitKind, string[]> = {
  geral: ['APR da atividade revisada com a equipe', 'Área isolada e sinalizada', 'EPIs adequados e inspecionados', 'Ferramentas e equipamentos inspecionados', 'Equipe treinada e autorizada', 'Meio de comunicação de emergência disponível'],
  altura: ['ASO com aptidão para trabalho em altura', 'Treinamento NR-35 válido', 'Cinto paraquedista, talabarte e trava-quedas inspecionados', 'Ponto de ancoragem definido e resistente', 'Área abaixo isolada', 'Plano de resgate definido', 'Condições climáticas adequadas (sem chuva, vento forte ou raios)'],
  pte: ['Espaço identificado e sinalizado', 'Bloqueio e etiquetagem de energias e fluidos', 'Ventilação/exaustão instalada', 'Medição de gases antes da entrada', 'Vigia designado e treinado, sem outra função', 'Equipe de resgate e equipamentos disponíveis', 'Treinamento NR-33 válido', 'Comunicação entre vigia e entrantes'],
  quente: ['Materiais inflamáveis removidos ou protegidos (raio de 10 m)', 'Extintor próximo e válido', 'Observador de incêndio designado', 'Biombos/anteparos instalados', 'Cilindros com válvula corta-chama', 'Ronda de 30 min após o término'],
  eletrica: ['Circuito desenergizado', 'Bloqueio e etiquetagem aplicados', 'Ausência de tensão testada', 'Aterramento temporário instalado', 'Treinamento NR-10 válido', 'Ferramentas isoladas e EPI para arco elétrico'],
  escavacao: ['Interferências subterrâneas verificadas', 'Escoramento ou talude acima de 1,25 m', 'Material escavado afastado da borda', 'Escada de acesso', 'Sinalização e proteção contra queda', 'Drenagem em caso de chuva'],
  icamento: ['Plano de rigging para cargas críticas', 'Operador habilitado', 'Acessórios de içamento inspecionados', 'Área isolada sob a carga', 'Sinaleiro designado', 'Vento dentro do limite do equipamento'],
}

/** Limites de referência para entrada em espaço confinado */
export const GAS_LIMITS = { o2: [19.5, 23], lie: 10, h2s: 8, co: 39 }

export function gasOk(g?: Permit['gas']) {
  if (!g) return undefined
  const fails: string[] = []
  if (g.o2 !== undefined && (g.o2 < GAS_LIMITS.o2[0] || g.o2 > GAS_LIMITS.o2[1])) fails.push('O₂ fora de 19,5–23%')
  if (g.lie !== undefined && g.lie >= GAS_LIMITS.lie) fails.push('LIE ≥ 10%')
  if (g.h2s !== undefined && g.h2s > GAS_LIMITS.h2s) fails.push('H₂S acima de 8 ppm')
  if (g.co !== undefined && g.co > GAS_LIMITS.co) fails.push('CO acima de 39 ppm')
  return fails
}

/** Executantes sem o treinamento exigido em dia */
export function trainingGaps(p: Permit, employees: Employee[], types: TrainingType[], records: TrainingRecord[]) {
  const nr = PERMIT_NR[p.kind]
  if (!nr) return []
  const ts = types.filter((t) => normalize(t.nr ?? '').includes(normalize(nr)))
  if (!ts.length) return []
  return p.workers
    .map((id) => employees.find((e) => e.id === id))
    .filter((e): e is Employee => !!e)
    .filter((e) => !ts.some((t) => { const s = trainingStatus(t, e, records); return s.state === 'ok' || s.state === 'vencendo' }))
    .map((e) => `${e.name} sem ${nr} válido`)
}

export function permitAlerts(permits: Permit[], ref = today()): Alert[] {
  return permits
    .filter((p) => p.status === 'aberta' && p.date < ref)
    .map((p) => ({ level: 'warning' as const, kind: 'troca' as const, title: `Permissão aberta de dia anterior: ${p.number}`, detail: `${PERMIT_LABEL[p.kind]} · ${p.activity} · ${fmtDate(p.date)}. Encerre ou cancele.`, date: p.date }))
}

// ---------------------------------------------------------------- APR
export const RISK_LABEL = { 1: 'Baixo', 2: 'Médio', 3: 'Alto' } as const

export const APR_TEMPLATES: { name: string; steps: AprStep[]; ppe: string[] }[] = [
  {
    name: 'Corte florestal com motosserra',
    ppe: ['Capacete com viseira e abafador', 'Calça de proteção para motosserra', 'Botina com biqueira', 'Luva de vaqueta', 'Perneira'],
    steps: [
      { step: 'Deslocamento até a frente', hazards: 'Terreno irregular, animais peçonhentos', controls: 'Botina e perneira, atenção ao caminhar, kit de primeiros socorros', risk: 2 },
      { step: 'Abastecimento da motosserra', hazards: 'Combustível, incêndio', controls: 'Motor frio, funil, local afastado de fontes de ignição, extintor', risk: 2 },
      { step: 'Derrubada da árvore', hazards: 'Queda da árvore, galhos soltos, rebote', controls: 'Rota de fuga, distância de 2 alturas da árvore, corte direcional, freio de corrente', risk: 3 },
      { step: 'Desgalhamento e traçamento', hazards: 'Corte nas pernas, rebote, tensão no tronco', controls: 'Calça anticorte, posição firme, não cortar com a ponta do sabre', risk: 3 },
    ],
  },
  {
    name: 'Aplicação de defensivos agrícolas',
    ppe: ['Macacão hidrorrepelente', 'Respirador com filtro', 'Viseira', 'Luva nitrílica', 'Bota de PVC'],
    steps: [
      { step: 'Preparo da calda', hazards: 'Contato e inalação de produto químico', controls: 'Ler bula e FDS, EPI completo, local ventilado, lava-olhos', risk: 3 },
      { step: 'Aplicação', hazards: 'Deriva, intoxicação', controls: 'Respeitar vento e horário, não comer ou fumar, pausas', risk: 3 },
      { step: 'Lavagem de equipamentos e EPIs', hazards: 'Contaminação', controls: 'Tríplice lavagem, local próprio, lavar EPI separado', risk: 2 },
    ],
  },
  {
    name: 'Trabalho em altura',
    ppe: ['Capacete com jugular', 'Cinto paraquedista', 'Talabarte duplo com absorvedor', 'Luva', 'Botina'],
    steps: [
      { step: 'Montagem do acesso (escada/andaime)', hazards: 'Queda, montagem incorreta', controls: 'Inspeção prévia, profissional capacitado, nivelamento e travamento', risk: 3 },
      { step: 'Execução da tarefa', hazards: 'Queda de pessoa e de materiais', controls: 'Ancoragem contínua, isolamento abaixo, ferramentas amarradas', risk: 3 },
      { step: 'Desmontagem', hazards: 'Queda', controls: 'Mesmo controle da montagem, ordem inversa', risk: 2 },
    ],
  },
  {
    name: 'Manutenção mecânica de máquinas',
    ppe: ['Óculos de proteção', 'Luva', 'Botina', 'Protetor auricular'],
    steps: [
      { step: 'Parada e bloqueio da máquina', hazards: 'Partida inesperada', controls: 'Desligar, retirar chave, bloqueio e etiqueta, calçar a máquina', risk: 3 },
      { step: 'Execução da manutenção', hazards: 'Prensamento, cortes, peças quentes', controls: 'Ferramentas adequadas, aguardar resfriamento, apoio de cavaletes', risk: 2 },
      { step: 'Testes e liberação', hazards: 'Partes móveis', controls: 'Reinstalar proteções antes do teste, afastar pessoas', risk: 2 },
    ],
  },
]
