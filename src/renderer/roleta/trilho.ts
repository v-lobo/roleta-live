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
