import { useEffect, useState } from 'react'

const LETRA_MS = 28

/** Uma caixa de diálogo que vai sendo escrita. */
export function Fala({
  texto,
  desde,
  className
}: {
  texto: string
  desde: number
  className: string
}) {
  const [letras, setLetras] = useState(() => contarLetras(desde))

  useEffect(() => {
    const relogio = setInterval(() => {
      const quantas = contarLetras(desde)
      setLetras(quantas)
      if (quantas >= texto.length) clearInterval(relogio)
    }, LETRA_MS)
    return () => clearInterval(relogio)
  }, [texto, desde])

  // O resto do texto já ocupa o seu lugar, para as linhas não pularem.
  return (
    <p className={`caixa fala ${className}`}>
      {texto.slice(0, letras)}
      <span className="por-vir">{texto.slice(letras)}</span>
    </p>
  )
}

function contarLetras(desde: number): number {
  return Math.max(0, Math.floor((Date.now() - desde) / LETRA_MS))
}
