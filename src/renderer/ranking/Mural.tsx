import type { CSSProperties } from 'react'
import { descreverPremio } from '../../compartilhado/sorteio'
import { descreverData, descreverOrigem, type Vitoria } from '../../compartilhado/vitorias'
import pokebola from '../pixels/imagens/pokebola.png'
import { escolherTamanho } from '../pixels/texto'

const POR_PAGINA = 6
const LARGURA_DO_PREMIO = 180

export function contarPaginas(vitorias: Vitoria[]): number {
  return Math.max(1, Math.ceil(vitorias.length / POR_PAGINA))
}

export function Mural({ vitorias, pagina }: { vitorias: Vitoria[]; pagina: number }) {
  const paginas = contarPaginas(vitorias)
  return (
    <div className="mural">
      <div className="caixa titulo-do-ranking">
        <strong className="t20">Mural de especiais</strong>
        <span>{paginas > 1 ? `Página ${pagina + 1} de ${paginas}` : 'Itens e Pokémon'}</span>
      </div>
      {vitorias.length === 0 ? (
        <p className="caixa ranking-vazio">Ninguém ganhou um prêmio especial ainda.</p>
      ) : (
        <ol aria-label="Prêmios especiais">
          {vitorias
            .slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)
            .map(({ id, premio, viewer, bloco, origem }, i) => (
              <li
                key={id}
                className="caixa"
                style={{ '--espera': `${i * 120}ms` } as CSSProperties}
              >
                <img src={pokebola} alt="" />
                <div>
                  <strong
                    className={escolherTamanho(descreverPremio(premio), LARGURA_DO_PREMIO, 20)}
                  >
                    {descreverPremio(premio)}
                  </strong>
                  <em>{viewer.nome}</em>
                  <span>
                    {descreverData(bloco.data)} · {descreverOrigem(origem)}
                  </span>
                </div>
              </li>
            ))}
        </ol>
      )}
    </div>
  )
}
