import type { Trocas } from './monstros'
import {
  descreverPremio,
  RITMO_INICIAL,
  type Fase,
  type Participante,
  type Ritmo,
  type Sorteio
} from './sorteio'

export type TamanhoDaRoleta = 'pequena' | 'grande' | 'gigante'

export const TAMANHOS_DA_ROLETA: { valor: TamanhoDaRoleta; nome: string }[] = [
  { valor: 'pequena', nome: 'Pequena' },
  { valor: 'grande', nome: 'Grande' },
  { valor: 'gigante', nome: 'Gigante' }
]

/** Como o streamer quer a roleta no OBS. */
export interface TelaDaRoleta {
  ritmo: Ritmo
  tamanho: TamanhoDaRoleta
  /** A lista de quem está participando, ao lado da roleta. */
  mostrarParticipantes: boolean
}

export const TELA_INICIAL: TelaDaRoleta = {
  ritmo: RITMO_INICIAL,
  tamanho: 'pequena',
  mostrarParticipantes: false
}

export const LIMITES_DO_RITMO = {
  segundosGirando: { minimo: 1, maximo: 60 },
  segundosFreando: { minimo: 2, maximo: 30 }
} as const

/** O que a fonte do OBS precisa saber para desenhar o sorteio. */
export interface CenaDaRoleta {
  id: string
  palavraChave: string
  premio: string
  horaDeGirar: number | null
  participantes: number
  /** Os últimos que entraram, do mais antigo para o mais novo. */
  chegaram: Participante[]
  /** Em ordem alfabética. Nula quando o streamer não quer a lista na tela. */
  lista: Participante[] | null
  fase: Fase
  tamanho: TamanhoDaRoleta
  /** De 0 a 100. */
  volume: number
  /** Só de quem aparece nesta cena. */
  trocas: Trocas
}

const CHEGADAS_NA_TELA = 6
const ordemAlfabetica = new Intl.Collator('pt-BR', { sensitivity: 'base' })

export function montarCena(
  sorteio: Sorteio | null,
  { tela, volume, trocas }: { tela: TelaDaRoleta; volume: number; trocas: Trocas }
): CenaDaRoleta | null {
  if (!sorteio) return null
  const { fase } = sorteio
  const chegaram = sorteio.participantes.slice(-CHEGADAS_NA_TELA)
  const aparecem = [
    ...chegaram,
    ...(fase.tipo === 'aberto' ? [] : [fase.sorteado]),
    ...(fase.tipo === 'girando' ? fase.casas : [])
  ]
  return {
    id: sorteio.id,
    palavraChave: sorteio.palavraChave,
    premio: descreverPremio(sorteio.premio),
    horaDeGirar: sorteio.horaDeGirar,
    participantes: sorteio.participantes.length,
    chegaram,
    lista: tela.mostrarParticipantes ? listar(sorteio) : null,
    fase,
    tamanho: tela.tamanho,
    volume,
    trocas: Object.fromEntries(
      aparecem.flatMap(({ id }) => {
        const monstro = trocas[id]
        return monstro === undefined ? [] : [[id, monstro]]
      })
    )
  }
}

/**
 * O sorteado sai dos participantes assim que a roleta começa a girar. Sumir da lista nessa hora, ou
 * mudar de lugar nela, contaria o resultado antes de a roleta parar.
 */
function listar({ participantes, fase }: Sorteio): Participante[] {
  const todos = fase.tipo === 'girando' ? [...participantes, fase.sorteado] : [...participantes]
  return todos.sort((a, b) => ordemAlfabetica.compare(a.nome, b.nome))
}
