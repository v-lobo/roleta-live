/** O motivo de uma falha em palavras que o streamer entenda. */
export function explicar(erro: unknown): string {
  // O fetch do Node descreve falhas de rede em inglês e sem explicação útil.
  const semRede = erro instanceof TypeError && erro.message === 'fetch failed'
  if (semRede || (erro instanceof Error && erro.name === 'TimeoutError')) {
    return 'Sem conexão com a Twitch. Confira a internet e tente de novo.'
  }
  return erro instanceof Error ? erro.message : 'Algo deu errado. Tente de novo.'
}
