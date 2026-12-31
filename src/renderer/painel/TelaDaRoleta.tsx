import {
  LIMITES_DO_RITMO,
  TAMANHOS_DA_ROLETA,
  type TelaDaRoleta as Tela
} from '../../compartilhado/roleta'
import { Deslizador } from './Deslizador'
import { Opcoes } from './Opcoes'
import type { Pedir } from './Painel'

const descreverSegundos = (segundos: number) => `${segundos} s`

export function TelaDaRoleta({ tela, pedir }: { tela: Tela; pedir: Pedir }) {
  const { ritmo, tamanho, mostrarParticipantes } = tela
  const mudar = (mudanca: Partial<Tela>) => void pedir(window.pokeroleta.mudarTela(mudanca))

  return (
    <section aria-label="Roleta na tela">
      <h2>Roleta na tela</h2>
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
      <div className="regra">
        <span>Tamanho</span>
        <Opcoes
          rotulo="Tamanho da roleta"
          opcoes={TAMANHOS_DA_ROLETA}
          valor={tamanho}
          mudar={(novo) => mudar({ tamanho: novo })}
        />
      </div>
      <div className="regra">
        <label className="marcar">
          <input
            type="checkbox"
            checked={mostrarParticipantes}
            onChange={(e) => mudar({ mostrarParticipantes: e.target.checked })}
          />
          Mostrar a lista de participantes
        </label>
      </div>
      <p className="apoio">
        O tempo vale a partir do próximo giro. O resto muda na hora. Com a lista, use 1616 de largura
        e 720 de altura na fonte do OBS para o resto não diminuir.
      </p>
    </section>
  )
}
