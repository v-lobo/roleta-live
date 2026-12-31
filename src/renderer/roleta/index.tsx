import { useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { mudarVolume, somEstaBloqueado } from '../sons'
import { Cena } from './Cena'
import { enquadrar } from './quadro'
import './roleta.css'

function Roleta() {
  const [cena, setCena] = useState<CenaDaRoleta | null>(null)

  useLayoutEffect(() => {
    const ajustar = () => {
      const { escala, largura, altura, desvio } = enquadrar(cena)
      const { style } = document.documentElement
      style.setProperty('--escala', String(escala))
      style.setProperty('--largura', `${largura}px`)
      style.setProperty('--altura', `${altura}px`)
      style.setProperty('--desvio', `${desvio}px`)
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [cena])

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

  return (
    cena && (
      <>
        <Cena key={cena.id} cena={cena} />
        <AvisoDeSom />
      </>
    )
  )
}

/** Um navegador comum só solta o som depois de um clique na página. No OBS o aviso nunca aparece. */
function AvisoDeSom() {
  const [bloqueado, setBloqueado] = useState(false)
  useEffect(() => {
    if ('obsstudio' in window) return
    const relogio = setInterval(() => setBloqueado(somEstaBloqueado()), 1000)
    return () => clearInterval(relogio)
  }, [])
  return bloqueado && <button className="aviso-de-som">Clique para ligar o som</button>
}

const raiz = document.getElementById('raiz')
if (raiz) createRoot(raiz).render(<Roleta />)
