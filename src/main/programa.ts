import type { DatabaseSync } from 'node:sqlite'
import { ENDERECO_DA_ROLETA, PORTA_DA_ROLETA } from '../compartilhado/enderecos'
import type {
  Conta,
  EstadoDaConta,
  EstadoDoChat,
  EstadoDoPainel,
  EstadoDoServidor
} from '../compartilhado/painel'
import { montarCena } from '../compartilhado/roleta'
import type { ConfiguracaoDoSorteio, Fase, Premio, Sorteio } from '../compartilhado/sorteio'
import type { Bloco, Origem, VencedorInformado } from '../compartilhado/vitorias'
import { RegraViolada } from '../nucleo/regra-violada'
import { conferirConfiguracao } from '../nucleo/sorteio'
import { Ajustes } from './dados/ajustes'
import { RegistroDeVitorias } from './dados/vitorias'
import { Palco } from './palco'
import { ServidorDaRoleta } from './servidor-roleta'
import { SugestoesDeNick } from './sugestoes'
import { ApiDaTwitch } from './twitch/api'
import { LeitorDeChat } from './twitch/chat'
import { ContaTwitch, type Cofre } from './twitch/conta'
import { CLIENT_ID, PERMISSOES_DO_STREAMER, type EnderecosDaTwitch } from './twitch/enderecos'
import { LoginDaTwitch } from './twitch/login'

const PAUSA_ENTRE_AVISOS_MS = 50
const PAUSA_ENTRE_COPIAS_MS = 1_000

/** Liga as partes: o chat alimenta o sorteio, que aparece na roleta e vira vitórias no bloco. */
export class Programa {
  readonly conta: ContaTwitch
  readonly palco: Palco
  readonly vitorias: RegistroDeVitorias
  readonly sugestoes: SugestoesDeNick
  readonly #ajustes: Ajustes
  readonly #api: ApiDaTwitch
  readonly #servidor: ServidorDaRoleta
  readonly #twitch: EnderecosDaTwitch
  readonly #aoMudar: (estado: EstadoDoPainel) => void
  #leitor: LeitorDeChat | null = null
  #idDoCanal: string | null = null
  #chat: EstadoDoChat = { tipo: 'parado' }
  #roleta: EstadoDoServidor = { tipo: 'iniciando' }
  #aviso: NodeJS.Timeout | undefined
  #copia: NodeJS.Timeout | undefined
  #faseCopiada: Fase | null = null
  #bloco: Bloco | null
  #versaoDosDados = 0
  #bloqueados: Conta[]
  #atalhos: Premio[]
  #ultimaConfiguracao: ConfiguracaoDoSorteio | null

