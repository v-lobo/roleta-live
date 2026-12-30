import { memo, useLayoutEffect, useRef, type RefObject } from 'react'
import { Pokemon } from '../pixels/Pokemon'
import type { Pintor } from './Giro'
import { acharPosicao, type FaseDeGiro } from './movimento'

/** Precisa ser igual à largura de cada cartão no CSS, contando as margens. */
const PASSO = 72

export const Faixa = memo(function Faixa({
  giro,
  sorteio,
  pintor
}: {
  giro: FaseDeGiro
  sorteio: string
  pintor: RefObject<Pintor>
}) {
  const trilho = useRef<HTMLOListElement>(null)

  useLayoutEffect(() => {
    pintor.current = (avanco) => {
      if (!trilho.current) return
      trilho.current.style.transform = `translateX(${-acharPosicao(giro, avanco) * PASSO}px)`
    }
  }, [giro, pintor])

  return (
    <div className="caixa janela">
      <ol className="trilho" ref={trilho}>
        {giro.casas.map(({ id, nome }, posicao) => (
          <li key={posicao} className={posicao === giro.parada ? 'alvo' : undefined}>
            <Pokemon tamanho="grande" sorteio={sorteio} participante={id} />
            <span>{nome}</span>
          </li>
        ))}
      </ol>
      <span className="marcador" />
    </div>
  )
})
