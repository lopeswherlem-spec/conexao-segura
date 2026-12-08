// Recebe os avisos do Asaas e libera ou ajusta o acesso do cliente.
// Segredo: ASAAS_WEBHOOK_TOKEN (o mesmo "token de autenticação" cadastrado no webhook do Asaas).
// Responde sempre 200 para eventos válidos, para a fila do Asaas não travar.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ok = (msg = 'ok') => new Response(msg, { status: 200 })

function addMonth(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m, 1))
  const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate()
  dt.setUTCDate(Math.min(day, last))
  return dt.toISOString().slice(0, 10)
}

Deno.serve(async (req) => {
  const token = Deno.env.get('ASAAS_WEBHOOK_TOKEN')
  if (!token || req.headers.get('asaas-access-token') !== token) return new Response('unauthorized', { status: 401 })
  const ev = await req.json().catch(() => null)
  if (!ev?.event) return ok('ignorado')

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const pay = ev.payment
  const subId: string | undefined = pay?.subscription ?? ev.subscription?.id
  const ref: string | undefined = pay?.externalReference ?? ev.subscription?.externalReference

  let q = admin.from('subscriptions').select('*')
  q = subId ? q.eq('asaas_subscription_id', subId) : ref ? q.eq('user_id', ref) : q.eq('user_id', '00000000-0000-0000-0000-000000000000')
  let { data: sub } = await q.maybeSingle()
  if (!sub && ref && /^[0-9a-f-]{36}$/i.test(ref)) sub = (await admin.from('subscriptions').select('*').eq('user_id', ref).maybeSingle()).data
  if (!sub) return ok('assinatura não encontrada')

  await admin.from('billing_events').upsert(
    { id: ev.id ?? crypto.randomUUID(), user_id: sub.user_id, event: ev.event, payment_id: pay?.id ?? null, value: pay?.value ?? null, due_date: pay?.dueDate ?? null, billing_type: pay?.billingType ?? null },
    { onConflict: 'id', ignoreDuplicates: true },
  )

  if ((ev.event === 'PAYMENT_CONFIRMED' || ev.event === 'PAYMENT_RECEIVED') && pay?.dueDate) {
    const novo = addMonth(pay.dueDate)
    const paidUntil = sub.paid_until && sub.paid_until > novo ? sub.paid_until : novo
    await admin
      .from('subscriptions')
      .update({ status: 'ativa', plan: sub.pending_plan ?? sub.plan, paid_until: paidUntil, updated_at: new Date().toISOString() })
      .eq('user_id', sub.user_id)
  } else if ((ev.event === 'PAYMENT_REFUNDED' || ev.event === 'PAYMENT_CHARGEBACK_REQUESTED') && pay?.dueDate) {
    await admin.from('subscriptions').update({ paid_until: pay.dueDate, updated_at: new Date().toISOString() }).eq('user_id', sub.user_id)
  } else if (ev.event === 'SUBSCRIPTION_DELETED' || ev.event === 'SUBSCRIPTION_INACTIVATED') {
    // Mantém o acesso até o fim do período pago; depois o app entra em modo consulta sozinho
    await admin.from('subscriptions').update({ asaas_subscription_id: null, updated_at: new Date().toISOString() }).eq('user_id', sub.user_id)
  }
  return ok()
})
