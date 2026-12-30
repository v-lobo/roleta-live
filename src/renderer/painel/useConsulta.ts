import { useEffect, useState } from 'react'

/** Refaz a consulta quando algo muda. O resultado anterior continua na tela até o novo chegar. */
export function useConsulta<T>(consultar: () => Promise<T>, dependencias: unknown[]): T | null {
  const [resultado, setResultado] = useState<T | null>(null)

  useEffect(() => {
    let valendo = true
    consultar().then(
      (lido) => valendo && setResultado(lido),
      () => valendo && setResultado(null)
    )
    return () => {
      valendo = false
    }
  }, dependencias)

  return resultado
}
