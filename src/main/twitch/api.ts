import type { Conta } from '../../compartilhado/painel'
import type { ContaTwitch } from './conta'

const PRAZO_MS = 15_000
const PAGINAS_DO_CHAT = 5

/** A Twitch entendeu o pedido e disse não. */
export class PedidoRecusado extends Error {
  override name = 'PedidoRecusado'
  readonly status: number

  constructor(status: number, motivo: string) {
    super(motivo)
    this.status = status
  }
}

export class ApiDaTwitch {
  readonly #base: string
  readonly #clientId: string

  constructor(base: string, clientId: string) {
    this.#base = base
    this.#clientId = clientId
  }

  async buscarNome(acesso: string, id: string): Promise<string> {
    const corpo = await this.#pedir(acesso, 'GET', `users?id=${encodeURIComponent(id)}`)
    const [usuario] = corpo['data'] as { display_name?: string; login: string }[]
    if (!usuario) throw new Error('A Twitch não encontrou a conta.')
    return usuario.display_name || usuario.login
  }

  /** Pede para receber, na conexão aberta, as mensagens do chat do próprio canal da conta. */
  async escutarChat(conta: ContaTwitch, idDoCanal: string, idDaSessao: string): Promise<void> {
    await this.#pedirComo(conta, 'POST', 'eventsub/subscriptions', {
      type: 'channel.chat.message',
      version: '1',
      condition: { broadcaster_user_id: idDoCanal, user_id: idDoCanal },
      transport: { method: 'websocket', session_id: idDaSessao }
    })
  }

  /** Devolve null quando o nick não existe na Twitch. */
  async buscarConta(conta: ContaTwitch, login: string): Promise<Conta | null> {
    const corpo = await this.#pedirComo(conta, 'GET', `users?login=${encodeURIComponent(login)}`)
    const [achada] = corpo['data'] as { id: string; login: string; display_name?: string }[]
    return achada ? { id: achada.id, nome: achada.display_name || achada.login } : null
  }

  /** Devolve quando a pessoa seguiu o canal, ou null se não segue. */
  async buscarFollow(conta: ContaTwitch, idDoCanal: string, id: string): Promise<number | null> {
    const consulta = new URLSearchParams({ broadcaster_id: idDoCanal, user_id: id })
    const corpo = await this.#pedirComo(conta, 'GET', `channels/followers?${consulta}`)
    const [follow] = corpo['data'] as { followed_at: string }[]
    return follow ? Date.parse(follow.followed_at) : null
  }

  /** Quem está com o chat aberto agora. A Twitch atualiza essa lista com algum atraso. */
  async listarChat(conta: ContaTwitch, idDoCanal: string): Promise<Conta[]> {
    const contas: Conta[] = []
    let cursor = ''
    for (let pagina = 0; pagina < PAGINAS_DO_CHAT; pagina++) {
      const consulta = new URLSearchParams({
        broadcaster_id: idDoCanal,
        moderator_id: idDoCanal,
        first: '1000',
        ...(cursor && { after: cursor })
      })
      const corpo = await this.#pedirComo(conta, 'GET', `chat/chatters?${consulta}`)
      for (const c of corpo['data'] as { user_id: string; user_login: string; user_name: string }[]) {
        contas.push({ id: c.user_id, nome: c.user_name || c.user_login })
      }
      cursor = (corpo['pagination'] as { cursor?: string } | undefined)?.cursor ?? ''
      if (!cursor) break
    }
    return contas
  }

  /** Escreve no chat do canal como a pessoa dona da conta. */
  async enviarMensagem(conta: ContaTwitch, idDoCanal: string, texto: string): Promise<void> {
    const { estado } = conta
    if (estado.tipo !== 'conectada') throw new Error('Conecte a conta que vai falar no chat.')
    let corpo
    try {
      corpo = await this.#pedirComo(conta, 'POST', 'chat/messages', {
        broadcaster_id: idDoCanal,
        sender_id: estado.usuario.id,
        message: texto
      })
    } catch (erro) {
      if (!(erro instanceof PedidoRecusado) || erro.status !== 403) throw erro
      throw new Error(`${estado.usuario.nome} não pode escrever no chat do canal.`)
    }
    // A Twitch pode aceitar o pedido e mesmo assim segurar a mensagem, como em chat só para subs.
    const [envio] = corpo['data'] as { is_sent: boolean; drop_reason?: { message: string } }[]
    if (!envio?.is_sent) {
      throw new Error(`A Twitch segurou a mensagem: ${envio?.drop_reason?.message ?? 'sem motivo'}`)
    }
  }

  async #pedirComo(conta: ContaTwitch, metodo: string, caminho: string, corpo?: unknown) {
    const acesso = await conta.obterAcesso()
    try {
      return await this.#pedir(acesso, metodo, caminho, corpo)
    } catch (erro) {
      if (!(erro instanceof PedidoRecusado) || erro.status !== 401) throw erro
      return this.#pedir(await conta.renovarAcesso(acesso), metodo, caminho, corpo)
    }
  }

  async #pedir(acesso: string, metodo: string, caminho: string, corpo?: unknown) {
    const resposta = await fetch(`${this.#base}/${caminho}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${acesso}`,
        'client-id': this.#clientId,
        ...(corpo ? { 'content-type': 'application/json' } : {})
      },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
      signal: AbortSignal.timeout(PRAZO_MS)
    })
    const dados = (await resposta.json().catch(() => ({}))) as Record<string, unknown>
    if (resposta.ok) return dados
    const motivo = String(dados['message'] ?? `A Twitch respondeu ${resposta.status}.`)
    if (resposta.status >= 500 || resposta.status === 429) throw new Error(motivo)
    throw new PedidoRecusado(resposta.status, motivo)
  }
}
