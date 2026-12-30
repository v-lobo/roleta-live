// node ferramentas/miniaturas.mjs — usa só as imagens locais do projeto.
import { readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { TOTAL_DE_POKEMON } from '../src/compartilhado/pokemon.ts'

const lado = 128
const colunas = 20
const pasta = new URL('../src/renderer/', import.meta.url)
const atlas = new PNG({
  width: colunas * lado,
  height: Math.ceil(TOTAL_DE_POKEMON / colunas) * lado
})

// Scale2x arredonda as diagonais sem misturar o contorno com o fundo.
function ampliar(original, n) {
  const saida = new Uint32Array(4 * n * n)
  for (let i = 0; i < original.length; i++) {
    const a = original[i - n] || 0
    const b = original[i - 1] || 0
    const c = original[i + 1] || 0
    const d = original[i + n] || 0
    const canto = (x, y) => (a !== d && b !== c && x === y ? x : original[i])
    const j = 4 * n * Math.floor(i / n) + 2 * (i % n)
    saida[j] = canto(a, b)
    saida[j + 1] = canto(a, c)
    saida[j + 2 * n] = canto(d, b)
    saida[j + 2 * n + 1] = canto(d, c)
  }
  return saida
}

function converter(numero) {
  const arquivo = new URL(`public/pokemon/grande/${numero}.png`, pasta)
  const { data, width, height } = PNG.sync.read(readFileSync(arquivo))
  if (width !== 64 || height !== 64) throw Error(arquivo.pathname)
  const cores = new Uint32Array(data.buffer, data.byteOffset, 4096)
  let x0 = 64,
    y0 = 64,
    x1 = 0,
    y1 = 0
  cores.forEach((cor, i) => {
    if (!(cor >>> 24)) {
      cores[i] = 0
      return
    }
    x0 = Math.min(x0, i % 64)
    y0 = Math.min(y0, i >> 6)
    x1 = Math.max(x1, i % 64)
    y1 = Math.max(y1, i >> 6)
  })
  const imagem = ampliar(ampliar(cores, 64), 128)
  const passo = (4 * Math.max(x1 - x0 + 1, y1 - y0 + 1)) / (lado - 6)
  const pixels = new Uint32Array(lado * lado)
  const relevo = new Float32Array(pixels.length)
  for (let i = 0; i < pixels.length; i++) {
    const x = Math.floor((x0 + x1 + 1) * 2 + ((i % lado) - 63.5) * passo)
    const y = Math.floor((y0 + y1 + 1) * 2 + ((i >> 7) - 63.5) * passo)
    if (x >= 0 && x < 256) pixels[i] = imagem[x + y * 256]
  }

  // A difusão dentro da silhueta dá mais volume ao corpo que às pontas das orelhas.
  // Os traços internos seguram um pouco a difusão para separar os membros.
  const fonte = pixels.map((cor) => Math.max(cor & 255, (cor >> 8) & 255, (cor >> 16) & 255))
  let frente = relevo
  let costas = relevo.slice()
  for (let vez = 0; vez < 220; vez++) {
    for (let i = lado; i < pixels.length - lado; i++) {
      if (!pixels[i]) continue
      const soma = frente[i - lado] + frente[i + lado] + frente[i - 1] + frente[i + 1]
      costas[i] = 1 + soma * (fonte[i] < 60 ? 0.24 : 0.25)
    }
    ;[frente, costas] = [costas, frente]
  }

  const inicio =
    (((numero - 1) % colunas) + Math.floor((numero - 1) / colunas) * atlas.width) * lado
  for (let i = 0; i < pixels.length; i++) {
    const p = 4 * (inicio + (i % lado) + (i >> 7) * atlas.width)
    // Estender a cor por um texel evita franjas pretas na interpolação.
    const cor = pixels[i] || pixels[i - 1] || pixels[i + 1] || pixels[i - lado] || pixels[i + lado]
    atlas.data[p] = cor & 255
    atlas.data[p + 1] = (cor >> 8) & 255
    atlas.data[p + 2] = (cor >> 16) & 255
    atlas.data[p + 3] = pixels[i] ? 24 + Math.round(230 * Math.sqrt(frente[i] / 220)) : 0
  }
}

for (let i = 1; i <= TOTAL_DE_POKEMON; i++) converter(i)
writeFileSync(new URL('roleta/miniaturas.png', pasta), PNG.sync.write(atlas))
