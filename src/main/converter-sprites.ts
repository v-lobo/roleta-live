import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, parse } from 'node:path'
import sharp, { type OverlayOptions } from 'sharp'
import type { Ciclo } from '../compartilhado/monstros'

const LADO_NO_ATLAS = 176
const LADO_DO_QUADRO = 232
/** O pódio mostra 64 pixels, ampliados 4 vezes em uma tela Full HD. */
const LADO_DO_RETRATO = 256
/** O maior lado de textura que qualquer placa de vídeo com WebGL 2 aceita na prática. */
const LADO_DA_TEXTURA = 4096
/** Quantos cabem no atlas. */
export const MAXIMO_DE_SPRITES = Math.floor(LADO_DA_TEXTURA / LADO_NO_ATLAS) ** 2
/** Descompactada, uma animação longa ocupa centenas de megabytes. */
const POR_VEZ = 4
const TRANSPARENTE = '#0000'

/** Uma imagem que não abre. A mensagem é mostrada ao streamer. */
export class SpriteIlegivel extends Error {
  override name = 'SpriteIlegivel'
}

/**
 * Prepara WebP animados para o programa: uma folha com os quadros de cada um e um atlas com todos, para
 * a roleta, um retrato de cada um, para o painel, e a duração dos ciclos. Os números seguem a ordem dos
 * arquivos, a partir de 1.
 */
export async function converterSprites(
  arquivos: string[],
  destino: string,
  aoAvancar: (feitos: number) => void = () => undefined
): Promise<Ciclo[]> {
  await mkdir(join(destino, 'retratos'), { recursive: true })
  const miniaturas: Buffer[] = []
  const ciclos: Ciclo[] = []
  for (let i = 0; i < arquivos.length; i += POR_VEZ) {
    const lote = await Promise.all(arquivos.slice(i, i + POR_VEZ).map(converter))
    for (const { miniatura, retrato, ciclo, folha } of lote) {
      miniaturas.push(miniatura)
      ciclos.push(ciclo)
      await writeFile(join(destino, `${ciclos.length}.webp`), folha)
      await writeFile(join(destino, 'retratos', `${ciclos.length}.webp`), retrato)
    }
    aoAvancar(ciclos.length)
  }
  const colunas = Math.ceil(Math.sqrt(arquivos.length))
  await writeFile(join(destino, 'atlas.webp'), await montar(miniaturas, colunas, LADO_NO_ATLAS))
  await writeFile(join(destino, 'ciclos.json'), JSON.stringify(ciclos) + '\n')
  return ciclos
}

async function converter(arquivo: string) {
  const { data, info, paginas, atrasos } = await abrir(arquivo)
  const { indices, ciclo } = amostrar(paginas, atrasos)
  const largura = info.width
  const altura = info.height / paginas
  const bytes = largura * altura * 4
  const quadros = indices.map((i) => data.subarray(i * bytes, (i + 1) * bytes))

  // Um recorte comum evita que o personagem mude de tamanho ao se mexer.
  let x0 = largura
  let y0 = altura
  let x1 = -1
  let y1 = -1
  for (const quadro of new Set(quadros)) {
    for (let i = 0; i < largura * altura; i++) {
      if (quadro[4 * i + 3]! < 8) continue
      const x = i % largura
      const y = Math.floor(i / largura)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  }
  if (x1 < 0) throw new SpriteIlegivel(`A imagem ${arquivo} está vazia.`)
  const recorte = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }
  const lerQuadro = (pixels: Buffer) =>
    sharp(pixels, { raw: { width: largura, height: altura, channels: 4 } })
  const ajustar = (pixels: Buffer, tamanho: number) =>
    lerQuadro(pixels)
      .extract(recorte)
      .resize(tamanho - 8, tamanho - 8, { fit: 'contain', background: TRANSPARENTE })
      .extend({ top: 4, bottom: 4, left: 4, right: 4, background: TRANSPARENTE })
      .raw()
      .toBuffer()

  const miniatura = await ajustar(quadros[0]!, LADO_NO_ATLAS)
  // Sem margem, para cada tela decidir onde o desenho encosta.
  const retrato = await lerQuadro(quadros[0]!)
    .trim()
    .resize(LADO_DO_RETRATO, LADO_DO_RETRATO, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer()
  const ampliados = await Promise.all(quadros.map((q) => ajustar(q, LADO_DO_QUADRO)))
  return {
    miniatura,
    retrato,
    ciclo: { nome: parse(arquivo).name, ...ciclo },
    folha: await montar(ampliados, ciclo.grade, LADO_DO_QUADRO)
  }
}

async function abrir(arquivo: string) {
  try {
    // Com o caminho, o sharp deixaria o arquivo preso, e o streamer não poderia trocá-lo na pasta.
    const imagem = sharp(await readFile(arquivo), { animated: true })
    const { pages: paginas = 1, delay: atrasos } = await imagem.metadata()
    const { data, info } = await imagem
      .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
      .toColourspace('srgb')
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return { data, info, paginas, atrasos }
  } catch (causa) {
    throw new SpriteIlegivel(`Não foi possível abrir a imagem ${arquivo}.`, { cause: causa })
  }
}

/** Amostrar pelo tempo decorrido preserva o ritmo dos WebP com durações desiguais. */
function amostrar(paginas: number, atrasos: number[] | undefined) {
  const tempos = Array.from({ length: paginas }, (_, i) => atrasos?.[i] || 100)
  const duracao = tempos.reduce((soma, ms) => soma + ms, 0)
  // Reservar mais quadros para os movimentos longos, sem passar de 2320 px na GPU.
  const grade =
    paginas === 1 ? 1 : Math.min(10, Math.max(2, Math.round(Math.sqrt(duracao / 133))))
  const total = grade * grade
  const indices: number[] = []
  let pagina = 0
  let fim = tempos[0]!
  for (let i = 0; i < total; i++) {
    while (fim <= (i * duracao) / total) fim += tempos[++pagina]!
    indices.push(pagina)
  }
  return { indices, ciclo: { duracao: paginas === 1 ? 0 : duracao, grade } }
}

function montar(quadros: Buffer[], colunas: number, tamanho: number): Promise<Buffer> {
  const partes = quadros.map(
    (input, i): OverlayOptions => ({
      input,
      raw: { width: tamanho, height: tamanho, channels: 4 },
      left: (i % colunas) * tamanho,
      top: Math.floor(i / colunas) * tamanho
    })
  )
  const lado = colunas * tamanho
  return sharp({ create: { width: lado, height: lado, channels: 4, background: TRANSPARENTE } })
    .composite(partes)
    .webp({ quality: 74, alphaQuality: 65 })
    .toBuffer()
}
