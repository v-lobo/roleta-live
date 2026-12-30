import { useEffect, useState, type ReactNode } from 'react'

const LARGURA = 320
const ALTURA = 180

/**
 * Uma tela pequena, como a de um console portátil, ampliada um número inteiro de vezes. Assim os
 * pixels dos desenhos continuam quadrados em qualquer tamanho de fonte no OBS.
 */
export function Tela({ children }: { children: ReactNode }) {
  const [lugar, setLugar] = useState(calcularLugar)

  useEffect(() => {
    const ajustar = () => setLugar(calcularLugar())
    addEventListener('resize', ajustar)
    return () => removeEventListener('resize', ajustar)
  }, [])

  return (
    <div className="tela" style={{ transform: lugar }}>
      {children}
    </div>
  )
}

function calcularLugar(): string {
  const escala = Math.max(1, Math.floor(Math.min(innerWidth / LARGURA, innerHeight / ALTURA)))
  const x = Math.round((innerWidth - LARGURA * escala) / 2)
  const y = Math.round((innerHeight - ALTURA * escala) / 2)
  return `translate(${x}px, ${y}px) scale(${escala})`
}
