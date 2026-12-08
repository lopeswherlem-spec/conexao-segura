import { useEffect, useState } from 'react'
import { useApp } from '../lib/app'
import { store, type Account } from '../lib/store'
import { access, fmtPrice, planById, PLANS, type PlanId } from '../lib/billing'
import { addDays, fmtDate, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, Stat, useToast } from '../components/ui'

const fmtWhen = (s?: string) => (s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca')
const STATUS_LABEL = { trial: 'Teste', ativa: 'Ativa', cancelada: 'Cancelada' }

export default function Dono() {
  const { platformAdmin, subscription } = useApp()
  const [list, setList] = useState<Account[] | null>(null)
  const [err, setErr] = useState('')
  const [edit, setEdit] = useState<Account | null>(null)
  const [filter, setFilter] = useState('')
  const [busca, setBusca] = useState('')
  const toast = useToast()
  const load = () => store.adminAccounts().then(setList, (e) => setErr(String(e.message ?? e)))
  useEffect(() => {
    if (platformAdmin) load()
  }, [platformAdmin, subscription])
  if (!platformAdmin) return <Page title="Painel do dono"><Empty>Acesso restrito ao administrador do sistema.</Empty></Page>
  if (err) return <Page title="Painel do dono"><div className="error">{err}</div></Page>
  if (!list) return <Page title="Painel do dono"><Empty>Carregando…</Empty></Page>

  const withAcc = list.map((a) => ({ a, acc: access({ plan: a.plan, status: a.status, trialEnds: a.trialEnds, paidUntil: a.paidUntil }) }))
  const paying = withAcc.filter(({ a, acc }) => a.status === 'ativa' && acc.mode !== 'bloqueada')
  const mrr = paying.reduce((s, { a }) => {
    const p = planById(a.plan)
    const extra = p.id === 'consultoria' ? Math.max(0, a.extraCompanies) * (p.extraPrice ?? 0) : p.id === 'empresarial' ? Math.max(0, a.extraUnits) * (p.extraPrice ?? 0) : 0
    return s + p.price + extra
  }, 0)
  const trials = withAcc.filter(({ a, acc }) => a.status === 'trial' && acc.mode === 'trial')
  const late = withAcc.filter(({ acc }) => acc.mode === 'vencendo' || acc.mode === 'bloqueada')
  const q = busca.trim().toLowerCase()
  const shown = withAcc.filter(({ a, acc }) =>
    (!q || a.email.toLowerCase().includes(q)) && (!filter ? true : filter === 'pagantes' ? a.status === 'ativa' && acc.mode !== 'bloqueada' : filter === 'teste' ? a.status === 'trial' && acc.mode === 'trial' : acc.mode === 'vencendo' || acc.mode === 'bloqueada'),
  )

  return (
    <Page
      title="Painel do dono"
      subtitle="Seus clientes, planos, testes e pagamentos. Só você vê esta tela."
      actions={<ExportButtons name="clientes" rows={() => list.map((a) => ({ Email: a.email, Plano: planById(a.plan).name, Status: STATUS_LABEL[a.status], TesteAte: fmtDate(a.trialEnds), PagoAte: fmtDate(a.paidUntil), Empresas: a.companies, Unidades: a.units, Colaboradores: a.employees, Cadastro: fmtDate(a.createdAt), UltimoAcesso: fmtWhen(a.lastSignIn), Obs: a.notes }))} />}
    >
      <div className="stats">
        <Stat label="Receita mensal (MRR)" value={fmtPrice(mrr)} hint={`${paying.length} clientes pagantes`} tone="good" />
        <Stat label="Em teste" value={trials.length} hint="Contatar antes de acabar" tone={trials.length ? 'warn' : undefined} />
        <Stat label="Atrasados ou bloqueados" value={late.length} tone={late.length ? 'bad' : 'good'} />
        <Stat label="Contas" value={list.length} />
      </div>
      <Card
        title="Clientes"
        actions={
          <>
          <input type="search" placeholder="Buscar e-mail do cliente" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtro">
            <option value="">Todos</option>
            <option value="pagantes">Pagantes</option>
            <option value="teste">Em teste</option>
            <option value="atraso">Atrasados ou bloqueados</option>
          </select>
          </>
        }
      >
        <table className="table">
          <thead><tr><th>Conta</th><th>Plano</th><th>Situação</th><th>Uso</th><th></th></tr></thead>
          <tbody>
            {shown.map(({ a, acc }) => (
              <tr key={a.userId}>
                <td>{a.email}<br /><span className="muted small">Cadastro {fmtDate(a.createdAt)} · Último acesso {fmtWhen(a.lastSignIn)}</span>{a.notes && <><br /><span className="muted small">{a.notes}</span></>}</td>
                <td>{planById(a.plan).name}</td>
                <td>
                  <Badge tone={acc.mode === 'bloqueada' ? 'bad' : acc.mode === 'ativa' ? 'good' : 'warn'}>{STATUS_LABEL[a.status]}</Badge>
                  <br /><span className="muted small">{a.status === 'trial' ? `até ${fmtDate(a.trialEnds)}` : a.paidUntil ? `pago até ${fmtDate(a.paidUntil)}` : ''}</span>
                </td>
                <td className="small">{a.companies} empresa(s) · {a.units} unidade(s) · {a.employees} colaboradores</td>
                <td className="nowrap">
                  <button className="btn primary" onClick={async () => {
                    const base = a.paidUntil && a.paidUntil > today() ? a.paidUntil : today()
                    await store.adminSetSubscription({ ...a, status: 'ativa', paidUntil: addDays(base, 30) })
                    toast.show(`${a.email}: pago até ${fmtDate(addDays(base, 30))}`)
                    load()
                  }}>Pagou +30 dias</button>
                  <button className="btn ghost" onClick={() => setEdit(a)}>Editar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Como liberar um cliente">
        <ol className="small">
          <li>O cliente cria a conta no app e ganha 7 dias de teste automaticamente.</li>
          <li>Quando chegar o aviso de venda da Kiwify (e-mail ou app), procure o e-mail do cliente aqui e clique em <b>Pagou +30 dias</b>.</li>
          <li>Se ele comprou um plano diferente do que está na linha, clique em <b>Editar</b> e troque o plano.</li>
          <li>Na renovação mensal, a Kiwify avisa de novo: é só clicar em <b>Pagou +30 dias</b> outra vez.</li>
          <li>Se não pagar, o sistema dele fica só para consulta depois de 5 dias, sem perder dados.</li>
        </ol>
      </Card>
      {edit && <EditAccount a={edit} onClose={() => setEdit(null)} onSaved={() => { toast.show('Assinatura atualizada'); load() }} />}
      {toast.node}
    </Page>
  )
}

function EditAccount({ a: initial, onClose, onSaved }: { a: Account; onClose: () => void; onSaved: () => void }) {
  const [a, setA] = useState(initial)
  const [err, setErr] = useState('')
  const save = async () => {
    try {
      await store.adminSetSubscription(a)
      onSaved()
      onClose()
    } catch (e) {
      setErr(String((e as Error).message ?? e))
    }
  }
  return (
    <Modal title={a.email} onClose={onClose}>
      <div className="form">
        <Field label="Plano">
          <select value={a.plan} onChange={(e) => setA({ ...a, plan: e.target.value as PlanId })}>
            {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name} · {fmtPrice(p.price)}</option>)}
          </select>
        </Field>
        <Field label="Situação">
          <select value={a.status} onChange={(e) => setA({ ...a, status: e.target.value as Account['status'] })}>
            <option value="trial">Teste grátis</option><option value="ativa">Ativa (pagante)</option><option value="cancelada">Cancelada</option>
          </select>
        </Field>
        <Field label="Teste até"><input type="date" value={a.trialEnds} onChange={(e) => setA({ ...a, trialEnds: e.target.value })} /></Field>
        <Field label="Pago até"><input type="date" value={a.paidUntil ?? ''} onChange={(e) => setA({ ...a, paidUntil: e.target.value || undefined })} /></Field>
        <Field label="Unidades extras (Empresarial)"><input type="number" min={0} value={a.extraUnits} onChange={(e) => setA({ ...a, extraUnits: Number(e.target.value) })} /></Field>
        <Field label="Empresas extras (Consultoria)"><input type="number" min={0} value={a.extraCompanies} onChange={(e) => setA({ ...a, extraCompanies: Number(e.target.value) })} /></Field>
        <Field label="Observações" full><input value={a.notes ?? ''} onChange={(e) => setA({ ...a, notes: e.target.value })} placeholder="Ex.: pagou anual por Pix em 05/12" /></Field>
        <div className="full row-between">
          <span>
            <button className="btn ghost" onClick={() => setA({ ...a, trialEnds: addDays(today(), 7), status: 'trial' })}>Estender teste 7 dias</button>
            <button className="btn ghost" onClick={() => setA({ ...a, status: 'ativa', paidUntil: addDays(a.paidUntil && a.paidUntil > today() ? a.paidUntil : today(), 365) })}>Pagou anual (+365)</button>
          </span>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="modal-foot"><span className="spacer" /><button className="btn primary" onClick={save}>Salvar</button></div>
    </Modal>
  )
}
