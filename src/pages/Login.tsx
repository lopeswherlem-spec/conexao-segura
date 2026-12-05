import { useState } from 'react'
import { isDemo, store } from '../lib/store'

export default function Login() {
  const [email, setEmail] = useState(isDemo ? 'demo@conexaosegura.app' : '')
  const [password, setPassword] = useState(isDemo ? 'demo' : '')
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'in') await store.signIn(email, password)
      else {
        await store.signUp(email, password)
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
          <svg viewBox="0 0 32 32" width="44" height="44" aria-hidden>
            <path d="M16 2 4 7v8c0 7.5 5.1 13.4 12 15 6.9-1.6 12-7.5 12-15V7z" fill="#0f5132" />
            <path d="m10 16 4 4 8-9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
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
        {err && <div className="error">{err}</div>}
        {info && <div className="note">{info}</div>}
        <button className="btn primary full" disabled={busy}>{mode === 'in' ? 'Entrar' : 'Criar conta'}</button>
        {!isDemo && (
          <button type="button" className="btn link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
            {mode === 'in' ? 'Criar conta e testar 7 dias grátis' : 'Já tenho conta'}
          </button>
        )}
      </form>
    </div>
  )
}
