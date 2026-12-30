import { describe, expect, it } from 'vitest'
import type { Casa } from '../../compartilhado/sorteio'
import { projetar } from './trilho'
import { acharAngulo, acharCasa, acharPosicao, calcularAvanco, type FaseDeGiro } from './movimento'

const criarCasas = (...pesos: number[]): Casa[] =>
  pesos.map((peso, i) => ({ id: `${i}`, nome: `${i}`, peso }))
const casas = criarCasas(1, 3, 2, 1)
const criarGiro = (mudancas: Partial<FaseDeGiro> = {}): FaseDeGiro => ({
  tipo: 'girando',
  sorteado: { id: '1', nome: '1', sub: false },
  chance: 3 / 7,
  inicio: 1_000,
  fim: 9_000,
  roleta: 'roda',
  casas,
  parada: 1,
  encaixe: 0.5,
  ...mudancas
})

it('sai do zero, desacelera e para antes do fim da fase', () => {
  const giro = criarGiro()
  expect(calcularAvanco(giro, 0)).toBe(0)
  expect(calcularAvanco(giro, 1_000)).toBe(0)
  expect(calcularAvanco(giro, 4_000)).toBeGreaterThan(0.8)
  expect(calcularAvanco(giro, 8_000)).toBeLessThan(1)
  expect(calcularAvanco(giro, 8_100)).toBe(1)
})

describe('roda', () => {
  it('para com o ponto sorteado no ponteiro', () => {
    // A casa 1 vai de 1/7 a 4/7 da roda. O meio dela é 2,5/7.
    expect(acharAngulo(criarGiro(), 1)).toBeCloseTo(8 - 2.5 / 7)
  })

  it.each([0, 1, 2, 3])('mostra a casa %i no ponteiro quando ela é a sorteada', (parada) => {
    for (const encaixe of [0.1, 0.5, 0.9]) {
      const giro = criarGiro({ parada, encaixe })
      expect(acharCasa(giro, 1)).toBe(parada)
      expect(acharCasa(giro, 0.999999)).toBe(parada)
    }
  })

  it('passa por todas as casas em cada volta, da última para a primeira', () => {
    const giro = criarGiro()
    const vistas = Array.from({ length: 200 }, (_, i) => acharCasa(giro, (i + 1) / 1_000))
    const semRepetir = vistas.filter((casa, i) => casa !== vistas[i - 1])
    expect(semRepetir.slice(0, 5)).toEqual([3, 2, 1, 0, 3])
  })

  it('aceita uma pessoa só', () => {
    const giro = criarGiro({ casas: criarCasas(1), parada: 0 })
    for (const avanco of [0, 0.3, 0.7, 1]) expect(acharCasa(giro, avanco)).toBe(0)
  })
})

it('corre a faixa do começo até o ponto sorteado', () => {
  const muitas = criarCasas(...Array.from({ length: 60 }, () => 1))
  const giro = criarGiro({ roleta: 'faixa', casas: muitas, parada: 52, encaixe: 0.2 })
  expect(acharPosicao(giro, 0)).toBe(3.5)
  expect(acharPosicao(giro, 1)).toBeCloseTo(52.2)
  expect(acharCasa(giro, 0)).toBe(3)
  expect(acharCasa(giro, 0.999999)).toBe(52)
  expect(acharCasa(giro, 1)).toBe(52)
})

it('mantém o marcador dentro do cartão mesmo com a inclinação e o encaixe extremos', () => {
  for (const encaixe of [0.1, 0.5, 0.9]) {
    for (const vizinho of [-1, 0, 1]) {
      const { x, escala, angulo } = projetar(vizinho + 0.5 - encaixe)
      const meiaLargura = 143 * escala * Math.cos(angulo)
      expect(Math.abs(x) < meiaLargura).toBe(vizinho === 0)
    }
  }
})

it('retoma a roda com pesos extremos e mais de quatrocentas casas', () => {
  const casas = criarCasas(...Array.from({ length: 501 }, (_, i) => (i % 3 ? 1 : 10)))
  for (const parada of [0, 1, 250, 500]) {
    for (const encaixe of [0.1, 0.9]) {
      const giro = criarGiro({ casas, parada, encaixe })
      expect(acharCasa(giro, calcularAvanco(giro, 8099))).toBe(parada)
    }
  }
})
