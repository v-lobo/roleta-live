import { expect, it } from 'vitest'
import { escolherPokemon, TOTAL_DE_POKEMON } from './pokemon'

const deCem = (sorteio: string) =>
  Array.from({ length: 100 }, (_, i) => escolherPokemon(sorteio, String(1000 + i)))

it('repete o mesmo Pokémon para a mesma pessoa no mesmo sorteio', () => {
  expect(deCem('a')).toEqual(deCem('a'))
  expect(deCem('a')).not.toEqual(deCem('b'))
})

it('espalha IDs seguidos por todos os Pokémon', () => {
  const muitos = Array.from({ length: 20_000 }, (_, i) => escolherPokemon('a', String(i)))
  expect(new Set(muitos).size).toBe(TOTAL_DE_POKEMON)
  expect(Math.min(...muitos)).toBe(1)
  expect(Math.max(...muitos)).toBe(TOTAL_DE_POKEMON)
  expect(new Set(deCem('a')).size).toBeGreaterThan(80)
})

it('aceita uma coleção própria da roleta e mantém a escolha padrão dos rankings', () => {
  const antes = deCem('a')
  const numeros = antes.map((_, i) => escolherPokemon('a', String(1000 + i), 3))
  expect(new Set(numeros)).toEqual(new Set([1, 2, 3]))
  expect(escolherPokemon('a', '1000', 3)).toBe(numeros[0])
  expect(deCem('a')).toEqual(antes)
})
