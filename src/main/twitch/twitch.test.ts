import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TwitchFalsa } from '../../../testes/twitch-falsa.mts'
import type { EstadoDoChat } from '../../compartilhado/painel'
import type { Autor } from '../../compartilhado/sorteio'
import { ApiDaTwitch, PedidoRecusado } from './api'
import { LeitorDeChat } from './chat'
import { ContaTwitch, type Cofre } from './conta'
import { LoginDaTwitch, type Sessao } from './login'

class CofreNaMemoria implements Cofre {
  sessao: Sessao | null = null
  ler = async () => this.sessao
  gravar = async (sessao: Sessao) => void (this.sessao = sessao)
  apagar = async () => void (this.sessao = null)
}

let twitch: TwitchFalsa
let api: ApiDaTwitch
let cofre: CofreNaMemoria
let conta: ContaTwitch
let leitor: LeitorDeChat | undefined

const criarConta = (permissoes = ['user:read:chat']) =>
  new ContaTwitch({
    twitch: new LoginDaTwitch(`${twitch.base}/oauth2`, 'cliente', permissoes),
    cofre,
    buscarNome: (acesso, id) => api.buscarNome(acesso, id),
    aoMudar: () => undefined
  })

const conectar = async () => {
  twitch.autorizado = true
  await conta.conectar()
  await vi.waitFor(() => expect(conta.estado.tipo).toBe('conectada'))
}

beforeEach(async () => {
  twitch = new TwitchFalsa()
  await twitch.iniciar()
  api = new ApiDaTwitch(`${twitch.base}/helix`, 'cliente')
  cofre = new CofreNaMemoria()
  conta = criarConta()
})

afterEach(() => {
  leitor?.parar()
  leitor = undefined
  conta.encerrar()
  twitch.parar()
})

describe('login', () => {
  it('mostra o código e conecta quando a pessoa autoriza', async () => {
    await conta.conectar()
    expect(conta.estado).toMatchObject({ tipo: 'aguardando', codigo: 'ABCDEFGH' })
    twitch.autorizado = true
    await vi.waitFor(() =>
      expect(conta.estado).toEqual({
        tipo: 'conectada',
        usuario: { id: '1000', login: 'streamer', nome: 'Streamer' },
        podeFalar: false
      })
    )
    expect(cofre.sessao?.usuario.nome).toBe('Streamer')
  })

  it('não conecta depois de cancelado', async () => {
    await conta.conectar()
    conta.cancelarLogin()
    twitch.autorizado = true
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(conta.estado).toEqual({ tipo: 'desconectada' })
    expect(cofre.sessao).toBeNull()
  })

  it('retoma o login guardado e renova o que venceu com o programa fechado', async () => {
    await conectar()
    conta.encerrar()
    twitch.vencerAcessos()
    conta = criarConta()
    await conta.restaurar()
    expect(conta.estado.tipo).toBe('conectada')
    expect(twitch.renovacoes).toBe(1)
  })

  it('renova uma vez só quando vários pedidos chegam juntos', async () => {
    twitch.validade = 60
    await conectar()
    twitch.validade = 14_400
    const acessos = await Promise.all([conta.obterAcesso(), conta.obterAcesso(), conta.obterAcesso()])
    expect(new Set(acessos).size).toBe(1)
    expect(twitch.renovacoes).toBe(1)
    expect(cofre.sessao?.acesso).toBe(acessos[0])
  })

  it('avisa que expirou quando a Twitch não renova mais', async () => {
    await conectar()
    twitch.vencerAcessos()
    conta.encerrar()
    cofre.sessao = { ...cofre.sessao!, renovacao: 'velha' }
    conta = criarConta()
    await conta.restaurar()
    expect(conta.estado).toMatchObject({ tipo: 'expirada', usuario: { nome: 'Streamer' } })
    expect(cofre.sessao).toBeNull()
  })

  it('mantém o login guardado quando está sem internet', async () => {
    await conectar()
    twitch.parar()
    conta.encerrar()
    conta = criarConta()
    await conta.restaurar()
    expect(conta.estado.tipo).toBe('conectada')
    expect(cofre.sessao).not.toBeNull()
  })

  it('esquece e revoga o login ao desconectar', async () => {
    await conectar()
    const acesso = cofre.sessao?.acesso
    await conta.desconectar()
    expect(conta.estado).toEqual({ tipo: 'desconectada' })
    expect(cofre.sessao).toBeNull()
    expect(twitch.revogados).toEqual([acesso])
  })
})

