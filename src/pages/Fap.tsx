import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, useCollection } from '../lib/app'
import { mergeTurnover } from '../lib/turnover'
import { store, uid } from '../lib/store'
import { countsForFap, ESPECIE_SHORT, eventDate, GRAV_WEIGHT, projectFap, rotatividadeAno, vigenciasAfetadas } from '../lib/fap'
import type { FapOfficial, FapYear } from '../lib/types'
import { fmtDate, fmtMoney, today } from '../lib/util'
import { Badge, Card, Empty, Page } from '../components/ui'

const n4 = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
const n2 = (v?: number) => (v === undefined ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }))

export default function Fap() {
  const { company } = useApp()
  const benefits = useCollection('benefits').items
  const rawYears = useCollection('fapYears').items
  const turnover = useCollection('turnover').items
  const official = useCollection('fapOfficial').items
  const [tab, setTab] = useState<'projecao' | 'dados'>('projecao')
  if (!company) return null
  const years = mergeTurnover(rawYears, turnover, company.id)
  const y = Number(today().slice(0, 4))
  const vigs = [y + 1, y + 2, y + 3]
  const proj = vigs.map((v) => projectFap(v, benefits, years, official, company))
  const last = [...official].sort((a, b) => b.vigencia - a.vigencia)[0]
  const fapEvents = benefits.filter(countsForFap).sort((a, b) => eventDate(b).localeCompare(eventDate(a)))
  const rots = [...years].sort((a, b) => b.year - a.year).slice(0, 4)

  return (
    <Page title="FAP · projeção" subtitle={`Quanto o FAP e o RAT vão custar nas próximas vigências, com tudo que pesa no cálculo. ${company.name}${company.cnae ? ' · CNAE ' + company.cnae : ''}`}>
      <div className="tabs">
        <button className={`tab ${tab === 'projecao' ? 'on' : ''}`} onClick={() => setTab('projecao')}>Projeção</button>
        <button className={`tab ${tab === 'dados' ? 'on' : ''}`} onClick={() => setTab('dados')}>Dados da empresa e FAP oficial</button>
      </div>

      {tab === 'projecao' && (
        <>
          <div className="fap-cards">
            {last?.fap !== undefined && (
              <div className="fap-card official">
                <span>Vigência {last.vigencia} · oficial</span>
                <strong>{n4(last.fap)}</strong>
                <span>{company.rat ? `RAT ajustado ${n2(company.rat * last.fap)}%` : ''}</span>
              </div>
            )}
            {proj.map((p) => (
              <div key={p.vigencia} className={`fap-card ${p.fap > 1 ? 'bad' : p.fap < 1 ? 'good' : ''}`}>
                <span>Vigência {p.vigencia} · base {p.base.join('–')}</span>
                <strong>{n4(p.fap)}</strong>
                <span>{p.ratAjustado !== undefined ? `RAT ajustado ${n2(p.ratAjustado)}%` : 'Informe o RAT'}</span>
                {p.custoRatAno !== undefined && <span>RAT no ano: {fmtMoney(p.custoRatAno)}</span>}
                {p.economiaVsNeutro !== undefined && (
                  <span className="small">{p.economiaVsNeutro >= 0 ? `Economia de ${fmtMoney(p.economiaVsNeutro)} vs FAP 1,0` : `Custo extra de ${fmtMoney(-p.economiaVsNeutro)} vs FAP 1,0`}</span>
                )}
                {p.trava && <Badge tone="bad">Trava por óbito/invalidez</Badge>}
                {p.travaRotatividade && <Badge tone="bad">Trava por rotatividade</Badge>}
              </div>
            ))}
          </div>
          {!proj[0].calibrated && <p className="note">Cadastre o último FAP oficial (índices e percentis do FAPWeb) na aba "Dados" para a projeção usar a régua da sua subclasse CNAE. Sem isso, cada índice diferente de zero é estimado no percentil 50.</p>}
          {proj.some((p) => p.missing.length) && <p className="note">Faltam dados: {[...new Set(proj.flatMap((p) => p.missing))].join('; ')}.</p>}

          <Card title="Como cada vigência é composta">
            <table className="table">
              <thead><tr><th>Vigência</th><th>Eventos</th><th>Vínculos médios</th><th>Frequência</th><th>Gravidade</th><th>Custo</th><th>Rotatividade</th><th>IC</th><th>FAP</th></tr></thead>
              <tbody>
                {proj.map((p) => (
                  <tr key={p.vigencia}>
                    <td>{p.vigencia}</td>
                    <td>{p.events.length ? Object.entries(p.events.reduce<Record<string, number>>((acc, b) => ({ ...acc, [ESPECIE_SHORT[b.especie]]: (acc[ESPECIE_SHORT[b.especie]] ?? 0) + 1 }), {})).map(([k, v]) => `${v} ${k}`).join(', ') : 'nenhum'}</td>
                    <td>{n2(p.vinculos)}</td>
                    <td>{n2(p.freqIdx)} <span className="muted small">p{Math.round(p.freqPct)}</span></td>
                    <td>{n2(p.gravIdx)} <span className="muted small">p{Math.round(p.gravPct)}</span></td>
                    <td>{n2(p.custoIdx)} <span className="muted small">p{Math.round(p.custoPct)}</span></td>
                    <td>{p.rotatividade !== undefined ? <>{n2(p.rotatividade)}% {p.rotatividade > 75 && <Badge tone="bad">&gt;75%</Badge>}</> : '—'}</td>
                    <td>{n4(p.ic)}</td>
                    <td><strong>{n4(p.fap)}</strong>{p.fap !== p.fapSemTravas && <span className="muted small"> (sem trava {n4(p.fapSemTravas)})</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">IC = (50% percentil de gravidade + 35% frequência + 15% custo) × 0,02, limitado entre 0,5 e 2,0. Resolução CNPS nº 1.347/2021. Os percentis são estimados; o valor oficial é divulgado pela Previdência no fim de setembro. Para contestar o FAP oficial, a empresa tem 30 dias da divulgação, pelo portal do FAP (gov.br, com certificado digital). Vale conferir: benefícios duplicados ou reabertos em menos de 60 dias, DDB fora do período-base, acidentes de trajeto contados, massa salarial, vínculos e rotatividade.</p>
          </Card>

          <div className="grid-2">
            <Card title="Benefícios que pesam no FAP" actions={<Link className="btn ghost" to="/afastados">Abrir afastados</Link>}>
              {fapEvents.length === 0 ? (
                <Empty>Nenhum B91, B92, B93, B94 ou CAT de óbito cadastrado.</Empty>
              ) : (
                <table className="table compact">
                  <thead><tr><th>Colaborador</th><th>Espécie</th><th>Despacho</th><th>Peso</th><th>Vigências</th></tr></thead>
                  <tbody>
                    {fapEvents.map((b) => (
                      <tr key={b.id}>
                        <td>{b.employeeName}</td>
                        <td><Badge tone="bad">{ESPECIE_SHORT[b.especie]}</Badge></td>
                        <td>{fmtDate(eventDate(b))}</td>
                        <td>{GRAV_WEIGHT[b.especie]?.toLocaleString('pt-BR')}</td>
                        <td>{vigenciasAfetadas(b).join(' e ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
            <Card title="Rotatividade por ano" actions={<Link className="btn ghost" to="/rotatividade">Controle mensal</Link>}>
              {rots.length === 0 ? (
                <Empty>Informe admissões, rescisões e vínculos no início do ano na aba "Dados".</Empty>
              ) : (
                <table className="table compact">
                  <thead><tr><th>Ano</th><th>Vínculos no início</th><th>Admissões</th><th>Rescisões</th><th>Taxa</th></tr></thead>
                  <tbody>
                    {rots.map((r) => {
                      const t = rotatividadeAno(r)
                      return (
                        <tr key={r.id}><td>{r.year}</td><td>{r.vinculosInicio ?? '—'}</td><td>{r.admissoes ?? '—'}</td><td>{r.rescisoes ?? '—'}</td><td>{t !== undefined ? <>{n2(t)}% {t > 75 && <Badge tone="bad">alto</Badge>}</> : '—'}</td></tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
              <p className="muted small">Taxa = menor valor entre admissões e rescisões ÷ vínculos no início do ano. Contam só rescisões sem justa causa por iniciativa da empresa e fim de contrato por prazo determinado. Média dos 2 anos acima de 75% tira a redução do FAP.</p>
            </Card>
          </div>
        </>
      )}

      {tab === 'dados' && <Dados years={rawYears} official={official} />}
    </Page>
  )
}

function Dados({ years, official }: { years: FapYear[]; official: FapOfficial[] }) {
  const { company } = useApp()
  if (!company) return null
  const y = Number(today().slice(0, 4))
  const range = [y - 3, y - 2, y - 1, y, y + 1, y + 2, y + 3]
  const vigs = [y - 1, y, y + 1]
  const num = (v: string) => (v === '' ? undefined : Number(v.replace(',', '.')))
  const saveYear = (year: number, patch: Partial<FapYear>) => {
    const cur = years.find((x) => x.year === year) ?? { id: uid(), companyId: company.id, year }
    store.save('fapYears', { ...cur, ...patch })
  }
  const saveOff = (vigencia: number, patch: Partial<FapOfficial>) => {
    const cur = official.find((x) => x.vigencia === vigencia) ?? { id: uid(), companyId: company.id, vigencia }
    store.save('fapOfficial', { ...cur, ...patch })
  }
  const yf = (year: number, k: keyof FapYear) => (years.find((x) => x.year === year)?.[k] as number | undefined) ?? ''
  const of = (v: number, k: keyof FapOfficial) => (official.find((x) => x.vigencia === v)?.[k] as number | undefined) ?? ''

  return (
    <>
      <Card title="Dados anuais do estabelecimento">
        <p className="muted small">Alíquota RAT: {company.rat ? `${company.rat}%` : 'não informada (cadastre em Administração)'}. Use a folha de anos futuros como previsão.</p>
        <div className="scroll">
          <table className="table input-table">
            <thead><tr><th>Ano</th><th>Vínculos médios</th><th>Massa salarial (R$)</th><th>Vínculos em 1º/jan</th><th>Admissões</th><th>Rescisões que contam</th></tr></thead>
            <tbody>
              {range.map((yr) => (
                <tr key={yr}>
                  <td><strong>{yr}</strong></td>
                  {(['vinculos', 'folha', 'vinculosInicio', 'admissoes', 'rescisoes'] as const).map((k) => (
                    <td key={k}><input type="number" min={0} defaultValue={yf(yr, k)} onBlur={(e) => saveYear(yr, { [k]: num(e.target.value) })} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="FAP oficial publicado (FAPWeb)">
        <p className="muted small">Copie do extrato do FAPWeb. Os índices e percentis do último FAP servem de régua para estimar os próximos.</p>
        <div className="scroll">
          <table className="table input-table">
            <thead><tr><th>Vigência</th><th>FAP</th><th>Índ. frequência</th><th>Percentil</th><th>Índ. gravidade</th><th>Percentil</th><th>Índ. custo</th><th>Percentil</th></tr></thead>
            <tbody>
              {vigs.map((v) => (
                <tr key={v}>
                  <td><strong>{v}</strong></td>
                  {(['fap', 'freqIdx', 'freqPct', 'gravIdx', 'gravPct', 'custoIdx', 'custoPct'] as const).map((k) => (
                    <td key={k}><input type="number" min={0} step="0.0001" defaultValue={of(v, k)} onBlur={(e) => saveOff(v, { [k]: num(e.target.value) })} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
