import type { EstadoDoChat } from '../../compartilhado/painel'
import type { Autor } from '../../compartilhado/sorteio'
import { PedidoRecusado } from './api'
import { LoginRecusado } from './login'

interface Opcoes {
  endereco: string
  idDoCanal: string
  /** Liga as mensagens do chat à conexão recém-aberta. */
  escutar(idDaSessao: string): Promise<void>
  aoReceber(autor: Autor, texto: string): void
  aoMudar(estado: EstadoDoChat): void
  /** Espera antes da primeira nova tentativa. Dobra a cada falha, até 30 segundos. */
  esperaMs?: number
}

interface Conexao {
  soquete: WebSocket
  vigia: NodeJS.Timeout | undefined
  silencioMaximoMs: number
}

const ESPERA_MAXIMA_MS = 30_000
const ESPERA_PELA_ABERTURA_MS = 15_000
const FOLGA_DO_SILENCIO_MS = 5_000
const MENSAGENS_LEMBRADAS = 1_000
const SELOS_DE_SUB = ['subscriber', 'founder']
/** O líder da moderação aparece com um selo próprio no lugar do comum. */
const SELOS_DE_MODERADOR = ['moderator', 'lead_moderator']

/** Recebe as mensagens do chat em tempo real e se reconecta sozinho quando a conexão cai. */
export class LeitorDeChat {
  readonly #opcoes: Opcoes
  readonly #esperaMs: number
  /** A conexão que vale agora. Durante uma troca pedida pela Twitch, a nova fica em #substituta. */
  #atual: Conexao | null = null
  #substituta: Conexao | null = null
  #novaTentativa: NodeJS.Timeout | undefined
  #falhas = 0
  #lidas = new Set<string>()

  constructor(opcoes: Opcoes) {
    this.#opcoes = opcoes
    this.#esperaMs = opcoes.esperaMs ?? 1_000
  }

  iniciar(): void {
    this.#opcoes.aoMudar({ tipo: 'conectando' })
    this.#atual = this.#abrir(this.#opcoes.endereco)
  }

  parar(): void {
    this.#desligar()
    this.#opcoes.aoMudar({ tipo: 'parado' })
  }

  #abrir(endereco: string): Conexao {
    const conexao: Conexao = {
      soquete: new WebSocket(endereco),
      vigia: undefined,
      silencioMaximoMs: ESPERA_PELA_ABERTURA_MS
    }
    this.#vigiar(conexao)
    conexao.soquete.addEventListener('message', (evento) => {
      this.#vigiar(conexao)
      this.#ler(conexao, String(evento.data))
    })
    conexao.soquete.addEventListener('close', () => this.#caiu(conexao, 'A conexão com o chat caiu.'))
    return conexao
  }

