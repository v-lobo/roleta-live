import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Conta } from '../../compartilhado/painel'
import type { Ranking } from '../../compartilhado/ranking'
import type { Premio } from '../../compartilhado/sorteio'
import { descreverPagamentos, descreverTotal, type Origem } from '../../compartilhado/vitorias'
import { abrirBanco } from './banco'
import { RegistroDeVitorias } from './vitorias'

const ANA: Conta = { id: 'ana', nome: 'Ana' }
const BETO: Conta = { id: 'beto', nome: 'Beto' }
const SORTEIO: Origem = { tipo: 'sorteio' }
const MARBLES: Origem = { tipo: 'disputa', nome: 'Marbles' }
const kk = (quantia: number): Premio => ({ tipo: 'moeda', moeda: 'KK', quantia })
const dd = (quantia: number): Premio => ({ tipo: 'moeda', moeda: 'DD', quantia })
const especial = (descricao: string): Premio => ({ tipo: 'especial', descricao })

const SEGUNDA = new Date(2026, 11, 28, 21).getTime()
const TERCA = new Date(2026, 11, 29, 21).getTime()
const HORA = 60 * 60_000

let banco: DatabaseSync
let registro: RegistroDeVitorias

const blocoAtual = () => registro.lerBlocoAberto()!
const vencer = (viewer: Conta, premio: Premio, em: number, origem: Origem = SORTEIO) =>
  registro.registrar(blocoAtual().id, origem, [{ viewer, premio }], em)
const linhas = (idDoBloco = registro.listarBlocos()[0]!.id) =>
  registro.lerLista(idDoBloco).linhas.map((l) => ({
    nome: l.viewer.nome,
    vitorias: l.vitoriasNoBloco,
    noBloco: descreverTotal(l.ganhoNoBloco),
    pendente: descreverTotal(l.pendente)
  }))
const vitoriaDe = (viewer: Conta, idDoBloco = blocoAtual().id) =>
  registro.lerLista(idDoBloco).linhas.find((l) => l.viewer.id === viewer.id)!.vitorias[0]!

beforeEach(() => {
  banco = abrirBanco(':memory:')
  registro = new RegistroDeVitorias(banco)
  registro.iniciarBloco(SEGUNDA)
})

afterEach(() => banco.close())

describe('bloco', () => {
  it('vale a data em que começou, mesmo depois da meia-noite', () => {
    vencer(ANA, kk(5), SEGUNDA + 4 * HORA)
    registro.encerrarBloco(SEGUNDA + 5 * HORA)
    expect(registro.listarBlocos()).toMatchObject([{ data: '2026-12-28', vitorias: 1 }])
  })

  it('conta os sorteios do bloco aberto', () => {
    registro.contarSorteio()
    registro.contarSorteio()
    vencer(ANA, kk(5), SEGUNDA)
    expect(blocoAtual()).toMatchObject({ sorteios: 2, vitorias: 1 })
    registro.encerrarBloco(SEGUNDA + HORA)
    registro.iniciarBloco(TERCA)
    registro.contarSorteio()
    expect(registro.listarBlocos().map(({ sorteios }) => sorteios)).toEqual([1, 2])
  })

  it('só existe um aberto por vez', () => {
    expect(() => registro.iniciarBloco(TERCA)).toThrow('Já existe um bloco aberto')
    registro.encerrarBloco(TERCA)
    expect(() => registro.encerrarBloco(TERCA)).toThrow('Não há bloco aberto')
  })

  it('some se terminar sem vitórias', () => {
    registro.encerrarBloco(SEGUNDA + HORA)
    expect(registro.listarBlocos()).toEqual([])
  })

  it('aceita uma vitória esquecida depois de encerrado', () => {
    vencer(ANA, kk(5), SEGUNDA + HORA)
    const { id } = blocoAtual()
    registro.encerrarBloco(SEGUNDA + 2 * HORA)
    registro.registrar(id, MARBLES, [{ viewer: BETO, premio: kk(1) }], TERCA)
    expect(linhas(id).map((l) => l.nome)).toEqual(['Ana', 'Beto'])
    expect(vitoriaDe(BETO, id).em).toBe(SEGUNDA + 2 * HORA)
  })
})

