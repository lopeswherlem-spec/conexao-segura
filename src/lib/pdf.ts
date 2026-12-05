import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Company, DDS, Employee, EpiDelivery, EpiItem, Unit } from './types'
import { fmtDate, MONTHS } from './util'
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
export function fichaEpiPdf(company: Company, unit: Unit | undefined, emp: Employee, deliveries: EpiDelivery[], epis: EpiItem[]) {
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
  const rows = [...deliveries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => [fmtDate(d.date), epiMap.get(d.epiId)?.name ?? '—', d.ca ?? epiMap.get(d.epiId)?.ca ?? '—', String(d.qty), reasons[d.reason] ?? d.reason, ''])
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
    columnStyles: { 5: { cellWidth: 50 } },
  })
  // @ts-expect-error plugin
  const end = doc.lastAutoTable.finalY + 20
  doc.line(14, end, 90, end)
  doc.line(120, end, 196, end)
  doc.setFontSize(9)
  doc.text('Assinatura do colaborador', 14, end + 5)
  doc.text('Responsável pela entrega', 120, end + 5)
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
