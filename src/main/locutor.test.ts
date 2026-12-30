import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Locutor } from './locutor'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('fala na ordem dos pedidos, mesmo que a primeira demore ou falhe', async () => {
  const ditas: string[] = []
  const locutor = new Locutor(async (texto) => {
    await new Promise((resolve) => setTimeout(resolve, texto === 'lenta' ? 5_000 : 0))
    if (texto === 'recusada') throw new Error('não')
    ditas.push(texto)
  })
  const falha = expect(locutor.dizer('1', 'recusada')).rejects.toThrow('não')
  void locutor.dizer('1', 'lenta')
  void locutor.dizer('1', 'rápida')
  await vi.advanceTimersByTimeAsync(6_000)
  await falha
  expect(ditas).toEqual(['lenta', 'rápida'])
})

it('desiste do que ficou velho na fila', async () => {
  const enviar = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 30_000)))
  const locutor = new Locutor(enviar)
  void locutor.dizer('1', 'primeira')
  const velha = expect(locutor.dizer('1', 'segunda')).rejects.toThrow('já não fazia sentido')
  await vi.advanceTimersByTimeAsync(31_000)
  await velha
  expect(enviar).toHaveBeenCalledTimes(1)
})

it('reconhece a própria mensagem antes mesmo de a Twitch confirmar o envio', async () => {
  const locutor = new Locutor(() => new Promise(() => undefined))
  void locutor.dizer('1', '!pokebola  vale 5 KK')
  await vi.advanceTimersByTimeAsync(0)
  expect(locutor.foiDaqui('1', '!pokebola vale 5 KK')).toBe(true)
  expect(locutor.foiDaqui('2', '!pokebola vale 5 KK')).toBe(false)
  expect(locutor.foiDaqui('1', '!pokebola')).toBe(false)
})
