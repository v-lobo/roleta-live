import { useLayoutEffect, useRef } from 'react'
import type { Participante } from '../../compartilhado/sorteio'
import { Coroa, Icone } from './Texto'

const PIXELS_POR_SEGUNDO = 45

/** Quem está participando. Quando não cabe todo mundo, a lista rola sozinha e recomeça. */
export function Lista({ participantes }: { participantes: Participante[] }) {
  const janela = useRef<HTMLDivElement>(null)
  const rolo = useRef<HTMLDivElement>(null)

  // Para junto com a saída da tela. Um efeito comum ainda deixaria passar um quadro sem a lista.
  useLayoutEffect(() => {
    let quadro = 0
    let antes = performance.now()
    let andou = 0
    const rolar = (tempo: number) => {
      quadro = requestAnimationFrame(rolar)
      const [primeira, segunda] = rolo.current!.children as unknown as HTMLElement[]
      const altura = primeira!.offsetHeight
      const sobra = altura > janela.current!.clientHeight
      segunda!.hidden = !sobra
      andou = sobra ? (andou + ((tempo - antes) / 1000) * PIXELS_POR_SEGUNDO) % altura : 0
      antes = tempo
      rolo.current!.style.transform = `translateY(${-andou}px)`
    }
    quadro = requestAnimationFrame(rolar)
    return () => cancelAnimationFrame(quadro)
  }, [])

  const nomes = participantes.map(({ id, nome, sub }) => (
    <li key={id}>
      <span>{nome}</span>
      {sub && <Coroa />}
    </li>
  ))
  return (
    <aside className="lista">
      <h2>
        <Icone nome="pessoa" />
        Participantes
        <b>{participantes.length}</b>
      </h2>
      <div className="janela" ref={janela}>
        <div ref={rolo}>
          <ul>{nomes}</ul>
          {/* A segunda cópia entra por baixo enquanto a primeira sai por cima. */}
          <ul aria-hidden="true" hidden>
            {nomes}
          </ul>
        </div>
      </div>
    </aside>
  )
}
