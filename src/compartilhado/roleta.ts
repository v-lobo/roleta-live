import { descreverPremio, type Fase, type Sorteio } from './sorteio'

/** O que a fonte do OBS precisa saber para desenhar o sorteio. */
export interface CenaDaRoleta {
  id: string
  palavraChave: string
  premio: string
  horaDeGirar: number | null
  participantes: number
  fase: Fase
}

export function montarCena(sorteio: Sorteio | null): CenaDaRoleta | null {
  if (!sorteio) return null
  return {
    id: sorteio.id,
    palavraChave: sorteio.palavraChave,
    premio: descreverPremio(sorteio.premio),
    horaDeGirar: sorteio.horaDeGirar,
    participantes: sorteio.participantes.length,
    fase: sorteio.fase
  }
}
