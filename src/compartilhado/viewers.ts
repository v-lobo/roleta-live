import type { Conta } from './painel'

/** Alguém que já entrou em um sorteio ou venceu alguma vez. */
export interface ViewerConhecido extends Conta {
  /** Como estava na última participação. */
  sub: boolean
  /** Em quantos dias escreveu no chat enquanto o programa o lia. */
  dias: number
  /** Nulo para quem ganhou tokens sem nunca ter aparecido. */
  primeiraVezEm: number | null
  ultimaVezEm: number | null
  /** Em quantos sorteios entrou desde que o programa passou a contar. */
  sorteios: number
  sorteiosVencidos: number
  disputasVencidas: number
  /** Quantas vezes foi sorteado e não resgatou. */
  fugas: number
  /** Cada um paga uma troca de sprite pelo chat. */
  tokens: number
}

export const MAXIMO_DE_TOKENS = 9_999
