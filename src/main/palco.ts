import { randomInt, randomUUID } from 'node:crypto'
import type { Acontecimento } from '../compartilhado/mensagens'
import type { Barrado, Portaria } from '../compartilhado/painel'
import type {
  Autor,
  ConfiguracaoDoSorteio,
  Participante,
  Premio,
  Ritmo,
  Sorteio,
  TipoDeRoleta
} from '../compartilhado/sorteio'
import { RegraViolada } from '../nucleo/regra-violada'
import {
  abrirSorteio,
  acharBarreira,
  acharBarreiraDeFollow,
  confirmarResgate,
  entrar,
  esgotarResgate,
  girar,
  mudarChanceDosSubs,
  mudarRoleta,
  ouvirSorteado,
  pararRoleta,
  pedeEntrada,
  remover,
  retomar,
  type Aleatorio
} from '../nucleo/sorteio'
import { ConferenteDeFollows, type BuscarFollow } from './conferente'
import { criarParticipantesFalsos } from './participantes-falsos'

const ENTRADA_DOS_FALSOS_MS = 3_000
const RESPOSTA_DO_FALSO_MS = 4_000
const MAXIMO_DE_FALSOS = 500

/** Conduz o sorteio em andamento: quem entra, quando a roleta para e quando o resgate acaba. */
export class Palco {
  #sorteio: Sorteio | null = null
  /** A única coisa com hora marcada: a parada da roleta ou o fim do resgate. */
  #hora: NodeJS.Timeout | undefined
  #teste: { chegada: NodeJS.Timeout; resposta: NodeJS.Timeout | undefined; giros: number } | null =
    null
  #conferente: { fila: ConferenteDeFollows; parar: AbortController } | null = null
  #conferindo = new Set<string>()
  #barrados = new Map<string, Barrado>()

  readonly #aoMudar: () => void
  readonly #buscarFollow: BuscarFollow
  readonly #acharImpedimento: (id: string) => 'bloqueado' | 'bot' | null
  readonly #jaVenceuNoBloco: (id: string) => boolean
  readonly #aoEntrar: (participante: Participante, idDoSorteio: string) => void
  readonly #aoVencer: (vencedor: Participante, premio: Premio) => void
  readonly #aoAcontecer: (acontecimento: Acontecimento, sorteio: Sorteio) => void
  readonly #aleatorio: Aleatorio

  constructor(opcoes: {
    aoMudar: () => void
    buscarFollow: BuscarFollow
    /** Contas que não entram em sorteio nenhum. */
    acharImpedimento: (id: string) => 'bloqueado' | 'bot' | null
    jaVenceuNoBloco: (id: string) => boolean
    /** Só para sorteios de verdade, inclusive para quem volta depois de escapar. */
    aoEntrar: (participante: Participante, idDoSorteio: string) => void
    /** Só para sorteios de verdade, no momento em que o resgate é confirmado. */
    aoVencer: (vencedor: Participante, premio: Premio) => void
    /** Também só para sorteios de verdade: é o que vira mensagem no chat. */
    aoAcontecer: (acontecimento: Acontecimento, sorteio: Sorteio) => void
    aleatorio?: Aleatorio
  }) {
    this.#aoMudar = opcoes.aoMudar
    this.#buscarFollow = opcoes.buscarFollow
    this.#acharImpedimento = opcoes.acharImpedimento
    this.#jaVenceuNoBloco = opcoes.jaVenceuNoBloco
    this.#aoEntrar = opcoes.aoEntrar
    this.#aoVencer = opcoes.aoVencer
    this.#aoAcontecer = opcoes.aoAcontecer
    this.#aleatorio = opcoes.aleatorio ?? ((n) => randomInt(n))
  }

  get sorteio(): Sorteio | null {
    return this.#sorteio
  }

