import {
  REGRAS_INICIAIS,
  type ConfiguracaoDoSorteio,
  type Moeda,
  type Premio,
  type Regras
} from '../../compartilhado/sorteio'

/** O formulário como o streamer o deixou, inclusive com campos pela metade. */
export interface Rascunho {
  palavraChave: string
  tipo: Moeda | 'especial'
  quantia: string
  descricao: string
  regras: Omit<Regras, 'diasDeFollow'> & { diasDeFollow: string }
}

export function criarRascunho(ultima: ConfiguracaoDoSorteio | null): Rascunho {
  const premio = ultima?.premio
  const regras = ultima?.regras ?? REGRAS_INICIAIS
  return {
    palavraChave: ultima?.palavraChave ?? '!pokebola',
    tipo: premio?.tipo === 'especial' ? 'especial' : (premio?.moeda ?? 'KK'),
    quantia: premio?.tipo === 'moeda' ? String(premio.quantia).replace('.', ',') : '',
    descricao: premio?.tipo === 'especial' ? premio.descricao : '',
    regras: { ...regras, diasDeFollow: String(regras.diasDeFollow) }
  }
}

/** Devolve null enquanto falta algo para abrir o sorteio. */
export function lerRascunho(rascunho: Rascunho): ConfiguracaoDoSorteio | null {
  const premio = lerPremio(rascunho)
  const palavraChave = rascunho.palavraChave.trim()
  if (!premio || !palavraChave) return null
  const diasDeFollow = Number(rascunho.regras.diasDeFollow || 0)
  return { palavraChave, premio, regras: { ...rascunho.regras, diasDeFollow } }
}

export function lerPremio({ tipo, quantia, descricao }: Rascunho): Premio | null {
  if (tipo === 'especial') {
    return descricao.trim() ? { tipo: 'especial', descricao: descricao.trim() } : null
  }
  const limpa = quantia.trim()
  if (!/^\d+([.,]\d+)?$/.test(limpa)) return null
  const valor = Number(limpa.replace(',', '.'))
  return valor > 0 ? { tipo: 'moeda', moeda: tipo, quantia: valor } : null
}
