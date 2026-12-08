import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { ActionItem, Inspection, Investigation, Occurrence, Apr, Permit, Benefit, Company, DDS, Employee, EpiDelivery, EpiItem, EpiReceipt, Unit } from './types'
import { CONTEST_STATUS_LABEL, ESPECIE_LABEL, ESPECIE_SHORT, TIMELINE_LABEL } from './fap'
import { PERMIT_CHECKS, PERMIT_LABEL } from './permits'
import { fmtDate, MONTHS } from './util'
import { CAUSE_LABEL, PROBABILITY, riskLevel, SEVERITY, SIX_M } from './investigation'
import { OCCURRENCE_LABEL } from './rules'
import { ACTION_STATUS } from './people'
import { DDS_THEMES } from './ddsThemes'

const GREEN: [number, number, number] = [15, 81, 50]

function header(doc: jsPDF, title: string, company: Company, subtitle?: string) {
  doc.setFillColor(...GREEN)
  doc.rect(0, 0, 210, 22, 'F')
  doc.setTextColor(255)
  doc.setFontSize(14)
  doc.text(title, 14, 10)
  doc.setFontSize(9)
  doc.text(`${company.name}${company.cnpj ? ' · CNPJ ' + company.cnpj : ''}`, 14, 16)
  if (subtitle) doc.text(subtitle, 196, 16, { align: 'right' })
  doc.setTextColor(0)
}

function footer(doc: jsPDF) {
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(120)
    doc.text(`Gerado pelo Conexão Segura em ${new Date().toLocaleString('pt-BR')}`, 14, 290)
    doc.text(`Página ${i} de ${pages}`, 196, 290, { align: 'right' })
  }
}

