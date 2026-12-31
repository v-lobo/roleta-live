import {
  calcularPeso,
  LIMITES,
  podeVencerDeNovo,
  RITMO_INICIAL,
  somarPesos,
  type Autor,
  type Barreira,
  type Casa,
  type ConfiguracaoDoSorteio,
  type Participante,
  type Regras,
  type Ritmo,
  type Sorteio,
  type TipoDeRoleta
} from '../compartilhado/sorteio'
import { conferirPremio } from './premio'
import { RegraViolada } from './regra-violada'
import { normalizar } from './texto'

/** Recebe n e devolve um inteiro de 0 a n - 1. */
export type Aleatorio = (n: number) => number

export const PAUSA_NO_FIM_MS = 2_000
const TAMANHO_DA_FAIXA = 60
const PARADA = 52
const FALAS_GUARDADAS = 5
const DIA_MS = 24 * 60 * 60_000

export function abrirSorteio(
  id: string,
  configuracao: ConfiguracaoDoSorteio,
  agora: number,
  teste = false
): Sorteio {
  const { palavraChave, premio, regras, roleta } = conferirConfiguracao(configuracao)
  return {
    id,
    teste,
    palavraChave,
    premio,
    regras,
    roleta,
    horaDeGirar: regras.segundosParaGirar ? agora + regras.segundosParaGirar * 1000 : null,
    participantes: [],
    vencedores: [],
    removidos: [],
    fase: { tipo: 'aberto' }
  }
}

/** A palavra-chave só vale no começo da mensagem, para comentários sobre ela não contarem. */
export function pedeEntrada(sorteio: Sorteio, texto: string): boolean {
  return normalizar(texto).split(/\s+/, 1)[0] === normalizar(sorteio.palavraChave)
}

/** O que dá para decidir sem perguntar nada à Twitch. */
export function acharBarreira(
  sorteio: Sorteio,
  autor: Autor,
  jaVenceuNoBloco = false
): Barreira | null {
  const { fase, participantes, vencedores, removidos, regras } = sorteio
  if (participantes.some((p) => p.id === autor.id)) return 'participando'
  // O sorteado está fora da lista, mas ainda responde pelo giro atual.
  if (ehSorteadoDaVez(sorteio, autor.id) && fase.tipo !== 'escapou') return 'participando'
  if (vencedores.some((p) => p.id === autor.id) && !podeVencerDeNovo(regras)) return 'venceu'
  if (removidos.includes(autor.id)) return 'removido'
  if (autor.dono && !regras.donoParticipa) return 'dono-do-canal'
  if (autor.moderador && !regras.moderadoresParticipam) return 'moderador'
  if (regras.umaVitoriaPorBloco && jaVenceuNoBloco) return 'venceu-no-bloco'
  if (regras.soSubs && !autor.sub) return 'nao-e-sub'
  return null
}

/** `seguiuEm` é nulo para quem não segue o canal. */
export function acharBarreiraDeFollow(
  regras: Regras,
  seguiuEm: number | null,
  agora: number
): Extract<Barreira, 'nao-segue' | 'follow-recente'> | null {
  if (!regras.soSeguidores) return null
  if (seguiuEm === null) return 'nao-segue'
  return agora - seguiuEm < regras.diasDeFollow * DIA_MS ? 'follow-recente' : null
}

export function entrar(sorteio: Sorteio, autor: Autor): Sorteio {
  if (acharBarreira(sorteio, autor)) return sorteio
  const { id, nome, sub } = autor
  return { ...sorteio, participantes: [...sorteio.participantes, { id, nome, sub }] }
}

export function remover(sorteio: Sorteio, id: string): Sorteio {
  if (!sorteio.participantes.some((p) => p.id === id)) return sorteio
  return {
    ...sorteio,
    participantes: sorteio.participantes.filter((p) => p.id !== id),
    removidos: [...sorteio.removidos, id]
  }
}

