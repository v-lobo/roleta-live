import '../ranking/ranking.css'
import { useEffect, useRef, useState } from 'react'
import type { EstadoDosMonstros } from '../../compartilhado/monstros'
import { acharIntervalo, type Periodo } from '../../compartilhado/periodo'
import type { Criterio } from '../../compartilhado/ranking'
import type { Vitoria } from '../../compartilhado/vitorias'
import { Visor } from '../pixels/Visor'
import { contarPaginas, Mural } from '../ranking/Mural'
import { Podio, type CenaDoPodio } from '../ranking/Podio'
import { Opcoes } from './Opcoes'
import { useConsulta } from './useConsulta'
import { useTelaCheia } from './useTelaCheia'

const QUADROS: { valor: Criterio | 'especiais'; nome: string }[] = [
  { valor: 'KK', nome: 'KK' },
  { valor: 'DD', nome: 'DD' },
  { valor: 'vitorias', nome: 'Vitórias' },
  { valor: 'especiais', nome: 'Especiais' }
]
const PERIODOS: { valor: Periodo; nome: string }[] = [
  { valor: 'diario', nome: 'Diário' },
  { valor: 'semanal', nome: 'Semanal' },
  { valor: 'mensal', nome: 'Mensal' },
  { valor: 'geral', nome: 'All time' }
]

type Cena = { tipo: 'podio'; podio: CenaDoPodio } | { tipo: 'mural'; vitorias: Vitoria[] }

/** Nulo quando não há para onde ir naquela direção. */
interface Vizinhos {
  anterior: (() => void) | null
  seguinte: (() => void) | null
}

/** O mesmo quadro aparece no painel e, em tela cheia, na live. */
export function Rankings({
  versao,
  hoje,
  monstros
}: {
  versao: number
  /** O dia do bloco aberto, que pode ter começado ontem. */
  hoje: string
  monstros: EstadoDosMonstros
}) {
  const [quadro, setQuadro] = useState<Criterio | 'especiais'>('KK')
  const [periodo, setPeriodo] = useState<Periodo>('semanal')
  /** Um dia do período escolhido. Nulo acompanha o período atual. */
  const [dia, setDia] = useState<string | null>(null)
  const [paginaEscolhida, setPagina] = useState(0)
  const vitrine = useRef<HTMLElement>(null)
  const { cheia, mexendo, alternar, aoMoverMouse } = useTelaCheia(vitrine)

  const atual = acharIntervalo(periodo, hoje)
  const intervalo = acharIntervalo(periodo, dia ?? hoje)
  // A cena leva junto o que foi consultado, para o título nunca ser de um período e o pódio de outro.
  const cena = useConsulta<Cena>(async () => {
    if (quadro === 'especiais') return { tipo: 'mural', vitorias: await window.pokeroleta.lerMural() }
    const ranking = await window.pokeroleta.lerRanking(quadro, intervalo)
    return { tipo: 'podio', podio: { criterio: quadro, periodo, intervalo, ranking } }
  }, [quadro, periodo, intervalo?.de, versao])

  const paginas = cena?.tipo === 'mural' ? contarPaginas(cena.vitorias) : 1
  const pagina = Math.min(paginaEscolhida, paginas - 1)

  const acharVizinhos = (): Vizinhos => {
    if (cena?.tipo === 'mural') {
      return {
        anterior: pagina > 0 ? () => setPagina(pagina - 1) : null,
        seguinte: pagina < paginas - 1 ? () => setPagina(pagina + 1) : null
      }
    }
    if (!cena || !atual || !intervalo) return { anterior: null, seguinte: null }
    const { anterior } = cena.podio.ranking
    // Dá para voltar ao período atual mesmo que ninguém tenha vencido nele ainda.
    const seguinte = cena.podio.ranking.seguinte ?? (intervalo.ate < hoje ? hoje : null)
    const irPara = (novo: string) => setDia(novo < atual.de ? novo : null)
    return {
      anterior: anterior === null ? null : () => irPara(anterior),
      seguinte: seguinte === null ? null : () => irPara(seguinte)
    }
  }
  const { anterior, seguinte } = acharVizinhos()

  useEffect(() => {
    if (!cheia) return
    const teclar = (evento: KeyboardEvent) => {
      const ir = { ArrowLeft: anterior, ArrowRight: seguinte }[evento.key]
      if (ir === undefined) return
      // As setas também trocariam a opção marcada nos controles.
      evento.preventDefault()
      ir?.()
    }
    addEventListener('keydown', teclar)
    return () => removeEventListener('keydown', teclar)
  })

  const deQue = quadro === 'especiais' ? 'Página' : 'Período'
  return (
    <main
      ref={vitrine}
      className={`vitrine ${mexendo ? '' : 'quieta'}`}
      onPointerMove={aoMoverMouse}
    >
      <div className="barra" role="toolbar" aria-label="O que mostrar">
        <Opcoes rotulo="Ranking" opcoes={QUADROS} valor={quadro} mudar={setQuadro} />
        {quadro !== 'especiais' && (
          <Opcoes rotulo="Período" opcoes={PERIODOS} valor={periodo} mudar={setPeriodo} />
        )}
        {(quadro === 'especiais' || periodo !== 'geral') && (
          <div className="vizinhos">
            <button
              aria-label={`${deQue} anterior`}
              disabled={!anterior}
              onClick={() => anterior?.()}
            >
              ‹
            </button>
            <button
              aria-label={`${deQue} seguinte`}
              disabled={!seguinte}
              onClick={() => seguinte?.()}
            >
              ›
            </button>
          </div>
        )}
        <button onClick={alternar}>{cheia ? 'Sair da tela cheia' : 'Tela cheia'}</button>
      </div>
      <div className="palco">
        <Visor largura={480} altura={270} className="salao">
          {/* A chave repete a animação ao entrar na tela cheia e a cada troca de período. */}
          {cena?.tipo === 'podio' && (
            <Podio
              key={`${cheia} ${cena.podio.criterio} ${cena.podio.periodo} ${cena.podio.intervalo?.de}`}
              cena={cena.podio}
              monstros={monstros}
            />
          )}
          {cena?.tipo === 'mural' && (
            <Mural key={`${cheia} ${pagina}`} vitorias={cena.vitorias} pagina={pagina} />
          )}
        </Visor>
      </div>
    </main>
  )
}
