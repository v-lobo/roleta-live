import type { TamanhoDaRoleta } from '../../compartilhado/roleta'

/** O espaço da lista de participantes, à direita do desenho de 1600 por 900. */
const LARGURA_DA_LISTA = 420

/**
 * Como o desenho cabe na fonte do OBS, em pixels do próprio desenho. O que sobra em volta continua
 * podendo ser usado pelas roletas maiores.
 */
export function enquadrar(comLista: boolean) {
  const lista = comLista ? LARGURA_DA_LISTA : 0
  const escala = Math.min(innerWidth / (1600 + lista), innerHeight / 900)
  return {
    escala,
    largura: innerWidth / escala,
    altura: innerHeight / escala,
    /** Quanto o meio da fonte fica à direita do meio do desenho. */
    desvio: lista / 2
  }
}

/** Quanto cada parte cresce. O que fica ao lado da roleta continua do mesmo tamanho. */
export const ESCALAS: Record<TamanhoDaRoleta, { roda: number; faixa: number; arena: number }> = {
  pequena: { roda: 1, faixa: 1, arena: 1 },
  grande: { roda: 1.3, faixa: 1.12, arena: 1.12 },
  gigante: { roda: 1.7, faixa: 1.24, arena: 1.25 }
}
