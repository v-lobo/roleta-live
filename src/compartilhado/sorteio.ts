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

/** Quem escreveu no chat, com o cargo que tem no canal. */
export interface Autor extends Participante {
  dono?: boolean
  moderador?: boolean
}

export interface Regras {
  soSeguidores: boolean
  /** Há quantos dias a pessoa precisa seguir o canal. Zero aceita quem acabou de seguir. */
  diasDeFollow: number
  soSubs: boolean
  /** Impede quem já tem uma vitória no bloco de participar. */
  umaVitoriaPorBloco: boolean
  /** Quem vence volta para a lista e concorre também no giro seguinte. */
  vencedorContinua: boolean
  donoParticipa: boolean
  moderadoresParticipam: boolean
  multiplicadorDeSub: number
  /** Contagem até a hora do primeiro giro. Zero abre o sorteio sem cronômetro. */
  segundosParaGirar: number
  segundosParaResgatar: number
}

export interface ConfiguracaoDoSorteio {
  palavraChave: string
  premio: Premio
  regras: Regras
}

export const REGRAS_INICIAIS: Regras = {
  soSeguidores: true,
  diasDeFollow: 0,
  soSubs: false,
  umaVitoriaPorBloco: false,
  vencedorContinua: false,
  donoParticipa: false,
  moderadoresParticipam: true,
  multiplicadorDeSub: 2,
  segundosParaGirar: 120,
  segundosParaResgatar: 30
}

/** Os limites de cada regra, usados tanto no formulário quanto na conferência. */
export const LIMITES = {
  diasDeFollow: { minimo: 0, maximo: 3650 },
  multiplicadorDeSub: { minimo: 1, maximo: 10 },
  segundosParaGirar: { minimo: 0, maximo: 3600 },
  segundosParaResgatar: { minimo: 5, maximo: 600 }
} as const

/** Instantes sempre em milissegundos desde a época, para a roleta retomar do ponto certo se recarregar. */
export type Fase =
  | { tipo: 'aberto' }
  | {
      tipo: 'girando'
      sorteado: Participante
      chance: number
      inicio: number
      fim: number
      faixa: string[]
      /** Posição do sorteado dentro da faixa. */
      parada: number
    }
  | { tipo: 'resgate'; sorteado: Participante; chance: number; inicio: number; fim: number }
  | { tipo: 'capturado'; sorteado: Participante; chance: number; em: number; falas: string[] }
  | { tipo: 'escapou'; sorteado: Participante; chance: number; em: number; falas: string[] }

export interface Sorteio {
  id: string
  /** Um sorteio de teste usa participantes falsos e não vale prêmio. */
  teste: boolean
  palavraChave: string
  premio: Premio
  regras: Regras
  /** Quando o cronômetro chega a zero. Nulo quando o sorteio abriu sem cronômetro. */
  horaDeGirar: number | null
  participantes: Participante[]
  vencedores: Participante[]
  /** IDs de quem o streamer tirou deste sorteio. */
  removidos: string[]
  fase: Fase
}

/** Por que alguém que digitou a palavra-chave não entrou. */
export type Barreira =
  | 'participando'
  | 'venceu'
  | 'venceu-no-bloco'
  | 'removido'
  | 'dono-do-canal'
  | 'moderador'
  | 'nao-e-sub'
  | 'nao-segue'
  | 'follow-recente'

/** Limitar a uma vitória por bloco vale mais do que deixar o vencedor continuar. */
export function podeVencerDeNovo(regras: Regras): boolean {
  return regras.vencedorContinua && !regras.umaVitoriaPorBloco
}

export function calcularPeso(participante: Participante, regras: Regras): number {
  return participante.sub ? regras.multiplicadorDeSub : 1
}

export function somarPesos(participantes: Participante[], regras: Regras): number {
  return participantes.reduce((soma, p) => soma + calcularPeso(p, regras), 0)
}

const formatoDeQuantia = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const formatoDeChance = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1
})

export function descreverQuantia(quantia: number): string {
  return formatoDeQuantia.format(quantia)
}

export function descreverPremio(premio: Premio): string {
  return premio.tipo === 'moeda'
    ? `${descreverQuantia(premio.quantia)} ${premio.moeda}`
    : premio.descricao
}

export function descreverChance(chance: number): string {
  return chance > 0 && chance < 0.001 ? 'menos de 0,1%' : formatoDeChance.format(chance)
}

export function descreverTempo(milissegundos: number): string {
  const segundos = Math.max(0, Math.ceil(milissegundos / 1000))
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}