/** Ficha de controle de entrega de EPI (NR-6) de um colaborador */
export function fichaEpiPdf(company: Company, unit: Unit | undefined, emp: Employee, deliveries: EpiDelivery[], epis: EpiItem[], receipts: EpiReceipt[] = []) {
  const doc = new jsPDF()
  header(doc, 'Ficha de Controle de Entrega de EPI – NR-6', company)
  doc.setFontSize(10)
  const info = [
    ['Colaborador', emp.name],
    ['Função', emp.role ?? '—'],
    ['Unidade / Equipe', `${unit?.name ?? '—'} / ${emp.team ?? '—'}`],
    ['Admissão', fmtDate(emp.admission)],
    ['CPF', emp.cpf || '—'],
  ]
  autoTable(doc, { startY: 28, body: info, theme: 'plain', styles: { fontSize: 10, cellPadding: 1 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } } })
  const epiMap = new Map(epis.map((e) => [e.id, e]))
  const reasons: Record<string, string> = { admissao: 'Admissão', troca: 'Troca', perda: 'Perda', dano: 'Dano', outro: 'Outro' }
  const sorted = [...deliveries].sort((a, b) => a.date.localeCompare(b.date))
  const rMap = new Map(receipts.map((r) => [r.id, r]))
  const rows = sorted.map((d) => {
    const r = d.receiptId ? rMap.get(d.receiptId) : undefined
    return [fmtDate(d.date), epiMap.get(d.epiId)?.name ?? '—', d.ca ?? epiMap.get(d.epiId)?.ca ?? '—', String(d.qty), reasons[d.reason] ?? d.reason, r ? `\n\nEletrônica · ${new Date(r.signedAt).toLocaleString('pt-BR')}` : '']
  })
  // @ts-expect-error lastAutoTable é adicionado pelo plugin
  const y = doc.lastAutoTable.finalY + 4
  doc.setFontSize(8.5)
  const decl =
    'Declaro que recebi gratuitamente os Equipamentos de Proteção Individual abaixo, fui treinado(a) quanto ao seu uso correto, guarda e conservação, ' +
    'e estou ciente da obrigatoriedade de utilizá-los durante a jornada, de comunicar qualquer alteração que os torne impróprios e de devolvê-los ' +
    'quando da troca ou do desligamento, conforme a NR-6 e o art. 158 da CLT.'
  doc.text(doc.splitTextToSize(decl, 182), 14, y)
  autoTable(doc, {
    startY: y + 16,
    head: [['Data', 'EPI', 'CA', 'Qtd', 'Motivo', 'Assinatura do colaborador']],
    body: rows.length ? rows : [['—', 'Nenhuma entrega registrada', '', '', '', '']],
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9, minCellHeight: 9 },
    columnStyles: { 5: { cellWidth: 52, fontSize: 6.5, textColor: 90 } },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 5 && sorted[h.row.index]?.receiptId) h.cell.styles.minCellHeight = 16
    },
    didDrawCell: (h) => {
      if (h.section !== 'body' || h.column.index !== 5) return
      const d = sorted[h.row.index]
      const r = d?.receiptId ? rMap.get(d.receiptId) : undefined
      if (!r?.signature) return
      try {
        doc.addImage(r.signature, 'PNG', h.cell.x + 2, h.cell.y + 1, 34, 9)
      } catch {
        /* imagem inválida */
      }
    },
  })
  // @ts-expect-error plugin
  const end = doc.lastAutoTable.finalY + 20
  doc.line(14, end, 90, end)
  doc.line(120, end, 196, end)
  doc.setFontSize(9)
  doc.text('Assinatura do colaborador', 14, end + 5)
  doc.text('Responsável pela entrega', 120, end + 5)

  // Comprovantes eletrônicos: foto, assinatura, data, hora e local
  const used = receipts.filter((r) => sorted.some((d) => d.receiptId === r.id)).sort((a, b) => a.signedAt.localeCompare(b.signedAt))
  if (used.length) {
    doc.addPage()
    header(doc, 'Comprovantes eletrônicos de entrega de EPI', company, emp.name)
    let yy = 30
    doc.setFontSize(8)
    doc.setTextColor(90)
    doc.text(doc.splitTextToSize('Cada termo abaixo reúne os EPIs entregues no mesmo ato, com assinatura feita na tela pelo colaborador, foto no momento da entrega, data, hora e localização registradas pelo aparelho.', 182), 14, yy)
    doc.setTextColor(0)
    yy += 10
    for (const r of used) {
      if (yy > 245) {
        doc.addPage()
        yy = 20
      }
      doc.setDrawColor(210)
      doc.roundedRect(14, yy, 182, 44, 2, 2)
      try {
        if (r.photo) doc.addImage(r.photo, 'JPEG', 17, yy + 3, 38, 38)
      } catch {
        /* foto inválida */
      }
      try {
        doc.addImage(r.signature, 'PNG', 60, yy + 22, 50, 16)
      } catch {
        /* assinatura inválida */
      }
      doc.line(60, yy + 39, 112, yy + 39)
      doc.setFontSize(7)
      doc.text('Assinatura do colaborador', 60, yy + 42)
      doc.setFontSize(9)
      doc.setFont('helvetica', 'bold')
      doc.text(`Termo de ${new Date(r.signedAt).toLocaleString('pt-BR')}`, 60, yy + 7)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.text(r.geo ? `Local: ${r.geo.lat}, ${r.geo.lng}${r.geo.acc ? ` (±${r.geo.acc} m)` : ''}` : 'Local: não disponível', 60, yy + 12)
      if (r.deliveredBy) doc.text(`Entregue por: ${r.deliveredBy}`, 60, yy + 16)
      const items = r.deliveryIds
        .map((id) => sorted.find((d) => d.id === id))
        .filter(Boolean)
        .map((d) => `${d!.qty}x ${epiMap.get(d!.epiId)?.name ?? '—'} (CA ${d!.ca ?? '—'})`)
      doc.text(doc.splitTextToSize(items.join('\n'), 80), 116, yy + 7)
      yy += 48
    }
  }
  footer(doc)
  doc.save(`ficha-epi-${emp.name.replace(/\W+/g, '-').toLowerCase()}.pdf`)
}

