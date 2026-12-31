import { expect, it } from 'vitest'
import ciclos from '../public/monstros/ciclos.json'
import { acharQuadro } from './colecao'

it('usa toda a grade de cada sprite e repete o quadro pelo relógio', () => {
  expect(ciclos.length).toBeGreaterThan(0)
  for (const ciclo of ciclos) {
    const { duracao, grade } = ciclo
    expect(acharQuadro(ciclo, 0)).toBe(0)
    if (duracao === 0) {
      expect(acharQuadro(ciclo, 12345)).toBe(0)
      continue
    }
    expect(acharQuadro(ciclo, duracao - 1)).toBe(grade ** 2 - 1)
    expect(acharQuadro(ciclo, duracao)).toBe(0)
    const agora = 1_789_123_456_789
    expect(acharQuadro(ciclo, agora)).toBe(acharQuadro(ciclo, agora + duracao))
  }
})
