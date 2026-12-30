import '@fontsource/jersey-10/400.css'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { Cena } from './Cena'
import './roleta.css'

function Roleta() {
  const [cena, setCena] = useState<CenaDaRoleta | null>(null)

  useEffect(() => {
    // O EventSource se reconecta sozinho se o programa for fechado e aberto de novo.
    const eventos = new EventSource('/eventos')
    eventos.onmessage = (evento) => setCena(JSON.parse(evento.data as string) as CenaDaRoleta | null)
    // Com o programa fechado não há sorteio, então nada deve ficar preso na live.
    eventos.onerror = () => setCena(null)
    return () => eventos.close()
  }, [])

  return cena && <Cena cena={cena} />
}

const raiz = document.getElementById('raiz')
if (raiz) createRoot(raiz).render(<Roleta />)
