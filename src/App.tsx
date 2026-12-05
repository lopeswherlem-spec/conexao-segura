import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useState, useSyncExternalStore } from 'react'
import { AppProvider, useApp } from './lib/app'
import { isDemo, store, subscribe, syncState } from './lib/store'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Efetivo from './pages/Efetivo'
import DdsPage from './pages/Dds'
import EpiPage from './pages/Epi'
import Colaboradores from './pages/Colaboradores'
import Ocorrencias from './pages/Ocorrencias'
import Admin from './pages/Admin'
import Placar from './pages/Placar'
import Beneficios from './pages/Beneficios'
import Fap from './pages/Fap'
import Extintores from './pages/Extintores'
import Cipa from './pages/Cipa'
import Rotatividade from './pages/Rotatividade'
import Treinamentos from './pages/Treinamentos'
import AsoPage from './pages/Aso'
import Inspecoes from './pages/Inspecoes'
import PlanoAcao from './pages/PlanoAcao'
import Permissoes from './pages/Permissoes'
import Pendencias from './pages/Pendencias'
import Investigacoes from './pages/Investigacoes'
import Indicadores from './pages/Indicadores'
import Relatorios from './pages/Relatorios'

const NAV: { group: string; items: { to: string; label: string; icon: string }[] }[] = [
  { group: 'Visão geral', items: [{ to: '/', label: 'Painel', icon: '◫' }, { to: '/pendencias', label: 'Pendências', icon: '🔔' }, { to: '/relatorios', label: 'Relatórios', icon: '📄' }, { to: '/indicadores', label: 'Taxas TF e TG', icon: '📊' }, { to: '/placar', label: 'Placar (modo TV)', icon: '🏆' }] },
  {
    group: 'Rotina de campo',
    items: [
      { to: '/efetivo', label: 'Efetivo diário', icon: '👷' },
      { to: '/dds', label: 'DDS', icon: '🗣️' },
      { to: '/ocorrencias', label: 'Ocorrências', icon: '🚨' },
      { to: '/desvios', label: 'Desvios e incidentes', icon: '⚠️' },
      { to: '/investigacoes', label: 'Investigação de acidentes', icon: '🐟' },
      { to: '/inspecoes', label: 'Inspeções', icon: '🔍' },
      { to: '/permissoes', label: 'APR e Permissões (PT)', icon: '📝' },
      { to: '/plano-acao', label: 'Plano de ação', icon: '✅' },
    ],
  },
  {
    group: 'Pessoas',
    items: [
      { to: '/colaboradores', label: 'Colaboradores', icon: '▦' },
      { to: '/treinamentos', label: 'Treinamentos', icon: '🎓' },
      { to: '/aso', label: 'ASO / exames', icon: '🩺' },
      { to: '/cipa', label: 'CIPA e CIPATR', icon: '🤝' },
    ],
  },
  {
    group: 'Controles',
    items: [
      { to: '/epi', label: 'EPI', icon: '🦺' },
      { to: '/extintores', label: 'Extintores', icon: '🧯' },
    ],
  },
  {
    group: 'Inteligência previdenciária',
    items: [
      { to: '/afastados', label: 'Afastados e contestação', icon: '⚖️' },
      { to: '/rotatividade', label: 'Rotatividade', icon: '🔄' },
      { to: '/fap', label: 'FAP · projeção', icon: '📈' },
    ],
  },
  { group: 'Plataforma', items: [{ to: '/admin', label: 'Administração', icon: '⚙' }] },
]

function SyncBadge() {
  const s = useSyncExternalStore(subscribe, syncState)
  const offline = !s.online
  const label = s.syncing ? 'Enviando…' : offline ? `Sem internet${s.pending ? ` · ${s.pending} aguardando envio` : ''}` : s.pending ? `${s.pending} aguardando envio` : 'Sincronizado'
  return (
    <button className={`sync-badge ${offline ? 'off' : s.pending ? 'pend' : 'ok'}`} onClick={() => store.flush?.()} title={s.error ? `Último erro: ${s.error}` : 'Clique para enviar agora'}>
      <span className="dot" /> {label}
    </button>
  )
}

function Shell() {
  const { user, loading, companies, company, setCompanyId, units, unitId, setUnitId } = useApp()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  if (loading) return <div className="center muted">Carregando…</div>
  if (!user) return <Login />
  if (loc.pathname === '/placar') return <Placar />
  if (!company) return <Admin firstRun />
  return (
    <div className={`shell ${open ? 'nav-open' : ''}`}>
      <aside className="sidebar" onClick={() => setOpen(false)}>
        <div className="brand">
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
            <path d="M16 2 4 7v8c0 7.5 5.1 13.4 12 15 6.9-1.6 12-7.5 12-15V7z" fill="#fff" />
            <path d="m10 16 4 4 8-9" stroke="#0f5132" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <strong>Conexão Segura</strong>
            <span>Gestão inteligente de SST</span>
          </div>
        </div>
        {NAV.map((g) => (
          <nav key={g.group}>
            <span className="nav-group">{g.group}</span>
            {g.items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.to === '/'} className="nav-item">
                <span className="nav-icon">{i.icon}</span>
                {i.label}
              </NavLink>
            ))}
          </nav>
        ))}
        {isDemo && (
          <div className="demo-box">
            <strong>Ambiente de demonstração</strong>
            <span>Dados fictícios salvos neste navegador.</span>
          </div>
        )}
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="btn icon menu" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
          <select value={company.id} onChange={(e) => setCompanyId(e.target.value)} aria-label="Empresa">
            {companies.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select value={unitId} onChange={(e) => setUnitId(e.target.value)} aria-label="Unidade">
            <option value="">Todas as unidades</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <span className="spacer" />
          {!isDemo && <SyncBadge />}
          <span className="muted small hide-sm">{user.email}</span>
          <button className="btn ghost" onClick={() => store.signOut()}>Sair</button>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/efetivo" element={<Efetivo />} />
            <Route path="/dds" element={<DdsPage />} />
            <Route path="/ocorrencias" element={<Ocorrencias mode="ocorrencias" />} />
            <Route path="/desvios" element={<Ocorrencias mode="desvios" />} />
            <Route path="/afastados" element={<Beneficios />} />
            <Route path="/fap" element={<Fap />} />
            <Route path="/extintores" element={<Extintores />} />
            <Route path="/cipa" element={<Cipa />} />
            <Route path="/rotatividade" element={<Rotatividade />} />
            <Route path="/epi" element={<EpiPage />} />
            <Route path="/colaboradores" element={<Colaboradores />} />
            <Route path="/treinamentos" element={<Treinamentos />} />
            <Route path="/aso" element={<AsoPage />} />
            <Route path="/inspecoes" element={<Inspecoes />} />
            <Route path="/plano-acao" element={<PlanoAcao />} />
            <Route path="/permissoes" element={<Permissoes />} />
            <Route path="/investigacoes" element={<Investigacoes />} />
            <Route path="/indicadores" element={<Indicadores />} />
            <Route path="/pendencias" element={<Pendencias />} />
            <Route path="/relatorios" element={<Relatorios />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Shell />
      </AppProvider>
    </HashRouter>
  )
}
