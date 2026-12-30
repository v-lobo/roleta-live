import { useId } from 'react'
import type { TipoDeRoleta } from '../../compartilhado/sorteio'

const ROLETAS: { valor: TipoDeRoleta; nome: string }[] = [
  { valor: 'roda', nome: 'Roda' },
  { valor: 'faixa', nome: 'Faixa' }
]

export function EscolhaDaRoleta({
  roleta,
  impedida = false,
  mudar
}: {
  roleta: TipoDeRoleta
  impedida?: boolean
  mudar: (roleta: TipoDeRoleta) => void
}) {
  const grupo = useId()
  return (
    <div className="regra" role="group" aria-label="Roleta no OBS">
      <span>Roleta no OBS</span>
      <div className={`opcoes ${impedida ? 'desligada' : ''}`}>
        {ROLETAS.map(({ valor, nome }) => (
          <label key={valor}>
            <input
              type="radio"
              name={grupo}
              disabled={impedida}
              checked={roleta === valor}
              onChange={() => mudar(valor)}
            />
            <span>{nome}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
