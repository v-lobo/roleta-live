import { ENDERECO_DA_ROLETA, PORTA_DA_ROLETA } from '../compartilhado/enderecos'
import type {
  Conta,
  EstadoDaConta,
  EstadoDoChat,
  EstadoDoPainel,
  EstadoDoServidor
} from '../compartilhado/painel'
import { montarCena } from '../compartilhado/roleta'
import type { ConfiguracaoDoSorteio } from '../compartilhado/sorteio'
import { conferirConfiguracao, RegraViolada } from '../nucleo/sorteio'
import type { Banco } from './banco'
import { Palco } from './palco'
import { ServidorDaRoleta } from './servidor-roleta'
import { ApiDaTwitch } from './twitch/api'
import { LeitorDeChat } from './twitch/chat'
import { ContaTwitch, type Cofre } from './twitch/conta'
import { CLIENT_ID, PERMISSOES_DO_STREAMER, type EnderecosDaTwitch } from './twitch/enderecos'
import { LoginDaTwitch } from './twitch/login'

const PAUSA_ENTRE_AVISOS_MS = 50

/** Liga as partes: a conta abre o chat, o chat alimenta o sorteio e o sorteio aparece na roleta. */
export class Programa {
  readonly conta: ContaTwitch
  readonly palco: Palco
  readonly #api: ApiDaTwitch
  readonly #banco: Banco
  readonly #servidor: ServidorDaRoleta
  readonly #twitch: EnderecosDaTwitch
  readonly #aoMudar: (estado: EstadoDoPainel) => void
  #leitor: LeitorDeChat | null = null
  #idDoCanal: string | null = null
  #chat: EstadoDoChat = { tipo: 'parado' }
  #roleta: EstadoDoServidor = { tipo: 'iniciando' }
  #aviso: NodeJS.Timeout | undefined
  #bloqueados: Conta[]
  #ultimaConfiguracao: ConfiguracaoDoSorteio | null

