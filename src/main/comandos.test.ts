import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Autor } from '../compartilhado/sorteio'
import { RegraViolada } from '../nucleo/regra-violada'
import { ComandosDoChat } from './comandos'
import { abrirBanco } from './dados/banco'
import { RegistroDeViewers } from './dados/viewers'

const ANA: Autor = { id: 'ana', nome: 'Ana', sub: false }
const BETO: Autor = { id: 'beto', nome: 'Beto', sub: false }
const DONO: Autor = { id: 'dono', nome: 'Dono', sub: false, dono: true }
const MOD: Autor = { id: 'mod', nome: 'Mod', sub: false, moderador: true }

let banco: DatabaseSync
let viewers: RegistroDeViewers
let comandos: ComandosDoChat
let respostas: string[]
const listarChat = vi.fn()

const falar = (autor: Autor, texto: string) => {
  viewers.registrarPresenca(autor, Date.now())
  return comandos.atender(autor, texto)
}

beforeEach(() => {
  vi.useFakeTimers()
  banco = abrirBanco(':memory:')
  viewers = new RegistroDeViewers(banco)
  respostas = []
  listarChat.mockReset().mockResolvedValue([])
  comandos = new ComandosDoChat({
    viewers,
    listarSprites: () => ['1', '4', '7', '025'],
    acharConta: async (nick) => {
      const conta = [ANA, BETO].find(({ id }) => id === nick.replace('@', ''))
      if (!conta) throw new RegraViolada(`Não existe uma conta "${nick}" na Twitch.`)
      return conta
    },
    listarChat,
    responder: (texto) => respostas.push(texto),
    aoMudar: () => undefined
  })
})

afterEach(() => {
  banco.close()
  vi.useRealTimers()
})

it('cobra um token por troca e não troca sem token', async () => {
  await falar(ANA, '!sprite 25')
  expect(viewers.lerTrocas()).toEqual({})
  expect(respostas.at(-1)).toBe('@Ana, você não tem tokens para trocar de sprite.')

  await falar(DONO, '!token @ana 2')
  expect(respostas.at(-1)).toContain('@Ana ganhou 2 tokens e agora tem 2!')
  await falar(ANA, '!sprite 25')
  expect(viewers.lerTrocas()).toEqual({ ana: '025' })
  expect(viewers.lerTokens('ana')).toBe(1)
  expect(respostas.at(-1)).toBe('@Ana, agora você está com o sprite 025! Resta 1 token.')
})

it('não cobra por um sprite que não existe ou que a pessoa já usa', async () => {
  viewers.darTokens(ANA, 5)
  viewers.trocarMonstro('ana', '7')
  await falar(ANA, '!sprite 999')
  expect(respostas.at(-1)).toContain('Os números vão de 1 a 25.')
  vi.advanceTimersByTime(31_000)
  await falar(ANA, '!sprite 7')
  expect(respostas.at(-1)).toBe('@Ana, você já está com o sprite 7.')
  vi.advanceTimersByTime(31_000)
  await falar(ANA, '!sprite')
  expect(respostas.at(-1)).toContain('você tem 5 tokens')
  expect(viewers.lerTokens('ana')).toBe(5)
})

it('só o streamer e os moderadores dão tokens', async () => {
  await falar(ANA, '!token ana 10')
  await falar(ANA, '!tokenstodos 10')
  expect(viewers.lerTokens('ana')).toBe(0)
  expect(respostas).toEqual([])
  await falar(MOD, '!token ana 10')
  expect(viewers.lerTokens('ana')).toBe(10)
})

it('dá a todos, inclusive a quem está no chat sem escrever', async () => {
  viewers.registrarPresenca(ANA, 1000)
  listarChat.mockResolvedValue([{ id: 'calado', nome: 'Calado' }, ANA])
  await falar(MOD, '!tokenstodos 3')
  expect(['ana', 'calado', 'mod'].map((id) => viewers.lerTokens(id))).toEqual([3, 3, 3])
  listarChat.mockRejectedValue(new Error('sem rede'))
  await falar(MOD, '!tokenstodos 1')
  expect(viewers.lerTokens('ana')).toBe(4)
})

it('explica o erro de quem dá tokens', async () => {
  await falar(MOD, '!token ninguem 3')
  expect(respostas).toEqual(['@Mod, Não existe uma conta "ninguem" na Twitch.'])
  vi.advanceTimersByTime(31_000)
  await falar(MOD, '!token ana')
  expect(respostas.at(-1)).toContain('use !token nick quantidade')
})

it('não responde à mesma pessoa a cada pedido recusado', async () => {
  await falar(ANA, '!sprite 1')
  await falar(ANA, '!sprite 4')
  await falar(BETO, '!sprite 1')
  expect(respostas).toHaveLength(2)
})