describe('lista', () => {
  it('soma por moeda, sem misturar nem perder decimais', () => {
    vencer(ANA, kk(0.1), SEGUNDA)
    vencer(ANA, kk(0.2), SEGUNDA)
    vencer(ANA, dd(30), SEGUNDA)
    vencer(ANA, especial('Charizard Shiny'), SEGUNDA)
    expect(linhas()).toEqual([
      {
        nome: 'Ana',
        vitorias: 4,
        noBloco: '0,3 KK + 30 DD + Charizard Shiny',
        pendente: '0,3 KK + 30 DD + Charizard Shiny'
      }
    ])
  })

  it('traz as pendências antigas para o bloco novo, depois de quem venceu nele', () => {
    vencer(ANA, kk(5), SEGUNDA)
    vencer(BETO, kk(1), SEGUNDA)
    registro.encerrarBloco(SEGUNDA + HORA)
    registro.iniciarBloco(TERCA)
    vencer(BETO, kk(10), TERCA)
    expect(linhas()).toEqual([
      { nome: 'Beto', vitorias: 1, noBloco: '10 KK', pendente: '11 KK' },
      { nome: 'Ana', vitorias: 0, noBloco: '', pendente: '5 KK' }
    ])
  })

  it('em um bloco antigo mostra só os vencedores dele', () => {
    vencer(ANA, kk(5), SEGUNDA)
    const antigo = blocoAtual().id
    registro.encerrarBloco(SEGUNDA + HORA)
    registro.iniciarBloco(TERCA)
    vencer(ANA, kk(10), TERCA)
    vencer(BETO, kk(1), TERCA)
    expect(linhas(antigo)).toEqual([
      { nome: 'Ana', vitorias: 1, noBloco: '5 KK', pendente: '15 KK' }
    ])
  })

  it('segue a conta quando o nick muda', () => {
    vencer(ANA, kk(5), SEGUNDA)
    vencer({ id: 'ana', nome: 'AnaNova' }, kk(5), SEGUNDA)
    expect(linhas()).toMatchObject([{ nome: 'AnaNova', vitorias: 2, pendente: '10 KK' }])
  })
})

