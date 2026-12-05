import { useMemo, useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { DDS_NRS, DDS_THEMES, type DdsTheme } from '../lib/ddsThemes'
import { ddsMensalPdf } from '../lib/pdf'
import type { DDS } from '../lib/types'
import { fmtDate, MONTHS, normalize, today } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, useToast } from '../components/ui'

export default function DdsPage() {
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const all = useCollection('dds').items
  const employees = useCollection('employees').items
  const list = byUnit(all).sort((a, b) => b.date.localeCompare(a.date))
  const [nr, setNr] = useState('')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<DDS | null>(null)
  const [preview, setPreview] = useState<DdsTheme | null>(null)
  const now = today()
  const [month, setMonth] = useState(now.slice(0, 7))
  const toast = useToast()

  const themes = useMemo(
    () =>
      DDS_THEMES.filter((t) => (!nr || t.nr === nr) && (!q || normalize(t.title + ' ' + t.points.join(' ')).includes(normalize(q)))),
    [nr, q],
  )
  const usedRecently = new Set(list.filter((d) => d.date >= `${now.slice(0, 4)}-01-01`).map((d) => d.themeId))

  if (!company) return null

  const startFrom = (t?: DdsTheme) =>
    setEditing({
      id: uid(),
      companyId: company.id,
      unitId: unitId || units[0]?.id || '',
      date: today(),
      themeId: t?.id,
      title: t?.title ?? '',
      nr: t?.nr,
      facilitator: '',
      participants: [],
    })

  const monthList = list.filter((d) => d.date.slice(0, 7) === month)
  const pdf = () => {
    const [y, m] = month.split('-').map(Number)
    const targetUnits = unitId ? units.filter((u) => u.id === unitId) : units
    let n = 0
    for (const u of targetUnits) {
      const items = all.filter((d) => d.unitId === u.id && d.date.slice(0, 7) === month)
      if (!items.length) continue
      ddsMensalPdf(company, u, y, m - 1, items, employees)
      n++
    }
    toast.show(n ? 'PDF gerado' : 'Nenhum DDS neste mês')
  }

  return (
    <Page
      title="DDS – Diálogo Diário de Segurança"
      subtitle={`${DDS_THEMES.length} temas prontos por NR, lista de presença e relatório mensal em PDF.`}
      actions={
        <>
          <ExportButtons
            name="dds"
            rows={() => list.map((d) => ({ Data: fmtDate(d.date), Unidade: units.find((u) => u.id === d.unitId)?.name, Tema: d.title, NR: d.nr, Facilitador: d.facilitator, Participantes: d.participants.length }))}
          />
          <button className="btn primary" onClick={() => startFrom()}>Novo DDS</button>
        </>
      }
    >
      <div className="grid-2">
        <Card title="Biblioteca de temas">
          <div className="toolbar">
            <select value={nr} onChange={(e) => setNr(e.target.value)} aria-label="NR">
              <option value="">Todas as NRs</option>
              {DDS_NRS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <input placeholder="Buscar tema…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <ul className="theme-list">
            {themes.map((t) => (
              <li key={t.id}>
                <div onClick={() => setPreview(t)} className="clickable grow">
                  <Badge tone="info">{t.nr}</Badge> <strong>{t.title}</strong>
                  {usedRecently.has(t.id) && <span className="muted small"> · já aplicado este ano</span>}
                </div>
                <button className="btn ghost" onClick={() => startFrom(t)}>Aplicar</button>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title="DDS realizados"
          actions={
            <>
              <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês">
                {Array.from({ length: 12 }, (_, i) => {
                  const d = new Date(Number(now.slice(0, 4)), Number(now.slice(5, 7)) - 1 - i, 1)
                  const v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
                  return <option key={v} value={v}>{MONTHS[d.getMonth()]}/{d.getFullYear()}</option>
                })}
              </select>
              <button className="btn ghost" onClick={pdf}>PDF do mês</button>
            </>
          }
        >
          {monthList.length === 0 ? (
            <Empty>Nenhum DDS neste mês.</Empty>
          ) : (
            <table className="table">
              <thead><tr><th>Data</th><th>Tema</th><th>Unidade</th><th>Pessoas</th></tr></thead>
              <tbody>
                {monthList.map((d) => (
                  <tr key={d.id} className="clickable" onClick={() => setEditing(d)}>
                    <td>{fmtDate(d.date)}</td>
                    <td><Badge tone="info">{d.nr ?? '—'}</Badge> {d.title}</td>
                    <td>{units.find((u) => u.id === d.unitId)?.name}</td>
                    <td>{d.participants.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {preview && (
        <Modal title={preview.title} onClose={() => setPreview(null)}>
          <p><Badge tone="info">{preview.nr}</Badge></p>
          <ul className="points">
            {preview.points.map((p) => <li key={p}>{p}</li>)}
          </ul>
          <p><strong>Para conversar:</strong> {preview.question}</p>
          <div className="modal-foot">
            <button className="btn primary" onClick={() => { startFrom(preview); setPreview(null) }}>Aplicar este tema</button>
          </div>
        </Modal>
      )}
      {editing && <DdsForm dds={editing} onClose={() => setEditing(null)} onSaved={() => toast.show('DDS salvo')} />}
      {toast.node}
    </Page>
  )
}

function DdsForm({ dds, onClose, onSaved }: { dds: DDS; onClose: () => void; onSaved: () => void }) {
  const { units } = useApp()
  const employees = useCollection('employees').items
  const [d, setD] = useState<DDS>(dds)
  const theme = DDS_THEMES.find((t) => t.id === d.themeId)
  const people = employees.filter((e) => e.unitId === d.unitId && e.status === 'ativo').sort((a, b) => a.name.localeCompare(b.name))
  const toggle = (id: string) =>
    setD({ ...d, participants: d.participants.includes(id) ? d.participants.filter((x) => x !== id) : [...d.participants, id] })

  const save = async () => {
    if (!d.title.trim() || !d.unitId) return
    await store.save('dds', d)
    onSaved()
    onClose()
  }
  const remove = async () => {
    await store.remove('dds', d.id)
    onClose()
  }
  return (
    <Modal title={theme ? `DDS: ${theme.title}` : 'DDS'} onClose={onClose} wide>
      <div className="form">
        <Field label="Unidade">
          <select value={d.unitId} onChange={(e) => setD({ ...d, unitId: e.target.value, participants: [] })}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field>
        <Field label="Tema" full><input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} required /></Field>
        <Field label="NR de referência"><input value={d.nr ?? ''} onChange={(e) => setD({ ...d, nr: e.target.value })} /></Field>
        <Field label="Facilitador"><input value={d.facilitator ?? ''} onChange={(e) => setD({ ...d, facilitator: e.target.value })} /></Field>
        {theme && (
          <div className="full theme-box">
            <ul className="points">{theme.points.map((p) => <li key={p}>{p}</li>)}</ul>
            <p><strong>Para conversar:</strong> {theme.question}</p>
          </div>
        )}
        <Field label="Observações" full><textarea rows={2} value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value })} /></Field>
        <div className="full">
          <div className="row-between">
            <strong>Participantes ({d.participants.length}/{people.length})</strong>
            <span>
              <button type="button" className="btn ghost" onClick={() => setD({ ...d, participants: people.map((p) => p.id) })}>Marcar todos</button>
              <button type="button" className="btn ghost" onClick={() => setD({ ...d, participants: [] })}>Limpar</button>
            </span>
          </div>
          <div className="checks">
            {people.map((p) => (
              <label key={p.id} className="check">
                <input type="checkbox" checked={d.participants.includes(p.id)} onChange={() => toggle(p.id)} /> {p.name}
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="modal-foot">
        <button className="btn danger ghost" onClick={remove}>Excluir</button>
        <span className="spacer" />
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        <button className="btn primary" onClick={save}>Salvar DDS</button>
      </div>
    </Modal>
  )
}
