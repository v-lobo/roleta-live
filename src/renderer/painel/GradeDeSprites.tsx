import type { SpritesEmUso } from '../../compartilhado/monstros'
import { acharRetrato } from '../pixels/Monstro'

/** Todos os sprites em uso. Com `escolher`, cada um vira um botão. */
export function GradeDeSprites({
  rotulo,
  emUso,
  marcados,
  escolher
}: {
  rotulo: string
  emUso: SpritesEmUso
  /** As posições em destaque, a partir de 1. */
  marcados: number[]
  escolher?: (nome: string) => void
}) {
  return (
    <ol className="grade-de-sprites" aria-label={rotulo}>
      {emUso.nomes.map((nome, i) => {
        const marcado = marcados.includes(i + 1)
        const conteudo = (
          <>
            <img alt="" loading="lazy" src={acharRetrato(i + 1, emUso)} />
            {nome}
          </>
        )
        return (
          <li key={nome} className={marcado ? 'marcado' : undefined}>
            {escolher ? (
              <button
                aria-label={`Usar o sprite ${nome}`}
                aria-pressed={marcado}
                onClick={() => escolher(nome)}
              >
                {conteudo}
              </button>
            ) : (
              <span>{conteudo}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
