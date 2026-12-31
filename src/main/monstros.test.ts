import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import type { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { Ciclo, EstadoDosMonstros } from '../compartilhado/monstros'
import { Ajustes } from './dados/ajustes'
import { abrirBanco } from './dados/banco'
import { Monstros } from './monstros'

let raiz: string
let origem: string
let banco: DatabaseSync
let monstros: Monstros
let avisos: EstadoDosMonstros['andamento'][]

const abrir = () => {
  avisos = []
  monstros = new Monstros({
    pasta: join(raiz, 'dados'),
    originais: join(raiz, 'originais'),
    ajustes: new Ajustes(banco),
    aoMudar: () => avisos.push(monstros.estado.andamento)
  })
}

/** Um quadrado que anda sobre um fundo transparente. */
const desenhar = async (quadros: number, cor: string) => {
  const input = await sharp({ create: { width: 20, height: 20, channels: 4, background: cor } })
    .png()
    .toBuffer()
  const imagens = Array.from({ length: quadros }, (_, i) =>
    sharp({ create: { width: 64, height: 64, channels: 4, background: '#0000' } })
      .composite([{ input, left: 4 * i, top: 10 }])
      .png()
      .toBuffer()
  )
  if (quadros === 1) return sharp(await imagens[0]).webp({ lossless: true }).toBuffer()
  return sharp(await Promise.all(imagens), { join: { animated: true } })
    .webp({ lossless: true, delay: 100 })
    .toBuffer()
}

const lerCor = async (arquivo: string, x: number, y: number) => {
  const { data, info } = await sharp(await readFile(arquivo))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const i = (y * info.width + x) * 4
  // A compressão muda um pouco cada cor.
  return [...data.subarray(i, i + 4)].map((canal) => Math.round(canal / 255))
}

const VERMELHO = [1, 0, 0, 1]
const AZUL = [0, 0, 1, 1]

beforeEach(async () => {
  raiz = await mkdtemp(join(tmpdir(), 'pokeroleta-monstros-'))
  origem = join(raiz, 'monstros')
  await mkdir(join(origem, 'grande'), { recursive: true })
  await writeFile(join(origem, 'grande/10.webp'), await desenhar(4, '#00f'))
  await writeFile(join(origem, 'grande/2.webp'), await desenhar(5, '#f00'))
  await writeFile(join(origem, 'grande/leia-me.webp'), 'sem número')
  await mkdir(join(raiz, 'originais/retratos'), { recursive: true })
  await writeFile(join(raiz, 'originais/ciclos.json'), '[{"nome":"1"},{"nome":"4"}]')
  banco = abrirBanco(join(raiz, 'teste.db'))
  abrir()
})

afterEach(async () => {
  banco.close()
  await rm(raiz, { recursive: true })
})

it('começa com os sprites que vêm com o programa', () => {
  expect(monstros.pastaEmUso).toBe(join(raiz, 'originais'))
  expect(monstros.estado).toEqual({
    pasta: '',
    emUso: { importadosEm: null, nomes: ['1', '4'] },
    andamento: null
  })
})

it('importa os sprites na ordem dos números e continua com eles depois de fechar', async () => {
  await monstros.importar(`"${origem}"`, 1000)
  const pasta = join(raiz, 'dados/1000')
  expect(monstros.pastaEmUso).toBe(pasta)
  const ciclos = JSON.parse(await readFile(join(pasta, 'ciclos.json'), 'utf8')) as Ciclo[]
  expect(ciclos).toMatchObject([
    { nome: '2', duracao: 500 },
    { nome: '10', duracao: 400 }
  ])
  expect(avisos).toContainEqual({ feitos: 0, total: 2 })
  expect(avisos).toContainEqual({ feitos: 2, total: 2 })
  expect(avisos.at(-1)).toBeNull()

  // O atlas tem um monstro por casa, e o retrato é só o desenho, sem margem.
  expect(await lerCor(join(pasta, 'atlas.webp'), 10, 88)).toEqual(VERMELHO)
  expect(await lerCor(join(pasta, 'atlas.webp'), 186, 88)).toEqual(AZUL)
  const retrato = await sharp(await readFile(join(pasta, 'retratos/1.webp'))).metadata()
  expect([retrato.width, retrato.height]).toEqual([20, 20])
  expect(await lerCor(join(pasta, 'retratos/2.webp'), 10, 10)).toEqual(AZUL)

  await rm(origem, { recursive: true })
  abrir()
  expect(monstros.pastaEmUso).toBe(pasta)
  expect(monstros.estado).toEqual({
    pasta: origem,
    emUso: { importadosEm: 1000, nomes: ['2', '10'] },
    andamento: null
  })
})

it('aceita a própria pasta dos sprites e apaga a coleção anterior', async () => {
  await monstros.importar(join(origem, 'grande'), 1000)
  expect(monstros.estado.emUso.nomes).toEqual(['2', '10'])
  const solta = join(raiz, 'solta')
  await mkdir(solta)
  await writeFile(join(solta, '7-raro.webp'), await desenhar(1, '#f00'))
  await monstros.importar(solta, 2000)
  expect(monstros.estado.emUso).toEqual({ importadosEm: 2000, nomes: ['7-raro'] })
  expect(await readdir(join(raiz, 'dados'))).toEqual(['2000'])
})

it('mantém os sprites em uso quando uma importação falha', async () => {
  await monstros.importar(origem, 1000)
  await writeFile(join(origem, 'grande/11.webp'), 'estragado')
  await expect(monstros.importar(origem, 2000)).rejects.toThrow('11.webp')
  await expect(monstros.importar(join(raiz, 'nada'), 3000)).rejects.toThrow('Não encontrei a pasta')
  await expect(monstros.importar(join(raiz, 'originais'), 4000)).rejects.toThrow('Não há sprites')
  await expect(monstros.importar('  ', 5000)).rejects.toThrow('Informe a pasta')
  expect(monstros.estado.emUso).toEqual({ importadosEm: 1000, nomes: ['2', '10'] })
  expect(monstros.estado.andamento).toBeNull()
  expect(await readdir(join(raiz, 'dados'))).toEqual(['1000'])
})

it('não importa duas vezes ao mesmo tempo', async () => {
  const primeira = monstros.importar(origem, 1000)
  await expect(monstros.importar(origem, 2000)).rejects.toThrow('já estão sendo importados')
  await primeira
  expect(monstros.estado.emUso.importadosEm).toBe(1000)
})

it('ao fechar no meio, mantém os antigos e apaga a sobra na próxima abertura', async () => {
  const importacao = monstros.importar(origem, 1000)
  monstros.parar()
  await expect(importacao).rejects.toThrow('interrompida')
  await mkdir(join(raiz, 'dados/1000'), { recursive: true })
  abrir()
  await monstros.iniciar()
  expect(monstros.pastaEmUso).toBe(join(raiz, 'originais'))
  expect(await readdir(join(raiz, 'dados'))).toEqual([])
})

it('volta aos originais se alguém apagar os arquivos importados', async () => {
  await monstros.importar(origem, 1000)
  await rm(join(raiz, 'dados'), { recursive: true })
  abrir()
  expect(monstros.pastaEmUso).toBe(join(raiz, 'originais'))
  expect(monstros.estado.emUso.nomes).toEqual(['1', '4'])
  expect(monstros.estado.pasta).toBe(origem)
})
