import { escolherPokemon } from '../../compartilhado/pokemon'

type Tamanho = 'grande' | 'icone'

export function acharImagem(tamanho: Tamanho, sorteio: string, participante: string): string {
  return `./pokemon/${tamanho}/${escolherPokemon(sorteio, participante)}.png`
}

export function Pokemon({
  tamanho,
  sorteio,
  participante,
  className
}: {
  tamanho: Tamanho
  sorteio: string
  participante: string
  className?: string
}) {
  return <img className={className} alt="" src={acharImagem(tamanho, sorteio, participante)} />
}
