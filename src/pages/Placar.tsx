import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, useCollection } from '../lib/app'
import { scoreboard } from '../lib/rules'
import { fmtDate } from '../lib/util'
import { DDS_THEMES } from '../lib/ddsThemes'

/** Placar de dias sem acidente em tela cheia, para TV na portaria ou no refeitório. */
export default function Placar() {
  const { company, units, unitId } = useApp()
  const occurrences = useCollection('occurrences').items
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(t)
  }, [])
  const list = unitId ? units.filter((u) => u.id === unitId) : units
  const tip = DDS_THEMES[(now.getDate() * 7) % DDS_THEMES.length]
  return (
    <div className="tv">
      <Link to="/" className="tv-back">← voltar</Link>
      <h1>{company?.name}</h1>
      <div className="tv-grid">
        {list.map((u) => {
          const b = scoreboard(u, occurrences)
          return (
            <div key={u.id} className="tv-card">
              <span className="tv-unit">{u.name}</span>
              <strong className="tv-days">{b.days}</strong>
              <span className="tv-label">dias sem acidente com afastamento</span>
              <span className="tv-record">Nosso recorde: {b.record} dias · desde {fmtDate(b.since)}</span>
            </div>
          )
        })}
      </div>
      <div className="tv-tip">
        <strong>Lembrete do dia · {tip.title}</strong>
        <span>{tip.points[0]}</span>
      </div>
      <span className="tv-clock">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })} · {now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
    </div>
  )
}
