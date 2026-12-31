import { useState } from 'react'
import { mudarVolume, tocar } from '../sons'
import type { Pedir } from './Painel'

export function VolumeDaRoleta({ volume, pedir }: { volume: number; pedir: Pedir }) {
  const [escolhido, setEscolhido] = useState(volume)

  const mover = (novo: number) => {
    setEscolhido(novo)
    mudarVolume(novo)
  }
  // O áudio leva um instante para ligar, então precisa estar pronto antes do clique em "Ouvir".
  const preparar = () => mudarVolume(escolhido)
  // Só ao soltar o controle, para não gravar cada ponto do caminho.
  const gravar = () => {
    if (escolhido !== volume) void pedir(window.pokeroleta.gravarVolume(escolhido))
  }

  return (
    <div className="regra" onPointerEnter={preparar} onFocus={preparar}>
      <span>Som da roleta</span>
      <span className="multiplicador">
        <button className="discreto" disabled={escolhido === 0} onClick={() => tocar('captura')}>
          Ouvir
        </button>
        <input
          type="range"
          aria-label="Volume da roleta"
          min={0}
          max={100}
          step={5}
          value={escolhido}
          onChange={(e) => mover(Number(e.target.value))}
          onPointerUp={gravar}
          onKeyUp={gravar}
          onBlur={gravar}
        />
        <output>{escolhido === 0 ? 'Mudo' : `${escolhido}%`}</output>
      </span>
    </div>
  )
}