/** Relatório mensal de DDS de uma unidade, com lista de presença */
export function ddsMensalPdf(company: Company, unit: Unit, year: number, month: number, list: DDS[], employees: Employee[]) {
  const doc = new jsPDF()
  const label = `${MONTHS[month]} de ${year}`
  header(doc, 'Relatório Mensal de DDS', company, `${unit.name} · ${label}`)
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date))
  const total = sorted.reduce((s, d) => s + d.participants.length, 0)
  doc.setFontSize(10)
  doc.text(`DDS realizados: ${sorted.length}    Participações: ${total}    Média por DDS: ${sorted.length ? (total / sorted.length).toFixed(1) : '0'}`, 14, 30)
  autoTable(doc, {
    startY: 34,
    head: [['Data', 'Tema', 'NR', 'Facilitador', 'Participantes']],
    body: sorted.map((d) => [fmtDate(d.date), d.title, d.nr ?? '—', d.facilitator ?? '—', String(d.participants.length)]),
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9 },
  })
  const empMap = new Map(employees.map((e) => [e.id, e]))
  for (const d of sorted) {
    doc.addPage()
    header(doc, `DDS – ${d.title}`, company, `${unit.name} · ${fmtDate(d.date)}`)
    const theme = DDS_THEMES.find((x) => x.id === d.themeId)
    let y = 30
    doc.setFontSize(10)
    doc.text(`Facilitador: ${d.facilitator ?? '—'}    Referência: ${d.nr ?? '—'}`, 14, y)
    y += 6
    if (theme) {
      for (const p of theme.points) {
        const lines = doc.splitTextToSize(`• ${p}`, 182)
        doc.text(lines, 14, y)
        y += lines.length * 5
      }
    }
    if (d.notes) {
      const lines = doc.splitTextToSize(`Observações: ${d.notes}`, 182)
      doc.text(lines, 14, y + 2)
      y += lines.length * 5 + 2
    }
    autoTable(doc, {
      startY: y + 4,
      head: [['#', 'Nome', 'Função', 'Assinatura']],
      body: d.participants.map((id, i) => [String(i + 1), empMap.get(id)?.name ?? '—', empMap.get(id)?.role ?? '', '']),
      headStyles: { fillColor: GREEN },
      styles: { fontSize: 9, minCellHeight: 8 },
      columnStyles: { 0: { cellWidth: 10 }, 3: { cellWidth: 60 } },
    })
  }
  footer(doc)
  doc.save(`dds-${unit.name.replace(/\W+/g, '-').toLowerCase()}-${year}-${String(month + 1).padStart(2, '0')}.pdf`)
}

