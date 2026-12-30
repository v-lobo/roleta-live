import { descreverPremio, type Fase, type Sorteio } from './sorteio'

/** O que a fonte do OBS precisa saber para desenhar o sorteio. */
export interface CenaDaRoleta {
  id: string
  palavraChave: string
  premio: string
  horaDeGirar: number | null
  participantes: number
  /** Os últimos que entraram, do mais antigo para o mais novo. */
  chegaram: { id: string; nome: string }[]
  fase: Fase
  /** De 0 a 100. */
  volume: number
}

const CHEGADAS_NA_TELA = 6

export function montarCena(sorteio: Sorteio | null, volume: number): CenaDaRoleta | null {
  if (!sorteio) return null
  return {
    id: sorteio.id,
    palavraChave: sorteio.palavraChave,
    premio: descreverPremio(sorteio.premio),
    horaDeGirar: sorteio.horaDeGirar,
    participantes: sorteio.participantes.length,
    chegaram: sorteio.participantes.slice(-CHEGADAS_NA_TELA).map(({ id, nome }) => ({ id, nome })),
    fase: sorteio.fase,
    volume
  }
}
