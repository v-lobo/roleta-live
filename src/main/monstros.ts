import { existsSync, readFileSync } from 'node:fs'
import { readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { Ciclo, EstadoDosMonstros } from '../compartilhado/monstros'
import { RegraViolada } from '../nucleo/regra-violada'
import { converterSprites, MAXIMO_DE_SPRITES } from './converter-sprites'
import type { Ajustes, ColecaoImportada } from './dados/ajustes'

/** Os sprites da roleta e dos rankings: os que vêm com o programa ou os que o streamer importou. */
export class Monstros {
  readonly #pasta: string
  readonly #originais: string
  readonly #ajustes: Ajustes
  readonly #aoMudar: () => void
  #colecao: ColecaoImportada | null
  #nomes: string[]
  #informada: string
  #andamento: EstadoDosMonstros['andamento'] = null
  #parado = false

  constructor(opcoes: {
    /** Onde as coleções importadas ficam, uma em cada subpasta. */
    pasta: string
    /** Os sprites que vêm com o programa. */
    originais: string
    ajustes: Ajustes
    aoMudar: () => void
  }) {
    this.#pasta = opcoes.pasta
    this.#originais = opcoes.originais
    this.#ajustes = opcoes.ajustes
    this.#aoMudar = opcoes.aoMudar
    this.#colecao = this.#ajustes.lerColecao()
    this.#informada = this.#colecao?.origem ?? ''
    const importados = this.#colecao && lerNomes(this.#acharPasta(this.#colecao.em))
    // Se alguém apagou os arquivos, os sprites originais continuam funcionando.
    if (!importados) this.#colecao = null
    this.#nomes = importados ?? lerNomes(this.#originais) ?? []
  }

  get estado(): Omit<EstadoDosMonstros, 'trocas'> {
    return {
      pasta: this.#informada,
      emUso: { importadosEm: this.#colecao?.em ?? null, nomes: this.#nomes },
      andamento: this.#andamento
    }
  }

  /** De onde a roleta lê os sprites agora. */
  get pastaEmUso(): string {
    return this.#colecao ? this.#acharPasta(this.#colecao.em) : this.#originais
  }

  /** Apaga o que sobrou de uma importação interrompida. */
  async iniciar(): Promise<void> {
    await this.#limpar()
  }

  parar(): void {
    this.#parado = true
  }

  /**
   * Copia os sprites para o programa, que deixa de depender da pasta. Os anteriores continuam em uso
   * até todos os novos ficarem prontos.
   */
  async importar(informada: string, agora: number): Promise<void> {
    if (this.#andamento) throw new RegraViolada('Os sprites já estão sendo importados.')
    // O Windows põe aspas quando copia um caminho.
    this.#informada = informada.trim().replace(/^"(.*)"$/, '$1')
    this.#avancar(0, 0)
    const destino = this.#acharPasta(agora)
    try {
      const sprites = await acharSprites(this.#informada)
      const total = sprites.length
      this.#avancar(0, total)
      const ciclos = await converterSprites(sprites, destino, (feitos) =>
        this.#avancar(feitos, total)
      )
      if (this.#parado) return
      this.#nomes = ciclos.map(({ nome }) => nome)
      this.#colecao = { origem: this.#informada, em: agora }
      this.#ajustes.gravarColecao(this.#colecao)
    } finally {
      this.#andamento = null
      if (!this.#parado) {
        await this.#limpar()
        this.#aoMudar()
      }
    }
  }

  #avancar(feitos: number, total: number): void {
    // O programa está fechando: a próxima abertura apaga o que ficou pela metade.
    if (this.#parado) throw new Error('A importação foi interrompida.')
    this.#andamento = { feitos, total }
    this.#aoMudar()
  }

  #acharPasta(em: number): string {
    return join(this.#pasta, String(em))
  }

  async #limpar(): Promise<void> {
    const emUso = String(this.#colecao?.em)
    const nomes = await readdir(this.#pasta).catch(() => [])
    for (const nome of nomes) {
      // Um arquivo preso por outro programa fica para a próxima vez.
      if (nome !== emUso) {
        await rm(join(this.#pasta, nome), { recursive: true, force: true }).catch(() => undefined)
      }
    }
  }
}

/** Nulo quando a pasta não tem uma coleção inteira. */
function lerNomes(pasta: string): string[] | null {
  try {
    if (!existsSync(join(pasta, 'retratos'))) return null
    const ciclos = JSON.parse(readFileSync(join(pasta, 'ciclos.json'), 'utf8')) as Ciclo[]
    return ciclos.map(({ nome }) => nome)
  } catch {
    return null
  }
}

/** Aceita a pasta com os WebP ou a que tem a "grande" dentro. */
async function acharSprites(informada: string): Promise<string[]> {
  if (!informada) throw new RegraViolada('Informe a pasta dos sprites.')
  const comGrande = join(informada, 'grande')
  const pasta = existsSync(comGrande) ? comGrande : informada
  const itens = await readdir(pasta, { withFileTypes: true }).catch(() => null)
  if (!itens) throw new RegraViolada(`Não encontrei a pasta "${informada}".`)
  const sprites = itens
    .filter((item) => item.isFile() && /^\d+(-[\w-]+)?\.webp$/i.test(item.name))
    .map(({ name }) => name)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((nome) => join(pasta, nome))
  if (!sprites.length) {
    throw new RegraViolada(
      `Não há sprites em "${pasta}". Eles precisam ser .webp e ter um número no nome, como 25.webp.`
    )
  }
  if (sprites.length > MAXIMO_DE_SPRITES) {
    throw new RegraViolada(
      `A pasta tem ${sprites.length} sprites, e o limite é ${MAXIMO_DE_SPRITES}.`
    )
  }
  return sprites
}
