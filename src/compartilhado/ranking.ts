import type { Conta } from './painel'
import { descreverPremio, type Moeda } from './sorteio'

export type Criterio = Moeda | 'vitorias'

export interface Colocado {
  /** Quem empata divide a posição, e a seguinte é pulada: 1º, 1º, 3º. */
  posicao: number
  viewer: Conta
  total: number
}

export interface Ranking {
  /** Os dez primeiros. */
  colocados: Colocado[]
  /** Quantos têm o mesmo total do último mostrado, mas não couberam. */
  empatadosDeFora: number
  /** O dia com vitórias mais próximo antes do período. */
  anterior: string | null
  /** O dia com vitórias mais próximo depois do período. */
  seguinte: string | null
}

export function descreverPontos(criterio: Criterio, total: number): string {
  if (criterio === 'vitorias') return total === 1 ? '1 vitória' : `${total} vitórias`
  return descreverPremio({ tipo: 'moeda', moeda: criterio, quantia: total })
}
