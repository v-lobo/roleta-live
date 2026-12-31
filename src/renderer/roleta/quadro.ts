import { ESCALAS, medirDesenho, RAIO_DA_RODA, type CenaDaRoleta } from '../../compartilhado/roleta'

/** A largura da arena em que o sorteado é capturado. */
const LARGURA_DA_ARENA = 702

type Vista = Pick<CenaDaRoleta, 'roleta' | 'tamanho' | 'lista'>

/** Como o desenho cabe na fonte do OBS, em pixels do próprio desenho. */
export function enquadrar(cena: Vista | null) {
  const { sobra, lista, ...desenho } = medirDesenho(
    cena?.roleta ?? 'roda',
    cena?.tamanho ?? 'pequena',
    Boolean(cena?.lista)
  )
  const escala = Math.min(innerWidth / desenho.largura, innerHeight / desenho.altura)
  return {
    escala,
    largura: innerWidth / escala,
    altura: innerHeight / escala,
    /** Quanto o meio da fonte fica à direita do meio do desenho da roleta pequena. */
    desvio: (lista - sobra) / 2,
    sobra
  }
}

export function mesmoQuadro(uma: Vista, outra: Vista): boolean {
  return (
    uma.roleta === outra.roleta &&
    uma.tamanho === outra.tamanho &&
    (uma.lista === null) === (outra.lista === null)
  )
}

/** A arena ocupa o mesmo espaço que a roda. Na faixa o desenho não aumenta, nem ela. */
export function acharEscalas({ roleta, tamanho }: Vista) {
  const roda = roleta === 'roda' ? ESCALAS[tamanho].roda : 1
  return {
    roda,
    faixa: ESCALAS[tamanho].faixa,
    arena: 1 + ((roda - 1) * 2 * RAIO_DA_RODA) / LARGURA_DA_ARENA
  }
}
