import { LIMITES } from '../../compartilhado/sorteio'
import { EscolhaDaRoleta } from './EscolhaDaRoleta'
import type { Editar } from './FormularioDoSorteio'
import type { RascunhoDeSorteio } from './rascunho'

const PRAZOS = [15, 20, 30, 45, 60, 90, 120]

export function Regras({ rascunho, editar }: { rascunho: RascunhoDeSorteio; editar: Editar }) {
  const { regras } = rascunho
  const mudar = (mudanca: Partial<RascunhoDeSorteio['regras']>) =>
    editar({ regras: { ...regras, ...mudanca } })

  return (
    <section className="regras" aria-label="Regras">
      <div>
        <h2>Quem pode entrar</h2>
        <div className="regra">
          <label className="marcar">
            <input
              type="checkbox"
              checked={regras.soSeguidores}
              onChange={(e) => mudar({ soSeguidores: e.target.checked })}
            />
            Só seguidores
          </label>
          <label className={regras.soSeguidores ? undefined : 'desligada'}>
            há pelo menos{' '}
            <input
              type="number"
              aria-label="Dias mínimos de follow"
              min={LIMITES.diasDeFollow.minimo}
              max={LIMITES.diasDeFollow.maximo}
              disabled={!regras.soSeguidores}
              value={regras.diasDeFollow}
              onChange={(e) => mudar({ diasDeFollow: e.target.value })}
            />{' '}
            dias
          </label>
        </div>
        <div className="regra">
          <label className="marcar">
            <input
              type="checkbox"
              checked={regras.soSubs}
              onChange={(e) => mudar({ soSubs: e.target.checked })}
            />
            Só subs
          </label>
        </div>
        <div className="regra">
          <label className="marcar">
            <input
              type="checkbox"
              checked={regras.moderadoresParticipam}
              onChange={(e) => mudar({ moderadoresParticipam: e.target.checked })}
            />
            Moderadores podem participar
          </label>
        </div>
        <div className="regra">
          <label className="marcar">
            <input
              type="checkbox"
              checked={regras.donoParticipa}
              onChange={(e) => mudar({ donoParticipa: e.target.checked })}
            />
            Dono do canal pode participar
          </label>
        </div>
        <div className="regra">
          <label className="marcar">
            <input
              type="checkbox"
              checked={regras.umaVitoriaPorBloco}
              onChange={(e) => mudar({ umaVitoriaPorBloco: e.target.checked })}
            />
            Impedir quem já venceu no bloco
          </label>
        </div>
      </div>
      <div>
        <h2>Giro e resgate</h2>
        <div className="regra">
          <label className={`marcar ${regras.umaVitoriaPorBloco ? 'desligada' : ''}`}>
            <input
              type="checkbox"
              disabled={regras.umaVitoriaPorBloco}
              checked={regras.vencedorContinua && !regras.umaVitoriaPorBloco}
              onChange={(e) => mudar({ vencedorContinua: e.target.checked })}
            />
            Quem vence continua no sorteio
          </label>
        </div>
        <label className={`regra ${regras.soSubs ? 'desligada' : ''}`}>
          <span>Chance dos subs</span>
          <span className="multiplicador">
            <input
              type="range"
              min={LIMITES.multiplicadorDeSub.minimo}
              max={LIMITES.multiplicadorDeSub.maximo}
              disabled={regras.soSubs}
              value={regras.multiplicadorDeSub}
              onChange={(e) => mudar({ multiplicadorDeSub: Number(e.target.value) })}
            />
            <output>{regras.multiplicadorDeSub}x</output>
          </span>
        </label>
        <label className="regra">
          <span>Prazo para resgatar</span>
          <select
            value={regras.segundosParaResgatar}
            onChange={(e) => mudar({ segundosParaResgatar: Number(e.target.value) })}
          >
            {PRAZOS.map((segundos) => (
              <option key={segundos} value={segundos}>
                {segundos} segundos
              </option>
            ))}
          </select>
        </label>
        <EscolhaDaRoleta roleta={rascunho.roleta} mudar={(roleta) => editar({ roleta })} />
      </div>
    </section>
  )
}
