import { normalizar } from './texto'

/** O que dá para pedir pelo chat quando a troca de sprites está liberada. */
export type Comando =
  /** Vazio quando a pessoa só digitou "!sprite". */
  | { tipo: 'sprite'; nome: string }
  /** `quantos` é nulo quando o comando veio incompleto. */
  | { tipo: 'token'; nick: string; quantos: number | null }
  | { tipo: 'tokens-para-todos'; quantos: number | null }
  /** Troca o total de cada um, em vez de somar. */
  | { tipo: 'tokens-de-todos'; quantos: number | null }

/** Um erro de digitação não pode dar milhões de tokens a alguém. */
export const MAXIMO_POR_COMANDO = 1_000

export function lerComando(texto: string): Comando | null {
  const [comando, ...resto] = normalizar(texto).split(/\s+/)
  const [primeiro = '', segundo = ''] = resto
  if (comando === '!sprite') return { tipo: 'sprite', nome: primeiro }
  if (comando === '!token') return { tipo: 'token', nick: primeiro, quantos: lerQuantos(segundo) }
  if (comando === '!tokenstodos') return { tipo: 'tokens-para-todos', quantos: lerQuantos(primeiro) }
  if (comando === '!setartokens') return { tipo: 'tokens-de-todos', quantos: lerQuantos(primeiro, 0) }
  return null
}

function lerQuantos(texto: string, minimo = 1): number | null {
  if (!/^\d+$/.test(texto)) return null
  const quantos = Number(texto)
  return quantos >= minimo && quantos <= MAXIMO_POR_COMANDO ? quantos : null
}
