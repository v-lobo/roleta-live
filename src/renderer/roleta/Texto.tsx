import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { COROA } from './coroa'

/** Diminui a letra até o texto caber. */
export function Texto({
  children,
  tamanho,
  altura,
  coroa = false,
  fim = ''
}: {
  children: ReactNode
  tamanho: number
  altura: number
  /** Mostra a coroa de sub depois do nick. */
  coroa?: boolean
  /** O que vem depois do nick e da coroa. */
  fim?: string
}) {
  const elemento = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const texto = elemento.current!
    function ajustar() {
      texto.style.fontSize = tamanho + 'px'
      if (texto.scrollHeight <= altura && texto.scrollWidth <= texto.clientWidth) return
      let max = tamanho - 1
      let min = 12
      while (min < max) {
        const meio = Math.ceil((min + max) / 2)
        texto.style.fontSize = meio + 'px'
        if (texto.scrollHeight > altura || texto.scrollWidth > texto.clientWidth) max = meio - 1
        else min = meio
      }
      texto.style.fontSize = min + 'px'
    }
    ajustar()
    if (document.fonts.status === 'loading') void document.fonts.ready.then(ajustar)
  }, [children, tamanho, altura, coroa, fim])
  return (
    <div ref={elemento} className="texto">
      {children}
      {coroa && <Coroa />}
      {fim}
    </div>
  )
}

export function Coroa() {
  return (
    <svg className="coroa" viewBox="0 0 24 24" aria-label="sub">
      <path d={COROA} />
    </svg>
  )
}

const desenhos = {
  pessoa:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 3a4 4 0 0 1 0 8 M19 15a4 4 0 0 1 3 4v2',
  presente: 'M3 11h18V7H3z M5 11v10h14V11 M12 7v14 M12 7C2 7 6-3 12 7C18-3 22 7 12 7Z',
  tempo: 'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 8v5l3 2 M10 1h4',
  estrela: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  fuga: 'M2 8h12a3 3 0 1 0-3-3 M4 12h15a3 3 0 1 0-3-3 M2 16h11a3 3 0 1 1-3 3'
}
export function Icone({ nome }: { nome: keyof typeof desenhos }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={desenhos[nome]} />
    </svg>
  )
}
