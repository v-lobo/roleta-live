import { ENDERECO_DA_ROLETA, PORTA_DA_ROLETA } from '../compartilhado/enderecos'
import type {
  EstadoDaConta,
  EstadoDoChat,
  EstadoDoPainel,
  EstadoDoServidor
} from '../compartilhado/painel'
import { montarCena } from '../compartilhado/roleta'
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
  readonly #servidor: ServidorDaRoleta
  readonly #twitch: EnderecosDaTwitch
  readonly #aoMudar: (estado: EstadoDoPainel) => void
  #leitor: LeitorDeChat | null = null
  #idDoCanal: string | null = null
  #chat: EstadoDoChat = { tipo: 'parado' }
  #roleta: EstadoDoServidor = { tipo: 'iniciando' }
  #aviso: NodeJS.Timeout | undefined

  constructor(opcoes: {
    twitch: EnderecosDaTwitch
    cofre: Cofre
    pastaDaRoleta: string
    paginaDeDesenvolvimento?: string | undefined
    aoMudar: (estado: EstadoDoPainel) => void
  }) {
    this.#twitch = opcoes.twitch
    this.#aoMudar = opcoes.aoMudar
    this.#api = new ApiDaTwitch(opcoes.twitch.api, CLIENT_ID)
    this.conta = new ContaTwitch({
      twitch: new LoginDaTwitch(opcoes.twitch.login, CLIENT_ID, PERMISSOES_DO_STREAMER),
      cofre: opcoes.cofre,
      buscarNome: (acesso, id) => this.#api.buscarNome(acesso, id),
      aoMudar: (estado) => this.#contaMudou(estado)
    })
    this.palco = new Palco(() => this.#avisar())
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
      sorteio: this.palco.sorteio
    }
  }

  async iniciar(): Promise<void> {
    await Promise.all([this.#abrirServidor(), this.conta.restaurar()])
  }

  encerrar(): void {
    clearTimeout(this.#aviso)
    this.#leitor?.parar()
    this.conta.encerrar()
    this.#servidor.parar()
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
