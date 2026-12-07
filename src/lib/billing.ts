import { daysBetween, today } from './util'

export type PlanId = 'essencial' | 'profissional' | 'empresarial' | 'consultoria'

export interface Plan {
  id: PlanId
  name: string
  price: number
  /** preço por unidade (ou empresa, no Consultoria) além do limite */
  extraPrice?: number
  limits: { companies: number; units: number; employees: number; users: number }
  /** módulos de inteligência previdenciária e gestão avançada */
  advanced: boolean
  pitch: string
  features: string[]
}

export const TRIAL_DAYS = 7
export const GRACE_DAYS = 5

export const PLANS: Plan[] = [
  {
    id: 'essencial',
    name: 'Essencial',
    price: 89.9,
    limits: { companies: 1, units: 1, employees: 50, users: 2 },
    advanced: false,
    pitch: 'Para a empresa com uma unidade que quer sair do papel.',
    features: ['Efetivo, DDS, ocorrências e desvios', 'EPI com assinatura e foto, ficha NR-6', 'Extintores, CIPA, treinamentos e ASO', 'Inspeções, APR, PT e plano de ação', 'Pendências e relatório mensal', 'Funciona offline no celular'],
  },
  {
    id: 'profissional',
    name: 'Profissional',
    price: 189.9,
    limits: { companies: 1, units: 3, employees: 200, users: 5 },
    advanced: true,
    pitch: 'O mais escolhido: tudo do Essencial e a parte que reduz custo.',
    features: ['Tudo do Essencial', 'Projeção do FAP para os próximos anos', 'Afastados e contestação de NTEP com prazos e dossiê', 'Investigação de acidentes (espinha de peixe, 5 porquês)', 'Taxas de frequência e gravidade (NBR 14280)', 'Rotatividade ligada ao FAP'],
  },
  {
    id: 'empresarial',
    name: 'Empresarial',
    price: 349.9,
    extraPrice: 20,
    limits: { companies: 1, units: 10, employees: 500, users: 1000 },
    advanced: true,
    pitch: 'Para empresas com várias filiais.',
    features: ['Tudo do Profissional', 'Até 10 unidades (R$ 20 por unidade extra)', 'Usuários ilimitados', 'Visão consolidada de todas as filiais'],
  },
  {
    id: 'consultoria',
    name: 'Consultoria',
    price: 349.9,
    extraPrice: 25,
    limits: { companies: 10, units: 10, employees: 1000, users: 1000 },
    advanced: true,
    pitch: 'Para o técnico ou consultor que atende várias empresas.',
    features: ['Tudo do Profissional', 'Até 10 empresas clientes (R$ 25 por empresa extra)', 'Troca de empresa em um clique', 'Usuários ilimitados'],
  },
]

export const planById = (id?: string) => PLANS.find((p) => p.id === id) ?? PLANS[1]

export interface Subscription {
  plan: PlanId
  status: 'trial' | 'ativa' | 'cancelada'
  trialEnds: string
  paidUntil?: string
  extraUnits?: number
  extraCompanies?: number
  ownerCompanies?: number
  isOwner?: boolean
  notes?: string
}

export type AccessMode = 'trial' | 'ativa' | 'vencendo' | 'bloqueada'

/** Situação de acesso: teste, ativa, perto de vencer ou bloqueada (só consulta) */
export function access(s: Subscription | null | undefined, ref = today()): { mode: AccessMode; daysLeft: number; canWrite: boolean; message: string } {
  if (!s) return { mode: 'ativa', daysLeft: 999, canWrite: true, message: '' }
  if (s.status === 'trial') {
    const d = daysBetween(ref, s.trialEnds)
    if (d >= 0) return { mode: 'trial', daysLeft: d, canWrite: true, message: d === 0 ? 'Último dia do teste grátis' : `Teste grátis: ${d} ${d === 1 ? 'dia restante' : 'dias restantes'}` }
    return { mode: 'bloqueada', daysLeft: d, canWrite: false, message: 'Seu teste grátis terminou. Seus dados estão guardados e você pode consultar tudo. Assine para voltar a registrar.' }
  }
  if (s.status === 'cancelada') return { mode: 'bloqueada', daysLeft: 0, canWrite: false, message: 'Assinatura cancelada. Seus dados estão guardados para consulta. Assine para voltar a registrar.' }
  if (!s.paidUntil) return { mode: 'ativa', daysLeft: 999, canWrite: true, message: '' }
  const d = daysBetween(ref, s.paidUntil)
  if (d < -GRACE_DAYS) return { mode: 'bloqueada', daysLeft: d, canWrite: false, message: 'Mensalidade em atraso. Seus dados estão guardados para consulta. Regularize para voltar a registrar.' }
  if (d < 0) return { mode: 'vencendo', daysLeft: d, canWrite: true, message: `Mensalidade vencida há ${-d} ${-d === 1 ? 'dia' : 'dias'}. O acesso para registrar será suspenso em ${GRACE_DAYS + d} dias.` }
  if (d <= 3) return { mode: 'vencendo', daysLeft: d, canWrite: true, message: `Sua mensalidade vence em ${d} ${d === 1 ? 'dia' : 'dias'}.` }
  return { mode: 'ativa', daysLeft: d, canWrite: true, message: '' }
}

export function limitsOf(s: Subscription | null | undefined) {
  const p = planById(s?.plan)
  return { ...p.limits, units: p.limits.units + (s?.extraUnits ?? 0), companies: p.limits.companies + (s?.extraCompanies ?? 0) }
}

/** Links de pagamento (Asaas) e contato de vendas, configurados no ambiente */
const env = import.meta.env as Record<string, string | undefined>
export const payLink = (plan: PlanId) => env[`VITE_PAY_LINK_${plan.toUpperCase()}`]
export const salesWhatsapp = () => env.VITE_SALES_WHATSAPP
/**
 * Como o cliente paga:
 * - 'kiwify' (padrão): o botão abre o link de checkout da Kiwify do plano (VITE_PAY_LINK_<PLANO>) e o dono libera no Painel do dono.
 * - 'asaas': cobrança automática pelas funções supabase/functions/asaas-* (desligada até ser configurada).
 */
export const billingProvider = (): 'kiwify' | 'asaas' => (env.VITE_BILLING_PROVIDER === 'asaas' ? 'asaas' : 'kiwify')

/** Rotas que exigem plano Profissional ou superior */
export const ADVANCED_ROUTES = ['/afastados', '/fap', '/rotatividade', '/investigacoes', '/indicadores']

export const fmtPrice = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
