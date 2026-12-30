import type { Premio } from '../compartilhado/sorteio'
import { RegraViolada } from './regra-violada'

export function conferirPremio(premio: Premio): Premio {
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
  if (quantia > 1_000_000) throw new RegraViolada('O valor do prêmio pode ir até 1 milhão.')
  if (moeda === 'DD' && !Number.isInteger(quantia)) {
    throw new RegraViolada('DD só aceita números inteiros.')
  }
  if (Math.abs(quantia * 1000 - Math.round(quantia * 1000)) > 1e-6) {
    throw new RegraViolada('KK aceita até 3 casas decimais.')
  }
  return { tipo: 'moeda', moeda, quantia }
}
