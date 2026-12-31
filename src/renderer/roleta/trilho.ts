/** Metade de um cartão, com o contorno. */
const MEIO_CARTAO = 149
/** Até onde a faixa vai, a partir do meio. Logo depois vem a borda da tela ou a lista. */
const BORDA = 790
const TRECHO_QUE_ESMAECE = 60

// A projeção é a mesma no cartão de CSS e na miniatura que ele carrega.
export function projetar(distancia: number) {
  const curva = Math.min(1, Math.abs(distancia) / 3)
  return {
    x: distancia * (302 - 15 * Math.min(3, Math.abs(distancia))),
    y: -50 * curva,
    escala: 1 - 0.33 * curva,
    angulo: -Math.sign(distancia) * curva * 0.74
  }
}

/** Um cartão some aos poucos ao chegar na borda, em vez de aparecer cortado. */
export function acharOpacidade(distancia: number, escalaDaFaixa: number) {
  const { x, escala, angulo } = projetar(distancia)
  const ate = (Math.abs(x) + MEIO_CARTAO * escala * Math.cos(angulo)) * escalaDaFaixa
  return Math.min(1, Math.max(0, (BORDA - ate) / TRECHO_QUE_ESMAECE))
}