  constructor(opcoes: {
    twitch: EnderecosDaTwitch
    cofre: Cofre
    banco: Banco
    pastaDaRoleta: string
    paginaDeDesenvolvimento?: string | undefined
    aoMudar: (estado: EstadoDoPainel) => void
  }) {
    this.#twitch = opcoes.twitch
    this.#aoMudar = opcoes.aoMudar
    this.#banco = opcoes.banco
    this.#bloqueados = opcoes.banco.listarBloqueados()
    this.#ultimaConfiguracao = opcoes.banco.lerUltimaConfiguracao()
    this.#api = new ApiDaTwitch(opcoes.twitch.api, CLIENT_ID)
    this.conta = new ContaTwitch({
      twitch: new LoginDaTwitch(opcoes.twitch.login, CLIENT_ID, PERMISSOES_DO_STREAMER),
      cofre: opcoes.cofre,
      buscarNome: (acesso, id) => this.#api.buscarNome(acesso, id),
      aoMudar: (estado) => this.#contaMudou(estado)
    })
    this.palco = new Palco({
      aoMudar: () => this.#avisar(),
      buscarFollow: (id) => this.#api.buscarFollow(this.conta, this.#idDoCanal ?? '', id),
      nuncaEntra: (id) => id === this.#idDoCanal || this.#bloqueados.some((b) => b.id === id)
    })
    this.#servidor = new ServidorDaRoleta({
      pasta: opcoes.pastaDaRoleta,
      paginaDeDesenvolvimento: opcoes.paginaDeDesenvolvimento,
      aoMudarFontes: (fontesAbertas) => {
        this.#roleta = { tipo: 'no-ar', endereco: ENDERECO_DA_ROLETA, fontesAbertas }
        this.#avisar()
      }
    })
  }

  get estado(): EstadoDoPainel {
    return {
      conta: this.conta.estado,
      chat: this.#chat,
      servidor: this.#roleta,
      sorteio: this.palco.sorteio,
      portaria: this.palco.portaria,
      bloqueados: this.#bloqueados,
      ultimaConfiguracao: this.#ultimaConfiguracao
    }
  }

  abrirSorteio(configuracao: ConfiguracaoDoSorteio): void {
    this.palco.abrir(configuracao)
    this.#lembrar(configuracao)
  }

  testarSorteio(configuracao: ConfiguracaoDoSorteio, participantes: number): void {
    this.palco.abrirTeste(configuracao, participantes)
  }

  async desconectarConta(): Promise<void> {
    if (this.palco.sorteio && !this.palco.sorteio.teste) {
      throw new RegraViolada('Encerre o sorteio antes de desconectar a conta.')
    }
    await this.conta.desconectar()
  }

  bloquear(conta: Conta): void {
    this.#banco.bloquear(conta)
    this.#bloqueados = this.#banco.listarBloqueados()
    this.palco.remover(conta.id)
    this.#avisar()
  }

  async bloquearNick(nick: string): Promise<void> {
    const login = nick.trim().replace(/^@/, '').toLowerCase()
    if (!/^\w{1,25}$/.test(login)) {
      throw new RegraViolada('Digite o nick como aparece no endereço do canal, sem espaços ou acentos.')
    }
    const conta = await this.#api.buscarConta(this.conta, login)
    if (!conta) throw new RegraViolada(`Não existe uma conta "${login}" na Twitch.`)
    this.bloquear(conta)
  }

  desbloquear(id: string): void {
    this.#banco.desbloquear(id)
    this.#bloqueados = this.#banco.listarBloqueados()
    this.#avisar()
  }

  async iniciar(): Promise<void> {
    await Promise.all([this.#abrirServidor(), this.conta.restaurar()])
  }

  encerrar(): void {
    this.palco.encerrar()
    this.#leitor?.parar()
    this.conta.encerrar()
    this.#servidor.parar()
    clearTimeout(this.#aviso)
    this.#banco.fechar()
  }

  async #abrirServidor(): Promise<void> {
    try {
      await this.#servidor.iniciar(PORTA_DA_ROLETA)
      this.#roleta = { tipo: 'no-ar', endereco: ENDERECO_DA_ROLETA, fontesAbertas: 0 }
    } catch (erro) {
      const ocupada = (erro as NodeJS.ErrnoException).code === 'EADDRINUSE'
      this.#roleta = {
        tipo: 'falhou',
        motivo: ocupada
          ? `Outro programa está usando a porta ${PORTA_DA_ROLETA}. Feche-o e abra o PokeRoleta de novo.`
          : 'Não foi possível abrir a roleta para o OBS. Abra o PokeRoleta de novo.'
      }
    }
    this.#avisar()
  }

  #lembrar(configuracao: ConfiguracaoDoSorteio): void {
    this.#ultimaConfiguracao = conferirConfiguracao(configuracao)
    this.#banco.gravarUltimaConfiguracao(this.#ultimaConfiguracao)
  }

  #contaMudou(estado: EstadoDaConta): void {
    const canal = estado.tipo === 'conectada' ? estado.usuario.id : null
    if (canal !== this.#idDoCanal) {
      this.#idDoCanal = canal
      this.#leitor?.parar()
      this.#leitor = canal ? this.#criarLeitor(canal) : null
      this.#leitor?.iniciar()
    }
    this.#avisar()
  }

  #criarLeitor(idDoCanal: string): LeitorDeChat {
    return new LeitorDeChat({
      endereco: this.#twitch.eventos,
      idDoCanal,
      escutar: (idDaSessao) => this.#api.escutarChat(this.conta, idDoCanal, idDaSessao),
      aoReceber: (autor, texto) => this.palco.receberMensagem(autor, texto),
      aoMudar: (chat) => {
        this.#chat = chat
        this.#avisar()
      }
    })
  }

  /** Junta mudanças próximas, para um chat movimentado não redesenhar tudo a cada mensagem. */
  #avisar(): void {
    this.#aviso ??= setTimeout(() => {
      this.#aviso = undefined
      const estado = this.estado
      this.#servidor.mostrar(montarCena(estado.sorteio))
      this.#aoMudar(estado)
    }, PAUSA_ENTRE_AVISOS_MS)
  }
}
