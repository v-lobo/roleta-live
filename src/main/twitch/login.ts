import { setTimeout as esperar } from 'node:timers/promises'
import type { UsuarioDaTwitch } from '../../compartilhado/painel'

/** A Twitch recusou o login de vez. Tentar de novo não resolve: é preciso autorizar outra vez. */
export class LoginRecusado extends Error {
  override name = 'LoginRecusado'
}

export interface PedidoDeCodigo {
  codigo: string
  endereco: string
  expiraEm: number
  segredo: string
  intervaloMs: number
}

export interface Chaves {
  acesso: string
  renovacao: string
  expiraEm: number
}

export interface AcessoValidado {
  dono: { id: string; login: string }
  permissoes: string[]
}

const PRAZO_MS = 15_000

/** Login por código: a pessoa autoriza no site da Twitch e nenhuma senha passa por aqui. */
export class LoginDaTwitch {
  readonly #base: string
  readonly #clientId: string
  readonly #permissoes: string

  constructor(base: string, clientId: string, permissoes: string[]) {
    this.#base = base
    this.#clientId = clientId
    this.#permissoes = permissoes.join(' ')
  }

  async pedirCodigo(cancelar?: AbortSignal): Promise<PedidoDeCodigo> {
    const { status, corpo } = await this.#enviar(
      'device',
      { client_id: this.#clientId, scopes: this.#permissoes },
      cancelar
    )
    if (status !== 200) throw new Error(`A Twitch não gerou o código de login (${status}).`)
    return {
      codigo: texto(corpo, 'user_code'),
      endereco: texto(corpo, 'verification_uri'),
      segredo: texto(corpo, 'device_code'),
      expiraEm: Date.now() + numero(corpo, 'expires_in') * 1000,
      intervaloMs: numero(corpo, 'interval') * 1000
    }
  }

  /** Só termina quando a pessoa autoriza, o código expira ou o login é cancelado. */
  async esperarAutorizacao(pedido: PedidoDeCodigo, cancelar: AbortSignal): Promise<Chaves> {
    let intervalo = pedido.intervaloMs
    while (Date.now() < pedido.expiraEm) {
      await esperar(intervalo, undefined, { signal: cancelar })
      let resposta
      try {
        resposta = await this.#enviar(
          'token',
          {
            client_id: this.#clientId,
            scopes: this.#permissoes,
            device_code: pedido.segredo,
            grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
          },
          cancelar
        )
      } catch (erro) {
        // Uma queda de rede não invalida o código: a próxima consulta tenta de novo.
        if (cancelar.aborted) throw erro
        continue
      }
      if (resposta.status === 200) return lerChaves(resposta.corpo)
      const motivo = String(resposta.corpo['message'] ?? '')
      if (motivo === 'slow_down') intervalo += 5_000
      else if (motivo !== 'authorization_pending' && resposta.status < 500) break
    }
    throw new LoginRecusado('O código expirou ou foi recusado. Gere um novo para tentar de novo.')
  }

  /** A chave de renovação só vale uma vez: guarde a nova antes de usar o acesso. */
  async renovar(renovacao: string): Promise<Chaves> {
    const { status, corpo } = await this.#enviar('token', {
      client_id: this.#clientId,
      grant_type: 'refresh_token',
      refresh_token: renovacao
    })
    if (status === 200) return lerChaves(corpo)
    if (status === 400 || status === 401) {
      throw new LoginRecusado('O login da Twitch expirou. Conecte a conta de novo.')
    }
    throw new Error(`A Twitch não renovou o login (${status}).`)
  }

  /** Devolve null quando o acesso não vale mais. */
  async validar(acesso: string): Promise<AcessoValidado | null> {
    const resposta = await fetch(`${this.#base}/validate`, {
      headers: { authorization: `OAuth ${acesso}` },
      signal: AbortSignal.timeout(PRAZO_MS)
    })
    if (resposta.status === 401) return null
    if (!resposta.ok) throw new Error(`A Twitch não validou o login (${resposta.status}).`)
    const corpo = (await resposta.json()) as Record<string, unknown>
    return {
      dono: { id: texto(corpo, 'user_id'), login: texto(corpo, 'login') },
      permissoes: Array.isArray(corpo['scopes']) ? corpo['scopes'].map(String) : []
    }
  }

  async revogar(acesso: string): Promise<void> {
    await this.#enviar('revoke', { client_id: this.#clientId, token: acesso })
  }

  async #enviar(caminho: string, campos: Record<string, string>, cancelar?: AbortSignal) {
    const prazo = AbortSignal.timeout(PRAZO_MS)
    const resposta = await fetch(`${this.#base}/${caminho}`, {
      method: 'POST',
      body: new URLSearchParams(campos),
      signal: cancelar ? AbortSignal.any([cancelar, prazo]) : prazo
    })
    const corpo = (await resposta.json().catch(() => ({}))) as Record<string, unknown>
    return { status: resposta.status, corpo }
  }
}

export interface Sessao extends Chaves {
  usuario: UsuarioDaTwitch
}

function lerChaves(corpo: Record<string, unknown>): Chaves {
  return {
    acesso: texto(corpo, 'access_token'),
    renovacao: texto(corpo, 'refresh_token'),
    expiraEm: Date.now() + numero(corpo, 'expires_in') * 1000
  }
}

function texto(corpo: Record<string, unknown>, campo: string): string {
  const valor = corpo[campo]
  if (typeof valor !== 'string' || !valor) throw new Error(`A Twitch não enviou "${campo}".`)
  return valor
}

function numero(corpo: Record<string, unknown>, campo: string): number {
  const valor = Number(corpo[campo])
  if (!Number.isFinite(valor) || valor <= 0) throw new Error(`A Twitch não enviou "${campo}".`)
  return valor
}
