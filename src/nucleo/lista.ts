import type { LinhaDaLista, Total, Vitoria } from '../compartilhado/vitorias'

/**
 * Agrupa por vencedor as vitórias de um bloco e as pendências que vieram de outros.
 * Primeiro quem venceu no bloco, na ordem da primeira vitória, depois quem só tem pendência antiga.
 */
export function montarLista(vitorias: Vitoria[], idDoBloco: number): LinhaDaLista[] {
  const doBloco = (v: Vitoria) => v.bloco.id === idDoBloco
  const antigasPrimeiro = [...vitorias].sort((a, b) => a.em - b.em || a.id - b.id)
  const emOrdem = [
    ...antigasPrimeiro.filter(doBloco),
    ...antigasPrimeiro.filter((v) => !doBloco(v))
  ]

  return [...Map.groupBy(emOrdem, (v) => v.viewer.id).values()].map((dele) => {
    const noBloco = dele.filter(doBloco)
    const entregas = dele.flatMap((v) => v.entrega ?? [])
    return {
      viewer: dele[0]!.viewer,
      vitoriasNoBloco: noBloco.length,
      ganhoNoBloco: somar(noBloco),
      pendente: somar(dele.filter((v) => !v.entrega)),
      ultimaEntrega: entregas.sort((a, b) => b.em - a.em || b.id - a.id)[0] ?? null,
      vitorias: dele.sort((a, b) => b.em - a.em || b.id - a.id)
    }
  })
}

/** Soma em milésimos inteiros: 0,1 + 0,2 precisa dar 0,3. */
export function somar(vitorias: Vitoria[]): Total {
  const milesimos = { KK: 0, DD: 0 }
  const especiais: string[] = []
  for (const { premio } of vitorias) {
    if (premio.tipo === 'especial') especiais.push(premio.descricao)
    else milesimos[premio.moeda] += Math.round(premio.quantia * 1000)
  }
  return { KK: milesimos.KK / 1000, DD: milesimos.DD / 1000, especiais }
}
