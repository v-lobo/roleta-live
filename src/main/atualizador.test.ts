import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EstadoDaAtualizacao } from '../compartilhado/painel'
import { Atualizador, type Distribuidor } from './atualizador'

const QUATRO_HORAS_MS = 4 * 60 * 60 * 1000

/** Cada download fica em andamento até o teste dizer como ele termina. */
function criar({ versao = '1.1.0' as string | null, blocoAberto = false } = {}) {
  const downloads: {
    avancar: (porcento: number) => void
    terminar: () => void
    falhar: () => void
  }[] = []
  const distribuidor = {
    procurar: vi.fn(async () => versao),
    baixar: vi.fn(
      (avancar: (porcento: number) => void, interrupcao: AbortSignal) =>
        new Promise<void>((resolve, reject) => {
          const falhar = () => reject(new Error('sem rede'))
          interrupcao.addEventListener('abort', falhar)
          downloads.push({ avancar, terminar: resolve, falhar })
        })
    ),
    permitirAoFechar: vi.fn(),
    instalarAgora: vi.fn()
  } satisfies Distribuidor
  const estados: EstadoDaAtualizacao['tipo'][] = []
  const atualizador: Atualizador = new Atualizador(distribuidor, () =>
    estados.push(atualizador.estado.tipo)
  )
  if (blocoAberto) atualizador.mudarBloco(true)
  return { atualizador, distribuidor, downloads, estados }
}
const esperar = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('atualização do programa', () => {
  it('procura ao abrir, baixa e fica pronta', async () => {
    const { atualizador, distribuidor, downloads, estados } = criar()
    atualizador.iniciar()
    await esperar()
    downloads[0]?.avancar(40)
    expect(atualizador.estado).toEqual({ tipo: 'baixando', versao: '1.1.0', porcento: 40 })
    downloads[0]?.terminar()
    await esperar()
    expect(atualizador.estado).toEqual({ tipo: 'pronta', versao: '1.1.0' })
    expect(estados).toEqual(['procurando', 'baixando', 'baixando', 'pronta'])
    atualizador.instalarAgora()
    expect(distribuidor.instalarAgora).toHaveBeenCalledOnce()
  })

  it('procura de novo de tempos em tempos enquanto não houver versão nova', async () => {
    const { atualizador, distribuidor } = criar({ versao: null })
    atualizador.iniciar()
    await esperar()
    expect(atualizador.estado).toEqual({ tipo: 'em-dia' })
    await vi.advanceTimersByTimeAsync(QUATRO_HORAS_MS)
    expect(distribuidor.procurar).toHaveBeenCalledTimes(2)
    atualizador.parar()
    await vi.advanceTimersByTimeAsync(QUATRO_HORAS_MS)
    expect(distribuidor.procurar).toHaveBeenCalledTimes(2)
  })

  it('com um bloco aberto, só baixa depois que ele termina', async () => {
    const { atualizador, distribuidor } = criar({ blocoAberto: true })
    await atualizador.procurar()
    expect(atualizador.estado).toEqual({ tipo: 'encontrada', versao: '1.1.0' })
    expect(distribuidor.baixar).not.toHaveBeenCalled()
    atualizador.mudarBloco(false)
    expect(distribuidor.baixar).toHaveBeenCalledOnce()
  })

  it('iniciar um bloco interrompe o download, que recomeça no fim dele', async () => {
    const { atualizador, distribuidor, downloads } = criar()
    void atualizador.procurar()
    await esperar()
    atualizador.mudarBloco(true)
    await esperar()
    expect(atualizador.estado).toEqual({ tipo: 'encontrada', versao: '1.1.0' })
    atualizador.mudarBloco(false)
    expect(distribuidor.baixar).toHaveBeenCalledTimes(2)
    downloads[1]?.terminar()
    await esperar()
    expect(atualizador.estado.tipo).toBe('pronta')
  })

  it('recomeça mesmo se o bloco terminar antes de a interrupção ser percebida', async () => {
    const { atualizador, distribuidor } = criar()
    void atualizador.procurar()
    await esperar()
    atualizador.mudarBloco(true)
    atualizador.mudarBloco(false)
    await esperar()
    expect(distribuidor.baixar).toHaveBeenCalledTimes(2)
    expect(atualizador.estado.tipo).toBe('baixando')
  })

  it('nunca instala durante um bloco, nem ao fechar o programa', async () => {
    const { atualizador, distribuidor, downloads } = criar()
    void atualizador.procurar()
    await esperar()
    downloads[0]?.terminar()
    await esperar()
    atualizador.mudarBloco(true)
    expect(distribuidor.permitirAoFechar).toHaveBeenLastCalledWith(false)
    expect(() => atualizador.instalarAgora()).toThrow('Encerre o bloco')
    expect(distribuidor.instalarAgora).not.toHaveBeenCalled()
    atualizador.mudarBloco(false)
    expect(distribuidor.permitirAoFechar).toHaveBeenLastCalledWith(true)
  })

  it('explica a falha e aceita uma nova tentativa', async () => {
    const { atualizador, distribuidor, downloads } = criar()
    distribuidor.procurar.mockRejectedValueOnce(new Error('sem rede'))
    await atualizador.procurar()
    expect(atualizador.estado).toMatchObject({ tipo: 'falhou' })
    void atualizador.procurar()
    await esperar()
    downloads[0]?.falhar()
    await esperar()
    expect(atualizador.estado).toMatchObject({
      tipo: 'falhou',
      motivo: expect.stringContaining('versão 1.1.0')
    })
  })

  it('sem um endereço de onde baixar, fica desligada', async () => {
    const atualizador = new Atualizador(null, () => undefined)
    atualizador.iniciar()
    await atualizador.procurar()
    expect(atualizador.estado).toEqual({ tipo: 'desligada' })
    expect(() => atualizador.instalarAgora()).toThrow()
  })
})
