import * as T from 'three'
import { escolherPokemon } from '../../compartilhado/pokemon'
import ciclos from './ciclos.json'

const pasta = '/assets/champions'
export const colunas = Math.ceil(Math.sqrt(ciclos.length))

export function escolherRetrato(sorteio: string, id: string) {
  return escolherPokemon(sorteio, id, ciclos.length)
}

async function lerTextura(endereco: string, signal?: AbortSignal) {
  const resposta = await fetch(endereco, { signal: signal ?? null })
  if (!resposta.ok) throw Error(`Falha ao carregar ${endereco}`)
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

export function lerAtlas() {
  return lerTextura(`${pasta}/atlas.webp`)
}

function liberar(textura: T.Texture | undefined) {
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
      void lerTextura(`${pasta}/${numero}.webp`, signal)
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

export function quadroDoCiclo(numero: number, agora: number) {
  const { duracao, grade } = ciclos[numero - 1]!
  return duracao ? Math.floor(((agora % duracao) * grade * grade) / duracao) : 0
}

export function gradeDoCiclo(numero: number) {
  return ciclos[numero - 1]!.grade
}
