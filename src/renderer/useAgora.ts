import { useEffect, useState } from 'react'

const PASSO_MS = 200

/** O horário atual, atualizado enquanto houver uma contagem na tela. */
export function useAgora(contando: boolean): number {
  const [agora, setAgora] = useState(Date.now)

  useEffect(() => {
    if (!contando) return
    setAgora(Date.now())
    const relogio = setInterval(() => setAgora(Date.now()), PASSO_MS)
    return () => clearInterval(relogio)
  }, [contando])

  return agora
}

/** Quanto falta do prazo, sempre entre zero e a duração dele. */
export function calcularResto(prazo: { inicio: number; fim: number }, agora: number): number {
  return Math.min(prazo.fim - prazo.inicio, Math.max(0, prazo.fim - agora))
}
