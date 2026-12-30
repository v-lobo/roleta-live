import { randomInt, randomUUID } from 'node:crypto'
import type { ConfiguracaoDoSorteio, Participante, Sorteio } from '../compartilhado/sorteio'
import {
  abrirSorteio,
  girar,
  pararRoleta,
  registrarMensagem,
  RegraViolada,
  type Aleatorio
} from '../nucleo/sorteio'

/** Guarda o sorteio em andamento e faz a roleta parar na hora certa. */
export class Palco {
  #sorteio: Sorteio | null = null
  #parada: NodeJS.Timeout | undefined
  readonly #aoMudar: () => void
  readonly #aleatorio: Aleatorio

  constructor(aoMudar: () => void, aleatorio: Aleatorio = (n) => randomInt(n)) {
    this.#aoMudar = aoMudar
    this.#aleatorio = aleatorio
  }

  get sorteio(): Sorteio | null {
    return this.#sorteio
  }

  abrir(configuracao: ConfiguracaoDoSorteio): void {
    if (this.#sorteio) throw new RegraViolada('Encerre o sorteio atual antes de abrir outro.')
    this.#trocar(abrirSorteio(randomUUID(), configuracao))
  }

  receberMensagem(autor: Participante, texto: string): void {
    if (this.#sorteio) this.#trocar(registrarMensagem(this.#sorteio, autor, texto))
  }

  girar(): void {
    if (!this.#sorteio) throw new RegraViolada('Abra um sorteio antes de girar.')
    const girando = girar(this.#sorteio, Date.now(), this.#aleatorio)
    this.#trocar(girando)
    if (girando.fase.tipo !== 'girando') return
    this.#parada = setTimeout(() => {
      if (this.#sorteio) this.#trocar(pararRoleta(this.#sorteio))
    }, girando.fase.fim - girando.fase.inicio)
  }

  encerrar(): void {
    clearTimeout(this.#parada)
    this.#trocar(null)
  }

  #trocar(sorteio: Sorteio | null): void {
    if (sorteio === this.#sorteio) return
    this.#sorteio = sorteio
    this.#aoMudar()
  }
}
