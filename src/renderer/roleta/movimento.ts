import type { Casa, Fase } from '../../compartilhado/sorteio'

export type FaseDeGiro = Extract<Fase, { tipo: 'girando' }>

const VOLTAS_POR_SEGUNDO = 3.2
const CARTOES_POR_SEGUNDO = 20
/** Com 4, a freada percorre um quarto do que a roleta andaria no mesmo tempo sem frear. */
const FORCA_DO_FREIO = 4

/** Quantos segundos a roleta levaria para fazer o mesmo caminho sem nunca frear. */
function medirPercurso({ inicio, freiaEm, paraEm }: FaseDeGiro): number {
  return (freiaEm - inicio + (paraEm - freiaEm) / FORCA_DO_FREIO) / 1000
}

/** De 0 a 1. Vem do relógio: recarregar a fonte no OBS não reinicia o giro. */
export function calcularAvanco(giro: FaseDeGiro, agora: number): number {
  const { inicio, freiaEm, paraEm } = giro
  const percurso = medirPercurso(giro) * 1000
  if (agora < freiaEm) return Math.max(0, agora - inicio) / percurso
  const freada = paraEm - freiaEm
  const resto = Math.max(0, paraEm - agora) / freada
  return 1 - (freada / FORCA_DO_FREIO / percurso) * resto ** FORCA_DO_FREIO
}

/** Em voltas, no sentido horário. A roda sai com o início da primeira casa no ponteiro. */
export function acharAngulo(giro: FaseDeGiro, avanco: number): number {
  const { casas, parada, encaixe } = giro
  const antes = somarCasas(casas.slice(0, parada))
  const alvo = (antes + encaixe * (casas[parada]?.peso ?? 0)) / somarCasas(casas)
  return avanco * (Math.max(1, Math.round(VOLTAS_POR_SEGUNDO * medirPercurso(giro))) - alvo)
}

/**
 * Em cartões, contados da borda esquerda do primeiro. A faixa dá a volta, então um giro longo passa
 * várias vezes por ela e a posição pode ser negativa.
 */
export function acharPosicao(giro: FaseDeGiro, avanco: number): number {
  return giro.parada + giro.encaixe - (1 - avanco) * CARTOES_POR_SEGUNDO * medirPercurso(giro)
}

/** O resto da divisão, também para números negativos. */
export function darVolta(numero: number, tamanho: number): number {
  return ((numero % tamanho) + tamanho) % tamanho
}

/** Qual casa está no ponteiro. */
export function acharCasa(giro: FaseDeGiro, avanco: number): number {
  // Contas com vírgula poderiam cair na casa vizinha bem na hora do resultado.
  if (avanco >= 1) return giro.parada
  const { casas } = giro
  if (giro.roleta === 'faixa') return darVolta(Math.floor(acharPosicao(giro, avanco)), casas.length)
  const angulo = acharAngulo(giro, avanco)
  let resto = (Math.ceil(angulo) - angulo) * somarCasas(casas)
  const casa = casas.findIndex(({ peso }) => (resto -= peso) < 0)
  return casa === -1 ? casas.length - 1 : casa
}

/** O intervalo mínimo entre dois nomes na placa. Mais rápido que isso, ninguém lê nem ouve. */
export const PAUSA_ENTRE_NOMES_MS = 90

/** Os instantes em que o ponteiro muda de casa, no mesmo passo em que a tela é desenhada. */
export function listarPassos(giro: FaseDeGiro): number[] {
  const passos: number[] = []
  let casa = acharCasa(giro, 0)
  let ultimo = Number.NEGATIVE_INFINITY
  for (let agora = giro.inicio; agora < giro.paraEm; agora += 1000 / 60) {
    if (agora - ultimo < PAUSA_ENTRE_NOMES_MS) continue
    const atual = acharCasa(giro, calcularAvanco(giro, agora))
    if (atual === casa) continue
    passos.push(agora)
    casa = atual
    ultimo = agora
  }
  return passos
}

export function somarCasas(casas: Casa[]): number {
  return casas.reduce((soma, { peso }) => soma + peso, 0)
}