  constructor(opcoes: {
    twitch: EnderecosDaTwitch
    cofre: Cofre
    banco: DatabaseSync
    pastaDaRoleta: string
    paginaDeDesenvolvimento?: string | undefined
    aoMudar: (estado: EstadoDoPainel) => void
  }) {
    this.#twitch = opcoes.twitch
    this.#aoMudar = opcoes.aoMudar
    this.#ajustes = new Ajustes(opcoes.banco)
    this.vitorias = new RegistroDeVitorias(opcoes.banco)
    this.#bloco = this.vitorias.lerBlocoAberto()
    this.#bloqueados = this.#ajustes.listarBloqueados()
    this.#atalhos = this.#ajustes.lerAtalhos()
    this.#ultimaConfiguracao = this.#ajustes.lerUltimaConfiguracao()

    this.#api = new ApiDaTwitch(opcoes.twitch.api, CLIENT_ID)
    this.conta = new ContaTwitch({
      twitch: new LoginDaTwitch(opcoes.twitch.login, CLIENT_ID, PERMISSOES_DO_STREAMER),
      cofre: opcoes.cofre,
      buscarNome: (acesso, id) => this.#api.buscarNome(acesso, id),
      aoMudar: (estado) => this.#contaMudou(estado)
    })
    this.sugestoes = new SugestoesDeNick(
      async () => {
        if (!this.#idDoCanal) return []
        const noChat = await this.#api.listarChat(this.conta, this.#idDoCanal)
        return noChat.filter(({ id }) => !this.#nuncaVence(id))
      },
      () => this.vitorias.listarVencedores()
    )
    this.palco = new Palco({
      aoMudar: () => {
        this.#copiarSorteio()
        this.#avisar()
      },
      buscarFollow: (id) => this.#api.buscarFollow(this.conta, this.#idDoCanal ?? '', id),
      nuncaEntra: (id) => this.#nuncaVence(id),
      jaVenceuNoBloco: (id) =>
        this.#bloco !== null && this.vitorias.venceuNoBloco(id, this.#bloco.id),
      aoVencer: ({ id, nome }, premio) => {
        const vencedores = [{ viewer: { id, nome }, premio }]
        this.vitorias.registrar(this.#exigirBloco().id, { tipo: 'sorteio' }, vencedores, Date.now())
        this.#dadosMudaram()
      }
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
      bloco: this.#bloco,
      sorteio: this.palco.sorteio,
      portaria: this.palco.portaria,
      bloqueados: this.#bloqueados,
      atalhos: this.#atalhos,
      ultimaConfiguracao: this.#ultimaConfiguracao,
      versaoDosDados: this.#versaoDosDados
    }
  }

  async iniciar(): Promise<void> {
    const interrompido = this.#ajustes.lerSorteioEmAndamento()
    if (interrompido && this.#bloco) this.palco.retomar(interrompido)
    await Promise.all([this.#abrirServidor(), this.conta.restaurar()])
  }

  /** Um sorteio aberto fica guardado e continua na próxima vez que o programa abrir. */
  encerrar(): void {
    this.#copiarSorteioAgora()
    this.palco.parar()
    this.#leitor?.parar()
    this.conta.encerrar()
    this.#servidor.parar()
    clearTimeout(this.#copia)
    clearTimeout(this.#aviso)
  }

  iniciarBloco(): void {
    this.vitorias.iniciarBloco(Date.now())
    this.#dadosMudaram()
  }

  encerrarBloco(): void {
    if (this.#sorteioDeVerdade()) {
      throw new RegraViolada('Encerre o sorteio antes de encerrar o bloco.')
    }
    this.vitorias.encerrarBloco(Date.now())
    this.#dadosMudaram()
  }

  abrirSorteio(configuracao: ConfiguracaoDoSorteio): void {
    this.#exigirBloco()
    this.palco.abrir(configuracao)
    this.#ultimaConfiguracao = conferirConfiguracao(configuracao)
    this.#ajustes.gravarUltimaConfiguracao(this.#ultimaConfiguracao)
  }

  async desconectarConta(): Promise<void> {
    if (this.#sorteioDeVerdade()) {
      throw new RegraViolada('Encerre o sorteio antes de desconectar a conta.')
    }
    await this.conta.desconectar()
  }

  async registrarVitorias(
    idDoBloco: number,
    origem: Origem,
    informados: VencedorInformado[]
  ): Promise<void> {
    const vencedores = await Promise.all(
      informados.map(async (v) => ({ viewer: await this.#acharViewer(v), premio: v.premio }))
    )
    this.vitorias.registrar(idDoBloco, origem, vencedores, Date.now())
    // A vitória fora da roleta também conta para quem limita a uma por bloco.
    const sorteio = this.#sorteioDeVerdade()
    if (sorteio?.regras.umaVitoriaPorBloco && idDoBloco === this.#bloco?.id) {
      vencedores.forEach(({ viewer }) => this.palco.remover(viewer.id))
    }
    this.#dadosMudaram()
  }

  async corrigirVitoria(id: number, informado: VencedorInformado): Promise<void> {
    this.vitorias.corrigir(id, await this.#acharViewer(informado), informado.premio)
    this.#dadosMudaram()
  }

  anularVitoria(id: number): void {
    this.vitorias.anular(id)
    this.#dadosMudaram()
  }

  entregar(idDoViewer: string): void {
    this.vitorias.entregar(idDoViewer, Date.now())
    this.#dadosMudaram()
  }

  desfazerEntrega(idDaEntrega: number): void {
    this.vitorias.desfazerEntrega(idDaEntrega)
    this.#dadosMudaram()
  }

  bloquear(conta: Conta): void {
    this.#ajustes.bloquear(conta)
    this.#bloqueados = this.#ajustes.listarBloqueados()
    this.palco.remover(conta.id)
    this.#avisar()
  }

  async bloquearNick(nick: string): Promise<void> {
    this.bloquear(await this.#acharConta(nick))
  }

  desbloquear(id: string): void {
    this.#ajustes.desbloquear(id)
    this.#bloqueados = this.#ajustes.listarBloqueados()
    this.#avisar()
  }

  gravarAtalhos(atalhos: Premio[]): void {
    this.#ajustes.gravarAtalhos(atalhos)
    this.#atalhos = this.#ajustes.lerAtalhos()
    this.#avisar()
  }

  /** Um erro de digitação não pode criar um vencedor que não existe. */
  async #acharViewer({ id, nick }: VencedorInformado): Promise<Conta> {
    return id ? { id, nome: nick } : this.#acharConta(nick)
  }

  async #acharConta(nick: string): Promise<Conta> {
    const login = nick.trim().replace(/^@/, '').toLowerCase()
    if (!login) throw new RegraViolada('Informe o nick da pessoa.')
    if (!/^\w{1,25}$/.test(login)) {
      throw new RegraViolada(
        `"${nick.trim()}" não é um nick da Twitch. Use o que aparece no endereço do canal, sem espaços ou acentos.`
      )
    }
    const conta = await this.#api.buscarConta(this.conta, login)
    if (!conta) throw new RegraViolada(`Não existe uma conta "${login}" na Twitch.`)
    return conta
  }

  /** O próprio canal e os bloqueados. */
  #nuncaVence(id: string): boolean {
    return id === this.#idDoCanal || this.#bloqueados.some((b) => b.id === id)
  }

  #exigirBloco(): Bloco {
    if (!this.#bloco) throw new RegraViolada('Inicie o bloco de hoje primeiro.')
    return this.#bloco
  }

  #sorteioDeVerdade(): Sorteio | null {
    const { sorteio } = this.palco
    return sorteio && !sorteio.teste ? sorteio : null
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

  /** Cada fase é guardada na hora. Entradas de participantes esperam para ir juntas. */
  #copiarSorteio(): void {
    if ((this.#sorteioDeVerdade()?.fase ?? null) !== this.#faseCopiada) this.#copiarSorteioAgora()
    else this.#copia ??= setTimeout(() => this.#copiarSorteioAgora(), PAUSA_ENTRE_COPIAS_MS)
  }

  #copiarSorteioAgora(): void {
    clearTimeout(this.#copia)
    this.#copia = undefined
    const sorteio = this.#sorteioDeVerdade()
    this.#faseCopiada = sorteio?.fase ?? null
    this.#ajustes.gravarSorteioEmAndamento(sorteio)
  }

  #dadosMudaram(): void {
    this.#versaoDosDados += 1
    this.#bloco = this.vitorias.lerBlocoAberto()
    this.#avisar()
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
