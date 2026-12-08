/** Traduz as mensagens do Supabase Auth para português */
export function authErrorPt(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'string' ? e : ''
  const m = msg.toLowerCase()
  const secs = msg.match(/after (\d+) seconds?/i)
  if (secs) return `Aguarde ${secs[1]} segundos e tente de novo.`
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (m.includes('email not confirmed')) return 'Seu e-mail ainda não foi confirmado. Abra o link que enviamos para o seu e-mail e depois entre.'
  if (m.includes('user already registered') || m.includes('already been registered')) return 'Este e-mail já tem cadastro. Toque em "Já tenho conta" para entrar.'
  if (m.includes('password should be at least') || m.includes('weak password')) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (m.includes('unable to validate email') || m.includes('invalid format') || m.includes('email address') && m.includes('invalid')) return 'Confira o e-mail digitado.'
  if (m.includes('rate limit') || m.includes('too many requests')) return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Cadastros estão temporariamente fechados.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sem conexão com a internet. Tente de novo.'
  return msg || 'Não foi possível concluir. Tente de novo.'
}
