import type { Acontecimento, Mensagem, Mensagens, QuemFala } from './mensagens'
import type { Intervalo } from './periodo'
import type { Criterio, Ranking } from './ranking'
import type {
  Barreira,
  ConfiguracaoDoSorteio,
  Premio,
  Sorteio,
  TipoDeRoleta
} from './sorteio'
import type { Bloco, ListaDoBloco, Origem, Perfil, VencedorInformado, Vitoria } from './vitorias'

export interface Conta {
  id: string
  nome: string
}

export interface UsuarioDaTwitch extends Conta {
  login: string
}

/** O streamer sempre conecta a conta do canal. A do bot é opcional. */
export type QualConta = 'streamer' | 'bot'

export type EstadoDaConta =
  | { tipo: 'desconectada'; aviso?: string }
  | { tipo: 'aguardando'; codigo: string; endereco: string; expiraEm: number }
  /** `podeFalar` diz se a pessoa autorizou o programa a escrever no chat em nome dela. */
  | { tipo: 'conectada'; usuario: UsuarioDaTwitch; podeFalar: boolean }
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

export type EstadoDaAtualizacao =
  /** Não há de onde baixar: cada versão nova é instalada à mão. */
  | { tipo: 'desligada' }
  | { tipo: 'procurando' }
  | { tipo: 'em-dia' }
  /** Espera o bloco terminar para ser baixada. */
  | { tipo: 'encontrada'; versao: string }
  | { tipo: 'baixando'; versao: string; porcento: number }
  | { tipo: 'pronta'; versao: string }
  | { tipo: 'falhou'; motivo: string }

export interface Barrado extends Conta {
  motivo:
    | Exclude<Barreira, 'participando' | 'venceu' | 'removido'>
    | 'bloqueado'
    | 'bot'
    | 'sem-conferencia'
}

/** Quem tentou entrar no sorteio atual e ainda não é participante. */
export interface Portaria {
  /** Pessoas cujo follow ainda está sendo consultado na Twitch. */
  conferindo: number
  barrados: Barrado[]
}

export interface EstadoDoPainel {
  /** A do programa que está aberto. */
  versao: string
  atualizacao: EstadoDaAtualizacao
  conta: EstadoDaConta
  bot: EstadoDaConta
  chat: EstadoDoChat
  servidor: EstadoDoServidor
  /** O bloco aberto agora. */
  bloco: Bloco | null
  sorteio: Sorteio | null
  portaria: Portaria
  bloqueados: Conta[]
  atalhos: Premio[]
  mensagens: Mensagens
  /** Por que a última mensagem não saiu no chat. Nulo quando ela saiu. */
  falhaDaMensagem: string | null
  /** Dos sons da roleta, de 0 a 100. */
  volume: number
  /** A do último sorteio aberto, para o próximo começar igual. */
  ultimaConfiguracao: ConfiguracaoDoSorteio | null
  /** Muda sempre que um bloco, uma vitória ou uma entrega muda: hora de refazer as consultas. */
  versaoDosDados: number
}

export type Resposta = { ok: true } | { ok: false; erro: string }

/** O que o painel pode pedir ao programa. */
export interface Acoes {
  conectarConta(qual: QualConta): Promise<Resposta>
  cancelarLogin(qual: QualConta): Promise<Resposta>
  desconectarConta(qual: QualConta): Promise<Resposta>
  abrirPaginaDeLogin(qual: QualConta): Promise<Resposta>
  copiar(texto: string): Promise<Resposta>

  iniciarBloco(): Promise<Resposta>
  encerrarBloco(): Promise<Resposta>

  abrirSorteio(configuracao: ConfiguracaoDoSorteio): Promise<Resposta>
  /** Abre um sorteio de teste, com participantes falsos. */
  testarSorteio(configuracao: ConfiguracaoDoSorteio, participantes: number): Promise<Resposta>
  mudarRoleta(roleta: TipoDeRoleta): Promise<Resposta>
  girar(): Promise<Resposta>
  confirmarResgate(): Promise<Resposta>
  encerrarSorteio(): Promise<Resposta>
  removerParticipante(id: string): Promise<Resposta>

