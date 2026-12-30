import type { Participante } from '../compartilhado/sorteio'
import type { Aleatorio } from '../nucleo/sorteio'

const COMECOS = [
  'Ana', 'Beto', 'Caio', 'Duda', 'Elisa', 'Fabi', 'Guto', 'Hugo', 'Isa', 'Joca', 'Kaio', 'Lari',
  'Mari', 'Nando', 'Otto', 'Paty', 'Rafa', 'Sofi', 'Theo', 'Vivi'
]
const FINS = [
  '', 'TV', '_gamer', 'Plays', 'DoGelo', '_shiny', 'Treinador', 'zinha', '_oficial', 'NoMato',
  'MestreDosGinasios'
]

export function criarParticipantesFalsos(
  quantos: number,
  soSubs: boolean,
  aleatorio: Aleatorio
): Participante[] {
  return Array.from({ length: quantos }, (_, i) => {
    const comeco = COMECOS[aleatorio(COMECOS.length)] ?? ''
    const fim = FINS[aleatorio(FINS.length)] ?? ''
    return { id: `teste-${i}`, nome: `${comeco}${fim}${i + 1}`, sub: soSubs || aleatorio(4) === 0 }
  })
}
