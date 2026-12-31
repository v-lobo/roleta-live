import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Acontecimento } from '../compartilhado/mensagens'
import {
  REGRAS_INICIAIS,
  type Autor,
  type ConfiguracaoDoSorteio,
  type Participante,
  type Premio,
  type Regras
} from '../compartilhado/sorteio'
import { Palco } from './palco'
import { PedidoRecusado } from './twitch/api'

const ANA: Participante = { id: 'ana', nome: 'Ana', sub: false }
const BETO: Participante = { id: 'beto', nome: 'Beto', sub: false }
const DONO: Autor = { id: 'dono', nome: 'Dono', sub: true, dono: true }
const MOD: Autor = { id: 'mod', nome: 'Mod', sub: false, moderador: true }

const configurar = (regras: Partial<Regras> = {}): ConfiguracaoDoSorteio => ({
  palavraChave: '!pokebola',
  premio: { tipo: 'moeda', moeda: 'KK', quantia: 5 },
  regras: { ...REGRAS_INICIAIS, soSeguidores: false, ...regras },
  roleta: 'roda'
})

/** No ritmo inicial, até o resgate abrir. */
const DURACAO_DO_GIRO_MS = 9_000

const buscarFollow = vi.fn<(id: string) => Promise<number | null>>()
let bloqueados: string[]
let venceramNoBloco: string[]
let vitorias: [string, Premio][]
let entradas: [string, string | undefined][]
let anuncios: Acontecimento[]
let palco: Palco

const nomes = () => palco.sorteio?.participantes.map((p) => p.nome)
const fase = () => palco.sorteio?.fase.tipo
const pedir = (autor: Autor) => palco.receberMensagem(autor, '!pokebola')

beforeEach(() => {
  vi.useFakeTimers()
  buscarFollow.mockReset()
  bloqueados = []
  venceramNoBloco = []
  vitorias = []
  entradas = []
  anuncios = []
  palco = new Palco({
    aoMudar: () => undefined,
    buscarFollow,
    acharImpedimento: (id) => (id === 'bot' ? 'bot' : bloqueados.includes(id) ? 'bloqueado' : null),
    jaVenceuNoBloco: (id) => venceramNoBloco.includes(id),
    aoEntrar: ({ nome }, idDoSorteio) => entradas.push([nome, idDoSorteio]),
    aoVencer: ({ nome }, premio) => vitorias.push([nome, premio]),
    aoAcontecer: (acontecimento) => anuncios.push(acontecimento),
    aleatorio: () => 0
  })
})

afterEach(() => {
  palco.encerrar()
  vi.useRealTimers()
})

describe('do giro ao resgate', () => {
  beforeEach(() => {
    palco.abrir(configurar())
    pedir(ANA)
    pedir(BETO)
    palco.girar()
    vi.advanceTimersByTime(DURACAO_DO_GIRO_MS)
  })

  it('captura quem fala dentro do prazo e não escapa depois', () => {
    expect(fase()).toBe('resgate')
    vi.advanceTimersByTime(29_000)
    palco.receberMensagem(ANA, 'eu')
    expect(fase()).toBe('capturado')
    palco.receberMensagem(ANA, 'obrigada!')
    vi.advanceTimersByTime(60_000)
    expect(fase()).toBe('capturado')
    expect(vitorias).toEqual([['Ana', configurar().premio]])
  })

  it('deixa escapar no fim do prazo, e a palavra-chave traz a pessoa de volta', () => {
    vi.advanceTimersByTime(30_000)
    expect(fase()).toBe('escapou')
    expect(vitorias).toEqual([])
    expect(nomes()).toEqual(['Beto'])
    pedir(ANA)
    expect(nomes()).toEqual(['Beto', 'Ana'])
    const id = palco.sorteio?.id
    expect(entradas).toEqual([['Ana', id], ['Beto', id], ['Ana', id]])
  })

  it('aceita a confirmação do streamer no lugar da mensagem', () => {
    palco.confirmarResgate()
    vi.advanceTimersByTime(60_000)
    expect(fase()).toBe('capturado')
    expect(palco.sorteio?.vencedores).toEqual([ANA])
    expect(vitorias).toHaveLength(1)
  })

  it('anuncia cada momento uma vez, na ordem', () => {
    vi.advanceTimersByTime(30_000)
    palco.girar()
    vi.advanceTimersByTime(DURACAO_DO_GIRO_MS)
    palco.receberMensagem(BETO, 'eu')
    palco.receberMensagem(BETO, 'valeu')
    palco.encerrar()
    expect(anuncios).toEqual([
      'aberto',
      'sorteado',
      'escapou',
      'sorteado',
      'capturado',
      'encerrado'
    ])
  })

  it('não deixa um relógio antigo mexer no sorteio seguinte', () => {
    palco.encerrar()
    palco.abrir(configurar())
    vi.advanceTimersByTime(60_000)
    expect(fase()).toBe('aberto')
  })
})

