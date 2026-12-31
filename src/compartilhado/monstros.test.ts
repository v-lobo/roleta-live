import { expect, it } from 'vitest'
import { acharIniciais, acharMonstro } from './monstros'

const NOMES = Array.from({ length: 151 }, (_, i) => String(i + 1))
const sortear = (quantos: number) =>
  Array.from({ length: quantos }, (_, i) => acharMonstro(String(1000 + i), NOMES, {}))

it('dá sempre o mesmo monstro para a mesma pessoa', () => {
  expect(sortear(100)).toEqual(sortear(100))
})

it('divide as pessoas por igual entre os monstros 1, 4 e 7', () => {
  const sorteados = sortear(30_000)
  expect(new Set(sorteados)).toEqual(new Set([1, 4, 7]))
  for (const monstro of [1, 4, 7]) {
    const quantos = sorteados.filter((sorteado) => sorteado === monstro).length
    expect(quantos).toBeGreaterThan(9_500)
    expect(quantos).toBeLessThan(10_500)
  }
})

it('usa o monstro que o streamer escolheu, enquanto ele existir', () => {
  expect(acharMonstro('ana', NOMES, { ana: '150' })).toBe(150)
  expect(acharMonstro('ana', ['1', '3-mega', '25'], { ana: '25' })).toBe(3)
  expect(acharMonstro('ana', NOMES, { ana: '999' })).toBe(acharMonstro('ana', NOMES, {}))
  expect(acharMonstro('beto', NOMES, { ana: '150' })).toBe(acharMonstro('beto', NOMES, {}))
})

it('acha os iniciais pelo nome do arquivo, e não pela posição', () => {
  expect(acharIniciais(NOMES)).toEqual([1, 4, 7])
  expect(acharIniciais(['001', '3', '3-mega', '004', '4-mega', '007'])).toEqual([1, 4, 6])
  expect(acharIniciais(['2', '4', '9'])).toEqual([2])
})

it('usa os três primeiros quando a coleção não tem nenhum inicial', () => {
  expect(acharIniciais(['25', '26', '27', '28'])).toEqual([1, 2, 3])
  expect(acharIniciais(['25'])).toEqual([1])
})
