// Service worker: guarda o aplicativo no aparelho para abrir sem internet.
const CACHE = 'conexao-segura-v2'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './favicon.svg', './manifest.webmanifest'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // Supabase e outros: o app trata o offline
  // Só o app fica guardado; outras páginas do site (ex.: /vendas/) seguem normais
  const scope = new URL(self.registration.scope).pathname
  if (url.pathname !== scope && url.pathname !== scope + 'index.html' && !url.pathname.startsWith(scope + 'assets/') && !url.pathname.endsWith('.svg') && !url.pathname.endsWith('.webmanifest')) return
  if (req.mode === 'navigate') {
    // página: tenta a rede, cai para a cópia guardada
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copy))
          return res
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    )
    return
  }
  // arquivos do app (js, css, ícones): usa a cópia e atualiza em segundo plano
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        })
        .catch(() => hit)
      return hit || net
    }),
  )
})
