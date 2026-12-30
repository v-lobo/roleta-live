import type { CSSProperties } from 'react'
import { descreverPeriodo, type Intervalo, type Periodo } from '../../compartilhado/periodo'
import { descreverPontos, type Criterio, type Ranking } from '../../compartilhado/ranking'
import { Confetes } from '../pixels/Confetes'
import { Pokemon } from '../pixels/Pokemon'
import { escolherTamanho } from '../pixels/texto'
import coroa from './imagens/coroa.png'

const TITULOS: Record<Criterio, string> = {
  KK: 'Ranking de KK',
  DD: 'Ranking de DD',
  vitorias: 'Ranking de vitórias'
}
const LUGARES_NO_PODIO = 3
const LARGURA_DO_NICK = 80
/** Cabe mais do que no nick, porque os algarismos são mais estreitos do que as letras. */
const LARGURA_DOS_PONTOS = 100
/** Fixo, para cada pessoa ter sempre o mesmo Pokémon em todos os rankings. */
const SORTEIO = 'ranking'
const ESPERA_POR_LINHA_MS = 150
const ESPERA_POR_DEGRAU_MS = 1_000

export interface CenaDoPodio {
  criterio: Criterio
  periodo: Periodo
  intervalo: Intervalo | null
  ranking: Ranking
}

/** Revela do último ao primeiro colocado. */
export function Podio({ cena }: { cena: CenaDoPodio }) {
  const { criterio, periodo, intervalo, ranking } = cena
  const { colocados, empatadosDeFora } = ranking
  const noPodio = colocados.slice(0, LUGARES_NO_PODIO)
  const naLista = colocados.slice(LUGARES_NO_PODIO)
  const esperaDoPodio = naLista.length * ESPERA_POR_LINHA_MS
  const esperaDoPrimeiro = esperaDoPodio + (noPodio.length - 1) * ESPERA_POR_DEGRAU_MS

  return (
    <div className="ranking" style={{ '--desde': `${esperaDoPrimeiro}ms` } as CSSProperties}>
      <div className="lado-do-podio">
        <div className="caixa titulo-do-ranking">
          <strong className="t20">{TITULOS[criterio]}</strong>
          <span>{descreverPeriodo(periodo, intervalo)}</span>
        </div>
        {noPodio.length === 0 ? (
          <p className="caixa ranking-vazio">{explicarVazio(criterio, intervalo)}</p>
        ) : (
          <ol className="podio" aria-label="Pódio">
            {noPodio.map(({ posicao, viewer, total }, i) => {
              const pontos = descreverPontos(criterio, total)
              const espera = esperaDoPodio + (noPodio.length - 1 - i) * ESPERA_POR_DEGRAU_MS
              return (
                <li
                  key={viewer.id}
                  className={`lugar-${posicao}`}
                  style={{ '--espera': `${espera}ms` } as CSSProperties}
                >
                  <div className="caixa placa-do-podio">
                    {posicao === 1 && <img src={coroa} alt="" />}
                    <strong className={escolherTamanho(viewer.nome, LARGURA_DO_NICK, 20)}>
                      {viewer.nome}
                    </strong>
                    <em className={escolherTamanho(pontos, LARGURA_DOS_PONTOS, 20)}>{pontos}</em>
                  </div>
                  <Pokemon tamanho="grande" sorteio={SORTEIO} participante={viewer.id} />
                  <div className="degrau t30">{posicao}</div>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {naLista.length > 0 && (
        <div className="caixa colocados">
          <ol start={LUGARES_NO_PODIO + 1} aria-label="Demais colocados">
            {naLista.map(({ posicao, viewer, total }, i) => {
              const espera = (naLista.length - 1 - i) * ESPERA_POR_LINHA_MS
              return (
                <li key={viewer.id} style={{ '--espera': `${espera}ms` } as CSSProperties}>
                  <span>{posicao}</span>
                  <Pokemon tamanho="icone" sorteio={SORTEIO} participante={viewer.id} />
                  <span>
                    <strong>{viewer.nome}</strong>
                    <em>{descreverPontos(criterio, total)}</em>
                  </span>
                </li>
              )
            })}
          </ol>
          {empatadosDeFora > 0 && (
            <p>
              {empatadosDeFora === 1 ? 'Mais 1 pessoa' : `Mais ${empatadosDeFora} pessoas`} com o
              mesmo total
            </p>
          )}
        </div>
      )}

      {noPodio.length > 0 && <Confetes quantos={40} largura={480} />}
    </div>
  )
}

function explicarVazio(criterio: Criterio, intervalo: Intervalo | null): string {
  const quem = criterio === 'vitorias' ? 'Ninguém venceu' : `Ninguém ganhou ${criterio}`
  return intervalo ? `${quem} neste período.` : `${quem} ainda.`
}
