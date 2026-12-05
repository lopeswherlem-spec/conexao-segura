import { useRef, useState } from 'react'
import { useApp } from '../lib/app'
import { isDemo, resetDemo, store, uid } from '../lib/store'
import { backupCompany, restoreCompany } from '../lib/exporter'
import type { Company, Unit } from '../lib/types'
import { Card, Empty, Field, Page, useToast } from '../components/ui'

export default function Admin({ firstRun }: { firstRun?: boolean }) {
  const { company, units, setCompanyId } = useApp()
  const toast = useToast()
  const [c, setC] = useState<Company>(company ?? { id: uid(), name: '' })
  const [newCompany, setNewCompany] = useState(!company)
  const [unit, setUnit] = useState<Unit | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const saveCompany = async () => {
    if (!c.name.trim()) return
    try {
      await store.saveCompany(c)
      setCompanyId(c.id)
      setNewCompany(false)
      toast.show('Empresa salva')
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Erro ao salvar')
    }
  }
  const saveUnit = async () => {
    if (!unit?.name.trim()) return
    await store.save('units', unit)
    setUnit(null)
    toast.show('Unidade salva')
  }

  return (
    <Page title={firstRun ? 'Bem-vindo ao Conexão Segura' : 'Administração'} subtitle={firstRun ? 'Cadastre sua empresa para começar.' : 'Empresa, unidades, backup e dados.'}>
      <div className="grid-2">
        <Card
          title={newCompany ? 'Nova empresa' : 'Dados da empresa'}
          actions={!newCompany && <button className="btn ghost" onClick={() => { setC({ id: uid(), name: '' }); setNewCompany(true) }}>Adicionar empresa</button>}
        >
          <div className="form">
            <Field label="Razão social / nome" full><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
            <Field label="CNPJ"><input value={c.cnpj ?? ''} onChange={(e) => setC({ ...c, cnpj: e.target.value })} /></Field>
            <Field label="CNAE preponderante"><input value={c.cnae ?? ''} onChange={(e) => setC({ ...c, cnae: e.target.value })} placeholder="0210-1/07" /></Field>
            <Field label="RAT (1, 2 ou 3%)">
              <select value={c.rat ?? ''} onChange={(e) => setC({ ...c, rat: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">—</option><option value="1">1%</option><option value="2">2%</option><option value="3">3%</option>
              </select>
            </Field>
          </div>
          <div className="modal-foot">
            {newCompany && company && <button className="btn ghost" onClick={() => { setC(company); setNewCompany(false) }}>Cancelar</button>}
            <span className="spacer" />
            <button className="btn primary" onClick={saveCompany}>Salvar empresa</button>
          </div>
        </Card>

        {company && (
          <Card title="Unidades" actions={<button className="btn ghost" onClick={() => setUnit({ id: uid(), companyId: company.id, name: '' })}>Nova unidade</button>}>
            {units.length === 0 && !unit && <Empty>Cadastre a primeira unidade (fazenda, obra, frente, filial).</Empty>}
            <ul className="simple-list">
              {units.map((u) => (
                <li key={u.id} className="clickable" onClick={() => setUnit(u)}>
                  <strong>{u.name}</strong> <span className="muted">{u.city}</span>
                </li>
              ))}
            </ul>
            {unit && (
              <div className="form boxed">
                <Field label="Nome da unidade" full><input value={unit.name} onChange={(e) => setUnit({ ...unit, name: e.target.value })} /></Field>
                <Field label="Cidade/UF"><input value={unit.city ?? ''} onChange={(e) => setUnit({ ...unit, city: e.target.value })} /></Field>
                <Field label="Horas de trabalho por dia (para o HHT)"><input type="number" step="0.1" min={0} value={unit.hoursPerDay ?? ''} placeholder="8,8" onChange={(e) => setUnit({ ...unit, hoursPerDay: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
                <Field label="Início do contador sem acidente"><input type="date" value={unit.counterStart ?? ''} onChange={(e) => setUnit({ ...unit, counterStart: e.target.value })} /></Field>
                <div className="full row-between">
                  <button className="btn danger ghost" onClick={async () => { await store.remove('units', unit.id); setUnit(null) }}>Excluir</button>
                  <span>
                    <button className="btn ghost" onClick={() => setUnit(null)}>Cancelar</button>
                    <button className="btn primary" onClick={saveUnit}>Salvar unidade</button>
                  </span>
                </div>
              </div>
            )}
          </Card>
        )}
      </div>

      {company && (
        <Card title="Backup e restauração">
          <p className="muted">Baixe uma cópia completa dos dados da empresa (colaboradores, efetivo, DDS, EPI, ocorrências) em um arquivo. Guarde em local seguro.</p>
          <div className="actions">
            <button className="btn primary" onClick={() => backupCompany(company)}>Baixar backup</button>
            <button className="btn ghost" onClick={() => fileRef.current?.click()}>Restaurar de um arquivo</button>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  const n = await restoreCompany(f, company)
                  toast.show(`${n} registros restaurados`)
                } catch (err) {
                  toast.show(err instanceof Error ? err.message : 'Falha ao restaurar')
                }
              }}
            />
            {isDemo && <button className="btn danger ghost" onClick={resetDemo}>Recomeçar demonstração</button>}
          </div>
        </Card>
      )}
      {toast.node}
    </Page>
  )
}
