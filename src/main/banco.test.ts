import { mkdtemp, rm } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { REGRAS_INICIAIS, type ConfiguracaoDoSorteio } from '../compartilhado/sorteio'
import { Banco } from './banco'

const configuracao: ConfiguracaoDoSorteio = {
  palavraChave: '!eevee',
  premio: { tipo: 'moeda', moeda: 'KK', quantia: 1.5 },
  regras: { ...REGRAS_INICIAIS, multiplicadorDeSub: 4 }
}

let pasta: string
let arquivo: string
let banco: Banco

const reabrir = () => {
  banco.fechar()
  banco = new Banco(arquivo)
}
const mexer = (comando: string) => {
  const direto = new DatabaseSync(arquivo)
  direto.exec(comando)
  direto.close()
}

beforeEach(async () => {
  pasta = await mkdtemp(join(tmpdir(), 'pokeroleta-banco-'))
  arquivo = join(pasta, 'teste.db')
  banco = new Banco(arquivo)
})

afterEach(async () => {
  banco.fechar()
  await rm(pasta, { recursive: true })
})

it('lembra a última configuração e os bloqueados depois de fechar', () => {
  expect(banco.lerUltimaConfiguracao()).toBeNull()
  banco.gravarUltimaConfiguracao({ ...configuracao, palavraChave: '!antiga' })
  banco.gravarUltimaConfiguracao(configuracao)
  banco.bloquear({ id: '2', nome: 'StreamElements' })
  banco.bloquear({ id: '1', nome: 'nightbot' })
  banco.bloquear({ id: '1', nome: 'Nightbot' })
  reabrir()
  expect(banco.lerUltimaConfiguracao()).toEqual(configuracao)
  expect(banco.listarBloqueados()).toEqual([
    { id: '1', nome: 'Nightbot' },
    { id: '2', nome: 'StreamElements' }
  ])
  banco.desbloquear('1')
  expect(banco.listarBloqueados()).toHaveLength(1)
})

it('completa regras que a configuração guardada não tinha', () => {
  const { segundosParaGirar: _, ...antigas } = configuracao.regras
  banco.gravarUltimaConfiguracao({ ...configuracao, regras: antigas } as ConfiguracaoDoSorteio)
  expect(banco.lerUltimaConfiguracao()?.regras).toEqual(configuracao.regras)
})

it('ignora uma configuração estragada em vez de travar o programa', () => {
  mexer(`INSERT INTO ajustes VALUES ('sorteio', '{"palavraChave":')`)
  expect(banco.lerUltimaConfiguracao()).toBeNull()
})

it('não abre dados de uma versão mais nova', () => {
  mexer('PRAGMA user_version = 99')
  expect(() => new Banco(arquivo)).toThrow('versão mais nova')
})
