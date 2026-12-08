/** Marca Conexão Segura: escudo com dois elos encaixados */
export function Logo({ size = 32, light = false }: { size?: number; light?: boolean }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden>
      <path d="M60 6 16 22v30c0 30 19 53 44 62 25-9 44-32 44-62V22z" fill={light ? '#fff' : '#0f5132'} />
      <g fill="none" strokeWidth="9" strokeLinecap="round">
        <rect x="30" y="44" width="36" height="26" rx="13" stroke={light ? '#0f5132' : '#fff'} />
        <rect x="54" y="52" width="36" height="26" rx="13" stroke={light ? '#2e9e62' : '#7fd6a0'} />
      </g>
    </svg>
  )
}
