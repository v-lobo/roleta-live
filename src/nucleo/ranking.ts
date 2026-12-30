import type { Colocado, Ranking } from '../compartilhado/ranking'

const COLOCADOS = 10

/** Recebe os totais já em ordem, do maior para o menor. */
export function classificar(
  totais: Omit<Colocado, 'posicao'>[]
): Pick<Ranking, 'colocados' | 'empatadosDeFora'> {
  const colocados = totais.slice(0, COLOCADOS).map((colocado) => ({
    posicao: totais.findIndex(({ total }) => total === colocado.total) + 1,
    ...colocado
  }))
  const ultimo = colocados.at(-1)
  const empatadosDeFora = totais
    .slice(COLOCADOS)
    .filter(({ total }) => total === ultimo?.total).length
  return { colocados, empatadosDeFora }
}
