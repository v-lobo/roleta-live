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
    const recarregar = () => {
      eventos.close()
      location.reload()
    }
    let conectou = false
    eventos.onopen = () => {
      // O programa fechou e abriu de novo, talvez em outra versão. Esta página pode não servir mais.
      if (conectou) recarregar()
      conectou = true
    }
    /** O que estava aberto quando a página carregou. Indefinido até o programa responder. */
    let sorteio: string | null | undefined
    eventos.onmessage = (evento) => {
      const nova = JSON.parse(evento.data as string) as CenaDaRoleta | null
      if (sorteio === undefined) sorteio = nova?.id ?? null
      // Cada sorteio ganha uma página nova, sem nada que tenha dado errado durante a live.
      if (nova && nova.id !== sorteio) return recarregar()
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
