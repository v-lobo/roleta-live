import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CenaDaRoleta } from '../compartilhado/roleta'
import { ServidorDaRoleta } from './servidor-roleta'

const cena: CenaDaRoleta = {
  id: 's1',
  palavraChave: '!pokebola',
  premio: '5 KK',
  horaDeGirar: null,
  participantes: 2,
  chegaram: [],
  lista: null,
  fase: { tipo: 'aberto' },
  roleta: 'roda',
  tamanho: 'pequena',
  volume: 60,
  trocas: {}
}

let raiz: string
let porta: number
let fontes: number
let servidor: ServidorDaRoleta
let emUso: string

beforeEach(async () => {
  raiz = await mkdtemp(join(tmpdir(), 'pokeroleta-'))
  await mkdir(join(raiz, 'telas/assets'), { recursive: true })
  await writeFile(join(raiz, 'telas/roleta.html'), '<p>roleta</p>')
  await writeFile(join(raiz, 'telas/assets/a.js'), '1')
  await writeFile(join(raiz, 'telas/assets/atlas.webp'), 'webp')
  for (const nome of ['antigos', 'novos']) {
    await mkdir(join(raiz, nome))
    await writeFile(join(raiz, nome, 'ciclos.json'), JSON.stringify(nome))
  }
  emUso = join(raiz, 'antigos')
  await writeFile(join(raiz, 'segredo.js'), 'segredo')
  servidor = new ServidorDaRoleta({
    pasta: join(raiz, 'telas'),
    acharMonstros: () => emUso,
    aoMudarFontes: (abertas) => (fontes = abertas)
  })
  porta = await servidor.iniciar(0)
})

afterEach(async () => {
  servidor.parar()
  await rm(raiz, { recursive: true })
})

/** O fetch corrige caminhos e o Host sozinho, então os testes de abuso usam http direto. */
const pedir = (caminho: string, host = `127.0.0.1:${porta}`) =>
  new Promise<number>((resolve, reject) => {
    request({ port: porta, host: '127.0.0.1', path: caminho, headers: { host } }, (resposta) => {
      resposta.resume()
      resolve(resposta.statusCode ?? 0)
    })
      .on('error', reject)
      .end()
  })

it('entrega a página e os arquivos dela', async () => {
  expect(await pedir('/roleta')).toBe(200)
  expect(await pedir('/assets/a.js')).toBe(200)
  const atlas = await fetch(`http://127.0.0.1:${porta}/assets/atlas.webp`)
  expect(atlas.headers.get('content-type')).toBe('image/webp')
  expect(await atlas.text()).toBe('webp')
  expect(await pedir('/assets/nada.js')).toBe(404)
})

it('entrega os sprites que estão em uso, sem precisar abrir de novo', async () => {
  const ler = async () =>
    (await fetch(`http://127.0.0.1:${porta}/monstros/ciclos.json`)).json() as Promise<unknown>
  expect(await ler()).toBe('antigos')
  emUso = join(raiz, 'novos')
  expect(await ler()).toBe('novos')
})

it('não entrega nada de fora da pasta nem atende outro domínio', async () => {
  expect(await pedir('/assets/../../segredo.js')).toBe(404)
  expect(await pedir('/assets/..%2f..%2fsegredo.js')).toBe(404)
  expect(await pedir('/monstros/../segredo.js')).toBe(404)
  expect(await pedir('/monstros/..%2fsegredo.js')).toBe(404)
  expect(await pedir('/roleta', 'site-malicioso.com')).toBe(403)
})

it('envia a cena atual ao abrir e cada mudança depois', async () => {
  servidor.mostrar(cena)
  const cancelar = new AbortController()
  const resposta = await fetch(`http://127.0.0.1:${porta}/eventos`, { signal: cancelar.signal })
  const leitor = resposta.body!.pipeThrough(new TextDecoderStream()).getReader()
  expect((await leitor.read()).value).toContain(`data: ${JSON.stringify(cena)}\n\n`)
  expect(fontes).toBe(1)
  servidor.mostrar(null)
  expect((await leitor.read()).value).toBe('data: null\n\n')
  cancelar.abort()
  await vi.waitFor(() => expect(fontes).toBe(0))
})
