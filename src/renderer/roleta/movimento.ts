import type { Casa, Fase } from '../../compartilhado/sorteio'

export type FaseDeGiro = Extract<Fase, { tipo: 'girando' }>

/** A roleta para um pouco antes do fim da fase, para dar tempo de ler o nome. */
const PAUSA_NO_FIM_MS = 900
const VOLTAS_DA_RODA = 8
/** Com três cartões antes do primeiro, a faixa já começa cheia. */
const COMECO_DA_FAIXA = 3.5

/** De 0 a 1, já desacelerando. Vem do relógio: recarregar a fonte no OBS não reinicia o giro. */
export function calcularAvanco({ inicio, fim }: FaseDeGiro, agora: number): number {
  const progresso = (agora - inicio) / (fim - PAUSA_NO_FIM_MS - inicio)
  return 1 - (1 - Math.min(1, Math.max(0, progresso))) ** 4
}

/** Em voltas, no sentido horário. A roda sai com o início da primeira casa no ponteiro. */
export function acharAngulo({ casas, parada, encaixe }: FaseDeGiro, avanco: number): number {
  const antes = somarCasas(casas.slice(0, parada))
  const alvo = (antes + encaixe * (casas[parada]?.peso ?? 0)) / somarCasas(casas)
  return avanco * (VOLTAS_DA_RODA - alvo)
}

/** Em cartões, contados da borda esquerda do primeiro. */
export function acharPosicao({ parada, encaixe }: FaseDeGiro, avanco: number): number {
  return COMECO_DA_FAIXA + avanco * (parada + encaixe - COMECO_DA_FAIXA)
}

/** Qual casa está no ponteiro. */
export function acharCasa(giro: FaseDeGiro, avanco: number): number {
  // Contas com vírgula poderiam cair na casa vizinha bem na hora do resultado.
  if (avanco >= 1) return giro.parada
  if (giro.roleta === 'faixa') return Math.floor(acharPosicao(giro, avanco))
  const { casas } = giro
  const angulo = acharAngulo(giro, avanco)
  let resto = (Math.ceil(angulo) - angulo) * somarCasas(casas)
  const casa = casas.findIndex(({ peso }) => (resto -= peso) < 0)
  return casa === -1 ? casas.length - 1 : casa
}

export function somarCasas(casas: Casa[]): number {
  return casas.reduce((soma, { peso }) => soma + peso, 0)
}
