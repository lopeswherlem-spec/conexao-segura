import { Logo } from '../components/Logo'
import { Link } from 'react-router-dom'
import { TERMS_VERSION } from '../lib/legal'
import { useEffect, useState } from 'react'
import { authErrorPt } from '../lib/authErrors'
import { isDemo, store } from '../lib/store'

export default function Login() {
  const [email, setEmail] = useState(isDemo ? 'demo@conexaosegura.app' : '')
  const [password, setPassword] = useState(isDemo ? 'demo' : '')
  const [mode, setMode] = useState<'in' | 'up'>(() => (location.hash.startsWith('#/cadastro') ? 'up' : 'in'))
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const resend = async () => {
    setErr('')
    setInfo('')
    setBusy(true)
    try {
      await store.resendConfirmation?.(sentTo)
      setInfo('Enviamos o e-mail de novo. Confira também a caixa de spam e promoções.')
      setCooldown(60)
    } catch (e) {
      setErr(authErrorPt(e))
    } finally {
      setBusy(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'in') await store.signIn(email, password)
      else {
        if (!accepted) throw new Error('Para criar a conta, aceite os Termos de uso e a Política de privacidade.')
        const needsConfirm = await store.signUp(email.trim(), password, { version: TERMS_VERSION, acceptedAt: new Date().toISOString() })
        if (needsConfirm) {
          setSentTo(email.trim())
          setCooldown(60)
        }
      }
    } catch (e) {
      setErr(authErrorPt(e))
    } finally {
      setBusy(false)
    }
  }

  if (sentTo)
    return (
      <div className="login">
        <div className="login-card">
          <div className="login-brand">
            <Logo size={48} />
            <h1>Conta criada!</h1>
            <p className="muted">Falta só confirmar o seu e-mail.</p>
          </div>
          <div className="note">
            Enviamos um link de confirmação para <b>{sentTo}</b>. Abra o e-mail, toque no link e depois entre com o seu e-mail e senha. Se não aparecer em alguns minutos, olhe o spam e a aba Promoções.
          </div>
          {err && <div className="error">{err}</div>}
          {info && <div className="note">{info}</div>}
          <button type="button" className="btn primary full" onClick={() => { setSentTo(''); setMode('in'); setErr(''); setInfo('') }}>
            Já confirmei, quero entrar
          </button>
          <button type="button" className="btn link" disabled={busy || cooldown > 0} onClick={resend}>
            {cooldown > 0 ? `Reenviar e-mail em ${cooldown}s` : 'Reenviar e-mail de confirmação'}
          </button>
        </div>
      </div>
    )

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
        <button className="btn primary full" disabled={busy}>{busy ? 'Aguarde...' : mode === 'in' ? 'Entrar' : 'Criar conta'}</button>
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
