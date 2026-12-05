import * as XLSX from 'xlsx'
import { COLLECTIONS, type Company } from './types'
import { store } from './store'
import { today } from './util'

export type Row = Record<string, string | number | undefined | null>

function download(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function exportExcel(rows: Row[], name: string) {
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31))
  XLSX.writeFile(wb, `${name}-${today()}.xlsx`)
}

export function exportCsv(rows: Row[], name: string) {
  const ws = XLSX.utils.json_to_sheet(rows)
  const csv = XLSX.utils.sheet_to_csv(ws, { FS: ';' })
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `${name}-${today()}.csv`)
}

/** Lê .xlsx, .xls ou .csv e devolve as linhas como objetos (cabeçalho na 1ª linha). */
export async function readSheet(file: File): Promise<Row[]> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf)
  const ws = wb.Sheets[wb.SheetNames[0]]
  return XLSX.utils.sheet_to_json<Row>(ws, { defval: '' })
}

export async function backupCompany(company: Company) {
  const data: Record<string, unknown> = { version: 1, exportedAt: new Date().toISOString(), company }
  for (const c of COLLECTIONS) data[c] = await store.list(c, company.id)
  download(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    `backup-${company.name.replace(/\W+/g, '-').toLowerCase()}-${today()}.json`,
  )
}

export async function restoreCompany(file: File, company: Company) {
  const data = JSON.parse(await file.text())
  if (data.version !== 1) throw new Error('Arquivo de backup inválido.')
  let total = 0
  for (const c of COLLECTIONS) {
    const items = (data[c] ?? []) as { companyId: string }[]
    if (!items.length) continue
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await store.saveMany(c, items.map((i) => ({ ...i, companyId: company.id })) as any)
    total += items.length
  }
  return total
}
