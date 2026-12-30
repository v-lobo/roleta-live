import type { TipoDeRoleta } from '../../compartilhado/sorteio'
import { Opcoes } from './Opcoes'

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
  return (
    <div className="regra">
      <span>Roleta no OBS</span>
      <Opcoes
        rotulo="Roleta no OBS"
        opcoes={ROLETAS}
        valor={roleta}
        impedida={impedida}
        mudar={mudar}
      />
    </div>
  )
}
