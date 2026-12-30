import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { PonteDoPainel } from '../../compartilhado/painel'
import { Painel } from './Painel'
import './painel.css'
import './telas.css'

declare global {
  interface Window {
    pokeroleta: PonteDoPainel
  }
}

const raiz = document.getElementById('raiz')
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <Painel />
    </StrictMode>
  )
}