  get portaria(): Portaria {
    return { conferindo: this.#conferindo.size, barrados: [...this.#barrados.values()] }
  }

  abrir(configuracao: ConfiguracaoDoSorteio): void {
    this.#exigirPalcoLivre()
    const sorteio = abrirSorteio(randomUUID(), configuracao, Date.now())
    this.#abrirPortaria()
    this.#trocar(sorteio)
    this.#anunciar('aberto')
  }

  /** Continua o sorteio que estava aberto quando o programa fechou. */
  retomar(guardado: Sorteio): void {
    this.#exigirPalcoLivre()
    const sorteio = retomar(guardado, Date.now())
    this.#abrirPortaria()
    this.#trocar(sorteio)
    this.#vigiarResgate()
  }

  abrirTeste(configuracao: ConfiguracaoDoSorteio, quantos: number): void {
    this.#exigirPalcoLivre()
    if (!Number.isInteger(quantos) || quantos < 1 || quantos > MAXIMO_DE_FALSOS) {
      throw new RegraViolada(`O teste aceita de 1 a ${MAXIMO_DE_FALSOS} participantes.`)
    }
    const sorteio = abrirSorteio(randomUUID(), configuracao, Date.now(), true)
    const falsos = criarParticipantesFalsos(quantos, sorteio.regras.soSubs, this.#aleatorio)
    const chegada = setInterval(() => {
      const falso = falsos.shift()
      if (falso && this.#sorteio) this.#trocar(entrar(this.#sorteio, falso))
      else clearInterval(chegada)
    }, ENTRADA_DOS_FALSOS_MS / quantos)
    this.#teste = { chegada, resposta: undefined, giros: 0 }
    this.#trocar(sorteio)
  }

  receberMensagem(autor: Autor, texto: string): void {
    const sorteio = this.#sorteio
    if (!sorteio || sorteio.teste) return
    this.#ouvir(autor.id, texto)
    if (pedeEntrada(sorteio, texto)) this.#receberNaPorta(autor)
  }

  girar(ritmo?: Ritmo): void {
    const girando = girar(this.#exigirSorteio(), Date.now(), this.#aleatorio, ritmo)
    this.#trocar(girando)
    if (girando.fase.tipo === 'girando') {
      this.#marcarHora(girando.fase.fim, () => this.#abrirResgate())
    }
  }

  mudarRoleta(roleta: TipoDeRoleta): void {
    this.#trocar(mudarRoleta(this.#exigirSorteio(), roleta))
  }

  mudarChanceDosSubs(multiplicador: number): void {
    this.#trocar(mudarChanceDosSubs(this.#exigirSorteio(), multiplicador))
  }

  confirmarResgate(): void {
    this.#capturar(confirmarResgate(this.#exigirSorteio(), Date.now()))
  }

  remover(id: string): void {
    this.#barrados.delete(id)
    if (this.#sorteio) this.#trocar(remover(this.#sorteio, id))
  }

  encerrar(): void {
    this.#anunciar('encerrado')
    this.parar()
    this.#trocar(null)
  }

  /** Desliga os relógios e as consultas sem encerrar o sorteio, para o programa poder fechar. */
  parar(): void {
    this.#desmarcarHora()
    clearInterval(this.#teste?.chegada)
    this.#teste = null
    this.#conferente?.parar.abort()
    this.#conferente = null
    this.#conferindo.clear()
    this.#barrados.clear()
  }

  #abrirPortaria(): void {
    const parar = new AbortController()
    this.#conferente = { fila: new ConferenteDeFollows(this.#buscarFollow, parar.signal), parar }
  }

  #abrirResgate(): void {
    if (!this.#sorteio) return
    this.#trocar(pararRoleta(this.#sorteio, Date.now()))
    this.#vigiarResgate()
    this.#anunciar('sorteado')
  }

  #vigiarResgate(): void {
    const fase = this.#sorteio?.fase
    if (fase?.tipo !== 'resgate') return
    this.#marcarHora(fase.fim, () => {
      if (!this.#sorteio) return
      this.#trocar(esgotarResgate(this.#sorteio, Date.now()))
      this.#anunciar('escapou')
    })
    this.#responderPeloFalso(fase.sorteado.id)
  }

  /** No teste, um sorteado responde e o seguinte deixa escapar, para o streamer ver os dois finais. */
  #responderPeloFalso(id: string): void {
    if (!this.#teste) return
    this.#teste.giros += 1
    if (this.#teste.giros % 2 === 0) return
    this.#teste.resposta = setTimeout(() => this.#ouvir(id, 'cheguei!'), RESPOSTA_DO_FALSO_MS)
  }

  #ouvir(id: string, texto: string): void {
    if (!this.#sorteio) return
    const depois = ouvirSorteado(this.#sorteio, id, texto, Date.now())
    const resgatou = this.#sorteio.fase.tipo === 'resgate' && depois.fase.tipo === 'capturado'
    if (resgatou) this.#capturar(depois)
    else this.#trocar(depois)
  }

  /** Registra a vitória antes de mostrar a captura: se o registro falhar, o resgate continua aberto. */
  #capturar(capturado: Sorteio): void {
    const vencedor = capturado.vencedores.at(-1)
    if (vencedor && !capturado.teste) this.#aoVencer(vencedor, capturado.premio)
    this.#desmarcarHora()
    this.#trocar(capturado)
    this.#anunciar('capturado')
  }

  #anunciar(acontecimento: Acontecimento): void {
    if (this.#sorteio && !this.#sorteio.teste) this.#aoAcontecer(acontecimento, this.#sorteio)
  }

  #receberNaPorta(autor: Autor): void {
    const sorteio = this.#sorteio
    if (!sorteio || this.#conferindo.has(autor.id)) return
    const impedimento = this.#acharImpedimento(autor.id)
    if (impedimento) return this.#barrar(autor, impedimento)
    const barreira = acharBarreira(sorteio, autor, this.#jaVenceuNoBloco(autor.id))
    if (barreira === 'participando' || barreira === 'venceu' || barreira === 'removido') return
    if (barreira) return this.#barrar(autor, barreira)
    // Ninguém segue o próprio canal.
    if (!sorteio.regras.soSeguidores || autor.dono) return this.#deixarEntrar(autor)
    void this.#conferirFollow(sorteio, autor)
  }

  async #conferirFollow(sorteio: Sorteio, autor: Autor): Promise<void> {
    const conferente = this.#conferente
    if (!conferente) return
    this.#conferindo.add(autor.id)
    this.#aoMudar()
    let motivo: Barrado['motivo'] | null
    try {
      const seguiuEm = await conferente.fila.conferir(autor.id)
      motivo = acharBarreiraDeFollow(sorteio.regras, seguiuEm, Date.now())
    } catch {
      motivo = 'sem-conferencia'
    }
    // O sorteio pode ter sido encerrado enquanto a Twitch respondia.
    if (conferente.parar.signal.aborted) return
    this.#conferindo.delete(autor.id)
    if (motivo) this.#barrar(autor, motivo)
    else this.#deixarEntrar(autor)
  }

  #deixarEntrar(autor: Autor): void {
    // A pessoa pode ter sido bloqueada durante a conferência.
    const impedimento = this.#acharImpedimento(autor.id)
    if (impedimento) return this.#barrar(autor, impedimento)
    this.#barrados.delete(autor.id)
    if (this.#sorteio) {
      this.#trocar(entrar(this.#sorteio, autor))
      this.#aoEntrar(autor, this.#sorteio.id)
    }
    this.#aoMudar()
  }

  #barrar({ id, nome }: Participante, motivo: Barrado['motivo']): void {
    this.#barrados.set(id, { id, nome, motivo })
    this.#aoMudar()
  }

  #marcarHora(quando: number, fazer: () => void): void {
    this.#desmarcarHora()
    this.#hora = setTimeout(fazer, quando - Date.now())
  }

  #desmarcarHora(): void {
    clearTimeout(this.#hora)
    clearTimeout(this.#teste?.resposta)
  }

  #exigirSorteio(): Sorteio {
    if (!this.#sorteio) throw new RegraViolada('Abra um sorteio primeiro.')
    return this.#sorteio
  }

  #exigirPalcoLivre(): void {
    if (this.#sorteio) throw new RegraViolada('Encerre o sorteio atual antes de abrir outro.')
  }

  #trocar(sorteio: Sorteio | null): void {
    if (sorteio === this.#sorteio) return
    this.#sorteio = sorteio
    this.#aoMudar()
  }
}