describe('retomada', () => {
  it('continua o resgate com o prazo inteiro, sem registrar de novo quem já venceu', () => {
    palco.abrir(configurar())
    pedir(ANA)
    pedir(BETO)
    palco.girar()
    vi.advanceTimersByTime(DURACAO_DO_GIRO_MS)
    palco.receberMensagem(ANA, 'eu')
    palco.girar()
    const guardado = structuredClone(palco.sorteio)
    palco.encerrar()

    vi.advanceTimersByTime(3_600_000)
    if (guardado) palco.retomar(guardado)
    expect(fase()).toBe('resgate')
    vi.advanceTimersByTime(29_000)
    palco.receberMensagem(BETO, 'cheguei')
    expect(fase()).toBe('capturado')
    expect(vitorias.map(([nome]) => nome)).toEqual(['Ana', 'Beto'])
  })

  it('parar desliga os relógios mas mantém o sorteio', () => {
    palco.abrir(configurar())
    pedir(ANA)
    palco.girar()
    palco.parar()
    vi.advanceTimersByTime(60_000)
    expect(fase()).toBe('girando')
  })
})

describe('portaria', () => {
  it('diz por que barrou bloqueados, o dono do canal e moderadores', () => {
    bloqueados = ['beto']
    palco.abrir(configurar({ moderadoresParticipam: false }))
    ;[ANA, BETO, DONO, MOD].forEach(pedir)
    expect(nomes()).toEqual(['Ana'])
    expect(palco.portaria.barrados).toEqual([
      { id: 'beto', nome: 'Beto', motivo: 'bloqueado' },
      { id: 'dono', nome: 'Dono', motivo: 'dono-do-canal' },
      { id: 'mod', nome: 'Mod', motivo: 'moderador' }
    ])
  })

  it('não exige do dono que siga o próprio canal, mas exige dos moderadores', async () => {
    buscarFollow.mockResolvedValue(null)
    palco.abrir(configurar({ soSeguidores: true, donoParticipa: true }))
    ;[DONO, MOD].forEach(pedir)
    await vi.advanceTimersByTimeAsync(0)
    expect(nomes()).toEqual(['Dono'])
    expect(palco.portaria.barrados).toEqual([{ id: 'mod', nome: 'Mod', motivo: 'nao-segue' }])
    expect(buscarFollow).not.toHaveBeenCalledWith('dono')
  })

  it('não deixa entrar quem foi bloqueado durante a conferência', async () => {
    buscarFollow.mockResolvedValue(1)
    palco.abrir(configurar({ soSeguidores: true }))
    pedir(ANA)
    bloqueados = ['ana']
    await vi.advanceTimersByTimeAsync(0)
    expect(nomes()).toEqual([])
    expect(palco.portaria.barrados[0]?.motivo).toBe('bloqueado')
  })

  it('explica quando barra quem já venceu no bloco', () => {
    venceramNoBloco = ['ana']
    palco.abrir(configurar({ umaVitoriaPorBloco: true }))
    pedir(ANA)
    pedir(BETO)
    expect(nomes()).toEqual(['Beto'])
    expect(palco.portaria.barrados).toEqual([{ id: 'ana', nome: 'Ana', motivo: 'venceu-no-bloco' }])
  })

  it('espera a Twitch dizer que a pessoa segue o canal', async () => {
    buscarFollow.mockImplementation(async (id) => (id === 'ana' ? 1 : null))
    palco.abrir(configurar({ soSeguidores: true }))
    pedir(ANA)
    pedir(ANA)
    pedir(BETO)
    expect(nomes()).toEqual([])
    expect(palco.portaria.conferindo).toBe(2)
    await vi.advanceTimersByTimeAsync(0)
    expect(nomes()).toEqual(['Ana'])
    expect(palco.portaria).toEqual({
      conferindo: 0,
      barrados: [{ id: 'beto', nome: 'Beto', motivo: 'nao-segue' }]
    })
    expect(buscarFollow).toHaveBeenCalledTimes(2)
  })

  it('confere de novo quem seguiu depois de ser barrado', async () => {
    buscarFollow.mockResolvedValueOnce(null).mockResolvedValueOnce(1)
    palco.abrir(configurar({ soSeguidores: true }))
    pedir(ANA)
    await vi.advanceTimersByTimeAsync(0)
    expect(palco.portaria.barrados).toHaveLength(1)
    pedir(ANA)
    await vi.advanceTimersByTimeAsync(0)
    expect(nomes()).toEqual(['Ana'])
    expect(palco.portaria.barrados).toEqual([])
  })

  it('insiste quando a internet falha, sem perder a pessoa', async () => {
    buscarFollow.mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(1)
    palco.abrir(configurar({ soSeguidores: true }))
    pedir(ANA)
    await vi.advanceTimersByTimeAsync(500)
    expect(palco.portaria.conferindo).toBe(1)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(nomes()).toEqual(['Ana'])
  })

  it('mostra quando a Twitch não deixa conferir', async () => {
    buscarFollow.mockRejectedValue(new PedidoRecusado(401, 'sem permissão'))
    palco.abrir(configurar({ soSeguidores: true }))
    pedir(ANA)
    await vi.advanceTimersByTimeAsync(0)
    expect(palco.portaria.barrados[0]?.motivo).toBe('sem-conferencia')
  })

  it('consulta poucos por vez e ainda assim atende todo mundo', async () => {
    let juntas = 0
    let pico = 0
    buscarFollow.mockImplementation(async () => {
      pico = Math.max(pico, ++juntas)
      await new Promise((resolve) => setTimeout(resolve, 100))
      juntas--
      return 1
    })
    palco.abrir(configurar({ soSeguidores: true }))
    for (let i = 0; i < 95; i++) pedir({ id: `p${i}`, nome: `P${i}`, sub: false })
    await vi.advanceTimersByTimeAsync(1_000)
    expect(nomes()).toHaveLength(95)
    expect(pico).toBe(10)
  })

  it('descarta a resposta que chega depois de encerrar', async () => {
    buscarFollow.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(1), 1_000))
    )
    palco.abrir(configurar({ soSeguidores: true }))
    pedir(ANA)
    palco.encerrar()
    palco.abrir(configurar({ soSeguidores: true }))
    await vi.advanceTimersByTimeAsync(2_000)
    expect(nomes()).toEqual([])
    expect(palco.portaria.conferindo).toBe(0)
  })
})

describe('sorteio de teste', () => {
  it('enche a lista sozinho e ignora o chat de verdade', () => {
    palco.abrirTeste(configurar({ soSeguidores: true }), 40)
    pedir(ANA)
    vi.advanceTimersByTime(4_000)
    expect(nomes()).toHaveLength(40)
    expect(nomes()).not.toContain('Ana')
    expect(buscarFollow).not.toHaveBeenCalled()
  })

  it('mostra uma captura e depois uma fuga', () => {
    palco.abrirTeste(configurar(), 5)
    vi.advanceTimersByTime(4_000)
    const finais = [1, 2].map(() => {
      palco.girar()
      vi.advanceTimersByTime(DURACAO_DO_GIRO_MS + 31_000)
      return fase()
    })
    expect(finais).toEqual(['capturado', 'escapou'])
    expect(vitorias).toEqual([])
    palco.encerrar()
    expect(anuncios).toEqual([])
  })
})
