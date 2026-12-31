/** Todo viewer começa com um destes monstros, pelo número que está no nome do arquivo. */
export const INICIAIS = [1, 4, 7]

/** Um sprite animado: quanto dura e quantos quadros há em cada lado da folha dele. */
export interface Ciclo {
  /** O do arquivo de origem, sem a extensão, como "25". É ele que identifica o monstro. */
  nome: string
  /** Em milissegundos. Zero quando a imagem é parada. */
  duracao: number
  grade: number
}

/** Os sprites que o programa mostra agora. */
export interface SpritesEmUso {
  /** Nulo para os que vêm com o programa. */
  importadosEm: number | null
  /** A posição de cada nome, a partir de 1, acha as imagens. */
  nomes: string[]
}

/** O monstro que o streamer escolheu para cada viewer, pelo ID da conta. */
export type Trocas = Record<string, string>

export interface EstadoDosMonstros {
  /** A última pasta que o streamer informou. */
  pasta: string
  emUso: SpritesEmUso
  trocas: Trocas
  /** Nulo quando nada está sendo importado. */
  andamento: { feitos: number; total: number } | null
}

/** As posições dos monstros iniciais. Uma coleção sem nenhum deles usa os três primeiros. */
export function acharIniciais(nomes: string[]): number[] {
  const achados = INICIAIS.map((numero) => nomes.findIndex((nome) => Number(nome) === numero) + 1)
  const existentes = achados.filter((posicao) => posicao > 0)
  if (existentes.length > 0) return existentes
  return nomes.slice(0, INICIAIS.length).map((_, i) => i + 1)
}

/**
 * A posição do monstro de um viewer: o que o streamer escolheu para ele ou um dos iniciais. O inicial
 * parece aleatório, mas é sempre o mesmo para a mesma pessoa.
 */
export function acharMonstro(idDoViewer: string, nomes: string[], trocas: Trocas): number {
  const escolhido = trocas[idDoViewer]
  // O escolhido pode não existir mais, se outra coleção foi importada depois.
  const posicao = escolhido === undefined ? 0 : nomes.indexOf(escolhido) + 1
  return posicao || sortearInicial(idDoViewer, acharIniciais(nomes))
}

function sortearInicial(idDoViewer: string, iniciais: number[]): number {
  let mistura = 2166136261
  for (const letra of idDoViewer) {
    mistura = Math.imul(mistura ^ (letra.codePointAt(0) ?? 0), 16777619)
  }
  // Sem este último passo, IDs parecidos cairiam em monstros vizinhos.
  mistura = Math.imul(mistura ^ (mistura >>> 15), 2246822507)
  return iniciais[((mistura ^ (mistura >>> 13)) >>> 0) % iniciais.length] ?? 1
}
