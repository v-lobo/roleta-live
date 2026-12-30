import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

const PAUSA_DO_MOUSE_MS = 2_500

/** Leva um elemento para a tela cheia e diz se o mouse está sendo usado sobre ele. */
export function useTelaCheia(alvo: RefObject<HTMLElement | null>) {
  const [cheia, setCheia] = useState(false)
  const [mexendo, setMexendo] = useState(false)
  const relogio = useRef<number>(undefined)

  useEffect(() => {
    const conferir = () => {
      setCheia(document.fullscreenElement !== null)
      setMexendo(false)
    }
    document.addEventListener('fullscreenchange', conferir)
    return () => {
      document.removeEventListener('fullscreenchange', conferir)
      clearTimeout(relogio.current)
    }
  }, [])

  return {
    cheia,
    mexendo,
    alternar: () =>
      void (cheia ? document.exitFullscreen() : alvo.current?.requestFullscreen()),
    aoMoverMouse: ({ movementX, movementY }: PointerEvent) => {
      // O navegador também avisa quando só a tela mudou embaixo do mouse parado.
      if (movementX === 0 && movementY === 0) return
      setMexendo(true)
      clearTimeout(relogio.current)
      relogio.current = window.setTimeout(() => setMexendo(false), PAUSA_DO_MOUSE_MS)
    }
  }
}
