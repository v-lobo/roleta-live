import * as T from 'three'
import type { Ciclo } from '../../compartilhado/monstros'

/** O programa entrega aqui os sprites em uso: os que vêm com ele ou os importados. */
const PASTA = '/monstros'

export interface Colecao {
  /** O retrato de todos os monstros, em um quadrado com `colunas` de cada lado. */
  atlas: T.Texture
  colunas: number
  ciclos: Ciclo[]
  nomes: string[]
}

async function buscar(nome: string, signal?: AbortSignal) {
  const resposta = await fetch(`${PASTA}/${nome}`, { signal: signal ?? null })
  if (!resposta.ok) throw Error(`Falha ao carregar ${nome}`)
  return resposta
}

async function lerTextura(nome: string, signal?: AbortSignal) {
  const resposta = await buscar(nome, signal)
  const imagem = await createImageBitmap(await resposta.blob(), {
    premultiplyAlpha: 'premultiply',
    colorSpaceConversion: 'none'
  })
  const textura = new T.Texture(imagem)
  textura.generateMipmaps = false
  textura.minFilter = T.LinearFilter
  textura.flipY = false
  textura.needsUpdate = true
  return textura
}

export async function lerColecao(): Promise<Colecao> {
  const ciclos = (await (await buscar('ciclos.json')).json()) as Ciclo[]
  const atlas = await lerTextura('atlas.webp')
  return {
    atlas,
    colunas: Math.ceil(Math.sqrt(ciclos.length)),
    ciclos,
    nomes: ciclos.map(({ nome }) => nome)
  }
}

export function liberar(textura: T.Texture | undefined) {
  textura?.image.close()
  textura?.dispose()
}

// O giro inteiro usa o atlas. Carregar só a folha do destaque limita o uso de GPU.
export function criarDestaque(motor: T.WebGLRenderer) {
  let numero = 0
  let pedido: AbortController | undefined
  let folha: T.Texture | undefined
  function fechar() {
    pedido?.abort()
    liberar(folha)
    folha = undefined
    numero = 0
  }
  return {
    fechar,
    preparar(proximo: number) {
      if (numero === proximo) return
      fechar()
      numero = proximo
      if (!numero) return
      pedido = new AbortController()
      const { signal } = pedido
      void lerTextura(`${numero}.webp`, signal)
        .then((textura) => {
          if (signal.aborted) return liberar(textura)
          folha = textura
          motor.initTexture(textura)
        })
        .catch(() => {
          // O retrato do atlas continua disponível se a animação falhar.
        })
    },
    obter(atual: number) {
      return atual === numero ? folha : undefined
    }
  }
}

export function acharQuadro({ duracao, grade }: Ciclo, agora: number) {
  return duracao ? Math.floor(((agora % duracao) * grade * grade) / duracao) : 0
}
