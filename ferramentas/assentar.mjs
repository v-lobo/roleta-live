import { crc32, deflateSync, inflateSync } from 'node:zlib'

const ASSINATURA = 8
const LADO = 64
/** Cada pixel ocupa meio byte, que aponta para uma cor da paleta. */
const BYTES_POR_LINHA = LADO / 2

/**
 * Desce o desenho até ele encostar na borda de baixo. Nas imagens originais cada Pokémon tem uma
 * folga diferente embaixo, e ele pareceria flutuar sobre a plataforma e o pódio.
 */
export function assentar(png) {
  const blocos = lerBlocos(png)
  const cabecalho = blocos.find(({ tipo }) => tipo === 'IHDR').dados
  if (cabecalho.readUInt32BE(0) !== LADO || cabecalho[8] !== 4 || cabecalho[9] !== 3) {
    throw new Error('A imagem precisa ter 64 pixels de lado e uma paleta de 16 cores.')
  }
  const opacidades = blocos.find(({ tipo }) => tipo === 'tRNS').dados
  const transparente = opacidades.indexOf(0)
  const temDesenho = (linha) =>
    linha.some((par) => [par >> 4, par & 15].some((cor) => (opacidades[cor] ?? 255) > 0))

  const compactado = blocos.filter(({ tipo }) => tipo === 'IDAT').map(({ dados }) => dados)
  const linhas = desfazerFiltros(inflateSync(Buffer.concat(compactado)))
  const desenho = linhas.slice(0, linhas.findLastIndex(temDesenho) + 1)
  const vazias = Array.from({ length: LADO - desenho.length }, () =>
    Buffer.alloc(BYTES_POR_LINHA, transparente * 17)
  )
  const semFiltro = [...vazias, ...desenho].flatMap((linha) => [Buffer.from([0]), linha])
  const dados = deflateSync(Buffer.concat(semFiltro), { level: 9 })

  const primeiro = blocos.findIndex(({ tipo }) => tipo === 'IDAT')
  return Buffer.concat([
    png.subarray(0, ASSINATURA),
    ...blocos
      .filter(({ tipo }, i) => tipo !== 'IDAT' || i === primeiro)
      .map((bloco) => escreverBloco(bloco.tipo === 'IDAT' ? { ...bloco, dados } : bloco))
  ])
}

function lerBlocos(png) {
  const blocos = []
  for (let i = ASSINATURA; i < png.length; ) {
    const tamanho = png.readUInt32BE(i)
    blocos.push({
      tipo: png.toString('latin1', i + 4, i + 8),
      dados: png.subarray(i + 8, i + 8 + tamanho)
    })
    i += tamanho + 12
  }
  return blocos
}

function escreverBloco({ tipo, dados }) {
  const corpo = Buffer.concat([Buffer.from(tipo, 'latin1'), dados])
  const tamanho = Buffer.alloc(4)
  const conferencia = Buffer.alloc(4)
  tamanho.writeUInt32BE(dados.length)
  conferencia.writeUInt32BE(crc32(corpo))
  return Buffer.concat([tamanho, corpo, conferencia])
}

/** Em um PNG, cada linha pode guardar só a diferença para os pixels vizinhos. */
function desfazerFiltros(bytes) {
  const linhas = []
  for (let y = 0; y < LADO; y++) {
    const inicio = y * (BYTES_POR_LINHA + 1)
    const filtro = bytes[inicio]
    const linha = Buffer.from(bytes.subarray(inicio + 1, inicio + 1 + BYTES_POR_LINHA))
    const deCima = linhas.at(-1) ?? Buffer.alloc(BYTES_POR_LINHA)
    for (let x = 0; x < BYTES_POR_LINHA; x++) {
      const esquerda = linha[x - 1] ?? 0
      const cima = deCima[x]
      const diagonal = deCima[x - 1] ?? 0
      linha[x] += [
        0,
        esquerda,
        cima,
        (esquerda + cima) >> 1,
        escolherVizinho(esquerda, cima, diagonal)
      ][filtro]
    }
    linhas.push(linha)
  }
  return linhas
}

/** O filtro Paeth: o vizinho mais perto de esquerda + cima - diagonal. */
function escolherVizinho(esquerda, cima, diagonal) {
  const estimado = esquerda + cima - diagonal
  const [daEsquerda, deCima, daDiagonal] = [esquerda, cima, diagonal].map((vizinho) =>
    Math.abs(estimado - vizinho)
  )
  if (daEsquerda <= deCima && daEsquerda <= daDiagonal) return esquerda
  return deCima <= daDiagonal ? cima : diagonal
}
