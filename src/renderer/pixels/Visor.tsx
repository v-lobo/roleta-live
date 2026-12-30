import './fonte.css'
import './pixels.css'
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/**
 * Uma tela pequena, como a de um console portátil, ampliada um número inteiro de vezes dentro do
 * espaço que existe. Assim os pixels dos desenhos continuam quadrados em qualquer tamanho.
 */
export function Visor({
  largura,
  altura,
  className = '',
  children
}: {
  largura: number
  altura: number
  className?: string
  children: ReactNode
}) {
  const espaco = useRef<HTMLDivElement>(null)
  const [lugar, setLugar] = useState({ escala: 1, x: 0, y: 0 })

  useLayoutEffect(() => {
    const elemento = espaco.current
    if (!elemento) return
    const ajustar = () => {
      const { clientWidth, clientHeight } = elemento
      // Com o Windows em 125%, é o pixel da tela que precisa ser inteiro, não o do CSS.
      const naTela = (medida: number) => Math.floor(medida * devicePixelRatio) / devicePixelRatio
      const escala = Math.max(1, naTela(Math.min(clientWidth / largura, clientHeight / altura)))
      setLugar({
        escala,
        x: naTela((clientWidth - largura * escala) / 2),
        y: naTela((clientHeight - altura * escala) / 2)
      })
    }
    ajustar()
    const observador = new ResizeObserver(ajustar)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [largura, altura])

  const { escala, x, y } = lugar
  return (
    <div
      ref={espaco}
      className={`visor ${className}`}
      style={{ '--escala': escala } as CSSProperties}
    >
      <div
        className="ampliado"
        style={{
          width: largura,
          height: altura,
          transform: `translate(${x}px, ${y}px) scale(${escala})`
        }}
      >
        {children}
      </div>
    </div>
  )
}
