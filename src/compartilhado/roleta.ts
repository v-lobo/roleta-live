import type { Trocas } from './monstros'
import {
  descreverPremio,
  RITMO_INICIAL,
  type Fase,
  type Participante,
  type Ritmo,
  type Sorteio,
  type TipoDeRoleta
} from './sorteio'

export type TamanhoDaRoleta = 'pequena' | 'grande' | 'gigante'

export const TAMANHOS_DA_ROLETA: { valor: TamanhoDaRoleta; nome: string }[] = [
  { valor: 'pequena', nome: 'Pequena' },
  { valor: 'grande', nome: 'Grande' },
  { valor: 'gigante', nome: 'Gigante' }
]

/** Quanto a roda e a faixa crescem. O que fica ao lado delas não muda. */
export const ESCALAS: Record<TamanhoDaRoleta, Record<TipoDeRoleta, number>> = {
  pequena: { roda: 1, faixa: 1 },
  grande: { roda: 1.3, faixa: 1.12 },
  gigante: { roda: 1.6, faixa: 1.2 }
}

export const RAIO_DA_RODA = 421
const LARGURA_DO_DESENHO = 1600
const ALTURA_DO_DESENHO = 900
const LARGURA_DA_LISTA = 420

/**
 * O espaço que tudo ocupa, em pixels do desenho. Uma roda maior aumenta o desenho, que depois é
 * reduzido para caber na fonte do OBS: assim nada é cortado.
 */
export function medirDesenho(roleta: TipoDeRoleta, tamanho: TamanhoDaRoleta, comLista: boolean) {
  /** O que a roda ganha à esquerda e, na metade, em cima e embaixo. */
  const sobra = roleta === 'roda' ? 2 * RAIO_DA_RODA * (ESCALAS[tamanho].roda - 1) : 0
  /** O espaço da lista de participantes, à direita. */
  const lista = comLista ? LARGURA_DA_LISTA : 0
  return {
    sobra,
    lista,
    largura: LARGURA_DO_DESENHO + sobra + lista,
    altura: ALTURA_DO_DESENHO + sobra
  }
}

/** A fonte do OBS em que o cartão aparece do mesmo tamanho que na roleta pequena em 1280 por 720. */
export function medirFonte(roleta: TipoDeRoleta, tamanho: TamanhoDaRoleta, comLista: boolean) {
  const { largura, altura } = medirDesenho(roleta, tamanho, comLista)
  const escala = 1280 / LARGURA_DO_DESENHO
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) }
}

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
  roleta: TipoDeRoleta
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
    roleta: sorteio.roleta,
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
