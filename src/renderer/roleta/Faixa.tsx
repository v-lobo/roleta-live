import { useLayoutEffect, useRef } from 'react'
import type { Fase } from '../../compartilhado/sorteio'

type Giro = Extract<Fase, { tipo: 'girando' }>

/** A posição vem do relógio, então recarregar a fonte no OBS não reinicia o giro. */
export function Faixa({ giro }: { giro: Giro }) {
  const trilho = useRef<HTMLOListElement>(null)

  useLayoutEffect(() => {
    let quadro = 0
    const desenhar = () => {
      const elemento = trilho.current
      const alvo = elemento?.children[giro.parada]
      if (!elemento || !(alvo instanceof HTMLElement)) return
      const progresso = Math.min(1, (Date.now() - giro.inicio) / (giro.fim - giro.inicio))
      const centroDoAlvo = alvo.offsetLeft + alvo.offsetWidth / 2
      elemento.style.transform = `translateX(${-centroDoAlvo * desacelerar(progresso)}px)`
      if (progresso < 1) quadro = requestAnimationFrame(desenhar)
    }
    desenhar()
    return () => cancelAnimationFrame(quadro)
  }, [giro])

  return (
    <div className="janela">
      <ol className="trilho" ref={trilho}>
        {giro.faixa.map((nome, posicao) => (
          <li key={posicao}>{nome}</li>
        ))}
      </ol>
      <span className="marcador" />
    </div>
  )
}

function desacelerar(progresso: number): number {
  return 1 - (1 - progresso) ** 4
}