/** O sorteado sai da lista já no giro. Ele só volta se escapar e digitar a palavra-chave de novo. */
export function girar(
  sorteio: Sorteio,
  agora: number,
  aleatorio: Aleatorio,
  ritmo: Ritmo = RITMO_INICIAL
): Sorteio {
  const { fase, participantes, regras, roleta } = sorteio
  if (fase.tipo === 'girando') throw new RegraViolada('A roleta já está girando.')
  if (fase.tipo === 'resgate') throw new RegraViolada('Espere o resgate terminar para girar de novo.')
  if (participantes.length === 0) throw new RegraViolada('Ainda não há participantes para girar.')

  const total = somarPesos(participantes, regras)
  const escolher = () => acharPorPeso(participantes, regras, aleatorio(total))
  const sorteado = escolher()
  const criarCasa = (p: Participante): Casa => ({
    id: p.id,
    nome: p.nome,
    sub: p.sub,
    peso: calcularPeso(p, regras)
  })
  const naFaixa = () =>
    Array.from({ length: TAMANHO_DA_FAIXA }, (_, i) => (i === PARADA ? sorteado : escolher()))

  const freiaEm = agora + ritmo.segundosGirando * 1000
  const paraEm = freiaEm + ritmo.segundosFreando * 1000

  return {
    ...sorteio,
    participantes: participantes.filter((p) => p.id !== sorteado.id),
    fase: {
      tipo: 'girando',
      sorteado,
      chance: calcularPeso(sorteado, regras) / total,
      inicio: agora,
      freiaEm,
      paraEm,
      fim: paraEm + PAUSA_NO_FIM_MS,
      roleta,
      casas: (roleta === 'roda' ? participantes : naFaixa()).map(criarCasa),
      parada: roleta === 'roda' ? participantes.indexOf(sorteado) : PARADA,
      // Longe das bordas, para nunca parecer que parou na casa vizinha.
      encaixe: (10 + aleatorio(81)) / 100
    }
  }
}

/** Dá para trocar enquanto a roleta está parada, conforme a lista cresce. */
export function mudarRoleta(sorteio: Sorteio, roleta: TipoDeRoleta): Sorteio {
  if (sorteio.fase.tipo === 'girando') throw new RegraViolada('Espere a roleta parar para trocar.')
  return { ...sorteio, roleta: conferirRoleta(roleta) }
}

/** Durante um giro, vale a partir do seguinte: as chances daquele já foram definidas. */
export function mudarChanceDosSubs(sorteio: Sorteio, multiplicadorDeSub: number): Sorteio {
  return { ...sorteio, regras: conferirRegras({ ...sorteio.regras, multiplicadorDeSub }) }
}

export function pararRoleta(sorteio: Sorteio, agora: number): Sorteio {
  if (sorteio.fase.tipo !== 'girando') return sorteio
  const { sorteado, chance } = sorteio.fase
  const fim = agora + sorteio.regras.segundosParaResgatar * 1000
  return { ...sorteio, fase: { tipo: 'resgate', sorteado, chance, inicio: agora, fim } }
}

/** Durante o resgate, qualquer mensagem do sorteado serve. Depois dele, as falas só são mostradas. */
export function ouvirSorteado(sorteio: Sorteio, id: string, texto: string, agora: number): Sorteio {
  const { fase } = sorteio
  if (!ehSorteadoDaVez(sorteio, id)) return sorteio
  if (fase.tipo === 'resgate') return capturar(sorteio, [texto], agora)
  if (fase.tipo !== 'capturado' && fase.tipo !== 'escapou') return sorteio
  return { ...sorteio, fase: { ...fase, falas: [...fase.falas, texto].slice(-FALAS_GUARDADAS) } }
}

/** Também vale logo depois do prazo, para o streamer aceitar quem respondeu por pouco. */
export function confirmarResgate(sorteio: Sorteio, agora: number): Sorteio {
  const { fase } = sorteio
  if (fase.tipo === 'resgate') return capturar(sorteio, [], agora)
  if (fase.tipo === 'escapou') return capturar(sorteio, fase.falas, agora)
  throw new RegraViolada('Não há resgate para confirmar.')
}

export function esgotarResgate(sorteio: Sorteio, agora: number): Sorteio {
  if (sorteio.fase.tipo !== 'resgate') return sorteio
  const { sorteado, chance } = sorteio.fase
  return { ...sorteio, fase: { tipo: 'escapou', sorteado, chance, em: agora, falas: [] } }
}

