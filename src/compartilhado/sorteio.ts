export type Moeda = 'KK' | 'DD'

export type Premio =
  | { tipo: 'moeda'; moeda: Moeda; quantia: number }
  | { tipo: 'especial'; descricao: string }

export interface Participante {
  /** ID da conta na Twitch. Não muda quando a pessoa troca de nick. */
  id: string
  nome: string
  sub: boolean
}

export type Fase =
  | { tipo: 'aberto' }
  | {
      tipo: 'girando'
      sorteado: Participante
      chance: number
      /** Instantes em milissegundos desde a época, para a roleta retomar do ponto certo se recarregar. */
      inicio: number
      fim: number
      faixa: string[]
      /** Posição do sorteado dentro da faixa. */
      parada: number
    }
  | { tipo: 'sorteado'; sorteado: Participante; chance: number }

export interface Sorteio {
  id: string
  palavraChave: string
  premio: Premio
  participantes: Participante[]
  fase: Fase
}

export interface ConfiguracaoDoSorteio {
  palavraChave: string
  premio: Premio
}

const formatoDeQuantia = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

export function descreverPremio(premio: Premio): string {
  return premio.tipo === 'moeda'
    ? `${formatoDeQuantia.format(premio.quantia)} ${premio.moeda}`
    : premio.descricao
}

export function descreverChance(chance: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 }).format(chance)
}