/** Dossiê de um benefício: dados, linha do tempo, prazos, parecer e impacto no FAP */
export function dossiePdf(
  company: Company,
  b: Benefit,
  impacto: { vigencia: number; fapCom: number; fapSem: number; economia?: number }[],
  prazos: { label: string; date: string; done: boolean }[],
  chance: { pct: number; label: string },
) {
  const doc = new jsPDF()
  header(doc, 'Dossiê de benefício e contestação', company, `Gerado em ${fmtDate(new Date().toISOString())}`)
  autoTable(doc, {
    startY: 28,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 1 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } },
    body: [
      ['Colaborador', b.employeeName],
      ['Espécie atual', ESPECIE_LABEL[b.especie]],
      ['Espécie pedida / original', b.especieOriginal ? ESPECIE_LABEL[b.especieOriginal] : '—'],
      ['NB / CID', `${b.nb ?? '—'} / ${b.cid ?? '—'}`],
      ['Início (DIB) / Despacho (DDB)', `${fmtDate(b.dib)} / ${fmtDate(b.ddb)}`],
      ['Cessação / retorno previsto', `${fmtDate(b.dcb)} / ${fmtDate(b.retornoPrevisto)}`],
      ['Nexo pelo NTEP', b.ntep ? 'Sim' : 'Não'],
      ['Situação da contestação', CONTEST_STATUS_LABEL[b.contestStatus]],
      ['Parecer (indicador)', `${chance.label} · ${chance.pct}% dos elementos favoráveis`],
    ],
  })
  const tl = [...b.timeline].sort((x, y) => x.date.localeCompare(y.date))
  autoTable(doc, {
    // @ts-expect-error plugin
    startY: doc.lastAutoTable.finalY + 6,
    head: [['Data', 'Evento', 'Detalhes', 'Responsável', 'Protocolo']],
    body: tl.length
      ? tl.map((e) => [
          fmtDate(e.date),
          TIMELINE_LABEL[e.kind] + (e.kind === 'alteracao_especie' && e.toEspecie ? ` (${e.fromEspecie ? ESPECIE_SHORT[e.fromEspecie] : '?'} → ${ESPECIE_SHORT[e.toEspecie]})` : '') + (e.outcome ? ` – ${e.outcome}` : ''),
          [e.description, e.documents && `Docs: ${e.documents}`].filter(Boolean).join('\n'),
          e.responsible ?? '',
          e.protocol ?? '',
        ])
      : [['—', 'Nenhum evento registrado', '', '', '']],
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 42 } },
  })
  const body: string[][] = []
  for (const p of prazos) body.push([p.label, fmtDate(p.date), p.done ? 'Cumprido' : 'Em aberto'])
  if (body.length)
    autoTable(doc, {
      // @ts-expect-error plugin
      startY: doc.lastAutoTable.finalY + 6,
      head: [['Prazo', 'Data limite', 'Situação']],
      body,
      headStyles: { fillColor: GREEN },
      styles: { fontSize: 9 },
    })
  if (impacto.length)
    autoTable(doc, {
      // @ts-expect-error plugin
      startY: doc.lastAutoTable.finalY + 6,
      head: [['Vigência FAP', 'FAP com o benefício', 'FAP sem o benefício', 'RAT a mais (estimado)']],
      body: impacto.map((i) => [String(i.vigencia), i.fapCom.toFixed(4), i.fapSem.toFixed(4), i.economia !== undefined ? i.economia.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—']),
      headStyles: { fillColor: GREEN },
      styles: { fontSize: 9 },
    })
  footer(doc)
  doc.save(`dossie-${b.employeeName.replace(/\W+/g, '-').toLowerCase()}-${b.nb ?? b.dib}.pdf`)
}

function signatureBlock(doc: jsPDF, title: string, names: string[]) {
  autoTable(doc, {
    // @ts-expect-error plugin
    startY: doc.lastAutoTable.finalY + 6,
    head: [[title, 'Assinatura']],
    body: names.length ? names.map((n) => [n, '']) : [['', '']],
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9, minCellHeight: 9 },
    columnStyles: { 1: { cellWidth: 70 } },
  })
}

export function aprPdf(company: Company, a: Apr, employees: Employee[], unit?: Unit) {
  const doc = new jsPDF()
  header(doc, `APR ${a.number} – ${a.activity}`, company, `${unit?.name ?? ''} · ${fmtDate(a.date)}`)
  autoTable(doc, {
    startY: 28,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 1 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    body: [['Local', a.location ?? '—'], ['Elaborada por', a.preparedBy ?? '—'], ['Aprovada por', a.approvedBy ?? '—'], ['EPIs obrigatórios', a.ppe.join(', ') || '—']],
  })
  const R = { 1: 'Baixo', 2: 'Médio', 3: 'Alto' } as const
  autoTable(doc, {
    // @ts-expect-error plugin
    startY: doc.lastAutoTable.finalY + 4,
    head: [['Etapa', 'Perigos e riscos', 'Medidas de controle', 'Risco']],
    body: a.steps.map((s) => [s.step, s.hazards, s.controls, R[s.risk]]),
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9 },
  })
  signatureBlock(doc, 'Equipe ciente desta APR', a.team.map((id) => employees.find((e) => e.id === id)?.name ?? ''))
  footer(doc)
  doc.save(`${a.number}.pdf`)
}

