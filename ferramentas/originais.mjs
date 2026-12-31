/**
 * npm run importar:originais -- "pasta com os WebP"
 * Troca os sprites que vêm com o programa. O streamer troca os dele pela aba Sprites.
 */
import { readdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { converterSprites, MAXIMO_DE_SPRITES } from '../src/main/converter-sprites.ts'

if (!process.argv[2]) throw Error('Informe a pasta com os WebP.')
const origem = resolve(process.argv[2])
const destino = resolve(import.meta.dirname, '../src/renderer/public/monstros')
if (origem === destino) throw Error('Escolha a pasta dos arquivos de origem, não a de saída.')
const arquivos = (await readdir(origem, { withFileTypes: true }))
  .filter((item) => item.isFile() && /^\d+(-[\w-]+)?\.webp$/i.test(item.name))
  .map((item) => item.name)
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
if (!arquivos.length) throw Error(`Nenhum WebP numerado em ${origem}`)
if (arquivos.length > MAXIMO_DE_SPRITES) throw Error(`O limite é de ${MAXIMO_DE_SPRITES} sprites.`)

// Uma coleção menor não pode deixar imagens da anterior no programa.
await rm(destino, { recursive: true, force: true })
const caminhos = arquivos.map((nome) => join(origem, nome))
const ciclos = await converterSprites(caminhos, destino, (feitos) => {
  if (feitos % 40 === 0) console.log(`${feitos} de ${arquivos.length}`)
})
console.log(`${ciclos.length} sprites em ${destino}`)
