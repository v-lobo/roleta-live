import type {
  ConfiguracaoDoSorteio,
  Fase,
  Participante,
  Premio,
  Sorteio
} from '../compartilhado/sorteio'

/** Recebe n e devolve um inteiro de 0 a n - 1. */
export type Aleatorio = (n: number) => number

/** Um pedido que as regras do sorteio não permitem. A mensagem é mostrada ao streamer. */
export class RegraViolada extends Error {
  override name = 'RegraViolada'
}

export const DURACAO_DO_GIRO_MS = 8_000
const TAMANHO_DA_FAIXA = 60
const PARADA = 52

export function abrirSorteio(id: string, configuracao: ConfiguracaoDoSorteio): Sorteio {
  return {
    id,
    palavraChave: conferirPalavraChave(configuracao.palavraChave),
    premio: conferirPremio(configuracao.premio),
    participantes: [],
    fase: { tipo: 'aberto' }
  }
}

export function registrarMensagem(
  sorteio: Sorteio,
  autor: Participante,
  texto: string
): Sorteio {
  if (primeiraPalavra(texto) !== normalizar(sorteio.palavraChave)) return sorteio
  if (sorteio.participantes.some((p) => p.id === autor.id)) return sorteio
  return { ...sorteio, participantes: [...sorteio.participantes, autor] }
}

export function girar(sorteio: Sorteio, agora: number, aleatorio: Aleatorio): Sorteio {
  if (sorteio.fase.tipo === 'girando') throw new RegraViolada('A roleta já está girando.')

  // Quem saiu no giro anterior não concorre no próximo.
  const anterior = sorteio.fase.tipo === 'sorteado' ? sorteio.fase.sorteado.id : null
  const participantes = sorteio.participantes.filter((p) => p.id !== anterior)
  const sorteado = participantes[participantes.length ? aleatorio(participantes.length) : 0]
  if (!sorteado) throw new RegraViolada('Ainda não há participantes para girar.')

  const faixa = Array.from(
    { length: TAMANHO_DA_FAIXA },
    () => (participantes[aleatorio(participantes.length)] ?? sorteado).nome
  )
  faixa[PARADA] = sorteado.nome

  const fase: Fase = {
    tipo: 'girando',
    sorteado,
    chance: 1 / participantes.length,
    inicio: agora,
    fim: agora + DURACAO_DO_GIRO_MS,
    faixa,
    parada: PARADA
  }
  return { ...sorteio, participantes, fase }
}

export function pararRoleta(sorteio: Sorteio): Sorteio {
  if (sorteio.fase.tipo !== 'girando') return sorteio
  const { sorteado, chance } = sorteio.fase
  return { ...sorteio, fase: { tipo: 'sorteado', sorteado, chance } }
}

function conferirPalavraChave(palavraChave: string): string {
  const limpa = palavraChave.trim()
  if (!normalizar(limpa)) throw new RegraViolada('Escolha a palavra-chave do sorteio.')
  if (/\s/.test(limpa)) throw new RegraViolada('A palavra-chave não pode ter espaços.')
  if (limpa.length > 30) throw new RegraViolada('A palavra-chave pode ter até 30 caracteres.')
  return limpa
}

function conferirPremio(premio: Premio): Premio {
  if (premio.tipo === 'especial') {
    const descricao = premio.descricao.trim()
    if (!descricao) throw new RegraViolada('Descreva o prêmio especial.')
    if (descricao.length > 60) throw new RegraViolada('O prêmio especial pode ter até 60 caracteres.')
    return { tipo: 'especial', descricao }
  }
  const { moeda, quantia } = premio
  if (!Number.isFinite(quantia) || quantia <= 0) {
    throw new RegraViolada('O valor do prêmio precisa ser maior que zero.')
  }
  if (moeda === 'DD' && !Number.isInteger(quantia)) {
    throw new RegraViolada('DD só aceita números inteiros.')
  }
  if (Math.abs(quantia * 1000 - Math.round(quantia * 1000)) > 1e-6) {
    throw new RegraViolada('KK aceita até 3 casas decimais.')
  }
  return { tipo: 'moeda', moeda, quantia }
}

function primeiraPalavra(texto: string): string {
  return normalizar(texto).split(/\s+/, 1)[0] ?? ''
}

function normalizar(texto: string): string {
  // Extensões de chat somam caracteres invisíveis para repetir a mesma mensagem.
  return texto
    .normalize('NFC')
    .replace(/[\p{Cf}\p{Cn}]/gu, '')
    .trim()
    .toLocaleLowerCase('pt-BR')
}
