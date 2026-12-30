import type { Barreira, ConfiguracaoDoSorteio, Sorteio } from './sorteio'

export interface Conta {
  id: string
  nome: string
}

export interface UsuarioDaTwitch extends Conta {
  login: string
}

export type EstadoDaConta =
  | { tipo: 'desconectada'; aviso?: string }
  | { tipo: 'aguardando'; codigo: string; endereco: string; expiraEm: number }
  | { tipo: 'conectada'; usuario: UsuarioDaTwitch }
  /** O login guardado deixou de valer e precisa ser refeito. */
  | { tipo: 'expirada'; usuario: UsuarioDaTwitch }

export type EstadoDoChat =
  | { tipo: 'parado' }
  | { tipo: 'conectando' }
  | { tipo: 'conectado' }
  | { tipo: 'reconectando'; motivo: string }
  | { tipo: 'recusado'; motivo: string }

export type EstadoDoServidor =
  | { tipo: 'iniciando' }
  | { tipo: 'no-ar'; endereco: string; fontesAbertas: number }
  | { tipo: 'falhou'; motivo: string }

export interface Barrado extends Conta {
  motivo: Exclude<Barreira, 'participando' | 'venceu' | 'removido'> | 'sem-conferencia'
}

/** Quem tentou entrar no sorteio atual e ainda não é participante. */
export interface Portaria {
  /** Pessoas cujo follow ainda está sendo consultado na Twitch. */
  conferindo: number
  barrados: Barrado[]
}

export interface EstadoDoPainel {
  conta: EstadoDaConta
  chat: EstadoDoChat
  servidor: EstadoDoServidor
  sorteio: Sorteio | null
  portaria: Portaria
  bloqueados: Conta[]
  /** A do último sorteio aberto, para o próximo começar igual. */
  ultimaConfiguracao: ConfiguracaoDoSorteio | null
}

export type Resposta = { ok: true } | { ok: false; erro: string }

/** O que o painel pode pedir ao programa. */
export interface Acoes {
  conectarConta(): Promise<Resposta>
  cancelarLogin(): Promise<Resposta>
  desconectarConta(): Promise<Resposta>
  abrirPaginaDeLogin(): Promise<Resposta>
  copiar(texto: string): Promise<Resposta>
  abrirSorteio(configuracao: ConfiguracaoDoSorteio): Promise<Resposta>
  /** Abre um sorteio de teste, com participantes falsos. */
  testarSorteio(configuracao: ConfiguracaoDoSorteio, participantes: number): Promise<Resposta>
  girar(): Promise<Resposta>
  confirmarResgate(): Promise<Resposta>
  encerrarSorteio(): Promise<Resposta>
  removerParticipante(id: string): Promise<Resposta>
  bloquearConta(conta: Conta): Promise<Resposta>
  bloquearNick(nick: string): Promise<Resposta>
  desbloquearConta(id: string): Promise<Resposta>
}

export const NOMES_DAS_ACOES = [
  'conectarConta',
  'cancelarLogin',
  'desconectarConta',
  'abrirPaginaDeLogin',
  'copiar',
  'abrirSorteio',
  'testarSorteio',
  'girar',
  'confirmarResgate',
  'encerrarSorteio',
  'removerParticipante',
  'bloquearConta',
  'bloquearNick',
  'desbloquearConta'
] as const satisfies (keyof Acoes)[]

export interface PonteDoPainel extends Acoes {
  lerEstado(): Promise<EstadoDoPainel>
  /** Devolve a função que cancela a escuta. */
  aoMudar(ouvinte: (estado: EstadoDoPainel) => void): () => void
}

export const CANAL_DO_ESTADO = 'estado'
export const CANAL_LER_ESTADO = 'ler-estado'
export const CANAL_DE_ACAO = 'acao'
