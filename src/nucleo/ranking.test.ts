import { expect, it } from 'vitest'
import { classificar } from './ranking'

const criar = (...totais: number[]) =>
  totais.map((total, i) => ({ viewer: { id: `${i}`, nome: `${i}` }, total }))
const posicoes = (...totais: number[]) =>
  classificar(criar(...totais)).colocados.map(({ posicao }) => posicao)

it('quem empata divide a posição, e a seguinte é pulada', () => {
  expect(posicoes(9, 9, 5, 4, 4, 4, 1)).toEqual([1, 1, 3, 4, 4, 4, 7])
  expect(posicoes()).toEqual([])
})

it('mostra dez pessoas e conta só quem empatou com a última e ficou de fora', () => {
  const { colocados, empatadosDeFora } = classificar(criar(9, 8, 7, 6, 5, 4, 3, 2, 1, 1, 1, 1, 0.5))
  expect(colocados).toHaveLength(10)
  expect(colocados.at(-1)?.posicao).toBe(9)
  expect(empatadosDeFora).toBe(2)
  expect(classificar(criar(3, 2, 1)).empatadosDeFora).toBe(0)
})
