import type { ReactNode } from 'react'
import {
  LIMITES_DO_RITMO,
  medirFonte,
  TAMANHOS_DA_ROLETA,
  type TelaDaRoleta
} from '../../compartilhado/roleta'
import type { TipoDeRoleta } from '../../compartilhado/sorteio'
import { Deslizador } from './Deslizador'
import { EscolhaDaRoleta } from './EscolhaDaRoleta'
import { Opcoes } from './Opcoes'
import type { Pedir } from './Painel'
import { VolumeDaRoleta } from './VolumeDaRoleta'

const descreverSegundos = (segundos: number) => `${segundos} s`

/** Como a roleta aparece no OBS. Vale para todos os sorteios e pode mudar no meio de um. */
export function AjustesDaRoleta({
  roleta,
  girando = false,
  tela,
  volume,
  mudarRoleta,
  pedir,
  children
}: {
  roleta: TipoDeRoleta
  girando?: boolean
  tela: TelaDaRoleta
  volume: number
  mudarRoleta: (roleta: TipoDeRoleta) => void
  pedir: Pedir
  /** O que mais dá para ajustar neste momento. */
  children?: ReactNode
}) {
  const { ritmo, tamanho, mostrarParticipantes } = tela
  const fonte = medirFonte(roleta, tamanho, mostrarParticipantes)
  const fonteInicial = medirFonte(roleta, 'pequena', false)
  const mudar = (mudanca: Partial<TelaDaRoleta>) =>
    void pedir(window.pokeroleta.mudarTela(mudanca))

  return (
    <section className="ajustes-da-roleta" aria-label="Ajustes da roleta">
      <h2>Ajustes da roleta</h2>
      {children}
      <EscolhaDaRoleta roleta={roleta} impedida={girando} mudar={mudarRoleta} />
      <div className="regra">
        <span>Tamanho</span>
        <Opcoes
          rotulo="Tamanho da roleta"
          opcoes={TAMANHOS_DA_ROLETA}
          valor={tamanho}
          mudar={(novo) => mudar({ tamanho: novo })}
        />
      </div>
      <Deslizador
        rotulo="Tempo girando"
        valor={ritmo.segundosGirando}
        limites={LIMITES_DO_RITMO.segundosGirando}
        descrever={descreverSegundos}
        gravar={(segundosGirando) => mudar({ ritmo: { ...ritmo, segundosGirando } })}
      />
      <Deslizador
        rotulo="Tempo desacelerando"
        valor={ritmo.segundosFreando}
        limites={LIMITES_DO_RITMO.segundosFreando}
        descrever={descreverSegundos}
        gravar={(segundosFreando) => mudar({ ritmo: { ...ritmo, segundosFreando } })}
      />
      <VolumeDaRoleta volume={volume} pedir={pedir} />
      <div className="regra">
        <label className="marcar">
          <input
            type="checkbox"
            checked={mostrarParticipantes}
            onChange={(e) => mudar({ mostrarParticipantes: e.target.checked })}
          />
          Mostrar a lista de participantes no OBS
        </label>
      </div>
      {girando && <p className="apoio">Os tempos valem a partir do próximo giro.</p>}
      {fonte.largura !== fonteInicial.largura && (
        <p className="apoio">
          Com estes ajustes, use {fonte.largura} de largura e {fonte.altura} de altura na fonte do
          OBS. Em uma fonte menor nada é cortado, mas tudo diminui para caber.
        </p>
      )}
    </section>
  )
}
