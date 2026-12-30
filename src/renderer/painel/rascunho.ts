import {
  REGRAS_INICIAIS,
  type ConfiguracaoDoSorteio,
  type Moeda,
  type Premio,
  type Regras,
  type TipoDeRoleta
} from '../../compartilhado/sorteio'

/** Um prêmio como o streamer o deixou, talvez pela metade. */
export interface RascunhoDePremio {
  tipo: Moeda | 'especial'
  quantia: string
  descricao: string
}

export interface RascunhoDeSorteio {
  palavraChave: string
  premio: RascunhoDePremio
  regras: Omit<Regras, 'diasDeFollow'> & { diasDeFollow: string }
  roleta: TipoDeRoleta
}

export function criarRascunhoDePremio(premio: Premio | null): RascunhoDePremio {
  if (premio?.tipo === 'especial') {
    return { tipo: 'especial', quantia: '', descricao: premio.descricao }
  }
  return {
    tipo: premio?.moeda ?? 'KK',
    quantia: premio ? String(premio.quantia).replace('.', ',') : '',
    descricao: ''
  }
}

export function criarRascunhoDeSorteio(ultima: ConfiguracaoDoSorteio | null): RascunhoDeSorteio {
  const regras = ultima?.regras ?? REGRAS_INICIAIS
  return {
    palavraChave: ultima?.palavraChave ?? '!pokebola',
    premio: criarRascunhoDePremio(ultima?.premio ?? null),
    regras: { ...regras, diasDeFollow: String(regras.diasDeFollow) },
    roleta: ultima?.roleta ?? 'roda'
  }
}

/** Devolve null enquanto falta algo para abrir o sorteio. */
export function lerSorteio(rascunho: RascunhoDeSorteio): ConfiguracaoDoSorteio | null {
  const premio = lerPremio(rascunho.premio)
  const palavraChave = rascunho.palavraChave.trim()
  if (!premio || !palavraChave) return null
  const diasDeFollow = Number(rascunho.regras.diasDeFollow || 0)
  const { roleta } = rascunho
  return { palavraChave, premio, regras: { ...rascunho.regras, diasDeFollow }, roleta }
}

export function lerPremio({ tipo, quantia, descricao }: RascunhoDePremio): Premio | null {
  if (tipo === 'especial') {
    return descricao.trim() ? { tipo: 'especial', descricao: descricao.trim() } : null
  }
  const limpa = quantia.trim()
  if (!/^\d+([.,]\d+)?$/.test(limpa)) return null
  const valor = Number(limpa.replace(',', '.'))
  return valor > 0 ? { tipo: 'moeda', moeda: tipo, quantia: valor } : null
}
