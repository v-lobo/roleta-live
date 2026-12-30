import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Conta } from '../compartilhado/painel'
import { SugestoesDeNick } from './sugestoes'

const criar = (...nomes: string[]): Conta[] => nomes.map((nome) => ({ id: nome, nome }))
const nomes = async (sugestoes: SugestoesDeNick, texto: string) =>
  (await sugestoes.buscar(texto)).map(({ nome }) => nome)

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('sugestões de nick', () => {
  it('mostra primeiro os nicks que começam com o texto', async () => {
    const sugestoes = new SugestoesDeNick(
      async () => criar('Roberto', 'beto_tv', 'Ana'),
      () => criar('Betina')
    )
    expect(await nomes(sugestoes, '@BET')).toEqual(['Betina', 'beto_tv'])
    expect(await nomes(sugestoes, 'be')).toEqual(['Betina', 'beto_tv', 'Roberto'])
    expect(await nomes(sugestoes, '')).toHaveLength(4)
  })

  it('não repete quem está no chat e já venceu, e usa o nick mais novo', async () => {
    const sugestoes = new SugestoesDeNick(
      async () => [{ id: '1', nome: 'NickNovo' }],
      () => [{ id: '1', nome: 'NickVelho' }]
    )
    expect(await sugestoes.buscar('')).toEqual([{ id: '1', nome: 'NickNovo' }])
  })

  it('pergunta à Twitch no máximo uma vez por minuto', async () => {
    const listar = vi.fn(async () => criar('Ana'))
    const sugestoes = new SugestoesDeNick(listar, () => [])
    await Promise.all([sugestoes.buscar('a'), sugestoes.buscar('an')])
    await sugestoes.buscar('ana')
    expect(listar).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(61_000)
    await sugestoes.buscar('ana')
    expect(listar).toHaveBeenCalledTimes(2)
  })

  it('continua sugerindo os vencedores antigos quando a Twitch falha', async () => {
    const listar = vi.fn(async () => Promise.reject(new Error('sem permissão')))
    const sugestoes = new SugestoesDeNick(listar, () => criar('Ana'))
    expect(await nomes(sugestoes, 'a')).toEqual(['Ana'])
    expect(await nomes(sugestoes, 'an')).toEqual(['Ana'])
    expect(listar).toHaveBeenCalledTimes(1)
  })
})