describe('consultas', () => {
  it('diz desde quando a pessoa segue o canal', async () => {
    await conectar()
    twitch.seguidores.set('1', new Date('2026-05-24T22:22:08Z'))
    expect(await api.buscarFollow(conta, '1000', '1')).toBe(Date.UTC(2026, 4, 24, 22, 22, 8))
    expect(await api.buscarFollow(conta, '1000', '2')).toBeNull()
  })

  it('recusa de vez quando falta a permissão de seguidores', async () => {
    await conectar()
    twitch.recusarFollows = true
    await expect(api.buscarFollow(conta, '1000', '1')).rejects.toThrow(PedidoRecusado)
  })

  it('acha uma conta pelo nick', async () => {
    await conectar()
    twitch.contas.set('nightbot', { id: '19', nome: 'Nightbot' })
    expect(await api.buscarConta(conta, 'nightbot')).toEqual({ id: '19', nome: 'Nightbot' })
    expect(await api.buscarConta(conta, 'ninguem')).toBeNull()
  })
})

describe('falar no chat', () => {
  const conectarParaFalar = async () => {
    conta = criarConta(['user:write:chat'])
    await conectar()
  }

  it('escreve em nome da conta', async () => {
    await conectarParaFalar()
    expect(conta.estado).toMatchObject({ podeFalar: true })
    await api.enviarMensagem(conta, '1000', 'oi, chat')
    expect(twitch.ditas).toEqual([{ autor: 'Streamer', texto: 'oi, chat' }])
  })

  it('descobre ao abrir se o login guardado tem a permissão', async () => {
    await conectar()
    conta.encerrar()
    twitch.vencerAcessos()
    conta = criarConta()
    await conta.restaurar()
    expect(conta.estado).toMatchObject({ tipo: 'conectada', podeFalar: false })
    expect(twitch.renovacoes).toBe(1)
  })

  it('ganha a permissão refazendo o login, e quem desiste no meio continua conectado', async () => {
    await conectar()
    conta.encerrar()
    conta = criarConta(['user:write:chat'])
    await conta.restaurar()
    twitch.autorizado = false
    await conta.conectar()
    expect(conta.estado.tipo).toBe('aguardando')
    conta.cancelarLogin()
    expect(conta.estado).toMatchObject({ tipo: 'conectada', podeFalar: false })
    await conectar()
    expect(conta.estado).toMatchObject({ tipo: 'conectada', podeFalar: true })
  })

  it('conta por que a Twitch segurou a mensagem', async () => {
    await conectarParaFalar()
    twitch.motivoParaSegurar = 'chat só para subs'
    await expect(api.enviarMensagem(conta, '1000', 'oi')).rejects.toThrow('chat só para subs')
  })
})

describe('quem está no chat', () => {
  it('junta todas as páginas', async () => {
    await conectar()
    twitch.noChat = ['Ana', 'Beto', 'Caio'].map((nome, i) => ({ id: String(i), nome }))
    twitch.pessoasPorPagina = 2
    expect(await api.listarChat(conta, '1000')).toEqual(twitch.noChat)
  })
})

