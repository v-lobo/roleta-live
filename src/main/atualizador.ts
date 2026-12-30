import type { EstadoDaAtualizacao } from '../compartilhado/painel'
import { RegraViolada } from '../nucleo/regra-violada'

/** De onde vêm as versões novas e como elas são instaladas. */
export interface Distribuidor {
  /** Devolve a versão nova, ou nulo se não houver uma. */
  procurar(): Promise<string | null>
  /** Baixa a última versão encontrada. Falha se for interrompido. */
  baixar(aoAvancar: (porcento: number) => void, interrupcao: AbortSignal): Promise<void>
  /** Diz se a versão baixada pode ser instalada quando o programa fechar. */
  permitirAoFechar(permitido: boolean): void
  /** Fecha o programa, instala a versão baixada e abre de novo. */
  instalarAgora(): void
}

const INTERVALO_ENTRE_BUSCAS_MS = 4 * 60 * 60 * 1000

/**
 * Mantém o programa na última versão sem atrapalhar a live: com um bloco aberto, nada é baixado
 * nem instalado.
 */
export class Atualizador {
  readonly #distribuidor: Distribuidor | null
  readonly #aoMudar: () => void
  #estado: EstadoDaAtualizacao
  #blocoAberto = false
  #interrupcao: AbortController | null = null
  #relogio: NodeJS.Timeout | undefined

  /** Sem um distribuidor, o programa não procura versões novas: elas são instaladas à mão. */
  constructor(distribuidor: Distribuidor | null, aoMudar: () => void) {
    this.#distribuidor = distribuidor
    this.#aoMudar = aoMudar
    this.#estado = { tipo: distribuidor ? 'em-dia' : 'desligada' }
  }

  get estado(): EstadoDaAtualizacao {
    return this.#estado
  }

  iniciar(): void {
    if (!this.#distribuidor) return
    void this.procurar()
    this.#relogio = setInterval(() => void this.procurar(), INTERVALO_ENTRE_BUSCAS_MS)
  }

  parar(): void {
    clearInterval(this.#relogio)
    this.#interrupcao?.abort()
  }

  mudarBloco(aberto: boolean): void {
    if (aberto === this.#blocoAberto) return
    this.#blocoAberto = aberto
    this.#distribuidor?.permitirAoFechar(!aberto)
    if (aberto) this.#interrupcao?.abort()
    else if (this.#estado.tipo === 'encontrada') void this.#baixar(this.#estado.versao)
  }

  /** Uma falha vira o estado `falhou`, sem interromper o que o streamer estiver fazendo. */
  async procurar(): Promise<void> {
    const parado = this.#estado.tipo === 'em-dia' || this.#estado.tipo === 'falhou'
    if (!this.#distribuidor || !parado) return
    this.#mudar({ tipo: 'procurando' })
    let versao: string | null
    try {
      versao = await this.#distribuidor.procurar()
    } catch {
      return this.#mudar({
        tipo: 'falhou',
        motivo: 'Não deu para procurar uma versão nova. Confira a internet e tente de novo.'
      })
    }
    if (versao) await this.#baixar(versao)
    else this.#mudar({ tipo: 'em-dia' })
  }

  instalarAgora(): void {
    if (this.#blocoAberto) throw new RegraViolada('Encerre o bloco antes de atualizar o programa.')
    if (this.#estado.tipo !== 'pronta') throw new RegraViolada('Ainda não há uma versão nova pronta.')
    this.#distribuidor?.instalarAgora()
  }

  async #baixar(versao: string): Promise<void> {
    if (!this.#distribuidor) return
    if (this.#blocoAberto) return this.#mudar({ tipo: 'encontrada', versao })
    const interrupcao = new AbortController()
    this.#interrupcao = interrupcao
    this.#mudar({ tipo: 'baixando', versao, porcento: 0 })
    try {
      await this.#distribuidor.baixar(
        (porcento) => this.#mudar({ tipo: 'baixando', versao, porcento }),
        interrupcao.signal
      )
      this.#mudar({ tipo: 'pronta', versao })
    } catch {
      // O bloco pode ter sido encerrado antes de a interrupção terminar. Aí o download recomeça.
      if (interrupcao.signal.aborted) return this.#baixar(versao)
      this.#mudar({
        tipo: 'falhou',
        motivo: `Não deu para baixar a versão ${versao}. Confira a internet e tente de novo.`
      })
    }
  }

  #mudar(estado: EstadoDaAtualizacao): void {
    this.#estado = estado
    this.#aoMudar()
  }
}
