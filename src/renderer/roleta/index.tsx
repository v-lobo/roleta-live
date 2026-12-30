import './fonte.css'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { mudarVolume } from '../sons'
import { Cena } from './Cena'
import { Tela } from './Tela'
import './roleta.css'

function Roleta() {
  const [cena, setCena] = useState<CenaDaRoleta | null>(null)

  useEffect(() => {
    // O EventSource se reconecta sozinho se o programa for fechado e aberto de novo.
    const eventos = new EventSource('/eventos')
    eventos.onmessage = (evento) => {
      const nova = JSON.parse(evento.data as string) as CenaDaRoleta | null
      if (nova) mudarVolume(nova.volume)
      setCena(nova)
    }
    // Com o programa fechado não há sorteio, então nada deve ficar preso na live.
    eventos.onerror = () => setCena(null)
    return () => eventos.close()
  }, [])

  return (
    cena && (
      <Tela>
        <Cena key={cena.id} cena={cena} />
      </Tela>
    )
  )
}

const raiz = document.getElementById('raiz')
if (raiz) createRoot(raiz).render(<Roleta />)
