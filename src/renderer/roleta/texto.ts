/** Largura média de uma letra da Jersey 10, em relação à altura. */
export const LETRA = 0.44

/** A fonte só fica nítida em múltiplos de 10, então o texto que não cabe desce um degrau inteiro. */
export function escolherTamanho(texto: string, largura: number, maior: 20 | 30): string {
  for (let tamanho: number = maior; tamanho > 10; tamanho -= 10) {
    if (texto.length * tamanho * LETRA <= largura) return `t${tamanho}`
  }
  return 't10'
}
