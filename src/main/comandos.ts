import { acharMonstro } from '../compartilhado/monstros'
import type { Conta } from '../compartilhado/painel'
import type { Autor } from '../compartilhado/sorteio'
import { lerComando, MAXIMO_POR_COMANDO } from '../nucleo/comandos'
import type { RegistroDeViewers } from './dados/viewers'
import { explicar } from './explicar'

/** Quem insiste em um pedido que não deu certo não pode encher o chat de respostas. */
const PAUSA_ENTRE_RECUSAS_MS = 30_000

/** Atende a troca de sprites e a distribuição de tokens pelo chat. */
export class ComandosDoChat {
  readonly #viewers: RegistroDeViewers
  readonly #listarSprites: () => string[]
  readonly #acharConta: (nick: string) => Promise<Conta>
  readonly #listarChat: () => Promise<Conta[]>
  readonly #responder: (texto: string) => void
  readonly #aoMudar: () => void
  readonly #recusas = new Map<string, number>()

  constructor(opcoes: {
    viewers: RegistroDeViewers
    /** Os nomes dos sprites em uso. */
    listarSprites: () => string[]
    acharConta: (nick: string) => Promise<Conta>
    listarChat: () => Promise<Conta[]>
    responder: (texto: string) => void
    aoMudar: () => void
  }) {
    this.#viewers = opcoes.viewers
    this.#listarSprites = opcoes.listarSprites
    this.#acharConta = opcoes.acharConta
    this.#listarChat = opcoes.listarChat
    this.#responder = opcoes.responder
    this.#aoMudar = opcoes.aoMudar
  }

  async atender(autor: Autor, texto: string): Promise<void> {
    const comando = lerComando(texto)
    if (!comando) return
    if (comando.tipo === 'sprite') return this.#trocarSprite(autor, comando.nome)
    if (!autor.dono && !autor.moderador) return
    const { quantos } = comando
    if (comando.tipo === 'tokens-para-todos') {
      if (quantos === null) return this.#recusar(autor, explicarUso('!tokenstodos quantidade'))
      return this.#darATodos(quantos)
    }
    if (comando.tipo === 'tokens-de-todos') {
      if (quantos === null) return this.#recusar(autor, explicarUso('!setartokens quantidade', 0))
      return this.#mudarTokensDeTodos(quantos)
    }
    if (quantos === null || !comando.nick) {
      return this.#recusar(autor, explicarUso('!token nick quantidade'))
    }
    return this.#dar(autor, comando.nick, quantos)
  }

  /** O streamer acertou os tokens de alguém pelo painel. */
  mudarTokens(idDoViewer: string, tokens: number): void {
    const nome = this.#viewers.mudarTokens(idDoViewer, tokens)
    this.#aoMudar()
    this.#responder(`@${nome}, agora você tem ${contar(tokens)}.`)
  }

  #trocarSprite(autor: Autor, pedido: string): void {
    const tokens = this.#viewers.lerTokens(autor.id)
    if (!pedido) {
      return this.#recusar(
        autor,
        `você tem ${contar(tokens)}. Para trocar de sprite, digite !sprite e o número dele. Cada troca custa 1 token.`
      )
    }
    const sprites = this.#listarSprites()
    const sprite = acharSprite(sprites, pedido)
    if (!sprite) return this.#recusar(autor, `não existe esse sprite. ${descreverSprites(sprites)}`)
    const atual = acharMonstro(autor.id, sprites, this.#viewers.lerTrocas())
    if (sprites[atual - 1] === sprite) {
      return this.#recusar(autor, `você já está com o sprite ${sprite}.`)
    }
    if (!this.#viewers.comprarMonstro(autor.id, sprite)) {
      return this.#recusar(autor, 'você não tem tokens para trocar de sprite.')
    }
    this.#aoMudar()
    this.#responder(`@${autor.nome}, agora você está com o sprite ${sprite}! ${tokens === 2 ? 'Resta' : 'Restam'} ${contar(tokens - 1)}.`)
  }

  async #dar(autor: Autor, nick: string, quantos: number): Promise<void> {
    let conta: Conta
    try {
      conta = await this.#acharConta(nick)
    } catch (erro) {
      return this.#recusar(autor, explicar(erro))
    }
    this.#viewers.darTokens(conta, quantos)
    this.#aoMudar()
    this.#responder(
      `@${conta.nome} ganhou ${contar(quantos)} e agora tem ${this.#viewers.lerTokens(conta.id)}! Para trocar de sprite, digite !sprite e o número dele.`
    )
  }

  async #darATodos(quantos: number): Promise<void> {
    this.#viewers.darTokensATodos(await this.#listarQuemEsta(), quantos, Date.now())
    this.#aoMudar()
    this.#responder(
      `Todo mundo ganhou ${contar(quantos)}! Para trocar de sprite, digite !sprite e o número dele.`
    )
  }

  async #mudarTokensDeTodos(tokens: number): Promise<void> {
    this.#viewers.mudarTokensDeTodos(await this.#listarQuemEsta(), tokens, Date.now())
    this.#aoMudar()
    const ajuda = tokens > 0 ? ' Para trocar de sprite, digite !sprite e o número dele.' : ''
    this.#responder(`Agora todo mundo tem ${contar(tokens)}!${ajuda}`)
  }

  /** Sem a lista do chat, quem ainda não escreveu nada fica de fora, mas os outros não. */
  #listarQuemEsta(): Promise<Conta[]> {
    return this.#listarChat().catch(() => [])
  }

  #recusar({ id, nome }: Autor, motivo: string): void {
    const agora = Date.now()
    if (agora - (this.#recusas.get(id) ?? Number.NEGATIVE_INFINITY) < PAUSA_ENTRE_RECUSAS_MS) return
    this.#recusas.set(id, agora)
    this.#responder(`@${nome}, ${motivo}`)
  }
}

function contar(tokens: number): string {
  return tokens === 1 ? '1 token' : `${tokens} tokens`
}

function explicarUso(comando: string, minimo = 1): string {
  return `use ${comando}. A quantidade vai de ${minimo} a ${MAXIMO_POR_COMANDO}.`
}

/** Aceita "7" para o arquivo "007.webp". */
function acharSprite(sprites: string[], pedido: string): string | undefined {
  return (
    sprites.find((nome) => nome.toLowerCase() === pedido) ??
    sprites.find((nome) => /^\d+$/.test(pedido) && Number(nome) === Number(pedido))
  )
}

function descreverSprites(sprites: string[]): string {
  const numeros = sprites.map(Number).filter(Number.isFinite)
  if (numeros.length === 0) return ''
  return `Os números vão de ${Math.min(...numeros)} a ${Math.max(...numeros)}.`
}