/**
 * Continua um sorteio que estava aberto quando o programa fechou. Quem já tinha sido sorteado ganha
 * o prazo inteiro de novo, porque pode ter respondido enquanto ninguém lia o chat.
 */
export function retomar(sorteio: Sorteio, agora: number): Sorteio {
  if (sorteio.fase.tipo === 'girando') return pararRoleta(sorteio, agora)
  if (sorteio.fase.tipo !== 'resgate') return sorteio
  const fim = agora + sorteio.regras.segundosParaResgatar * 1000
  return { ...sorteio, fase: { ...sorteio.fase, inicio: agora, fim } }
}

function capturar(sorteio: Sorteio, falas: string[], em: number): Sorteio {
  const { fase } = sorteio
  if (fase.tipo !== 'resgate' && fase.tipo !== 'escapou') return sorteio
  const { sorteado, chance } = fase
  // Quem escapou pode já ter voltado para a lista quando o streamer confirma.
  const outros = sorteio.participantes.filter((p) => p.id !== sorteado.id)
  return {
    ...sorteio,
    participantes: podeVencerDeNovo(sorteio.regras) ? [...outros, sorteado] : outros,
    vencedores: [...sorteio.vencedores, sorteado],
    fase: { tipo: 'capturado', sorteado, chance, em, falas }
  }
}

function ehSorteadoDaVez({ fase }: Sorteio, id: string): boolean {
  return fase.tipo !== 'aberto' && fase.sorteado.id === id
}

function acharPorPeso(participantes: Participante[], regras: Regras, ponto: number): Participante {
  let restante = ponto
  for (const participante of participantes) {
    restante -= calcularPeso(participante, regras)
    if (restante < 0) return participante
  }
  throw new Error('O ponto sorteado passou da soma dos pesos.')
}

export function conferirConfiguracao(configuracao: ConfiguracaoDoSorteio): ConfiguracaoDoSorteio {
  return {
    palavraChave: conferirPalavraChave(configuracao.palavraChave),
    premio: conferirPremio(configuracao.premio),
    regras: conferirRegras(configuracao.regras),
    roleta: conferirRoleta(configuracao.roleta)
  }
}

/** Uma configuração guardada antes de existir a escolha fica com a roda. */
function conferirRoleta(roleta: TipoDeRoleta | undefined): TipoDeRoleta {
  return roleta === 'faixa' ? 'faixa' : 'roda'
}

function conferirPalavraChave(palavraChave: string): string {
  const limpa = palavraChave.trim()
  if (!normalizar(limpa)) throw new RegraViolada('Escolha a palavra-chave do sorteio.')
  if (/\s/.test(limpa)) throw new RegraViolada('A palavra-chave não pode ter espaços.')
  if (limpa.length > 30) throw new RegraViolada('A palavra-chave pode ter até 30 caracteres.')
  return limpa
}

function conferirRegras(regras: Regras): Regras {
  const conferir = (campo: keyof typeof LIMITES, nome: string): number => {
    const { minimo, maximo } = LIMITES[campo]
    const valor = regras[campo]
    if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
      throw new RegraViolada(`${nome} precisa ser um número inteiro de ${minimo} a ${maximo}.`)
    }
    return valor
  }
  return {
    soSeguidores: Boolean(regras.soSeguidores),
    soSubs: Boolean(regras.soSubs),
    umaVitoriaPorBloco: Boolean(regras.umaVitoriaPorBloco),
    vencedorContinua: Boolean(regras.vencedorContinua),
    donoParticipa: Boolean(regras.donoParticipa),
    moderadoresParticipam: Boolean(regras.moderadoresParticipam),
    diasDeFollow: conferir('diasDeFollow', 'O tempo de follow em dias'),
    multiplicadorDeSub: conferir('multiplicadorDeSub', 'A chance dos subs'),
    segundosParaGirar: conferir('segundosParaGirar', 'O cronômetro em segundos'),
    segundosParaResgatar: conferir('segundosParaResgatar', 'O prazo de resgate em segundos')
  }
}
