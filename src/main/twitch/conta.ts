import type { EstadoDaConta, UsuarioDaTwitch } from '../../compartilhado/painel'
import { PERMISSAO_DE_FALAR } from './enderecos'
import { LoginRecusado, type Chaves, type LoginDaTwitch, type Sessao } from './login'

export interface Cofre {
  ler(): Promise<Sessao | null>
  gravar(sessao: Sessao): Promise<void>
  apagar(): Promise<void>
}

const FOLGA_DE_RENOVACAO_MS = 5 * 60_000
const INTERVALO_DE_VALIDACAO_MS = 60 * 60_000

/** Uma conta da Twitch conectada ao programa, com o login sempre em dia. */
export class ContaTwitch {
  #estado: EstadoDaConta = { tipo: 'desconectada' }
  #sessao: Sessao | null = null
  #renovacao: Promise<string> | null = null
  #login: AbortController | null = null
  #validacao: NodeJS.Timeout | undefined
  /** Logins feitos antes de o programa falar no chat não têm essa permissão. */
  #podeFalar = true

  readonly #twitch: LoginDaTwitch
  readonly #cofre: Cofre
  readonly #buscarNome: (acesso: string, id: string) => Promise<string>
  readonly #aoMudar: (estado: EstadoDaConta) => void

  constructor(opcoes: {
    twitch: LoginDaTwitch
    cofre: Cofre
    buscarNome: (acesso: string, id: string) => Promise<string>
    aoMudar: (estado: EstadoDaConta) => void
  }) {
    this.#twitch = opcoes.twitch
    this.#cofre = opcoes.cofre
    this.#buscarNome = opcoes.buscarNome
    this.#aoMudar = opcoes.aoMudar
  }

  get estado(): EstadoDaConta {
    return this.#estado
  }

  /** Retoma o login guardado da última vez. */
  async restaurar(): Promise<void> {
    const sessao = await this.#cofre.ler()
    if (!sessao) return
    this.#sessao = sessao
    await this.#validar()
    // Sem internet a validação não conclui; a conta continua valendo até a Twitch dizer que não.
    if (this.#sessao) this.#entrar(this.#sessao.usuario)
  }

  /** Volta assim que há um código para mostrar. A autorização continua em segundo plano. */
  async conectar(): Promise<void> {
    this.cancelarLogin()
    const login = new AbortController()
    this.#login = login
    let pedido
    try {
      pedido = await this.#twitch.pedirCodigo(login.signal)
    } catch (erro) {
      if (login.signal.aborted) return
      this.#login = null
      throw erro
    }
    if (login.signal.aborted) return
    const { codigo, endereco, expiraEm } = pedido
    this.#mudar({ tipo: 'aguardando', codigo, endereco, expiraEm })

    void this.#twitch
      .esperarAutorizacao(pedido, login.signal)
      .then((chaves) => this.#concluirLogin(chaves, login.signal))
      .catch((erro: unknown) => {
        if (login.signal.aborted) return
        this.#login = null
        const aviso = erro instanceof Error ? erro.message : 'Não foi possível conectar a conta.'
        this.#desistirDoLogin(aviso)
      })
  }

  cancelarLogin(): void {
    if (!this.#login) return
    this.#login.abort()
    this.#login = null
    this.#desistirDoLogin()
  }

  async desconectar(): Promise<void> {
    const sessao = this.#sessao
    this.#sessao = null
    clearInterval(this.#validacao)
    this.#mudar({ tipo: 'desconectada' })
    await this.#cofre.apagar()
    // O login já foi esquecido aqui. Avisar a Twitch é uma cortesia que pode falhar sem internet.
    if (sessao) await this.#twitch.revogar(sessao.acesso).catch(() => undefined)
  }

  async obterAcesso(): Promise<string> {
    const sessao = this.#exigirSessao()
    if (sessao.expiraEm - Date.now() > FOLGA_DE_RENOVACAO_MS) return sessao.acesso
    return this.renovarAcesso(sessao.acesso)
  }

  /** `recusado` é o acesso que a Twitch não aceitou. Evita renovar duas vezes pelo mesmo motivo. */
  async renovarAcesso(recusado: string): Promise<string> {
    const sessao = this.#exigirSessao()
    if (sessao.acesso !== recusado) return sessao.acesso
    this.#renovacao ??= this.#renovar(sessao).finally(() => {
      this.#renovacao = null
    })
    return this.#renovacao
  }

  encerrar(): void {
    this.#login?.abort()
    clearInterval(this.#validacao)
  }

  async #renovar(sessao: Sessao): Promise<string> {
    try {
      const chaves = await this.#twitch.renovar(sessao.renovacao)
      // A conta pode ter sido desconectada enquanto a Twitch respondia.
      if (this.#sessao !== sessao) throw new LoginRecusado('A conta foi desconectada.')
      this.#sessao = { ...chaves, usuario: sessao.usuario }
      await this.#cofre.gravar(this.#sessao)
      return chaves.acesso
    } catch (erro) {
      if (erro instanceof LoginRecusado && this.#sessao === sessao) {
        this.#sessao = null
        clearInterval(this.#validacao)
        await this.#cofre.apagar()
        this.#mudar({ tipo: 'expirada', usuario: sessao.usuario })
      }
      throw erro
    }
  }

  async #concluirLogin(chaves: Chaves, cancelar: AbortSignal): Promise<void> {
    const validado = await this.#twitch.validar(chaves.acesso)
    if (!validado) throw new Error('A Twitch não reconheceu o login. Tente de novo.')
    const { dono, permissoes } = validado
    const nome = await this.#buscarNome(chaves.acesso, dono.id).catch(() => dono.login)
    if (cancelar.aborted) return
    this.#login = null
    this.#podeFalar = permissoes.includes(PERMISSAO_DE_FALAR)
    this.#sessao = { ...chaves, usuario: { ...dono, nome } }
    await this.#cofre.gravar(this.#sessao)
    this.#entrar(this.#sessao.usuario)
  }

  /** Quem só estava refazendo o login, para dar uma permissão a mais, continua conectado. */
  #desistirDoLogin(aviso?: string): void {
    if (this.#sessao) this.#entrar(this.#sessao.usuario)
    else this.#mudar(aviso ? { tipo: 'desconectada', aviso } : { tipo: 'desconectada' })
  }

  #entrar(usuario: UsuarioDaTwitch): void {
    clearInterval(this.#validacao)
    // A Twitch exige que programas com login aberto confiram o acesso de hora em hora.
    this.#validacao = setInterval(() => void this.#validar(), INTERVALO_DE_VALIDACAO_MS)
    this.#mudar({ tipo: 'conectada', usuario, podeFalar: this.#podeFalar })
  }

  async #validar(): Promise<void> {
    const acesso = this.#sessao?.acesso
    if (!acesso) return
    try {
      const validado =
        (await this.#twitch.validar(acesso)) ??
        (await this.#twitch.validar(await this.renovarAcesso(acesso)))
      if (validado) this.#podeFalar = validado.permissoes.includes(PERMISSAO_DE_FALAR)
    } catch {
      // Login recusado já virou "expirada" em #renovar. Falha de rede fica para a próxima vez.
    }
  }

  #exigirSessao(): Sessao {
    if (!this.#sessao) throw new LoginRecusado('Conecte a conta da Twitch.')
    return this.#sessao
  }

  #mudar(estado: EstadoDaConta): void {
    this.#estado = estado
    this.#aoMudar(estado)
  }
}
