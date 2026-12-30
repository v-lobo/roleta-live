import * as T from 'three'
import { escolherPokemon, TOTAL_DE_POKEMON } from '../../compartilhado/pokemon'
import padrao from './miniaturas.png'

const imagens = import.meta.glob<string>('./champions/*.webp', {
  eager: true,
  query: '?no-inline',
  import: 'default'
})
const [ciclos] = Object.values(
  import.meta.glob<number[]>('./champions/*.json', { eager: true, import: 'default' })
)
const total = ciclos?.length ?? TOTAL_DE_POKEMON
export const champions = !!ciclos
export const colunas = Math.ceil(Math.sqrt(total))

export function escolherRetrato(sorteio: string, id: string) {
  return escolherPokemon(sorteio, id, total)
}

async function lerTextura(endereco: string, signal?: AbortSignal) {
  const resposta = await fetch(endereco, { signal: signal ?? null })
  if (!resposta.ok) throw Error(`Falha ao carregar ${endereco}`)
  const imagem = await createImageBitmap(await resposta.blob(), {
    premultiplyAlpha: 'none',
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
  return lerTextura(imagens['./champions/atlas.webp'] ?? padrao)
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
      if (!champions || numero === proximo) return
      fechar()
      numero = proximo
      const endereco = imagens[`./champions/${numero}.webp`]
      if (!endereco) return
      pedido = new AbortController()
      const { signal } = pedido
      void lerTextura(endereco, signal)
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
  const ciclo = ciclos?.[numero - 1]
  return ciclo ? Math.floor(((agora % ciclo) * 16) / ciclo) : 0
}

export function gradeDoCiclo(numero: number) {
  return ciclos?.[numero - 1] ? 4 : 1
}
