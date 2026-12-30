import { expect, it } from 'vitest'
import ciclos from './ciclos.json'
import { escolherRetrato, gradeDoCiclo, quadroDoCiclo } from './colecao'

it('mantém o retrato do participante dentro da coleção da roleta', () => {
  expect(ciclos.length).toBeGreaterThan(0)
  const numero = escolherRetrato('rodada', 'ana')
  expect(numero).toBeGreaterThanOrEqual(1)
  expect(numero).toBeLessThanOrEqual(ciclos.length)
  escolherRetrato('rodada', 'beto')
  expect(escolherRetrato('rodada', 'ana')).toBe(numero)
})

it('usa toda a grade de cada sprite e repete o quadro pelo relógio', () => {
  ciclos.forEach(({ duracao, grade }, i) => {
    const numero = i + 1
    expect(gradeDoCiclo(numero)).toBe(grade)
    expect(quadroDoCiclo(numero, 0)).toBe(0)
    if (duracao === 0) {
      expect(quadroDoCiclo(numero, 12345)).toBe(0)
      return
    }
    expect(quadroDoCiclo(numero, duracao - 1)).toBe(grade ** 2 - 1)
    expect(quadroDoCiclo(numero, duracao)).toBe(0)
    const agora = 1_789_123_456_789
    expect(quadroDoCiclo(numero, agora)).toBe(quadroDoCiclo(numero, agora + duracao))
  })
})
