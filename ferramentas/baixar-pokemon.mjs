/**
 * Baixa do PokeAPI as imagens da roleta. Só é preciso rodar de novo para trocar o conjunto:
 * as imagens ficam no repositório, para a roleta funcionar sem internet.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const ORIGEM =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-iii'
const DESTINO = join(import.meta.dirname, '../src/renderer/public/pokemon')
const TOTAL = 386
const POR_VEZ = 16

const pastas = [
  ['emerald', 'grande'],
  ['icons', 'icone']
]
const pedidos = pastas.flatMap(([origem, destino]) =>
  Array.from({ length: TOTAL }, (_, i) => ({
    endereco: `${ORIGEM}/${origem}/${i + 1}.png`,
    arquivo: join(DESTINO, destino, `${i + 1}.png`)
  }))
)

for (const [, destino] of pastas) await mkdir(join(DESTINO, destino), { recursive: true })
await Promise.all(
  Array.from({ length: POR_VEZ }, async () => {
    for (let pedido = pedidos.shift(); pedido; pedido = pedidos.shift()) {
      const resposta = await fetch(pedido.endereco)
      if (!resposta.ok) throw new Error(`${pedido.endereco}: ${resposta.status}`)
      await writeFile(pedido.arquivo, new Uint8Array(await resposta.arrayBuffer()))
    }
  })
)
console.log(`${TOTAL} Pokémon em ${DESTINO}`)