export function permitPdf(company: Company, p: Permit, employees: Employee[], unit?: Unit, apr?: Apr) {
  const doc = new jsPDF()
  header(doc, `${p.number} – ${PERMIT_LABEL[p.kind]}`, company, `${unit?.name ?? ''} · ${fmtDate(p.date)} ${p.start ?? ''}–${p.end ?? ''}`)
  autoTable(doc, {
    startY: 28,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 1 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    body: [
      ['Atividade', p.activity],
      ['Local', p.location ?? '—'],
      ['APR', apr ? `${apr.number} · ${apr.activity}` : '—'],
      ['Emitente', p.issuer ?? '—'],
      ['Supervisor', p.supervisor ?? '—'],
      ...(p.kind === 'pte' ? [['Vigia', p.watcher ?? '—'], ['Gases', `O₂ ${p.gas?.o2 ?? '—'}% · LIE ${p.gas?.lie ?? '—'}% · H₂S ${p.gas?.h2s ?? '—'} ppm · CO ${p.gas?.co ?? '—'} ppm`]] : []),
      ['Status', p.status],
    ],
  })
  autoTable(doc, {
    // @ts-expect-error plugin
    startY: doc.lastAutoTable.finalY + 4,
    head: [['Verificação', 'OK']],
    body: PERMIT_CHECKS[p.kind].map((c) => [c, p.checks[c] ? 'Sim' : 'Não']),
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9 },
    columnStyles: { 1: { cellWidth: 20 } },
  })
  signatureBlock(doc, 'Executantes', p.workers.map((id) => employees.find((e) => e.id === id)?.name ?? ''))
  signatureBlock(doc, 'Liberação e encerramento', [`Emitente: ${p.issuer ?? ''}`, `Supervisor: ${p.supervisor ?? ''}`, ...(p.kind === 'pte' ? [`Vigia: ${p.watcher ?? ''}`] : []), 'Encerramento (data/hora):'])
  footer(doc)
  doc.save(`${p.number}.pdf`)
}

/** Relatório mensal consolidado de SST */
export function relatorioMensalPdf(company: Company, scope: string, monthLabel: string, sections: { title: string; rows: [string, string][] }[]) {
  const doc = new jsPDF()
  header(doc, `Relatório mensal de SST · ${monthLabel}`, company, scope)
  let y = 30
  for (const s of sections) {
    autoTable(doc, {
      startY: y,
      head: [[s.title, '']],
      body: s.rows.length ? s.rows : [['—', '']],
      headStyles: { fillColor: GREEN },
      styles: { fontSize: 9.5 },
      columnStyles: { 0: { cellWidth: 120 }, 1: { halign: 'right', fontStyle: 'bold' } },
    })
    // @ts-expect-error plugin
    y = doc.lastAutoTable.finalY + 6
  }
  footer(doc)
  doc.save(`relatorio-sst-${monthLabel.replace(/\W+/g, '-').toLowerCase()}.pdf`)
}

