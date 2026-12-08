import { useState } from 'react'
import { useApp, useCollection } from '../lib/app'
import { store } from '../lib/store'
import { billingProvider, fmtPrice, limitsOf, payLink, planById, PLANS, salesWhatsapp, TRIAL_DAYS, type PlanId } from '../lib/billing'
import { fmtDate } from '../lib/util'
import { Badge, Card, Field, Modal, Page, Stat } from '../components/ui'

export default function Assinatura() {
  const { company, companies, units, subscription: sub, access: acc, user } = useApp()
  const employees = useCollection('employees').items.filter((e) => e.status !== 'desligado')
  const [buy, setBuy] = useState<PlanId | null>(null)
  const kiwify = billingProvider() === 'kiwify'
  if (!company) return null
  const plan = planById(sub?.plan)
  const lim = limitsOf(sub)
  const wa = salesWhatsapp()
  const waLink = (planId?: PlanId) =>
    wa ? `https://wa.me/${wa.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá! Quero assinar o Conexão Segura${planId ? ` no plano ${planById(planId).name}` : ''}. Conta: ${user?.email ?? ''}`)}` : undefined
  const over = (n: number, l: number) => (n > l ? 'bad' : n >= l * 0.9 ? 'warn' : 'good')
  const statusLabel = sub?.status === 'trial' ? 'Teste grátis' : sub?.status === 'ativa' ? 'Ativa' : sub?.status === 'cancelada' ? 'Cancelada' : '—'

  return (
    <Page title="Minha assinatura" subtitle="Plano, limites e pagamento.">
      {acc.message && <div className={`sub-banner ${acc.mode}`}>{acc.message}</div>}
      <div className="stats">
        <Stat label="Plano" value={plan.name} hint={`${fmtPrice(plan.price)} por mês`} />
        <Stat
          label="Situação"
          value={statusLabel}
          hint={sub?.status === 'trial' ? `Até ${fmtDate(sub.trialEnds)}` : sub?.paidUntil ? `Pago até ${fmtDate(sub.paidUntil)}` : undefined}
          tone={acc.mode === 'bloqueada' ? 'bad' : acc.mode === 'ativa' ? 'good' : 'warn'}
        />
        <Stat label="Unidades" value={`${units.length} de ${lim.units}`} tone={over(units.length, lim.units)} />
        <Stat label="Colaboradores ativos" value={`${employees.length} de ${lim.employees}`} tone={over(employees.length, lim.employees)} hint={lim.companies > 1 ? `Nesta empresa · ${sub?.ownerCompanies ?? companies.length} de ${lim.companies} empresas` : undefined} />
      </div>

      <div className="plans">
        {PLANS.map((p) => {
          const current = p.id === plan.id
          return (
            <div key={p.id} className={`plan ${current ? 'current' : ''} ${p.id === 'profissional' ? 'featured' : ''}`}>
              {p.id === 'profissional' && <span className="plan-tag">Mais escolhido</span>}
              <h3>{p.name}</h3>
              <div className="plan-price">{fmtPrice(p.price)}<small>/mês</small></div>
              <p className="muted small">{p.pitch}</p>
              <ul>
                <li>{p.limits.companies > 1 ? `Até ${p.limits.companies} empresas` : '1 empresa'} · {p.limits.units === 1 ? '1 unidade' : `até ${p.limits.units} unidades`}</li>
                <li>Até {p.limits.employees} colaboradores · {p.limits.users >= 1000 ? 'usuários ilimitados' : `${p.limits.users} usuários`}</li>
                {p.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
              {current && sub?.status === 'ativa' ? (
                <>
                  <Badge tone="good">Seu plano</Badge>
                  {sub?.isOwner !== false && !kiwify && <button className="btn ghost" onClick={() => setBuy(p.id)}>Ver fatura / pagar</button>}
                </>
              ) : sub?.isOwner === false ? (
                <span className="muted small">Quem assina é o dono da conta</span>
              ) : kiwify ? (
                payLink(p.id) ? (
                  <a className="btn primary" href={payLink(p.id)} target="_blank" rel="noreferrer">{current ? 'Assinar este plano' : 'Assinar'}</a>
                ) : waLink(p.id) ? (
                  <a className="btn primary" href={waLink(p.id)} target="_blank" rel="noreferrer">Assinar pelo WhatsApp</a>
                ) : (
                  <span className="muted small">Pagamento em breve</span>
                )
              ) : (
                <button className="btn primary" onClick={() => setBuy(p.id)}>{current ? 'Assinar este plano' : 'Assinar'}</button>
              )}
            </div>
          )
        })}
      </div>

      <Card title="Como funciona">
        <ul className="small">
          <li>Teste grátis de {TRIAL_DAYS} dias com todos os recursos do plano Profissional, sem cartão.</li>
          <li>Pagamento mensal por Pix, boleto ou cartão, pela plataforma segura {kiwify ? 'da Kiwify' : 'do Asaas'}.</li>
          {kiwify ? (
            <li><b>Pague com o mesmo e-mail desta conta ({user?.email})</b>. A liberação é feita assim que o pagamento é confirmado, normalmente no mesmo dia.</li>
          ) : (
            <li>A liberação é automática quando o pagamento é confirmado: Pix e cartão na hora, boleto em até 3 dias úteis.</li>
          )}
          <li>Cancelamento a qualquer momento, sem multa. Na primeira contratação, você pode desistir em até 7 dias com reembolso integral.</li>
          <li>Se o teste acabar ou a mensalidade atrasar, nada é apagado: o sistema fica em modo consulta até a regularização.</li>
          <li>Precisa de mais unidades, empresas ou de um plano sob medida? {waLink() ? <a href={waLink()} target="_blank" rel="noreferrer">Fale conosco</a> : 'Fale conosco'}.</li>
        </ul>
      </Card>
      {buy && <CheckoutModal plan={buy} email={user?.email ?? ''} waLink={waLink(buy)} onClose={() => setBuy(null)} />}
    </Page>
  )
}

function CheckoutModal({ plan, email, waLink, onClose }: { plan: PlanId; email: string; waLink?: string; onClose: () => void }) {
  const p = planById(plan)
  const saved = JSON.parse(localStorage.getItem('conexao-segura:billing') ?? '{}') as { name?: string; cpfCnpj?: string; phone?: string }
  const [name, setName] = useState(saved.name ?? '')
  const [cpfCnpj, setCpfCnpj] = useState(saved.cpfCnpj ?? '')
  const [phone, setPhone] = useState(saved.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const link = payLink(plan)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    const doc = cpfCnpj.replace(/\D/g, '')
    if (doc.length !== 11 && doc.length !== 14) return setErr('Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).')
    setBusy(true)
    try {
      localStorage.setItem('conexao-segura:billing', JSON.stringify({ name, cpfCnpj, phone }))
      const r = await store.checkout({ plan, name, cpfCnpj: doc, phone })
      if (r.demo) setMsg('Na demonstração não há cobrança. Na versão real, aqui abre a fatura do Asaas com Pix, boleto e cartão.')
      else if (r.url) window.location.assign(r.url)
      else if (r.alreadyPaid) setMsg('Não há fatura em aberto. Sua assinatura está em dia.')
      else setMsg('Cobrança criada. Você vai receber a fatura por e-mail.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Não foi possível gerar a cobrança.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Assinar o plano ${p.name}`} onClose={onClose}>
      <form className="checkout-form" onSubmit={submit}>
        <div className="note">{fmtPrice(p.price)} por mês. Na próxima tela você escolhe Pix, boleto ou cartão. A fatura também vai para {email}.</div>
        <div className="form">
          <Field label="Nome completo ou razão social" full><input required minLength={3} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="CPF ou CNPJ"><input required inputMode="numeric" value={cpfCnpj} onChange={(e) => setCpfCnpj(e.target.value)} placeholder="Só números" /></Field>
          <Field label="Celular (opcional)"><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(00) 00000-0000" /></Field>
        </div>
        <p className="muted small">Ao assinar, você concorda com os <a href="#/termos" target="_blank" rel="noreferrer">Termos de uso</a>. Cancelamento a qualquer momento, sem multa.</p>
        {err && (
          <div className="error">
            {err}
            {(link || waLink) && (
              <> Se preferir, <a href={link ?? waLink} target="_blank" rel="noreferrer">{link ? 'pague pelo link direto' : 'fale conosco no WhatsApp'}</a>.</>
            )}
          </div>
        )}
        {msg && <div className="note">{msg}</div>}
        <div className="modal-foot">
          <button className="btn primary" disabled={busy}>{busy ? 'Gerando fatura…' : 'Ir para o pagamento'}</button>
        </div>
      </form>
    </Modal>
  )
}
