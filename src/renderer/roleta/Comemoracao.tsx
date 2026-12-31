import type { CSSProperties } from 'react'
import type { Participante } from '../../compartilhado/sorteio'
import { Texto } from './Texto'

const CORES = ['#ffdc53', '#44ffe3', '#ff7a9c', '#8fb4ff', '#ffffff', '#8df07f']

/** O nome de quem venceu, piscando por cima da tela inteira. */
export function Comemoracao({ vencedor }: { vencedor: Participante }) {
  return (
    <div className="comemoracao">
      {Array.from({ length: 70 }, (_, i) => (
        <i
          key={i}
          // Números sem divisor em comum espalham os papéis sem formar fileiras.
          style={
            {
              left: `${(i * 37) % 100}%`,
              background: CORES[i % CORES.length],
              '--atraso': `${((i * 29) % 100) * 0.016}s`,
              '--queda': `${2.2 + ((i * 17) % 10) * 0.14}s`,
              '--vento': `${((i * 53) % 260) - 130}px`
            } as CSSProperties
          }
        />
      ))}
      <div className="fita">
        <Texto tamanho={210} altura={250} coroa={vencedor.sub}>
          {vencedor.nome}
        </Texto>
      </div>
    </div>
  )
}
