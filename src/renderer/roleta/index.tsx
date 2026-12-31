import { useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { mudarVolume } from '../sons'
import { Cena } from './Cena'
import { enquadrar } from './quadro'
import './roleta.css'

function Roleta() {
  const [cena, setCena] = useState<CenaDaRoleta | null>(null)

  const comLista = Boolean(cena?.lista)

  useLayoutEffect(() => {
    const ajustar = () => {
      const { escala, largura, altura, desvio } = enquadrar(comLista)
      const { style } = document.documentElement
      style.setProperty('--escala', String(escala))
      style.setProperty('--largura', `${largura}px`)
      style.setProperty('--altura', `${altura}px`)
      style.setProperty('--desvio', `${desvio}px`)
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [comLista])

  useEffect(() => {
    const eventos = new EventSource('/eventos')
    eventos.onmessage = (evento) => {
      const nova = JSON.parse(evento.data as string) as CenaDaRoleta | null
      if (nova) mudarVolume(nova.volume)
      setCena(nova)
    }
    eventos.onerror = () => setCena(null)
    return () => eventos.close()
  }, [])

  return cena && <Cena key={cena.id} cena={cena} />
}

const raiz = document.getElementById('raiz')
if (raiz) createRoot(raiz).render(<Roleta />)
