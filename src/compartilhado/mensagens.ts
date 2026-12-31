import type { EstadoDaConta, QualConta } from './painel'

/** Os momentos do sorteio que podem ser anunciados no chat. */
export type Acontecimento = 'aberto' | 'sorteado' | 'capturado' | 'escapou' | 'encerrado'

/** O que pode ser escrito entre chaves em um texto, como {premio}. */
export type Campo = 'premio' | 'palavra' | 'nick' | 'chance' | 'prazo' | 'vencedores'

export type QuemFala = 'ninguem' | 'streamer' | 'bot'

export interface Mensagem {
  ligada: boolean
  texto: string
}

export interface Mensagens {
  quemFala: QuemFala
  textos: Record<Acontecimento, Mensagem>
}

export const ACONTECIMENTOS: { id: Acontecimento; nome: string; campos: Campo[] }[] = [
  { id: 'aberto', nome: 'Sorteio aberto', campos: ['premio', 'palavra'] },
  {
    id: 'sorteado',
    nome: 'Roleta parou em alguém',
    campos: ['nick', 'prazo', 'premio', 'chance', 'palavra']
  },
  { id: 'capturado', nome: 'Prêmio resgatado', campos: ['nick', 'premio', 'chance', 'palavra'] },
  { id: 'escapou', nome: 'Prazo esgotado', campos: ['nick', 'premio', 'chance', 'palavra'] },
  { id: 'encerrado', nome: 'Sorteio encerrado', campos: ['vencedores', 'premio'] }
]

export const MENSAGENS_INICIAIS: Mensagens = {
  quemFala: 'ninguem',
  textos: {
    aberto: {
      ligada: true,
      texto: 'Sorteio de {premio} aberto! Digite {palavra} no chat para participar.'
    },
    sorteado: {
      ligada: true,
      texto:
        '@{nick}, a roleta parou em você! Mande qualquer mensagem em até {prazo} segundos para ganhar {premio}. Sua chance era de {chance}.'
    },
    capturado: {
      ligada: true,
      texto: '@{nick} respondeu a tempo e ganhou {premio}! Parabéns!'
    },
    escapou: {
      ligada: true,
      texto: '{nick} não respondeu a tempo e escapou! Para entrar no próximo giro, digite {palavra}.'
    },
    encerrado: {
      ligada: true,
      texto: 'Sorteio de {premio} encerrado. Quem venceu: {vencedores}.'
    }
  }
}

/**
 * Quem responde aos comandos do chat. Eles precisam de resposta mesmo quando o streamer não quer que os
 * sorteios sejam anunciados, e aí ela sai pela conta dele.
 */
export function escolherQuemResponde(quemFala: QuemFala): QualConta {
  return quemFala === 'bot' ? 'bot' : 'streamer'
}

/** Por que as mensagens não vão sair, ou null se está tudo certo ou se elas estão desligadas. */
export function explicarSilencio(
  quemFala: QuemFala,
  streamer: EstadoDaConta,
  bot: EstadoDaConta
): string | null {
  if (quemFala === 'ninguem') return null
  const conta = quemFala === 'bot' ? bot : streamer
  if (conta.tipo === 'expirada') return `O login de ${conta.usuario.nome} expirou.`
  if (conta.tipo !== 'conectada') {
    return quemFala === 'bot' ? 'A conta do bot está desconectada.' : 'A sua conta está desconectada.'
  }
  return conta.podeFalar ? null : `Falta autorizar ${conta.usuario.nome} a escrever no chat.`
}
