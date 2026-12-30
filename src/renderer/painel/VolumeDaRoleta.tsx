import { useEffect, useState } from 'react'
import { mudarVolume, tocar } from '../sons'
import type { Pedir } from './Painel'

export function VolumeDaRoleta({ volume, pedir }: { volume: number; pedir: Pedir }) {
  const [escolhido, setEscolhido] = useState(volume)

  // O áudio leva um instante para ligar, então precisa estar pronto antes do clique em "Ouvir".
  useEffect(() => mudarVolume(escolhido), [escolhido])

  // Só ao soltar o controle, para não gravar cada ponto do caminho.
  const gravar = () => {
    if (escolhido !== volume) void pedir(window.pokeroleta.gravarVolume(escolhido))
  }

  return (
    <section>
      <h2>Som da roleta</h2>
      <div className="volume">
        <input
          type="range"
          aria-label="Volume da roleta"
          min={0}
          max={100}
          step={5}
          value={escolhido}
          onChange={(e) => setEscolhido(Number(e.target.value))}
          onPointerUp={gravar}
          onKeyUp={gravar}
          onBlur={gravar}
        />
        <output>{escolhido === 0 ? 'Mudo' : `${escolhido}%`}</output>
        <button disabled={escolhido === 0} onClick={() => tocar('captura')}>
          Ouvir
        </button>
      </div>
      <p className="apoio">Durante o sorteio, o som sai pelo OBS.</p>
    </section>
  )
}