describe('chat', () => {
  let estados: EstadoDoChat['tipo'][]
  let recebidas: string[]
  let autores: Autor[]

  const ouvir = async () => {
    if (conta.estado.tipo !== 'conectada') await conectar()
    estados = []
    recebidas = []
    autores = []
    leitor = new LeitorDeChat({
      endereco: `${twitch.base.replace('http', 'ws')}/ws`,
      idDoCanal: '1000',
      escutar: (sessao) => api.escutarChat(conta, '1000', sessao),
      aoReceber: (autor, texto) => {
        autores.push(autor)
        recebidas.push(`${autor.nome}${autor.sub ? '*' : ''}: ${texto}`)
      },
      aoMudar: (estado) => estados.push(estado.tipo),
      esperaMs: 10
    })
    leitor.iniciar()
  }
  const ate = (estado: EstadoDoChat['tipo']) =>
    vi.waitFor(() => expect(estados.at(-1)).toBe(estado))

  it('entrega as mensagens e reconhece quem é sub', async () => {
    await ouvir()
    await ate('conectado')
    twitch.falar({ id: '1', nome: 'Ana', texto: 'oi' })
    twitch.falar({ id: '2', nome: 'Beto', texto: 'opa', sub: true })
    await vi.waitFor(() => expect(recebidas).toEqual(['Ana: oi', 'Beto*: opa']))
  })

  it('reconhece o dono do canal e a moderação', async () => {
    await ouvir()
    await ate('conectado')
    twitch.falar({ id: '1000', nome: 'Streamer', texto: 'oi' })
    twitch.falar({ id: '1', nome: 'Mod', texto: 'oi', moderacao: 'moderator' })
    twitch.falar({ id: '2', nome: 'Lider', texto: 'oi', moderacao: 'lead_moderator' })
    twitch.falar({ id: '3', nome: 'Ana', texto: 'oi' })
    await vi.waitFor(() => expect(autores).toHaveLength(4))
    expect(autores.map(({ dono, moderador }) => [dono, moderador])).toEqual([
      [true, false],
      [false, true],
      [false, true],
      [false, false]
    ])
  })

  it('ignora mensagens repetidas e de outros canais do chat compartilhado', async () => {
    await ouvir()
    await ate('conectado')
    twitch.falar({ id: '1', nome: 'Ana', texto: 'oi', idDaMensagem: 'm1' })
    twitch.falar({ id: '1', nome: 'Ana', texto: 'oi', idDaMensagem: 'm1' })
    twitch.falar({ id: '2', nome: 'Fora', texto: 'oi', origem: '2000' })
    twitch.falar({ id: '3', nome: 'Dentro', texto: 'oi', origem: '1000' })
    await vi.waitFor(() => expect(recebidas).toEqual(['Ana: oi', 'Dentro: oi']))
  })

  it('volta sozinho quando a conexão cai', async () => {
    await ouvir()
    await ate('conectado')
    twitch.derrubar()
    await vi.waitFor(() => expect(twitch.inscricoes).toBe(2))
    await ate('conectado')
    expect(estados).toEqual(['conectando', 'conectado', 'reconectando', 'conectado'])
    twitch.falar({ id: '1', nome: 'Ana', texto: 'voltei' })
    await vi.waitFor(() => expect(recebidas).toEqual(['Ana: voltei']))
  })

  it('troca de conexão quando a Twitch pede, sem ficar fora do ar', async () => {
    await ouvir()
    await ate('conectado')
    twitch.pedirTroca()
    await vi.waitFor(() => expect(twitch.aberturas).toBe(2))
    await vi.waitFor(() => expect(twitch.conexoes).toBe(1))
    twitch.falar({ id: '1', nome: 'Ana', texto: 'oi' })
    await vi.waitFor(() => expect(recebidas).toEqual(['Ana: oi']))
    expect(estados).toEqual(['conectando', 'conectado'])
    expect(twitch.inscricoes).toBe(1)
  })

  it('renova o acesso vencido antes de desistir', async () => {
    await conectar()
    twitch.vencerAcessos()
    await ouvir()
    await ate('conectado')
    expect(twitch.renovacoes).toBe(1)
  })

  it('para e explica quando a Twitch recusa a leitura', async () => {
    twitch.recusarLeitura = true
    await ouvir()
    await ate('recusado')
    await vi.waitFor(() => expect(twitch.conexoes).toBe(0))
  })

  it('para quando a Twitch retira o acesso', async () => {
    await ouvir()
    await ate('conectado')
    twitch.retirarAcesso()
    await ate('recusado')
  })
})
