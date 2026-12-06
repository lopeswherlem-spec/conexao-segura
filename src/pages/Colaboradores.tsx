import { useState } from 'react'
import { useApp, useCollection, useUnitFilter } from '../lib/app'
import { store, uid } from '../lib/store'
import { readSheet } from '../lib/exporter'
import { stabilityOf } from '../lib/controls'
import type { Employee, EmployeeStatus } from '../lib/types'
import { fmtDate, normalize } from '../lib/util'
import { Badge, Card, Empty, ExportButtons, Field, Modal, Page, useToast } from '../components/ui'

const STATUS_LABEL: Record<EmployeeStatus, string> = { ativo: 'Ativo', afastado: 'Afastado', ferias: 'Férias', desligado: 'Desligado' }
const STATUS_TONE: Record<EmployeeStatus, 'good' | 'warn' | 'info' | 'neutral'> = { ativo: 'good', afastado: 'warn', ferias: 'info', desligado: 'neutral' }

export default function Colaboradores() {
  const { company, units, unitId } = useApp()
  const byUnit = useUnitFilter()
  const employees = byUnit(useCollection('employees').items)
  const committees = useCollection('committees').items
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<EmployeeStatus | ''>('ativo')
  const [edit, setEdit] = useState<Employee | null>(null)
  const [bulk, setBulk] = useState(false)
  const toast = useToast()
  if (!company) return null

  const list = employees
    .filter((e) => (!status || e.status === status) && (!q || normalize(`${e.name} ${e.role} ${e.team} ${e.cpf}`).includes(normalize(q))))
    .sort((a, b) => a.name.localeCompare(b.name))
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? '—'

  return (
    <Page
      title="Colaboradores"
      subtitle={`${employees.filter((e) => e.status !== 'desligado').length} ativos no quadro`}
      actions={
        <>
          <ExportButtons name="colaboradores" rows={() => list.map((e) => ({ Nome: e.name, CPF: e.cpf, Funcao: e.role, Equipe: e.team, Unidade: unitName(e.unitId), Admissao: fmtDate(e.admission), Telefone: e.phone, Situacao: STATUS_LABEL[e.status] }))} />
          <button className="btn ghost" onClick={() => setBulk(true)}>Cadastro rápido</button>
          <button className="btn primary" onClick={() => setEdit({ id: uid(), companyId: company.id, unitId: unitId || units[0]?.id || '', name: '', status: 'ativo' })}>Novo</button>
        </>
      }
    >
      <div className="toolbar">
        <input placeholder="Buscar nome, função, equipe…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value as EmployeeStatus | '')}>
          <option value="">Todas as situações</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Card>
        {list.length === 0 ? (
          <Empty>Nenhum colaborador encontrado. Use o cadastro rápido para colar uma lista inteira.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Nome</th><th>Função</th><th>Equipe</th><th>Unidade</th><th>Admissão</th><th>Situação</th></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id} className="clickable" onClick={() => setEdit(e)}>
                  <td>{e.name}</td><td>{e.role}</td><td>{e.team}</td><td>{unitName(e.unitId)}</td><td>{fmtDate(e.admission)}</td>
                  <td>
                    <Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>{' '}
                    {(() => {
                      const st = stabilityOf(e.id, committees)
                      return st ? <Badge tone="warn">Estabilidade {st.committee.kind} até {fmtDate(st.end)}</Badge> : null
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <EmployeeForm emp={edit} onClose={() => setEdit(null)} />}
      {bulk && <BulkForm onClose={() => setBulk(false)} onDone={(n) => toast.show(`${n} colaboradores cadastrados`)} />}
      {toast.node}
    </Page>
  )
}

function EmployeeForm({ emp, onClose }: { emp: Employee; onClose: () => void }) {
  const { units } = useApp()
  const committees = useCollection('committees').items
  const [e, setE] = useState(emp)
  const st = stabilityOf(emp.id, committees)
  const save = async () => {
    if (!e.name.trim() || !e.unitId) return
    await store.save('employees', e)
    onClose()
  }
  return (
    <Modal title={emp.name || 'Novo colaborador'} onClose={onClose}>
      <div className="form">
        <Field label="Nome completo" full><input value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} /></Field>
        <Field label="CPF"><input value={e.cpf ?? ''} onChange={(x) => setE({ ...e, cpf: x.target.value })} /></Field>
        <Field label="Telefone"><input value={e.phone ?? ''} onChange={(x) => setE({ ...e, phone: x.target.value })} /></Field>
        <Field label="Função"><input value={e.role ?? ''} onChange={(x) => setE({ ...e, role: x.target.value })} /></Field>
        <Field label="Equipe / frente"><input value={e.team ?? ''} onChange={(x) => setE({ ...e, team: x.target.value })} /></Field>
        <Field label="Unidade">
          <select value={e.unitId} onChange={(x) => setE({ ...e, unitId: x.target.value })}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Admissão"><input type="date" value={e.admission ?? ''} onChange={(x) => setE({ ...e, admission: x.target.value })} /></Field>
        <Field label="Situação">
          <select value={e.status} onChange={(x) => setE({ ...e, status: x.target.value as EmployeeStatus })}>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        {st && (
          <p className={`full ${e.status === 'desligado' ? 'error' : 'note'}`}>
            {e.status === 'desligado' ? 'Atenção: ' : ''}membro eleito da {st.committee.kind} com estabilidade até {fmtDate(st.end)}. Dispensa sem justa causa não é permitida nesse período.
          </p>
        )}
      </div>
      <div className="modal-foot">
        <span className="spacer" />
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        <button className="btn primary" onClick={save}>Salvar</button>
      </div>
    </Modal>
  )
}

/** Cadastro em massa: colar linhas "Nome; Função; Equipe; CPF" ou importar planilha. */
function BulkForm({ onClose, onDone }: { onClose: () => void; onDone: (n: number) => void }) {
  const { company, units, unitId } = useApp()
  const [target, setTarget] = useState(unitId || units[0]?.id || '')
  const [text, setText] = useState('')
  const [err, setErr] = useState('')

  const parse = (): Partial<Employee>[] =>
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [name, role, team, cpf] = l.split(/[;\t]/).map((s) => s?.trim())
        return { name, role, team, cpf }
      })
      .filter((x) => x.name)

  const fromFile = async (f: File) => {
    try {
      const rows = await readSheet(f)
      const pick = (r: Record<string, unknown>, ...keys: string[]) => {
        for (const k of Object.keys(r)) if (keys.includes(normalize(k))) return String(r[k] ?? '').trim()
        return ''
      }
      setText(
        rows
          .map((r) => [pick(r, 'nome', 'colaborador', 'funcionario'), pick(r, 'funcao', 'cargo'), pick(r, 'equipe', 'frente', 'turma', 'setor'), pick(r, 'cpf')].join('; '))
          .filter((l) => !l.startsWith(';'))
          .join('\n'),
      )
    } catch {
      setErr('Não consegui ler a planilha. Use .xlsx ou .csv com cabeçalho Nome, Função, Equipe, CPF.')
    }
  }

  const items = parse()
  const save = async () => {
    if (!company || !target || !items.length) return
    await store.saveMany(
      'employees',
      items.map((i) => ({ id: uid(), companyId: company.id, unitId: target, status: 'ativo' as const, name: i.name!, role: i.role, team: i.team, cpf: i.cpf })),
    )
    onDone(items.length)
    onClose()
  }
  return (
    <Modal title="Cadastro rápido de colaboradores" onClose={onClose} wide>
      <div className="form">
        <Field label="Unidade">
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Ou importar planilha (.xlsx / .csv)">
          <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => e.target.files?.[0] && fromFile(e.target.files[0])} />
        </Field>
        <Field label="Cole uma pessoa por linha: Nome; Função; Equipe; CPF" full>
          <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={'João da Silva; Operador de motosserra; Equipe Corte; 000.000.000-00\nMaria Souza; Ajudante florestal; Equipe Baldeio'} />
        </Field>
        {err && <div className="error full">{err}</div>}
        <p className="muted full">{items.length} colaboradores prontos para cadastrar.</p>
      </div>
      <div className="modal-foot">
        <span className="spacer" />
        <button className="btn primary" disabled={!items.length} onClick={save}>Cadastrar {items.length}</button>
      </div>
    </Modal>
  )
}