describe('ranking e histórico', () => {
  const HOJE = { de: '2026-12-29', ate: '2026-12-29' }
  const placar = (ranking: Ranking) =>
    ranking.colocados.map(({ posicao, viewer, total }) => `${posicao}º ${viewer.nome} ${total}`)

  /** Segunda: Ana 1,1 KK e um especial, Beto 30 DD. Terça: Beto 1,1 KK. */
  const encherDoisBlocos = () => {
    vencer(ANA, kk(0.1), SEGUNDA)
    vencer(ANA, kk(1), SEGUNDA + HORA)
    vencer(BETO, dd(30), SEGUNDA + HORA)
    vencer(ANA, especial('Eevee Shiny'), SEGUNDA + 2 * HORA, MARBLES)
    registro.encerrarBloco(SEGUNDA + 5 * HORA)
    registro.iniciarBloco(TERCA)
    vencer(BETO, kk(1.1), TERCA)
  }
  beforeEach(encherDoisBlocos)

  it('classifica por moeda ou por vitórias, com os empates na ordem de chegada', () => {
    expect(placar(registro.lerRanking('KK', null))).toEqual(['1º Ana 1.1', '1º Beto 1.1'])
    expect(placar(registro.lerRanking('DD', null))).toEqual(['1º Beto 30'])
    expect(placar(registro.lerRanking('vitorias', null))).toEqual(['1º Ana 3', '2º Beto 2'])
  })

  it('segue a data do bloco e aponta os dias vizinhos com vitórias', () => {
    expect(registro.lerRanking('KK', HOJE)).toMatchObject({
      colocados: [{ viewer: BETO }],
      anterior: '2026-12-28',
      seguinte: null
    })
    expect(registro.lerRanking('DD', { de: '2026-12-01', ate: '2026-12-27' })).toMatchObject({
      colocados: [],
      anterior: null,
      seguinte: '2026-12-28'
    })
  })

  it('não muda com a entrega dos prêmios', () => {
    registro.entregar(ANA.id, TERCA)
    expect(placar(registro.lerRanking('KK', null))).toEqual(['1º Ana 1.1', '1º Beto 1.1'])
  })

  it('deixa de fora o que veio antes de os rankings serem zerados', () => {
    const zeradoEm = SEGUNDA + 3 * HORA
    expect(placar(registro.lerRanking('KK', null, zeradoEm))).toEqual(['1º Beto 1.1'])
    expect(registro.lerRanking('KK', HOJE, zeradoEm).anterior).toBeNull()
    expect(registro.lerRanking('vitorias', null, TERCA + HORA).colocados).toEqual([])
    expect(registro.lerMural(zeradoEm)).toEqual([])
    expect(registro.lerPerfil(ANA.id)?.vitorias).toHaveLength(3)
    expect(linhas().find(({ nome }) => nome === 'Ana')?.pendente).toContain('1,1 KK')
  })

  it('reúne os prêmios especiais no mural, do mais novo para o mais antigo', () => {
    vencer(BETO, especial('Mew'), TERCA + HORA)
    expect(registro.lerMural()).toMatchObject([
      { viewer: BETO, premio: especial('Mew'), origem: SORTEIO },
      { viewer: ANA, premio: especial('Eevee Shiny'), origem: MARBLES }
    ])
  })

  it('mostra tudo o que uma pessoa já ganhou, recebido ou não', () => {
    registro.entregar(BETO.id, TERCA + HORA)
    vencer(BETO, dd(5), TERCA + 2 * HORA)
    const perfil = registro.lerPerfil(BETO.id)!
    expect(descreverTotal(perfil.ganho)).toBe('1,1 KK + 35 DD')
    expect(descreverTotal(perfil.pendente)).toBe('5 DD')
    expect(perfil.vitorias.map((v) => v.premio)).toEqual([dd(5), kk(1.1), dd(30)])
    expect(registro.lerPerfil('ninguem')).toBeNull()
  })

  it('lista as vitórias de um bloco na ordem em que aconteceram', () => {
    const antigo = registro.listarBlocos()[1]!.id
    expect(registro.lerVitoriasDoBloco(antigo).map((v) => v.viewer.nome)).toEqual([
      'Ana',
      'Ana',
      'Beto',
      'Ana'
    ])
  })
})

