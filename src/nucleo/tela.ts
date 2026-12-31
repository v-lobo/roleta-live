import {
  LIMITES_DO_RITMO,
  TAMANHOS_DA_ROLETA,
  type TelaDaRoleta
} from '../compartilhado/roleta'
import type { Ritmo } from '../compartilhado/sorteio'
import { RegraViolada } from './regra-violada'

export function conferirTela({ ritmo, tamanho, mostrarParticipantes }: TelaDaRoleta): TelaDaRoleta {
  if (!TAMANHOS_DA_ROLETA.some(({ valor }) => valor === tamanho)) {
    throw new RegraViolada('Escolha o tamanho da roleta.')
  }
  const conferir = (campo: keyof Ritmo, nome: string): number => {
    const { minimo, maximo } = LIMITES_DO_RITMO[campo]
    const valor = ritmo[campo]
    if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
      throw new RegraViolada(`${nome} vai de ${minimo} a ${maximo} segundos.`)
    }
    return valor
  }
  return {
    ritmo: {
      segundosGirando: conferir('segundosGirando', 'O tempo girando'),
      segundosFreando: conferir('segundosFreando', 'O tempo desacelerando')
    },
    tamanho,
    mostrarParticipantes: Boolean(mostrarParticipantes)
  }
}
