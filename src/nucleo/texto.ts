/** Deixa iguais dois textos que a pessoa digitou querendo dizer o mesmo. */
export function normalizar(texto: string): string {
  // Extensões de chat somam caracteres invisíveis para repetir a mesma mensagem.
  return texto
    .normalize('NFC')
    .replace(/[\p{Cf}\p{Cn}]/gu, '')
    .trim()
    .toLocaleLowerCase('pt-BR')
}
