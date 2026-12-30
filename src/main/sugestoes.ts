import type { Conta } from '../compartilhado/painel'

const VALIDADE_MS = 60_000
const MAXIMO = 50

/** Sugere nicks enquanto o streamer digita: quem está no chat e quem já venceu antes. */
export class SugestoesDeNick {
  readonly #listarChat: () => Promise<Conta[]>
  readonly #listarVencedores: () => Conta[]
  #noChat: Conta[] = []
  #lidoEm = Number.NEGATIVE_INFINITY
  #leitura: Promise<void> | null = null

  constructor(listarChat: () => Promise<Conta[]>, listarVencedores: () => Conta[]) {
    this.#listarChat = listarChat
    this.#listarVencedores = listarVencedores
  }

  async buscar(texto: string): Promise<Conta[]> {
    if (Date.now() - this.#lidoEm > VALIDADE_MS) {
      const leitura = this.#lerChat()
      // Só a primeira busca espera a Twitch. As outras usam a lista anterior enquanto a nova chega.
      if (this.#noChat.length === 0) await leitura
    }
    const procurado = simplificar(texto.replace(/^@/, ''))
    const contas = new Map(
      [...this.#listarVencedores(), ...this.#noChat].map((conta) => [conta.id, conta])
    )
    return [...contas.values()]
      .map((conta) => ({ conta, posicao: simplificar(conta.nome).indexOf(procurado) }))
      .filter(({ posicao }) => posicao >= 0)
      .sort(
        (a, b) =>
          Number(a.posicao > 0) - Number(b.posicao > 0) ||
          a.conta.nome.localeCompare(b.conta.nome, 'pt-BR')
      )
      .slice(0, MAXIMO)
      .map(({ conta }) => conta)
  }

  #lerChat(): Promise<void> {
    this.#leitura ??= this.#listarChat()
      .then((contas) => {
        this.#noChat = contas
      })
      // Sem a lista do chat ainda restam os vencedores antigos e o nick digitado à mão.
      .catch(() => undefined)
      .finally(() => {
        this.#lidoEm = Date.now()
        this.#leitura = null
      })
    return this.#leitura
  }
}

function simplificar(texto: string): string {
  return texto.trim().toLowerCase()
}
