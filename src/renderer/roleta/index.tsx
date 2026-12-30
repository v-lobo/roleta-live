import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { mudarVolume } from '../sons'
import { Cena } from './Cena'
import './roleta.css'

function Roleta() {
  const [cena, setCena] = useState<CenaDaRoleta | null>(null)

  useEffect(() => {
    const ajustar = () => {
      document.documentElement.style.setProperty(
        '--escala',
        String(Math.min(innerWidth / 1600, innerHeight / 900))
      )
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    const eventos = new EventSource('/eventos')
    eventos.onmessage = (evento) => {
      const nova = JSON.parse(evento.data as string) as CenaDaRoleta | null
      if (nova) mudarVolume(nova.volume)
      setCena(nova)
    }
    eventos.onerror = () => setCena(null)
    return () => {
      eventos.close()
      window.removeEventListener('resize', ajustar)
    }
  }, [])

  return cena && <Cena key={cena.id} cena={cena} />
}

const raiz = document.getElementById('raiz')
if (raiz) createRoot(raiz).render(<Roleta />)
