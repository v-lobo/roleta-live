// npm run importar:champions -- "pasta com os WebP frontais"
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'

const origem = resolve(process.argv[2] ?? 'assets/champions')
const telas = resolve(import.meta.dirname, '../src/renderer')
const destino = join(telas, 'public/assets/champions')
if (origem === destino) throw Error('Escolha a pasta dos originais, não a de saída.')
const arquivos = (await readdir(origem, { withFileTypes: true }))
  .filter((item) => item.isFile() && /^\d+(-[\w-]+)?\.webp$/i.test(item.name))
  .map((item) => item.name)
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

const colunas = Math.ceil(Math.sqrt(arquivos.length))
const lado = 176
const ladoDoQuadro = 232
if (!arquivos.length) throw Error(`Nenhum WebP numerado em ${origem}`)
if (colunas * lado > 4096) throw Error('A coleção não cabe na textura de 4096 × 4096.')

// Amostrar pelo tempo decorrido preserva o ritmo dos WebP com durações desiguais.
function amostrar(paginas, atrasos) {
  const tempos = Array.from({ length: paginas }, (_, i) => atrasos?.[i] || 100)
  const duracao = tempos.reduce((soma, ms) => soma + ms, 0)
  // Reservar mais quadros para os movimentos longos, sem passar de 2320 px na GPU.
  const grade = paginas === 1 ? 1 : Math.min(10, Math.max(2, Math.round(Math.sqrt(duracao / 133))))
  const total = grade * grade
  const indices = []
  let pagina = 0
  let fim = tempos[0]
  for (let i = 0; i < total; i++) {
    while (fim <= (i * duracao) / total) fim += tempos[++pagina]
    indices.push(pagina)
  }
  return { indices, ciclo: { duracao: paginas === 1 ? 0 : duracao, grade } }
}

async function converter(nome) {
  const imagem = sharp(join(origem, nome), { animated: true })
  const { pages = 1, delay } = await imagem.metadata()
  const { indices, ciclo } = amostrar(pages, delay)
  const { data, info } = await imagem
    .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const largura = info.width
  const altura = info.height / pages
  const bytes = largura * altura * 4
  const quadros = indices.map((i) => data.subarray(i * bytes, (i + 1) * bytes))

  // Um recorte comum evita que o personagem mude de tamanho ao se mexer.
  let x0 = largura,
    y0 = altura,
    x1 = -1,
    y1 = -1
  for (const quadro of quadros) {
    for (let i = 0; i < largura * altura; i++) {
      if (quadro[4 * i + 3] < 8) continue
      const x = i % largura
      const y = Math.floor(i / largura)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  }
  if (x1 < 0) throw Error(`Imagem vazia em ${nome}`)
  const recorte = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }
  const ajustar = (pixels, tamanho) =>
    sharp(pixels, { raw: { width: largura, height: altura, channels: 4 } })
      .extract(recorte)
      .resize(tamanho - 8, tamanho - 8, { fit: 'contain', background: '#0000' })
      .extend({ top: 4, bottom: 4, left: 4, right: 4, background: '#0000' })
      .raw()
      .toBuffer()

  const retrato = await ajustar(quadros[0], lado)
  const ampliados = await Promise.all(quadros.map((q) => ajustar(q, ladoDoQuadro)))
  const grande = await montar(ampliados, ciclo.grade, ladoDoQuadro)
  return { retrato, ciclo, grande }
}

async function montar(quadros, n, tamanho) {
  const raw = { width: tamanho, height: tamanho, channels: 4 }
  const partes = quadros.map((input, i) => ({
    input,
    raw,
    left: (i % n) * tamanho,
    top: Math.floor(i / n) * tamanho
  }))
  const largura = n * tamanho
  const create = { width: largura, height: largura, channels: 4, background: '#0000' }
  return sharp({ create }).composite(partes).webp({ quality: 74, alphaQuality: 65 }).toBuffer()
}

const retratos = []
const ciclos = []
const folhas = []
// Limitar a memória ocupada pelos originais descompactados e manter a ordem numérica.
for (let i = 0; i < arquivos.length; i += 4) {
  const lote = await Promise.all(arquivos.slice(i, i + 4).map(converter))
  for (const { retrato, ciclo, grande } of lote) {
    retratos.push(retrato)
    ciclos.push(ciclo)
    folhas.push(grande)
  }
  if (folhas.length % 40 === 0) console.log(`${folhas.length} de ${arquivos.length}`)
}
const atlas = await montar(retratos, colunas, lado)
await mkdir(destino, { recursive: true })
for (const [i, folha] of folhas.entries()) {
  await writeFile(join(destino, `${i + 1}.webp`), folha)
}
await writeFile(join(destino, 'atlas.webp'), atlas)
await writeFile(join(telas, 'roleta/ciclos.json'), JSON.stringify(ciclos) + '\n')
// Ao diminuir a coleção, não entregar folhas antigas no build.
for (const nome of await readdir(destino)) {
  const numero = /^(\d+)\.webp$/.exec(nome)?.[1]
  if (Number(numero) > folhas.length) await unlink(join(destino, nome))
}
const bytes = folhas.reduce((n, folha) => n + folha.length, atlas.length)
console.log(
  `${arquivos.length} sprites, ${ciclos.filter((c) => c.duracao).length} animados, ` +
    `${(bytes / 1e6).toFixed(2)} MB em ${destino}`
)