/** Relatório de investigação de acidente com espinha de peixe e 5 porquês */
export function investigacaoPdf(company: Company, inv: Investigation, occ: Occurrence, actions: ActionItem[], unit: Unit | undefined, employees: Employee[]) {
  const doc = new jsPDF()
  header(doc, 'Relatório de Investigação de Acidente', company, unit?.name)
  const r = riskLevel(inv)
  const sev = (v: number) => `${v} · ${SEVERITY.find((x) => x.v === v)?.label ?? ''}`
  const inv2 = (occ.involved ?? [])
    .map((i) => `${i.name || employees.find((e) => e.id === i.employeeId)?.name || ''}${i.company ? ` (${i.company})` : ''}${i.injury ? `: ${i.injury}` : ''}`)
    .filter(Boolean)
    .join('; ')
  autoTable(doc, {
    startY: 28,
    theme: 'plain',
    styles: { fontSize: 9.5, cellPadding: 1.2 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 46 } },
    body: [
      ['Ocorrência', `${OCCURRENCE_LABEL[occ.type]} · ${fmtDate(occ.date)}${occ.time ? ' ' + occ.time : ''}`],
      ['Local', occ.location ?? '—'],
      ['Envolvidos', inv2 || '—'],
      ['Descrição', occ.description],
      ['Investigação', `Aberta em ${fmtDate(inv.openedAt)} · prazo ${fmtDate(inv.deadline)}${inv.concludedAt ? ` · concluída em ${fmtDate(inv.concludedAt)}` : ''}`],
      ['Equipe', inv.team.join('; ') || '—'],
      ['Gravidade real', sev(inv.severityReal)],
      ['Gravidade potencial', sev(inv.severityPotential)],
      ['Probabilidade', `${inv.probability} · ${PROBABILITY.find((x) => x.v === inv.probability)?.label ?? ''}`],
      ['Risco de repetição', `${r.score} · ${r.label}. ${r.rule}.`],
    ],
  })
  // @ts-expect-error plugin
  let y = doc.lastAutoTable.finalY + 4
  const para = (title: string, text?: string) => {
    if (!text?.trim()) return
    if (y > 250) { doc.addPage(); y = 20 }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(title, 14, y)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5)
    const lines = doc.splitTextToSize(text, 182)
    doc.text(lines, 14, y + 5)
    y += 8 + lines.length * 4.2
  }
  para('Sequência dos fatos', inv.narrative)
  para('Contexto', inv.context)
  if (inv.witnesses.length) {
    autoTable(doc, { startY: y, head: [['Testemunha', 'Depoimento']], body: inv.witnesses.map((w) => [`${w.name}${w.role ? `\n${w.role}` : ''}`, w.statement]), headStyles: { fillColor: GREEN }, styles: { fontSize: 9 }, columnStyles: { 0: { cellWidth: 45 } } })
    // @ts-expect-error plugin
    y = doc.lastAutoTable.finalY + 6
  }

  // Espinha de peixe
  doc.addPage()
  header(doc, 'Diagrama de Ishikawa (espinha de peixe · 6M)', company, fmtDate(occ.date))
  const spineY = 150, x0 = 12, x1 = 166
  doc.setDrawColor(15, 81, 50); doc.setLineWidth(1.2)
  doc.line(x0, spineY, x1, spineY)
  doc.setFillColor(...GREEN)
  doc.roundedRect(x1 + 1, spineY - 20, 30, 40, 2, 2, 'F')
  doc.setTextColor(255); doc.setFontSize(7.5)
  doc.text(doc.splitTextToSize(inv.problem || occ.description, 26).slice(0, 9), x1 + 3, spineY - 15)
  doc.setTextColor(0)
  const cols = [52, 100, 148]
  SIX_M.forEach((m, i) => {
    const top = i < 3
    const cx = cols[i % 3]
    const yEnd = top ? 48 : 252
    doc.setDrawColor(15, 81, 50); doc.setLineWidth(0.6)
    doc.line(cx, yEnd, cx + 16, spineY)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10)
    doc.text(m.label, cx, top ? 42 : 260, { align: 'center' })
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8)
    const items = inv.ishikawa[m.key]
    let ty = top ? 56 : 160
    for (const it of items.slice(0, 9)) {
      const lines = doc.splitTextToSize(`• ${it}`, top ? 32 : 27)
      doc.text(lines, top ? cx - 36 : cx - 30, ty)
      ty += lines.length * 3.4 + 1.2
    }
    if (!items.length) { doc.setTextColor(150); doc.text('—', cx - 36, ty); doc.setTextColor(0) }
  })

  // 5 porquês, causas e ações
  doc.addPage()
  header(doc, '5 porquês, causas e plano de ação', company)
  const whys = inv.whys.filter((w) => w.trim())
  autoTable(doc, {
    startY: 28,
    head: [['', `Problema: ${inv.problem || occ.description}`]],
    body: whys.length ? whys.map((w, i) => [`Por quê ${i + 1}`, w]) : [['—', 'Não preenchido']],
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9.5 },
    columnStyles: { 0: { cellWidth: 26, fontStyle: 'bold' } },
  })
  // @ts-expect-error plugin
  y = doc.lastAutoTable.finalY + 6
  autoTable(doc, {
    startY: y,
    head: [['Tipo', 'Causa']],
    body: inv.causes.length ? inv.causes.map((c) => [CAUSE_LABEL[c.kind], c.text]) : [['—', 'Não definidas']],
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9.5 },
    columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' } },
  })
  // @ts-expect-error plugin
  y = doc.lastAutoTable.finalY + 6
  autoTable(doc, {
    startY: y,
    head: [['Ação', 'Responsável', 'Prazo', 'Status']],
    body: actions.length ? actions.map((a) => [a.what, a.who ?? '—', fmtDate(a.due), ACTION_STATUS[a.status]]) : [['Nenhuma ação cadastrada', '', '', '']],
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9.5 },
  })
  // @ts-expect-error plugin
  y = doc.lastAutoTable.finalY + 6
  para('Lições aprendidas', inv.lessons)
  if (y > 250) { doc.addPage(); y = 30 }
  y += 14
  doc.setLineWidth(0.3); doc.setDrawColor(0)
  doc.line(14, y, 90, y); doc.line(120, y, 196, y)
  doc.setFontSize(9)
  doc.text('Responsável pela investigação', 14, y + 5)
  doc.text(`Aprovação${inv.approvedBy ? ': ' + inv.approvedBy : ''}`, 120, y + 5)
  footer(doc)
  doc.save(`investigacao-${occ.date}.pdf`)
}

