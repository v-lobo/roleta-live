import { describe, expect, it } from 'vitest'
import type { Participante, Premio, Sorteio } from '../compartilhado/sorteio'
import { abrirSorteio, DURACAO_DO_GIRO_MS, girar, pararRoleta, registrarMensagem } from './sorteio'

const premio: Premio = { tipo: 'moeda', moeda: 'KK', quantia: 5 }
const pessoa = (nome: string): Participante => ({ id: `id-${nome}`, nome, sub: false })
const abrir = (palavraChave = '!pokebola') => abrirSorteio('s1', { palavraChave, premio })
const entrar = (sorteio: Sorteio, ...nomes: string[]) =>
  nomes.reduce((atual, nome) => registrarMensagem(atual, pessoa(nome), '!pokebola'), sorteio)
const nomes = (sorteio: Sorteio) => sorteio.participantes.map((p) => p.nome)
const sempre = (indice: number) => () => indice

describe('entrada', () => {
  it.each([
    '!pokebola',
    '  !POKEBOLA ',
    '!pokebola vem pra mim',
    '!pokebola \u{E0000}',
    '!poke\u200Bbola'
  ])('aceita %j', (texto) => {
    expect(nomes(registrarMensagem(abrir(), pessoa('Ana'), texto))).toEqual(['Ana'])
  })

  it.each(['oi', 'digita !pokebola', '!pokebolas', ''])('ignora %j', (texto) => {
    const sorteio = abrir()
    expect(registrarMensagem(sorteio, pessoa('Ana'), texto)).toBe(sorteio)
  })

  it('aceita cada pessoa uma vez só', () => {
    expect(nomes(entrar(abrir(), 'Ana', 'Beto', 'Ana'))).toEqual(['Ana', 'Beto'])
  })

  it('reconhece a conta mesmo que o nick mude', () => {
    const sorteio = registrarMensagem(
      entrar(abrir(), 'Ana'),
      { id: 'id-Ana', nome: 'AnaNova', sub: false },
      '!pokebola'
    )
    expect(nomes(sorteio)).toEqual(['Ana'])
  })
})

describe('giro', () => {
  it('para no nome do sorteado', () => {
    const girando = girar(entrar(abrir(), 'Ana', 'Beto', 'Caio'), 1_000, sempre(1))
    if (girando.fase.tipo !== 'girando') throw new Error('deveria estar girando')
    expect(girando.fase.sorteado.nome).toBe('Beto')
    expect(girando.fase.faixa[girando.fase.parada]).toBe('Beto')
    expect(girando.fase.chance).toBeCloseTo(1 / 3)
    expect(girando.fase.fim).toBe(1_000 + DURACAO_DO_GIRO_MS)
  })

  it('deixa quem entra durante o giro para o próximo', () => {
    const girando = girar(entrar(abrir(), 'Ana'), 0, sempre(0))
    const parada = pararRoleta(entrar(girando, 'Beto'))
    expect(parada.fase).toMatchObject({ tipo: 'sorteado', sorteado: { nome: 'Ana' }, chance: 1 })
    expect(nomes(parada)).toEqual(['Ana', 'Beto'])
  })

  it('tira o último sorteado antes de girar de novo', () => {
    const primeira = pararRoleta(girar(entrar(abrir(), 'Ana', 'Beto'), 0, sempre(0)))
    const segunda = pararRoleta(girar(primeira, 0, sempre(0)))
    expect(segunda.fase).toMatchObject({ sorteado: { nome: 'Beto' }, chance: 1 })
    expect(() => girar(segunda, 0, sempre(0))).toThrow('Ainda não há participantes')
  })

  it('não gira vazio nem duas vezes ao mesmo tempo', () => {
    expect(() => girar(abrir(), 0, sempre(0))).toThrow('Ainda não há participantes')
    const girando = girar(entrar(abrir(), 'Ana'), 0, sempre(0))
    expect(() => girar(girando, 0, sempre(0))).toThrow('já está girando')
  })
})

describe('configuração', () => {
  it.each([
    ['', 'Escolha a palavra-chave'],
    ['\u200B', 'Escolha a palavra-chave'],
    ['eu quero', 'não pode ter espaços']
  ])('recusa a palavra-chave %j', (palavraChave, motivo) => {
    expect(() => abrir(palavraChave)).toThrow(motivo)
  })

  it.each<[Premio, string]>([
    [{ tipo: 'moeda', moeda: 'KK', quantia: 0 }, 'maior que zero'],
    [{ tipo: 'moeda', moeda: 'KK', quantia: Number.NaN }, 'maior que zero'],
    [{ tipo: 'moeda', moeda: 'KK', quantia: 1.2345 }, '3 casas decimais'],
    [{ tipo: 'moeda', moeda: 'DD', quantia: 1.5 }, 'números inteiros'],
    [{ tipo: 'especial', descricao: '  ' }, 'Descreva o prêmio']
  ])('recusa o prêmio %j', (recusado, motivo) => {
    expect(() => abrirSorteio('s1', { palavraChave: '!a', premio: recusado })).toThrow(motivo)
  })

  it('aceita KK com decimais', () => {
    const quebrado: Premio = { tipo: 'moeda', moeda: 'KK', quantia: 1.005 }
    expect(abrirSorteio('s1', { palavraChave: '!a', premio: quebrado }).premio).toEqual(quebrado)
  })
})
