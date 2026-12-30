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