/** Relatório de uma inspeção, com as fotos das não conformidades */
export function inspecaoPdf(company: Company, i: Inspection, unit?: Unit) {
  const doc = new jsPDF()
  header(doc, `Inspeção – ${i.title}`, company, `${unit?.name ?? ''} · ${fmtDate(i.date)}`)
  const items = Object.keys(i.answers)
  const nc = items.filter((it) => i.answers[it] === 'nc')
  const avaliados = items.filter((it) => i.answers[it] !== 'na').length
  const pct = avaliados ? Math.round(((avaliados - nc.length) / avaliados) * 100) : 100
  autoTable(doc, {
    startY: 28,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 1 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 45 } },
    body: [
      ['O que foi inspecionado', i.target || '—'],
      ['Inspetor', i.inspector || '—'],
      ['Resultado', `${pct}% conforme · ${nc.length} não conformidade(s)`],
      ...(i.notes ? [['Observações', i.notes]] : []),
    ],
  })
  const LBL = { c: 'Conforme', nc: 'Não conforme', na: 'N/A' } as const
  autoTable(doc, {
    // @ts-expect-error plugin
    startY: doc.lastAutoTable.finalY + 4,
    head: [['Item', 'Situação', 'Descrição']],
    body: items.map((it) => [it, LBL[i.answers[it]], i.answers[it] === 'nc' ? i.ncNotes[it] ?? '' : '']),
    headStyles: { fillColor: GREEN },
    styles: { fontSize: 9 },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 1 && h.cell.raw === 'Não conforme') h.cell.styles.textColor = [180, 30, 30]
    },
  })
  const fotos = nc.filter((it) => i.ncPhotos?.[it])
  if (fotos.length) {
    doc.addPage()
    doc.setFontSize(13)
    doc.text('Registro fotográfico das não conformidades', 14, 18)
    let x = 14
    let y = 26
    const W = 88
    const H = 66
    for (const it of fotos) {
      if (y + H + 16 > 282) {
        doc.addPage()
        y = 18
      }
      try {
        const p = doc.getImageProperties(i.ncPhotos![it])
        const k = Math.min(W / p.width, H / p.height)
        doc.addImage(i.ncPhotos![it], 'JPEG', x, y, p.width * k, p.height * k)
      } catch {
        /* foto inválida: segue sem ela */
      }
      doc.setFontSize(8)
      const cap = doc.splitTextToSize(`${it}${i.ncNotes[it] ? ': ' + i.ncNotes[it] : ''}`, W)
      doc.text(cap.slice(0, 3), x, y + H + 4)
      if (x === 14) x = 108
      else {
        x = 14
        y += H + 16
      }
    }
  }
  footer(doc)
  doc.save(`inspecao-${i.date}.pdf`)
}
