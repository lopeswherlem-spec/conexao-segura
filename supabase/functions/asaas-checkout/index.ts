// Cria (ou atualiza) a assinatura do cliente no Asaas e devolve o link da fatura.
// Segredos usados (configurados no painel do Supabase, nunca no código):
//   ASAAS_API_KEY  · chave da API do Asaas
//   ASAAS_BASE_URL · https://api.asaas.com/v3 (produção) ou https://api-sandbox.asaas.com/v3 (testes)
import { createClient } from 'npm:@supabase/supabase-js@2'

const PRICES: Record<string, { name: string; price: number; extra?: number }> = {
  essencial: { name: 'Essencial', price: 89.9 },
  profissional: { name: 'Profissional', price: 189.9 },
  empresarial: { name: 'Empresarial', price: 349.9, extra: 20 },
  consultoria: { name: 'Consultoria', price: 349.9, extra: 25 },
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const BASE = Deno.env.get('ASAAS_BASE_URL') ?? 'https://api.asaas.com/v3'
async function asaas(path: string, init: RequestInit = {}) {
  const r = await fetch(BASE + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'conexao-segura', access_token: Deno.env.get('ASAAS_API_KEY') ?? '', ...(init.headers ?? {}) },
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const msg = data?.errors?.map((e: { description: string }) => e.description).join(' ') || `Asaas respondeu ${r.status}`
    throw new Error(msg)
  }
  return data
}

const todaySP = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'método não permitido' }, 405)
  try {
    if (!Deno.env.get('ASAAS_API_KEY')) return json({ error: 'Cobrança ainda não configurada.' }, 503)
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: u, error: ue } = await admin.auth.getUser(jwt)
    if (ue || !u.user) return json({ error: 'Entre na sua conta para assinar.' }, 401)
    const user = u.user

    const body = await req.json().catch(() => ({}))
    const plan = String(body.plan ?? '')
    const p = PRICES[plan]
    if (!p) return json({ error: 'Plano inválido.' }, 400)
    const name = String(body.name ?? '').trim().slice(0, 120)
    const cpfCnpj = String(body.cpfCnpj ?? '').replace(/\D/g, '')
    const phone = String(body.phone ?? '').replace(/\D/g, '')
    if (name.length < 3) return json({ error: 'Informe o nome ou a razão social.' }, 400)
    if (cpfCnpj.length !== 11 && cpfCnpj.length !== 14) return json({ error: 'Informe um CPF ou CNPJ válido.' }, 400)

    await admin.from('subscriptions').upsert({ user_id: user.id }, { onConflict: 'user_id', ignoreDuplicates: true })
    const { data: sub, error: se } = await admin.from('subscriptions').select('*').eq('user_id', user.id).single()
    if (se || !sub) throw new Error('Assinatura não encontrada.')

    // Cliente no Asaas
    let customer = sub.asaas_customer_id as string | null
    const customerData = { name, cpfCnpj, email: user.email, mobilePhone: phone || undefined, externalReference: user.id }
    if (customer) await asaas(`/customers/${customer}`, { method: 'PUT', body: JSON.stringify(customerData) })
    else customer = (await asaas('/customers', { method: 'POST', body: JSON.stringify(customerData) })).id

    const extras = plan === 'empresarial' ? sub.extra_units ?? 0 : plan === 'consultoria' ? sub.extra_companies ?? 0 : 0
    const value = Math.round((p.price + extras * (p.extra ?? 0)) * 100) / 100
    const description = `Conexão Segura · plano ${p.name}${extras ? ` + ${extras} extra(s)` : ''}`

    // Assinatura mensal no Asaas (o cliente escolhe Pix, boleto ou cartão na fatura)
    let asaasSub = sub.asaas_subscription_id as string | null
    if (asaasSub) {
      const cur = await asaas(`/subscriptions/${asaasSub}`).catch(() => null)
      if (cur && !cur.deleted && cur.status === 'ACTIVE') {
        await asaas(`/subscriptions/${asaasSub}`, { method: 'PUT', body: JSON.stringify({ value, description, updatePendingPayments: true, externalReference: user.id }) })
      } else asaasSub = null
    }
    if (!asaasSub) {
      const created = await asaas('/subscriptions', {
        method: 'POST',
        body: JSON.stringify({ customer, billingType: 'UNDEFINED', value, nextDueDate: todaySP(), cycle: 'MONTHLY', description, externalReference: user.id }),
      })
      asaasSub = created.id
    }
    await admin.from('subscriptions').update({ asaas_customer_id: customer, asaas_subscription_id: asaasSub, pending_plan: plan, updated_at: new Date().toISOString() }).eq('user_id', user.id)

    // Fatura em aberto mais antiga
    const pays = await asaas(`/subscriptions/${asaasSub}/payments?limit=20`)
    const open = (pays.data ?? [])
      .filter((x: { status: string }) => ['PENDING', 'OVERDUE', 'AWAITING_RISK_ANALYSIS'].includes(x.status))
      .sort((a: { dueDate: string }, b: { dueDate: string }) => a.dueDate.localeCompare(b.dueDate))[0]
    return json({ url: open?.invoiceUrl ?? null, value, alreadyPaid: !open })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro ao gerar a cobrança.' }, 500)
  }
})
