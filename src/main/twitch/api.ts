import type { ContaTwitch } from './conta'

const PRAZO_MS = 15_000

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
