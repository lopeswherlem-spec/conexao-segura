import { useState } from 'react'
import { useApp, useCollection } from '../lib/app'
import { store, uid } from '../lib/store'
import { DEFAULT_HOURS_PER_DAY, fmtHours, fmtRate, hhtFor, lastMonths, monthRates, sumRates, type HhtSource } from '../lib/rates'
import type { HhtMonth } from '../lib/types'
import { MONTHS, today } from '../lib/util'
import { Badge, Card, ExportButtons, Field, Modal, Page, Stat, useToast } from '../components/ui'

const SOURCE: Record<HhtSource, { label: string; tone: 'good' | 'info' | 'warn' }> = {
  informado: { label: 'informado', tone: 'good' },
  efetivo: { label: 'pelo efetivo', tone: 'info' },
  estimado: { label: 'estimado', tone: 'warn' },
}

const monthName = (m: string) => {
  const [y, mm] = m.split('-').map(Number)
  return `${MONTHS[mm - 1].slice(0, 3)}/${String(y).slice(2)}`
}

export default function Indicadores() {
  const { company, units, unit } = useApp()
  const scope = unit ? [unit] : units
  const occurrences = useCollection('occurrences').items
  const headcounts = useCollection('headcounts').items
  const employees = useCollection('employees').items
  const manual = useCollection('hht').items
  const [period, setPeriod] = useState<'12m' | string>('12m')
  const [edit, setEdit] = useState<string | null>(null)
  const toast = useToast()
  if (!company) return null

  const t = today()
  const months =
    period === '12m'
      ? lastMonths(12, t)
      : Array.from({ length: 12 }, (_, i) => `${period}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= t.slice(0, 7))
  const rows = months.map((m) => monthRates(m, scope, occurrences, manual, headcounts, employees))
  const total = sumRates(rows)
  const maxTf = Math.max(1, ...rows.map((r) => r.tfTotal))
  const maxTg = Math.max(1, ...rows.map((r) => r.tg))
  const years = [...new Set([t.slice(0, 4), String(Number(t.slice(0, 4)) - 1), String(Number(t.slice(0, 4)) - 2)])]
  const estimated = rows.filter((r) => r.source === 'estimado').length

  return (
    <Page
      title="Taxas de frequência e gravidade"
      subtitle="Indicadores da ABNT NBR 14280 por milhão de horas-homem trabalhadas (HHT)."
      actions={
        <>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Período">
            <option value="12m">Últimos 12 meses</option>
            {years.map((y) => <option key={y} value={y}>Ano {y}</option>)}
          </select>
          <ExportButtons name="taxas-nbr14280" rows={() => rows.map((r) => ({ Mes: r.month, HHT: r.hht, FonteHHT: SOURCE[r.source].label, AcidentesComAfastamento: r.cpt, AcidentesSemAfastamento: r.spt, DiasPerdidos: r.lost, DiasDebitados: r.debited, TF_ComAfastamento: +r.tfCpt.toFixed(2), TF_SemAfastamento: +r.tfSpt.toFixed(2), TF_Total: +r.tfTotal.toFixed(2), TG: +r.tg.toFixed(2) }))} />
        </>
      }
    >
      <div className="stats">
        <Stat label="TF com afastamento" value={fmtRate(total.tfCpt)} hint={`${total.cpt} acidentes no período`} tone={total.cpt ? 'bad' : 'good'} />
        <Stat label="TF total (com + sem afastamento)" value={fmtRate(total.tfTotal)} hint={`${total.cpt + total.spt} acidentes`} tone={total.cpt + total.spt ? 'warn' : 'good'} />
        <Stat label="Taxa de gravidade" value={fmtRate(total.tg)} hint={`${total.lost} dias perdidos + ${total.debited} debitados`} tone={total.tg ? 'warn' : 'good'} />
        <Stat label="HHT no período" value={fmtHours(total.hht)} hint={estimated ? `${estimated} ${estimated === 1 ? 'mês estimado' : 'meses estimados'}` : 'Horas informadas ou do efetivo'} tone={estimated ? 'warn' : undefined} />
      </div>

      <Card title={`Mês a mês · ${unit?.name ?? 'todas as unidades'}`}>
        <table className="table rates">
          <thead>
            <tr><th>Mês</th><th>HHT</th><th>Com afast.</th><th>Sem afast.</th><th>Dias perdidos</th><th>Dias debitados</th><th>TF com afast.</th><th>TF total</th><th>TG</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <td>{monthName(r.month)}</td>
                <td className="nowrap">
                  {fmtHours(r.hht)} <Badge tone={SOURCE[r.source].tone}>{SOURCE[r.source].label}</Badge>{' '}
                  <button className="btn ghost small-btn" onClick={() => setEdit(r.month)}>Informar</button>
                </td>
                <td>{r.cpt || '—'}</td>
                <td>{r.spt || '—'}</td>
                <td>{r.lost || '—'}</td>
                <td>{r.debited || '—'}</td>
                <td>{fmtRate(r.tfCpt)}</td>
                <td><div className="rbar"><span style={{ width: `${(r.tfTotal / maxTf) * 100}%` }} /><b>{fmtRate(r.tfTotal)}</b></div></td>
                <td><div className="rbar tg"><span style={{ width: `${(r.tg / maxTg) * 100}%` }} /><b>{fmtRate(r.tg)}</b></div></td>
              </tr>
            ))}
            <tr className="total">
              <td>Período</td><td>{fmtHours(total.hht)}</td><td>{total.cpt}</td><td>{total.spt}</td><td>{total.lost}</td><td>{total.debited}</td><td>{fmtRate(total.tfCpt)}</td><td>{fmtRate(total.tfTotal)}</td><td>{fmtRate(total.tg)}</td>
            </tr>
          </tbody>
        </table>
      </Card>

      <div className="grid-2">
        <Card title="Como é calculado">
          <ul className="small">
            <li><b>TF</b> = nº de acidentes × 1.000.000 ÷ HHT. Mostramos com afastamento (a mais usada) e o total.</li>
            <li><b>TG</b> = (dias perdidos + dias debitados) × 1.000.000 ÷ HHT.</li>
            <li><b>Dias perdidos</b>: do dia seguinte ao acidente até a véspera do retorno. Se o colaborador ainda está afastado, conta até hoje. Informe a data de retorno na ocorrência.</li>
            <li><b>Dias debitados</b>: morte ou incapacidade permanente (ex.: morte = 6.000 dias), informados na ocorrência.</li>
          </ul>
        </Card>
        <Card title="De onde vem o HHT">
          <ul className="small">
            <li><Badge tone="good">informado</Badge> horas da folha ou do ponto, digitadas aqui. É o mais preciso.</li>
            <li><Badge tone="info">pelo efetivo</Badge> presenças do efetivo diário × horas por dia da unidade (padrão {String(DEFAULT_HOURS_PER_DAY).replace('.', ',')} h), quando há pelo menos 10 dias lançados no mês.</li>
            <li><Badge tone="warn">estimado</Badge> colaboradores ativos × 190,7 h por mês. Use só como referência.</li>
          </ul>
        </Card>
      </div>

      {edit && <HhtForm month={edit} onClose={() => setEdit(null)} onSaved={() => toast.show('HHT salvo')} manual={manual} />}
      {toast.node}
    </Page>
  )
}

function HhtForm({ month, manual, onClose, onSaved }: { month: string; manual: HhtMonth[]; onClose: () => void; onSaved: () => void }) {
  const { company, units, unit } = useApp()
  const scope = unit ? [unit] : units
  const headcounts = useCollection('headcounts').items
  const employees = useCollection('employees').items
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(scope.map((u) => [u.id, String(manual.find((h) => h.unitId === u.id && h.month === month)?.hours ?? '')])),
  )
  if (!company) return null
  const save = async () => {
    for (const u of scope) {
      const existing = manual.find((h) => h.unitId === u.id && h.month === month)
      const v = values[u.id]
      if (v === '' || v === undefined) {
        if (existing) await store.remove('hht', existing.id)
        continue
      }
      await store.save('hht', { ...(existing ?? { id: uid(), companyId: company.id, unitId: u.id, month }), hours: Number(v) })
    }
    onSaved()
    onClose()
  }
  return (
    <Modal title={`HHT de ${monthName(month)}`} onClose={onClose}>
      <p className="muted small">Digite as horas-homem trabalhadas da folha ou do ponto (horas efetivamente trabalhadas, incluindo horas extras e sem contar férias, faltas e afastamentos). Deixe em branco para usar o cálculo automático.</p>
      <div className="form">
        {scope.map((u) => {
          const auto = hhtFor(u, month, [], headcounts, employees)
          return (
            <Field key={u.id} label={u.name}>
              <input type="number" min={0} value={values[u.id]} placeholder={`automático: ${fmtHours(auto.hours)} (${SOURCE[auto.source].label})`} onChange={(e) => setValues({ ...values, [u.id]: e.target.value })} />
            </Field>
          )
        })}
      </div>
      <div className="modal-foot">
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}
