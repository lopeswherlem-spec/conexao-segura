import { Logo } from '../components/Logo'
import { Link } from 'react-router-dom'
import { TERMS_VERSION } from '../lib/legal'
import { useState } from 'react'
import { isDemo, store } from '../lib/store'

export default function Login() {
  const [email, setEmail] = useState(isDemo ? 'demo@conexaosegura.app' : '')
  const [password, setPassword] = useState(isDemo ? 'demo' : '')
  const [mode, setMode] = useState<'in' | 'up'>(() => (location.hash.startsWith('#/cadastro') ? 'up' : 'in'))
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [accepted, setAccepted] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'in') await store.signIn(email, password)
      else {
        if (!accepted) throw new Error('Para criar a conta, aceite os Termos de uso e a Política de privacidade.')
        await store.signUp(email, password, { version: TERMS_VERSION, acceptedAt: new Date().toISOString() })
        if (!isDemo) setInfo('Conta criada. Confirme o e-mail e depois entre.')
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Não foi possível entrar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <Logo size={48} />
          <h1>Conexão Segura</h1>
          <p className="muted">Gestão inteligente de Saúde e Segurança do Trabalho</p>
        </div>
        {isDemo && <div className="note">Demonstração: entre com qualquer e-mail. Os dados são fictícios e ficam só neste navegador.</div>}
        <label className="field full">
          <span>E-mail</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label className="field full">
          <span>Senha</span>
          <input type="password" required minLength={isDemo ? 1 : 6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        </label>
        {!isDemo && mode === 'up' && <div className="note">7 dias grátis com todos os recursos do plano Profissional. Sem cartão.</div>}
        {!isDemo && mode === 'up' && (
          <label className="check-line">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>Li e aceito os <Link to="/termos" target="_blank">Termos de uso</Link> e a <Link to="/privacidade" target="_blank">Política de privacidade</Link>.</span>
          </label>
        )}
        {err && <div className="error">{err}</div>}
        {info && <div className="note">{info}</div>}
        <button className="btn primary full" disabled={busy}>{mode === 'in' ? 'Entrar' : 'Criar conta'}</button>
        {!isDemo && (
          <button type="button" className="btn link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
            {mode === 'in' ? 'Criar conta e testar 7 dias grátis' : 'Já tenho conta'}
          </button>
        )}
        <p className="legal-links small"><Link to="/termos">Termos de uso</Link> · <Link to="/privacidade">Privacidade</Link></p>
      </form>
    </div>
  )
}
