/** Identificação do fornecedor nos termos. Preencha no ambiente (Cloudflare) ou no .env.production. */
const env = import.meta.env as Record<string, string | undefined>

export const LEGAL = {
  /** Nome de quem presta o serviço (pessoa física por enquanto, ou a empresa quando houver CNPJ) */
  name: env.VITE_LEGAL_NAME || 'Conexão Segura',
  /** CPF ou CNPJ, se quiser exibir */
  doc: env.VITE_LEGAL_DOC || '',
  /** Cidade/UF do fornecedor (foro) */
  city: env.VITE_LEGAL_CITY || '',
  /** E-mail de contato e do encarregado de dados (LGPD) */
  email: env.VITE_CONTACT_EMAIL || '',
}

/** Mude a versão sempre que o texto mudar de forma relevante */
export const TERMS_VERSION = '2026-12-06'
export const TERMS_DATE = '6 de dezembro de 2026'
