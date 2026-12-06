import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, useCollection } from '../lib/app'
import { store, uid } from '../lib/store'
import { taxaMensal, yearSummary } from '../lib/turnover'
import type { TurnoverMonth } from '../lib/types'
import { MONTHS, today } from '../lib/util'
import { Badge, Card, ExportButtons, Page, Stat } from '../components/ui'

const FIELDS: { k: keyof TurnoverMonth; label: string; fap?: boolean }[] = [
  { k: 'headcountStart', label: 'Quadro no início do mês' },
  { k: 'admissoes', label: 'Admissões' },
  { k: 'semJustaCausa', label: 'Sem justa causa (empresa)', fap: true },
  { k: 'fimContrato', label: 'Fim de contrato a prazo', fap: true },
  { k: 'pedidoDemissao', label: 'Pedido de demissão' },
  { k: 'justaCausa', label: 'Justa causa' },
  { k: 'acordo', label: 'Acordo (484-A)' },
  { k: 'outros', label: 'Outros' },
]

const pct = (v?: number) => (v === undefined ? '—' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`)

export default function Rotatividade() {
  const { company, units, unitId } = useApp()
  const all = useCollection('turnover').items
  const [year, setYear] = useState(Number(today().slice(0, 4)))
  const [editUnit, setEditUnit] = useState(unitId || units[0]?.id || '')
  if (!company) return null
  const scope = unitId ? all.filter((m) => m.unitId === unitId) : all
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
  const unitRows = all.filter((m) => m.unitId === (unitId || editUnit))
  const row = (month: string) => unitRows.find((m) => m.month === month)
  const agg = (month: string) => {
    const ms = scope.filter((m) => m.month === month)
    if (!ms.length) return undefined
    const sum = (k: keyof TurnoverMonth) => ms.reduce((s, m) => s + ((m[k] as number | undefined) ?? 0), 0)
    return { id: month, companyId: company.id, unitId: '', month, headcountStart: sum('headcountStart'), admissoes: sum('admissoes'), semJustaCausa: sum('semJustaCausa'), fimContrato: sum('fimContrato'), pedidoDemissao: sum('pedidoDemissao'), justaCausa: sum('justaCausa'), acordo: sum('acordo'), outros: sum('outros') } as TurnoverMonth
  }
  const save = (month: string, k: keyof TurnoverMonth, v: string) => {
    const target = unitId || editUnit
    if (!target) return
    const cur = row(month) ?? { id: uid(), companyId: company.id, unitId: target, month }
    store.save('turnover', { ...cur, [k]: v === '' ? undefined : Number(v) })
  }
  const years = [year - 2, year - 1, year].map((y) => ({ y, s: yearSummary(scope, y) }))
  const cur = years[2].s
  const prev = years[1].s
  const media2 = cur?.taxaFap !== undefined && prev?.taxaFap !== undefined ? (cur.taxaFap + prev.taxaFap) / 2 : undefined
  const max = Math.max(1, ...months.map((m) => taxaMensal(agg(m) ?? ({} as TurnoverMonth)) ?? 0))

  return (
    <Page
      title="Rotatividade"
      subtitle="Controle mensal de admissões e desligamentos, taxa geral e taxa que entra no FAP."
      actions={
        <>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Ano">
            {[0, 1, 2, 3].map((i) => <option key={i} value={Number(today().slice(0, 4)) - i}>{Number(today().slice(0, 4)) - i}</option>)}
          </select>
          <ExportButtons
            name={`rotatividade-${year}`}
            rows={() =>
              months.map((m) => {
                const a = agg(m)
                return {
                  Mes: m,
                  Quadro: a?.headcountStart,
                  Admissoes: a?.admissoes,
                  SemJustaCausa: a?.semJustaCausa,
                  FimContrato: a?.fimContrato,
                  PedidoDemissao: a?.pedidoDemissao,
                  JustaCausa: a?.justaCausa,
                  Acordo: a?.acordo,
                  Outros: a?.outros,
                  TaxaGeral: a ? taxaMensal(a)?.toFixed(2) : '',
                }
              })
            }
          />
        </>
      }
    >
      <div className="stats">
        <Stat label={`Taxa geral ${year}`} value={pct(cur?.taxaGeral)} hint="média de entradas e saídas ÷ quadro médio" />
        <Stat label={`Taxa do FAP ${year}`} value={pct(cur?.taxaFap)} hint={cur?.months && cur.months < 12 ? `${cur.months} meses lançados` : 'menor entre admissões e rescisões ÷ quadro em 1º/jan'} tone={cur?.taxaFap !== undefined && cur.taxaFap > 75 ? 'bad' : cur?.taxaFap !== undefined && cur.taxaFap > 60 ? 'warn' : 'good'} />
        <Stat label={`Média FAP ${year - 1}–${year}`} value={pct(media2)} hint="acima de 75% a empresa perde a redução do FAP" tone={media2 !== undefined && media2 > 75 ? 'bad' : media2 !== undefined && media2 > 60 ? 'warn' : 'good'} />
        <Stat label={`Desligamentos ${year}`} value={cur?.desligamentos ?? 0} hint={`${cur?.rescisoesFap ?? 0} contam para o FAP · ${cur?.admissoes ?? 0} admissões`} />
      </div>
      {media2 !== undefined && media2 > 60 && (
        <p className={media2 > 75 ? 'error' : 'note'}>
          {media2 > 75
            ? `A média de ${year - 1} e ${year} está em ${pct(media2)}: acima de 75%, a empresa perde a redução do FAP nas vigências ${year + 2} e ${year + 3}.`
            : `A média está em ${pct(media2)}, perto do limite de 75% que tira a redução do FAP.`}{' '}
          <Link to="/fap">Ver projeção do FAP</Link>
        </p>
      )}

      <Card
        title={unitId ? `Lançamentos de ${year} · ${units.find((u) => u.id === unitId)?.name}` : `Lançamentos de ${year}`}
        actions={
          !unitId && (
            <select value={editUnit} onChange={(e) => setEditUnit(e.target.value)} aria-label="Unidade para lançar">
              {units.map((u) => <option key={u.id} value={u.id}>Lançar para: {u.name}</option>)}
            </select>
          )
        }
      >
        <div className="scroll">
          <table className="table input-table turnover">
            <thead>
              <tr>
                <th>Mês</th>
                {FIELDS.map((f) => <th key={String(f.k)}>{f.label}{f.fap && <span title="Conta para o FAP"> ★</span>}</th>)}
                <th>Taxa geral</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m, i) => {
                const r = row(m)
                const a = unitId ? r : agg(m)
                return (
                  <tr key={m}>
                    <td><strong>{MONTHS[i].slice(0, 3)}</strong></td>
                    {FIELDS.map((f) => (
                      <td key={String(f.k)}>
                        <input key={`${m}-${unitId || editUnit}-${String(f.k)}-${r?.updatedAt ?? ''}`} type="number" min={0} defaultValue={(r?.[f.k] as number | undefined) ?? ''} onBlur={(e) => save(m, f.k, e.target.value)} />
                      </td>
                    ))}
                    <td>{a ? pct(taxaMensal(a)) : '—'}</td>
                  </tr>
                )
              })}
              {cur && (
                <tr className="total">
                  <td><strong>Total</strong></td>
                  <td>{cur.vinculosInicio ?? '—'}</td>
                  <td>{cur.admissoes}</td>
                  <td colSpan={2}>{cur.rescisoesFap} contam para o FAP</td>
                  <td colSpan={4}>{cur.desligamentos} desligamentos no total</td>
                  <td>{pct(cur.taxaGeral)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!unitId && <p className="muted small">Os campos mostram a unidade escolhida acima; a taxa geral de cada mês soma todas as unidades.</p>}
        <p className="muted small">★ Contam para a rotatividade do FAP: dispensa sem justa causa por iniciativa da empresa (inclusive rescisão antecipada de contrato a prazo) e término de contrato por prazo determinado (Resolução CNPS 1.347/2021).</p>
      </Card>

      <div className="grid-2">
        <Card title={`Taxa geral mês a mês · ${year}`}>
          <div className="bars">
            {months.map((m, i) => {
              const v = taxaMensal(agg(m) ?? ({} as TurnoverMonth)) ?? 0
              return (
                <div key={m} className="bar-col" title={`${MONTHS[i]}: ${pct(v)}`}>
                  <div className="bar" style={{ height: `${(v / max) * 100}%` }} />
                  <span>{MONTHS[i].slice(0, 3)}</span>
                </div>
              )
            })}
          </div>
        </Card>
        <Card title="Taxa do FAP por ano">
          <table className="table compact">
            <thead><tr><th>Ano</th><th>Quadro 1º/jan</th><th>Admissões</th><th>Rescisões que contam</th><th>Taxa FAP</th></tr></thead>
            <tbody>
              {years.map(({ y, s }) => (
                <tr key={y}>
                  <td>{y}</td><td>{s?.vinculosInicio ?? '—'}</td><td>{s?.admissoes ?? '—'}</td><td>{s?.rescisoesFap ?? '—'}</td>
                  <td>{pct(s?.taxaFap)} {s?.taxaFap !== undefined && s.taxaFap > 75 && <Badge tone="bad">&gt;75%</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">Estes números alimentam a projeção do FAP automaticamente.</p>
        </Card>
      </div>
    </Page>
  )
}

