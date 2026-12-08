import { useEffect, useRef, useState } from 'react'

/** Campo de assinatura desenhada com o dedo ou caneta */
export function SignaturePad({ onChange }: { onChange: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    const ctx = c.getContext('2d')!
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0b1f3a'
  }, [])

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const down = (e: React.PointerEvent) => {
    e.preventDefault()
    ref.current!.setPointerCapture(e.pointerId)
    drawing.current = true
    const ctx = ref.current!.getContext('2d')!
    const [x, y] = pos(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 0.1, y + 0.1)
    ctx.stroke()
  }
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return
    const ctx = ref.current!.getContext('2d')!
    const [x, y] = pos(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = false
    setEmpty(false)
    onChange(ref.current!.toDataURL('image/png'))
  }
  const clear = () => {
    const c = ref.current!
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setEmpty(true)
    onChange('')
  }
  return (
    <div className="sigpad">
      <canvas ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} aria-label="Área de assinatura" />
      {empty && <span className="sig-hint">Assine aqui com o dedo</span>}
      <button type="button" className="btn ghost sig-clear" onClick={clear}>Limpar</button>
    </div>
  )
}

/** Reduz uma imagem para no máximo `max` px e devolve JPEG em data URL */
export function shrinkImage(file: File, max = 640, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', quality))
    }
    img.onerror = reject
    img.src = url
  })
}

/** Foto pela câmera do celular (ou arquivo no computador) */
export function PhotoCapture({ value, onChange, label = 'Tirar foto', facing = 'user', onRemove }: { value?: string; onChange: (dataUrl: string) => void; label?: string; facing?: 'user' | 'environment'; onRemove?: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="photocap">
      {value ? <img src={value} alt="Foto" /> : <div className="photo-empty">Sem foto</div>}
      <label className="btn ghost">
        {busy ? 'Processando…' : value ? 'Trocar foto' : label}
        <input
          type="file"
          accept="image/*"
          capture={facing}
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            setBusy(true)
            try {
              onChange(await shrinkImage(f))
            } finally {
              setBusy(false)
              e.target.value = ''
            }
          }}
        />
      </label>
      {value && onRemove && <button type="button" className="btn link small" onClick={onRemove}>Remover</button>}
    </div>
  )
}

/** Localização aproximada, sem travar se o usuário negar ou não houver GPS */
export function getGeo(timeout = 6000): Promise<{ lat: number; lng: number; acc?: number } | undefined> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(undefined)
    const t = setTimeout(() => resolve(undefined), timeout + 500)
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          clearTimeout(t)
          resolve({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy) })
        },
        () => {
          clearTimeout(t)
          resolve(undefined)
        },
        { enableHighAccuracy: true, timeout, maximumAge: 60000 },
      )
    } catch {
      clearTimeout(t)
      resolve(undefined)
    }
  })
}

/** Começa a buscar a localização ao abrir a tela, para não atrasar o salvamento */
export function useGeo() {
  const [p] = useState(() => getGeo())
  return (wait = 1500) => Promise.race([p, new Promise<undefined>((r) => setTimeout(() => r(undefined), wait))])
}
