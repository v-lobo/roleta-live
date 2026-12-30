import { PedidoRecusado } from './twitch/api'
import { LoginRecusado } from './twitch/login'

/** Devolve quando a pessoa seguiu o canal, ou null se não segue. */
export type BuscarFollow = (id: string) => Promise<number | null>

const CONSULTAS_JUNTAS = 10
const ESPERA_MAXIMA_MS = 15_000

/** Consulta follows sem afogar a Twitch: poucos por vez, insistindo quando a falha é passageira. */
export class ConferenteDeFollows {
  readonly #buscar: BuscarFollow
  readonly #cancelar: AbortSignal
  readonly #esperaMs: number
  readonly #fila: (() => void)[] = []
  #ativas = 0

  constructor(buscar: BuscarFollow, cancelar: AbortSignal, esperaMs = 1_000) {
    this.#buscar = buscar
    this.#cancelar = cancelar
    this.#esperaMs = esperaMs
  }

  async conferir(id: string): Promise<number | null> {
    if (this.#ativas >= CONSULTAS_JUNTAS) {
      await new Promise<void>((liberar) => this.#fila.push(liberar))
    }
    this.#ativas += 1
    try {
      return await this.#insistir(id)
    } finally {
      this.#ativas -= 1
      this.#fila.shift()?.()
    }
  }

  async #insistir(id: string): Promise<number | null> {
    for (let espera = this.#esperaMs; ; espera = Math.min(espera * 2, ESPERA_MAXIMA_MS)) {
      this.#cancelar.throwIfAborted()
      try {
        return await this.#buscar(id)
      } catch (erro) {
        if (erro instanceof PedidoRecusado || erro instanceof LoginRecusado) throw erro
        await new Promise((resolve) => setTimeout(resolve, espera))
      }
    }
  }
}