  #vigiar(conexao: Conexao): void {
    clearTimeout(conexao.vigia)
    conexao.vigia = setTimeout(
      () => this.#caiu(conexao, 'O chat parou de responder.'),
      conexao.silencioMaximoMs
    )
  }

  #ler(conexao: Conexao, bruto: string): void {
    let mensagem: MensagemDaTwitch
    try {
      mensagem = JSON.parse(bruto) as MensagemDaTwitch
    } catch {
      return
    }
    const { metadata, payload } = mensagem
    switch (metadata?.message_type) {
      case 'session_welcome':
        conexao.silencioMaximoMs =
          (payload.session?.keepalive_timeout_seconds ?? 10) * 1000 + FOLGA_DO_SILENCIO_MS
        this.#vigiar(conexao)
        if (conexao === this.#substituta) this.#trocarPelaSubstituta(conexao)
        else void this.#escutar(conexao, payload.session?.id ?? '')
        break
      case 'session_reconnect':
        if (conexao === this.#atual && payload.session?.reconnect_url) {
          if (this.#substituta) fechar(this.#substituta)
          this.#substituta = this.#abrir(payload.session.reconnect_url)
        }
        break
      case 'revocation':
        this.#recusar('A Twitch retirou o acesso ao chat. Conecte a conta de novo.')
        break
      case 'notification':
        // A Twitch pode entregar a mesma mensagem mais de uma vez.
        if (this.#jaLida(metadata.message_id)) return
        if (payload.event) this.#entregar(payload.event)
        break
    }
  }

  async #escutar(conexao: Conexao, idDaSessao: string): Promise<void> {
    try {
      await this.#opcoes.escutar(idDaSessao)
      if (conexao !== this.#atual) return
      this.#falhas = 0
      this.#opcoes.aoMudar({ tipo: 'conectado' })
    } catch (erro) {
      if (conexao !== this.#atual) return
      if (erro instanceof PedidoRecusado || erro instanceof LoginRecusado) {
        this.#recusar(`A Twitch não liberou a leitura do chat: ${erro.message}`)
      } else {
        this.#caiu(conexao, 'A Twitch não respondeu ao pedido de leitura do chat.')
      }
    }
  }

  /** A troca pedida pela Twitch mantém a escuta: não é preciso pedir de novo. */
  #trocarPelaSubstituta(conexao: Conexao): void {
    const antiga = this.#atual
    this.#atual = conexao
    this.#substituta = null
    if (antiga) fechar(antiga)
  }

  #entregar(evento: MensagemDoChat): void {
    const origem = evento.source_broadcaster_user_id
    // Em chat compartilhado chegam também as mensagens dos outros canais.
    if (origem && origem !== this.#opcoes.idDoCanal) return
    const temSelo = (selos: string[]) => evento.badges.some((b) => selos.includes(b.set_id))
    const autor: Autor = {
      id: evento.chatter_user_id,
      nome: evento.chatter_user_name || evento.chatter_user_login,
      sub: temSelo(SELOS_DE_SUB),
      dono: evento.chatter_user_id === this.#opcoes.idDoCanal,
      moderador: temSelo(SELOS_DE_MODERADOR)
    }
    this.#opcoes.aoReceber(autor, evento.message.text)
  }

  #jaLida(id: string): boolean {
    if (this.#lidas.has(id)) return true
    this.#lidas.add(id)
    if (this.#lidas.size > MENSAGENS_LEMBRADAS) {
      const [maisAntiga] = this.#lidas
      if (maisAntiga) this.#lidas.delete(maisAntiga)
    }
    return false
  }

  #caiu(conexao: Conexao, motivo: string): void {
    fechar(conexao)
    if (conexao === this.#substituta) this.#substituta = null
    if (conexao !== this.#atual) return
    this.#desligar()
    const espera = Math.min(this.#esperaMs * 2 ** this.#falhas, ESPERA_MAXIMA_MS)
    this.#falhas += 1
    this.#opcoes.aoMudar({ tipo: 'reconectando', motivo })
    this.#novaTentativa = setTimeout(() => {
      this.#atual = this.#abrir(this.#opcoes.endereco)
    }, espera)
  }

  #recusar(motivo: string): void {
    this.#desligar()
    this.#opcoes.aoMudar({ tipo: 'recusado', motivo })
  }

  #desligar(): void {
    clearTimeout(this.#novaTentativa)
    const abertas = [this.#atual, this.#substituta]
    this.#atual = null
    this.#substituta = null
    for (const conexao of abertas) if (conexao) fechar(conexao)
  }
}

function fechar(conexao: Conexao): void {
  clearTimeout(conexao.vigia)
  conexao.soquete.close()
}

interface MensagemDaTwitch {
  metadata?: { message_id: string; message_type: string }
  payload: {
    session?: { id: string; keepalive_timeout_seconds: number | null; reconnect_url: string | null }
    event?: MensagemDoChat
  }
}

interface MensagemDoChat {
  chatter_user_id: string
  chatter_user_login: string
  chatter_user_name: string
  message: { text: string }
  badges: { set_id: string }[]
  source_broadcaster_user_id?: string | null
}
