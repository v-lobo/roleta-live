/** Quantas imagens há em src/renderer/public/pokemon, numeradas a partir de 1. */
export const TOTAL_DE_POKEMON = 386

/**
 * Dá a cada participante um Pokémon que parece aleatório, mas é sempre o mesmo dentro do sorteio.
 * Assim a roleta, a captura e uma fonte recarregada no meio mostram a mesma imagem.
 */
export function escolherPokemon(
  idDoSorteio: string,
  idDoParticipante: string,
  total = TOTAL_DE_POKEMON
): number {
  let mistura = 2166136261
  for (const letra of `${idDoSorteio}/${idDoParticipante}`) {
    mistura = Math.imul(mistura ^ (letra.codePointAt(0) ?? 0), 16777619)
  }
  // Sem este último passo, IDs parecidos cairiam em Pokémon vizinhos.
  mistura = Math.imul(mistura ^ (mistura >>> 15), 2246822507)
  return ((mistura ^ (mistura >>> 13)) >>> 0) % total + 1
}
