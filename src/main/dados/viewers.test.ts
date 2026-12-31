import { mkdtempSync, rmSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, onTestFinished } from 'vitest'
import type { Participante } from '../../compartilhado/sorteio'
import { abrirBanco } from './banco'
import { RegistroDeViewers } from './viewers'
import { RegistroDeVitorias } from './vitorias'

const ANA: Participante = { id: 'ana', nome: 'Ana', sub: false }
const BETO: Participante = { id: 'beto', nome: 'Beto', sub: true }

let banco: DatabaseSync
let viewers: RegistroDeViewers
let vitorias: RegistroDeVitorias

beforeEach(() => {
  banco = abrirBanco(':memory:')
  viewers = new RegistroDeViewers(banco)
  vitorias = new RegistroDeVitorias(banco)
})

afterEach(() => banco.close())

it('conta cada sorteio uma vez e guarda o nick e o sub mais recentes', () => {
  viewers.registrarEntrada(ANA, 's1', 1000)
  viewers.registrarEntrada(BETO, 's1', 1500)
  viewers.registrarEntrada(ANA, 's1', 2000)
  viewers.registrarEntrada({ ...ANA, nome: 'AnaNova', sub: true }, 's2', 3000)
  expect(viewers.listar()).toEqual([
    {
      id: 'ana',
      nome: 'AnaNova',
      sub: true,
      dias: 0,
      primeiraVezEm: 1000,
      ultimaVezEm: 3000,
      sorteios: 2,
      sorteiosVencidos: 0,
      disputasVencidas: 0,
      fugas: 0,
      tokens: 0
    },
    expect.objectContaining({ nome: 'Beto', sub: true, sorteios: 1, ultimaVezEm: 1500 })
  ])
})

it('conta um dia por live, mesmo depois da meia-noite e de reabrir o programa', () => {
  const as = (dia: number, hora: number) => new Date(2026, 11, dia, hora).getTime()
  expect(viewers.registrarPresenca(ANA, as(28, 21))).toBe(true)
  expect(viewers.registrarPresenca(ANA, as(28, 23)), 'o dia já foi contado').toBe(false)
  viewers.registrarPresenca(ANA, as(29, 2))
  viewers = new RegistroDeViewers(banco)
  viewers.registrarPresenca(ANA, as(29, 3))
  viewers.registrarPresenca(BETO, as(29, 3))
  expect(viewers.listar(), 'quem só escreveu no chat também aparece').toMatchObject([
    { nome: 'Ana', dias: 1, sorteios: 0, primeiraVezEm: as(28, 21) },
    { nome: 'Beto', dias: 1, sorteios: 0, primeiraVezEm: as(29, 3) }
  ])
  viewers.registrarPresenca(ANA, as(29, 21))
  viewers.registrarEntrada(ANA, 's1', as(29, 22))
  expect(viewers.listar()[0]).toMatchObject({
    nome: 'Ana',
    dias: 2,
    primeiraVezEm: as(28, 21),
    ultimaVezEm: as(29, 22)
  })
})

it('mostra quem ganhou tokens sem nunca ter aparecido e limita o total', () => {
  viewers.darTokens(BETO, 3)
  expect(viewers.listar()).toMatchObject([
    { nome: 'Beto', tokens: 3, primeiraVezEm: null, ultimaVezEm: null }
  ])
  expect(viewers.mudarTokens('beto', 9_998)).toBe('Beto')
  viewers.darTokensATodos([ANA], 5, 1000)
  expect(viewers.listar()).toMatchObject([
    { nome: 'Ana', tokens: 5, primeiraVezEm: 1000 },
    { nome: 'Beto', tokens: 9_999 }
  ])
  expect(() => viewers.mudarTokens('beto', -1)).toThrow('de 0 a 9999')
  expect(() => viewers.mudarTokens('ninguem', 1)).toThrow('não existe mais')
})

