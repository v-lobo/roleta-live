import { ORIGEM_DA_ROLETA } from '../../compartilhado/enderecos'
import {
  acharMonstro,
  type EstadoDosMonstros,
  type SpritesEmUso
} from '../../compartilhado/monstros'

/** O endereço muda a cada importação, para o navegador não repetir a imagem antiga. */
export function acharRetrato(posicao: number, { importadosEm }: SpritesEmUso): string {
  return `${ORIGEM_DA_ROLETA}/monstros/retratos/${posicao}.webp?em=${importadosEm ?? 0}`
}

/** O monstro de um viewer. */
export function Monstro({ viewer, monstros }: { viewer: string; monstros: EstadoDosMonstros }) {
  const { emUso, trocas } = monstros
  const posicao = acharMonstro(viewer, emUso.nomes, trocas)
  return <img className="monstro" alt="" src={acharRetrato(posicao, emUso)} />
}
