import type { EstadoDaConta, QualConta } from './painel'

/** Os momentos do sorteio que podem ser anunciados no chat. */
export type Acontecimento = 'aberto' | 'sorteado' | 'capturado' | 'escapou' | 'encerrado'

/** O que pode ser escrito entre chaves em um texto, como {premio}. */
export type Campo = 'premio' | 'palavra' | 'nick' | 'chance' | 'prazo' | 'vencedores'

export interface Mensagem {
  ligada: boolean
  texto: string
}

export interface Mensagens {
  quemFala: QualConta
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
  quemFala: 'streamer',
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

/** A conta que escreve tudo no chat. A do streamer assume enquanto a do bot não puder. */
export function acharQuemFala(escolhida: QualConta, bot: EstadoDaConta): QualConta {
  return escolhida === 'bot' && !explicarSilencio(bot) ? 'bot' : 'streamer'
}

/** Por que a conta não consegue escrever no chat, ou null se está tudo certo. */
export function explicarSilencio(conta: EstadoDaConta): string | null {
  if (conta.tipo === 'expirada') return `O login de ${conta.usuario.nome} expirou.`
  if (conta.tipo !== 'conectada') return 'A conta está desconectada.'
  return conta.podeFalar ? null : `Falta autorizar ${conta.usuario.nome} a escrever no chat.`
}
