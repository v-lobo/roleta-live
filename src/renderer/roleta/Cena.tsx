import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { descreverChance } from '../../compartilhado/sorteio'
import { Faixa } from './Faixa'

/** Visual provisório: a roleta com Pokémon entra na etapa 4. */
export function Cena({ cena }: { cena: CenaDaRoleta }) {
  const { fase, participantes } = cena

  if (fase.tipo === 'girando') {
    return (
      <div className="cena">
        <p className="etiqueta">Valendo {cena.premio}</p>
        <Faixa key={fase.inicio} giro={fase} />
      </div>
    )
  }

  if (fase.tipo === 'sorteado') {
    return (
      <div className="cena">
        <div className="caixa">
          <p>Sorteado para {cena.premio}</p>
          <strong>{fase.sorteado.nome}</strong>
          <p>com {descreverChance(fase.chance)} de chance!</p>
        </div>
      </div>
    )
  }

  return (
    <div className="cena">
      <div className="caixa">
        <p>Sorteio de {cena.premio}! Digite no chat:</p>
        <strong>{cena.palavraChave}</strong>
        <p>
          {participantes} {participantes === 1 ? 'participante' : 'participantes'}
        </p>
      </div>
    </div>
  )
}
