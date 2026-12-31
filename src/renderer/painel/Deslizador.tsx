import { useEffect, useState } from 'react'

/** Um controle deslizante que só grava ao ser solto, para não gravar cada ponto do caminho. */
export function Deslizador({
  rotulo,
  valor,
  limites,
  impedido = false,
  descrever,
  gravar
}: {
  rotulo: string
  valor: number
  limites: { minimo: number; maximo: number }
  impedido?: boolean
  descrever: (valor: number) => string
  gravar: (valor: number) => void
}) {
  const [escolhido, setEscolhido] = useState(valor)
  useEffect(() => setEscolhido(valor), [valor])

  const soltar = () => {
    if (escolhido !== valor) gravar(escolhido)
  }

  return (
    <label className={`regra ${impedido ? 'desligada' : ''}`}>
      <span>{rotulo}</span>
      <span className="multiplicador">
        <input
          type="range"
          min={limites.minimo}
          max={limites.maximo}
          disabled={impedido}
          value={escolhido}
          onChange={(e) => setEscolhido(Number(e.target.value))}
          onPointerUp={soltar}
          onKeyUp={soltar}
          onBlur={soltar}
        />
        <output>{descrever(escolhido)}</output>
      </span>
    </label>
  )
}
