import { mkdtemp, rm } from 'node:fs/promises'
import type { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { REGRAS_INICIAIS, type ConfiguracaoDoSorteio } from '../../compartilhado/sorteio'
import { abrirSorteio } from '../../nucleo/sorteio'
import { Ajustes } from './ajustes'
import { abrirBanco } from './banco'
import { RegistroDeVitorias } from './vitorias'

const configuracao: ConfiguracaoDoSorteio = {
  palavraChave: '!eevee',
  premio: { tipo: 'moeda', moeda: 'KK', quantia: 1.5 },
  regras: { ...REGRAS_INICIAIS, multiplicadorDeSub: 4 }
}

let pasta: string
let arquivo: string
let banco: DatabaseSync
let ajustes: Ajustes

const reabrir = () => {
  banco.close()
  banco = abrirBanco(arquivo)
  ajustes = new Ajustes(banco)
}

beforeEach(async () => {
  pasta = await mkdtemp(join(tmpdir(), 'pokeroleta-banco-'))
  arquivo = join(pasta, 'teste.db')
  banco = abrirBanco(arquivo)
  ajustes = new Ajustes(banco)
})

afterEach(async () => {
  banco.close()
  await rm(pasta, { recursive: true })
})

it('lembra a última configuração e os bloqueados depois de fechar', () => {
  expect(ajustes.lerUltimaConfiguracao()).toBeNull()
  ajustes.gravarUltimaConfiguracao({ ...configuracao, palavraChave: '!antiga' })
  ajustes.gravarUltimaConfiguracao(configuracao)
  ajustes.bloquear({ id: '2', nome: 'StreamElements' })
  ajustes.bloquear({ id: '1', nome: 'nightbot' })
  ajustes.bloquear({ id: '1', nome: 'Nightbot' })
  reabrir()
  expect(ajustes.lerUltimaConfiguracao()).toEqual(configuracao)
  expect(ajustes.listarBloqueados()).toEqual([
    { id: '1', nome: 'Nightbot' },
    { id: '2', nome: 'StreamElements' }
  ])
  ajustes.desbloquear('1')
  expect(ajustes.listarBloqueados()).toHaveLength(1)
})

it('completa regras que a configuração guardada não tinha', () => {
  const { segundosParaGirar: _, ...antigas } = configuracao.regras
  ajustes.gravarUltimaConfiguracao({ ...configuracao, regras: antigas } as ConfiguracaoDoSorteio)
  expect(ajustes.lerUltimaConfiguracao()?.regras).toEqual(configuracao.regras)
})

it('ignora uma configuração estragada em vez de travar o programa', () => {
  banco.exec(`INSERT INTO ajustes VALUES ('sorteio', '{"palavraChave":')`)
  expect(ajustes.lerUltimaConfiguracao()).toBeNull()
})

it('atualiza os dados da primeira versão sem perder nada', () => {
  ajustes.gravarUltimaConfiguracao(configuracao)
  ajustes.bloquear({ id: '1', nome: 'Nightbot' })
  banco.exec(`DROP TABLE vitorias; DROP TABLE entregas; DROP TABLE blocos; DROP TABLE viewers;
              PRAGMA user_version = 1`)
  reabrir()
  expect(ajustes.lerUltimaConfiguracao()).toEqual(configuracao)
  expect(ajustes.listarBloqueados()).toHaveLength(1)
  expect(new RegistroDeVitorias(banco).listarBlocos()).toEqual([])
})

it('não abre dados de uma versão mais nova', () => {
  banco.exec('PRAGMA user_version = 99')
  expect(() => abrirBanco(arquivo)).toThrow('versão mais nova')
})

it('guarda os atalhos de prêmio e recusa um inválido', () => {
  expect(ajustes.lerAtalhos().length).toBeGreaterThan(0)
  ajustes.gravarAtalhos([configuracao.premio])
  reabrir()
  expect(ajustes.lerAtalhos()).toEqual([configuracao.premio])
  expect(() => ajustes.gravarAtalhos([{ tipo: 'moeda', moeda: 'DD', quantia: 1.5 }])).toThrow('inteiros')
  ajustes.gravarAtalhos([])
  expect(ajustes.lerAtalhos()).toEqual([])
})

it('guarda o sorteio em andamento até ele ser encerrado', () => {
  const sorteio = abrirSorteio('s1', configuracao, 0)
  ajustes.gravarSorteioEmAndamento(sorteio)
  reabrir()
  expect(ajustes.lerSorteioEmAndamento()).toEqual(sorteio)
  ajustes.gravarSorteioEmAndamento(null)
  expect(ajustes.lerSorteioEmAndamento()).toBeNull()
})
