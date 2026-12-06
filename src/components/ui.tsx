import { useEffect, useRef, useState, type ReactNode } from 'react'
import { exportCsv, exportExcel, type Row } from '../lib/exporter'

export function Page({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

export function Card({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'good' | 'warn' | 'bad' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info'; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

export function ExportButtons({ rows, name }: { rows: () => Row[]; name: string }) {
  return (
    <>
      <button className="btn ghost" onClick={() => exportExcel(rows(), name)}>Excel</button>
      <button className="btn ghost" onClick={() => exportCsv(rows(), name)}>CSV</button>
    </>
  )
}

// Pilha de janelas abertas: o botão "voltar" do celular fecha só a de cima.
const modalStack: number[] = []
let ignorePops = 0
let modalSeq = 0

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const id = ++modalSeq
    modalStack.push(id)
    history.pushState({ ...(history.state ?? {}), csModal: id }, '')
    let popped = false
    const onPop = () => {
      if (ignorePops > 0) { ignorePops--; return }
      if (modalStack[modalStack.length - 1] !== id) return
      popped = true
      closeRef.current()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === id) closeRef.current()
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('keydown', onKey)
      const i = modalStack.indexOf(id)
      if (i >= 0) modalStack.splice(i, 1)
      // Fechou pelo botão: tira a entrada extra do histórico (só se ainda for a nossa)
      if (!popped && history.state?.csModal === id) {
        ignorePops++
        history.back()
      }
    }
  }, [])
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <button className="btn ghost back" onClick={onClose} aria-label="Voltar">←<span className="hide-xs"> Voltar</span></button>
          <h2>{title}</h2>
          <button className="btn icon" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        {children}
        <div className="modal-back">
          <button className="btn ghost" onClick={onClose}>← Voltar</button>
        </div>
      </div>
    </div>
  )
}

export function Field({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={`field ${full ? 'full' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export function useToast() {
  const [msg, setMsg] = useState('')
  const show = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(''), 2500)
  }
  const node = msg ? <div className="toast">{msg}</div> : null
  return { show, node }
}
