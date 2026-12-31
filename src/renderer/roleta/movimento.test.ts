import { describe, expect, it } from 'vitest'
import type { Casa } from '../../compartilhado/sorteio'
import { ESCALAS } from '../../compartilhado/roleta'
import { acharOpacidade, projetar } from './trilho'
import {
  acharAngulo,
  acharCasa,
  acharPosicao,
  calcularAvanco,
  listarPassos,
  PAUSA_ENTRE_NOMES_MS,
  type FaseDeGiro
} from './movimento'

const criarCasas = (...pesos: number[]): Casa[] =>
  pesos.map((peso, i) => ({ id: `${i}`, nome: `${i}`, sub: false, peso }))
const casas = criarCasas(1, 3, 2, 1)
const criarGiro = (mudancas: Partial<FaseDeGiro> = {}): FaseDeGiro => ({
  tipo: 'girando',
  sorteado: { id: '1', nome: '1', sub: false },
  chance: 3 / 7,
  inicio: 1_000,
  freiaEm: 2_000,
  paraEm: 8_000,
  fim: 10_000,
  roleta: 'roda',
  casas,
  parada: 1,
  encaixe: 0.5,
  ...mudancas
})

describe('avanço', () => {
  const medirVelocidade = (giro: FaseDeGiro, agora: number) =>
    calcularAvanco(giro, agora + 1) - calcularAvanco(giro, agora)

  it('sai do zero e chega ao fim na hora de parar', () => {
    const giro = criarGiro()
    expect(calcularAvanco(giro, 0)).toBe(0)
    expect(calcularAvanco(giro, 1_000)).toBe(0)
    expect(calcularAvanco(giro, 7_900)).toBeLessThan(1)
    expect(calcularAvanco(giro, 8_000)).toBe(1)
    expect(calcularAvanco(giro, 9_000)).toBe(1)
  })

  it('mantém a velocidade até começar a frear, sem tranco', () => {
    const giro = criarGiro({ freiaEm: 11_000, paraEm: 21_000 })
    const cheia = medirVelocidade(giro, 1_000)
    expect(medirVelocidade(giro, 10_000)).toBeCloseTo(cheia, 8)
    expect(medirVelocidade(giro, 11_000) / cheia).toBeCloseTo(1, 2)
    expect(medirVelocidade(giro, 16_000) / cheia).toBeLessThan(0.2)
  })

  it.each(['roda', 'faixa'] as const)('anda mais quanto mais tempo gira na %s', (roleta) => {
    const andar = (freiaEm: number) => {
      const giro = criarGiro({ roleta, freiaEm, paraEm: freiaEm + 6_000 })
      const onde = roleta === 'roda' ? acharAngulo : acharPosicao
      return onde(giro, 1) - onde(giro, 0)
    }
    // A roda arredonda para voltas inteiras.
    const vezes = andar(31_000) / andar(2_000)
    expect(Math.abs(vezes - 31.5 / 2.5)).toBeLessThan(1)
  })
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
  expect(acharPosicao(giro, 0)).toBeCloseTo(2.2)
  expect(acharPosicao(giro, 1)).toBeCloseTo(52.2)
  expect(acharCasa(giro, 0)).toBe(2)
  expect(acharCasa(giro, 0.999999)).toBe(52)
  expect(acharCasa(giro, 1)).toBe(52)
})

it('dá a volta na faixa quando o giro é longo', () => {
  const casas = criarCasas(...Array.from({ length: 60 }, () => 1))
  const giro = criarGiro({ roleta: 'faixa', casas, parada: 52, freiaEm: 61_000, paraEm: 91_000 })
  const vistas = Array.from({ length: 500 }, (_, i) => acharCasa(giro, i / 500))
  expect(acharPosicao(giro, 0)).toBeLessThan(-1_000)
  expect(vistas.every((casa) => casa >= 0 && casa < 60)).toBe(true)
  expect(acharCasa(giro, 1)).toBe(52)
})

it.each(['roda', 'faixa'] as const)('marca os passos da %s cada vez mais espaçados', (roleta) => {
  const giro = criarGiro({ roleta, casas: criarCasas(1, 1, 1, 1, 1, 1) })
  const passos = listarPassos(giro)
  const pausas = passos.slice(1).map((passo, i) => passo - passos[i]!)
  expect(passos.length).toBeGreaterThan(20)
  expect(passos[0]).toBeGreaterThanOrEqual(giro.inicio)
  expect(passos.at(-1)).toBeLessThan(giro.paraEm)
  expect(Math.min(...pausas)).toBeGreaterThanOrEqual(PAUSA_ENTRE_NOMES_MS)
  expect(pausas.at(-1)).toBeGreaterThan(pausas[0]!)
})

it('não marca passos quando só uma pessoa participa', () => {
  expect(listarPassos(criarGiro({ casas: criarCasas(1), parada: 0 }))).toEqual([])
})

it('esmaece os cartões da faixa antes da borda, em qualquer tamanho', () => {
  for (const { faixa } of Object.values(ESCALAS)) {
    expect(acharOpacidade(0, faixa)).toBe(1)
    for (let distancia = 0; distancia < 5; distancia += 0.01) {
      const { x, escala, angulo } = projetar(distancia)
      const ate = (x + 143 * escala * Math.cos(angulo)) * faixa
      if (ate > 800) expect(acharOpacidade(distancia, faixa)).toBe(0)
    }
  }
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
      expect(acharCasa(giro, calcularAvanco(giro, 7_999))).toBe(parada)
    }
  }
})
