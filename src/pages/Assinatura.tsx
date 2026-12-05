import { useApp, useCollection } from '../lib/app'
import { fmtPrice, limitsOf, payLink, planById, PLANS, salesWhatsapp, TRIAL_DAYS, type PlanId } from '../lib/billing'
import { fmtDate } from '../lib/util'
import { Badge, Card, Page, Stat } from '../components/ui'

export default function Assinatura() {
  const { company, companies, units, subscription: sub, access: acc, user } = useApp()
  const employees = useCollection('employees').items.filter((e) => e.status !== 'desligado')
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
          const link = payLink(p.id)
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
                <Badge tone="good">Seu plano</Badge>
              ) : link ? (
                <a className="btn primary" href={link} target="_blank" rel="noreferrer">{current ? 'Assinar este plano' : 'Assinar'}</a>
              ) : waLink(p.id) ? (
                <a className="btn primary" href={waLink(p.id)} target="_blank" rel="noreferrer">Assinar pelo WhatsApp</a>
              ) : (
                <span className="muted small">Link de pagamento ainda não configurado</span>
              )}
            </div>
          )
        })}
      </div>

      <Card title="Como funciona">
        <ul className="small">
          <li>Teste grátis de {TRIAL_DAYS} dias com todos os recursos do plano Profissional, sem cartão.</li>
          <li>Pagamento mensal por Pix, boleto ou cartão. No plano anual, 2 meses de desconto.</li>
          <li>Depois do pagamento, a liberação é feita em até 1 dia útil. Use o mesmo e-mail desta conta ({user?.email}).</li>
          <li>Se o teste acabar ou a mensalidade atrasar, nada é apagado: o sistema fica em modo consulta até a regularização.</li>
          <li>Precisa de mais unidades, empresas ou de um plano sob medida? {waLink() ? <a href={waLink()} target="_blank" rel="noreferrer">Fale conosco</a> : 'Fale conosco'}.</li>
        </ul>
      </Card>
    </Page>
  )
}
