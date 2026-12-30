const LEMBRANCA_MS = 60_000
const ATRASO_MAXIMO_MS = 20_000

/** Fala no chat uma mensagem por vez, na ordem em que as coisas aconteceram. */
export class Locutor {
  readonly #enviar: (texto: string) => Promise<void>
  #fila: Promise<void> = Promise.resolve()
  #ditas: { autor: string; texto: string; em: number }[] = []

  constructor(enviar: (texto: string) => Promise<void>) {
    this.#enviar = enviar
  }

  /** `autor` é o ID da conta que vai falar. */
  dizer(autor: string, texto: string): Promise<void> {
    const pedidaEm = Date.now()
    const envio = this.#fila.then(async () => {
      const agora = Date.now()
      if (agora - pedidaEm > ATRASO_MAXIMO_MS) {
        throw new Error('A Twitch demorou, e a mensagem já não fazia sentido.')
      }
      this.#ditas = this.#ditas.filter(({ em }) => agora - em < LEMBRANCA_MS)
      this.#ditas.push({ autor, texto: simplificar(texto), em: agora })
      await this.#enviar(texto)
    })
    this.#fila = envio.catch(() => undefined)
    return envio
  }

  /**
   * O que o programa fala volta pela leitura do chat. Sem esta conferência, um anúncio feito pela
   * conta do streamer valeria como resgate ou como entrada dele.
   */
  foiDaqui(autor: string, texto: string): boolean {
    const procurado = simplificar(texto)
    return this.#ditas.some((dita) => dita.autor === autor && dita.texto === procurado)
  }
}

function simplificar(texto: string): string {
  return texto.replace(/\s+/g, ' ').trim()
}