describe('entrega', () => {
  beforeEach(() => {
    vencer(ANA, kk(5), SEGUNDA)
    vencer(BETO, kk(1), SEGUNDA)
    registro.encerrarBloco(SEGUNDA + HORA)
    registro.iniciarBloco(TERCA)
    vencer(ANA, dd(10), TERCA)
  })

  it('envia de uma vez tudo o que a pessoa tinha pendente', () => {
    registro.entregar('ana', TERCA + HORA)
    expect(linhas()).toEqual([
      { nome: 'Ana', vitorias: 1, noBloco: '10 DD', pendente: '' },
      { nome: 'Beto', vitorias: 0, noBloco: '', pendente: '1 KK' }
    ])
    expect(() => registro.entregar('ana', TERCA + HORA)).toThrow('Não há nada pendente')
  })

  it('descreve só o que falta pagar, com as pendências de outros blocos', () => {
    vencer(BETO, especial('Mew'), TERCA)
    const descrever = () => descreverPagamentos(registro.lerLista(blocoAtual().id).linhas)
    expect(descrever().split('\n').sort()).toEqual(['Ana: 5 KK + 10 DD', 'Beto: 1 KK + Mew'])
    registro.entregar('ana', TERCA + HORA)
    expect(descrever()).toBe('Beto: 1 KK + Mew')
  })

  it('mantém na lista quem recebeu uma pendência antiga, para poder desfazer', () => {
    registro.entregar('beto', TERCA + HORA)
    const beto = registro.lerLista(blocoAtual().id).linhas.find((l) => l.viewer.id === 'beto')!
    expect(descreverTotal(beto.pendente)).toBe('')
    registro.desfazerEntrega(beto.ultimaEntrega!.id)
    expect(linhas()[1]).toMatchObject({ nome: 'Beto', pendente: '1 KK' })
  })

  it('não marca como enviado o que a pessoa ganhar depois', () => {
    registro.entregar('ana', TERCA + HORA)
    vencer(ANA, kk(2), TERCA + 2 * HORA)
    expect(linhas()[0]).toMatchObject({ nome: 'Ana', vitorias: 2, pendente: '2 KK' })
  })

  it('desfaz a entrega inteira, de todos os blocos', () => {
    registro.entregar('ana', TERCA + HORA)
    registro.desfazerEntrega(vitoriaDe(ANA).entrega!.id)
    expect(linhas()[0]).toMatchObject({ nome: 'Ana', pendente: '5 KK + 10 DD' })
  })
})

describe('correção', () => {
  beforeEach(() => vencer(ANA, kk(5), SEGUNDA))

  it('troca o prêmio e a pessoa', () => {
    registro.corrigir(vitoriaDe(ANA).id, BETO, especial('Master Ball'))
    expect(linhas()).toEqual([
      { nome: 'Beto', vitorias: 1, noBloco: 'Master Ball', pendente: 'Master Ball' }
    ])
  })

  it('anula sem deixar rastro', () => {
    registro.anular(vitoriaDe(ANA).id)
    expect(linhas()).toEqual([])
    expect(registro.venceuNoBloco('ana', blocoAtual().id)).toBe(false)
  })

  it('exige desfazer a entrega antes de mexer', () => {
    const { id } = vitoriaDe(ANA)
    registro.entregar('ana', SEGUNDA)
    expect(() => registro.corrigir(id, ANA, kk(10))).toThrow('Desfaça o envio')
    expect(() => registro.anular(id)).toThrow('Desfaça o envio')
    registro.desfazerEntrega(vitoriaDe(ANA).entrega!.id)
    registro.corrigir(id, ANA, kk(10))
    expect(linhas()).toMatchObject([{ pendente: '10 KK' }])
  })
})

describe('disputa externa', () => {
  it('registra vários vencedores com prêmios diferentes', () => {
    registro.registrar(
      blocoAtual().id,
      { tipo: 'disputa', nome: ' Marbles ' },
      [
        { viewer: ANA, premio: kk(3) },
        { viewer: BETO, premio: dd(5) }
      ],
      SEGUNDA
    )
    expect(linhas()).toMatchObject([{ pendente: '3 KK' }, { pendente: '5 DD' }])
    expect(vitoriaDe(ANA).origem).toEqual(MARBLES)
    expect(registro.listarDisputas()).toEqual(['Marbles'])
    expect(registro.venceuNoBloco('beto', blocoAtual().id)).toBe(true)
  })

  it('não registra ninguém se um dos prêmios for inválido', () => {
    const vencedores = [
      { viewer: ANA, premio: kk(3) },
      { viewer: BETO, premio: dd(1.5) }
    ]
    expect(() => registro.registrar(blocoAtual().id, MARBLES, vencedores, SEGUNDA)).toThrow(
      'números inteiros'
    )
    expect(linhas()).toEqual([])
    expect(registro.listarVencedores()).toEqual([])
  })
})