  bloquearConta(conta: Conta): Promise<Resposta>
  bloquearNick(nick: string): Promise<Resposta>
  desbloquearConta(id: string): Promise<Resposta>
  gravarAtalhos(atalhos: Premio[]): Promise<Resposta>
  mudarQuemFala(quemFala: QuemFala): Promise<Resposta>
  /** Só o que mudou. Duas edições seguidas não podem desfazer uma à outra. */
  mudarMensagem(acontecimento: Acontecimento, mudanca: Partial<Mensagem>): Promise<Resposta>
  /** Escreve uma mensagem de teste no chat, pela conta escolhida. */
  testarMensagem(): Promise<Resposta>
  gravarVolume(volume: number): Promise<Resposta>

  /** Registra vitórias informadas à mão: disputas externas ou algo que ficou esquecido. */
  registrarVitorias(
    idDoBloco: number,
    origem: Origem,
    vencedores: VencedorInformado[]
  ): Promise<Resposta>
  corrigirVitoria(id: number, vencedor: VencedorInformado): Promise<Resposta>
  anularVitoria(id: number): Promise<Resposta>
  entregar(idDoViewer: string): Promise<Resposta>
  desfazerEntrega(idDaEntrega: number): Promise<Resposta>

  procurarAtualizacao(): Promise<Resposta>
  /** Fecha o programa, instala a versão nova e abre de novo. */
  instalarAtualizacao(): Promise<Resposta>
}

export const NOMES_DAS_ACOES = [
  'conectarConta',
  'cancelarLogin',
  'desconectarConta',
  'abrirPaginaDeLogin',
  'copiar',
  'iniciarBloco',
  'encerrarBloco',
  'abrirSorteio',
  'testarSorteio',
  'mudarRoleta',
  'girar',
  'confirmarResgate',
  'encerrarSorteio',
  'removerParticipante',
  'bloquearConta',
  'bloquearNick',
  'desbloquearConta',
  'gravarAtalhos',
  'mudarQuemFala',
  'mudarMensagem',
  'testarMensagem',
  'gravarVolume',
  'registrarVitorias',
  'corrigirVitoria',
  'anularVitoria',
  'entregar',
  'desfazerEntrega',
  'procurarAtualizacao',
  'instalarAtualizacao'
] as const satisfies (keyof Acoes)[]

/** O que o painel pode perguntar ao programa sem mudar nada. */
export interface Consultas {
  lerEstado(): Promise<EstadoDoPainel>
  listarBlocos(): Promise<Bloco[]>
  lerLista(idDoBloco: number): Promise<ListaDoBloco>
  listarDisputas(): Promise<string[]>
  /** Quem já venceu alguma vez, do mais recente para o mais antigo. */
  listarVencedores(): Promise<Conta[]>
  lerVitoriasDoBloco(idDoBloco: number): Promise<Vitoria[]>
  lerPerfil(idDoViewer: string): Promise<Perfil | null>
  lerRanking(criterio: Criterio, intervalo: Intervalo | null): Promise<Ranking>
  /** Todas as vitórias com prêmio especial, da mais nova para a mais antiga. */
  lerMural(): Promise<Vitoria[]>
  sugerirContas(texto: string): Promise<Conta[]>
}

export const NOMES_DAS_CONSULTAS = [
  'lerEstado',
  'listarBlocos',
  'lerLista',
  'listarDisputas',
  'listarVencedores',
  'lerVitoriasDoBloco',
  'lerPerfil',
  'lerRanking',
  'lerMural',
  'sugerirContas'
] as const satisfies (keyof Consultas)[]

export interface PonteDoPainel extends Acoes, Consultas {
  /** Devolve a função que cancela a escuta. */
  aoMudar(ouvinte: (estado: EstadoDoPainel) => void): () => void
}

export const CANAL_DO_ESTADO = 'estado'
export const CANAL_DE_ACAO = 'acao'
export const CANAL_DE_CONSULTA = 'consulta'
