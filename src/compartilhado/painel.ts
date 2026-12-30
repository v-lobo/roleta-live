import type { ConfiguracaoDoSorteio, Sorteio } from './sorteio'

export interface UsuarioDaTwitch {
  id: string
  login: string
  nome: string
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

export interface EstadoDoPainel {
  conta: EstadoDaConta
  chat: EstadoDoChat
  servidor: EstadoDoServidor
  sorteio: Sorteio | null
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
  girar(): Promise<Resposta>
  encerrarSorteio(): Promise<Resposta>
}

export interface PonteDoPainel extends Acoes {
  lerEstado(): Promise<EstadoDoPainel>
  /** Devolve a função que cancela a escuta. */
  aoMudar(ouvinte: (estado: EstadoDoPainel) => void): () => void
}

export const CANAL_DO_ESTADO = 'estado'
export const CANAL_LER_ESTADO = 'ler-estado'
export const CANAL_DE_ACAO = 'acao'
