/** localStorage com fallback em memória (alguns navegadores/iframes bloqueiam o armazenamento). */
const mem = new Map<string, string>()
let ok = false
try {
  const k = '__cs_test__'
  localStorage.setItem(k, '1')
  localStorage.removeItem(k)
  ok = true
} catch {
  ok = false
}

export const storage = {
  get(k: string): string | null {
    return ok ? localStorage.getItem(k) : (mem.get(k) ?? null)
  },
  set(k: string, v: string) {
    if (ok) localStorage.setItem(k, v)
    else mem.set(k, v)
  },
  remove(k: string) {
    if (ok) localStorage.removeItem(k)
    else mem.delete(k)
  },
  keys(): string[] {
    return ok ? Object.keys(localStorage) : [...mem.keys()]
  },
  persistent: ok,
}