it('conta as fugas e desfaz a de quem foi aceito depois', () => {
  viewers.registrarEntrada(ANA, 's1', 1000)
  viewers.contarFuga('ana', 1)
  viewers.contarFuga('ana', 1)
  viewers.contarFuga('ana', -1)
  expect(viewers.listar()).toMatchObject([{ fugas: 1 }])
})

it('começa a contagem de quem já tinha vencido pelos dias em que venceu', () => {
  const [segunda, terca] = [new Date(2026, 11, 28, 21).getTime(), new Date(2026, 11, 29, 21).getTime()]
  const premio = { tipo: 'moeda', moeda: 'KK', quantia: 5 } as const
  for (const quando of [segunda, terca]) {
    vitorias.iniciarBloco(quando)
    const { id } = vitorias.lerBlocoAberto()!
    vitorias.registrar(id, { tipo: 'sorteio' }, [{ viewer: ANA, premio }, { viewer: ANA, premio }], quando)
    vitorias.encerrarBloco(quando + 1000)
  }
  // Volta o banco ao formato da versão 1.0.0 e o abre de novo.
  const pasta = mkdtempSync(join(tmpdir(), 'pokeroleta-viewers-'))
  const arquivo = join(pasta, 'teste.db')
  onTestFinished(() => rmSync(pasta, { recursive: true }))
  for (const coluna of ['sub', 'sorteios', 'ultimo_sorteio', 'fugas', 'dias', 'ultimo_dia', 'desde', 'visto_em', 'monstro']) {
    banco.exec(`ALTER TABLE viewers DROP COLUMN ${coluna}`)
  }
  banco.exec(`ALTER TABLE viewers DROP COLUMN tokens;
              ALTER TABLE blocos DROP COLUMN sorteios;
              PRAGMA user_version = 2`)
  banco.prepare('VACUUM INTO ?').run(arquivo)
  banco.close()
  banco = abrirBanco(arquivo)
  viewers = new RegistroDeViewers(banco)
  expect(viewers.listar()).toMatchObject([
    { dias: 2, primeiraVezEm: segunda, ultimaVezEm: terca, sorteios: 0, sorteiosVencidos: 4 }
  ])
  viewers.registrarPresenca(ANA, terca)
  expect(viewers.listar()[0]?.dias, 'o dia da última vitória não conta de novo').toBe(2)
})

it('inclui quem só venceu fora da roleta, e deixa de incluir se a vitória for anulada', () => {
  viewers.registrarEntrada(ANA, 's1', 1000)
  vitorias.iniciarBloco(1000)
  const bloco = vitorias.lerBlocoAberto()!.id
  const premio = { tipo: 'moeda', moeda: 'KK', quantia: 5 } as const
  vitorias.registrar(bloco, { tipo: 'disputa', nome: 'Marbles' }, [{ viewer: BETO, premio }], 2000)
  expect(viewers.listar()).toMatchObject([
    { nome: 'Beto', sorteios: 0, primeiraVezEm: 2000, ultimaVezEm: 2000, disputasVencidas: 1 },
    { nome: 'Ana', sorteios: 1, sorteiosVencidos: 0, disputasVencidas: 0 }
  ])
  vitorias.anular(vitorias.lerVitoriasDoBloco(bloco)[0]!.id)
  expect(viewers.listar().map(({ nome }) => nome)).toEqual(['Ana'])
})

it('guarda o monstro escolhido, que continua depois de novas participações', () => {
  viewers.registrarEntrada(ANA, 's1', 1000)
  expect(viewers.lerTrocas()).toEqual({})
  viewers.trocarMonstro('ana', '25')
  viewers.registrarEntrada(ANA, 's2', 2000)
  expect(viewers.lerTrocas()).toEqual({ ana: '25' })
  viewers.trocarMonstro('ana', null)
  expect(viewers.lerTrocas()).toEqual({})
  expect(() => viewers.trocarMonstro('ninguem', '25')).toThrow('não existe mais')
})
