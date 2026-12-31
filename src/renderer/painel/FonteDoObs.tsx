import { useState } from 'react'
import type { EstadoDoServidor } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

const ESCONDIDO = 'endereco-escondido'

export function FonteDoObs({
  servidor,
  visivel,
  pedir
}: {
  servidor: EstadoDoServidor
  visivel: boolean
  pedir: Pedir
}) {
  const [escondido, setEscondido] = useState(() => localStorage.getItem(ESCONDIDO) === 'sim')
  const esconder = (novo: boolean) => {
    localStorage.setItem(ESCONDIDO, novo ? 'sim' : 'nao')
    setEscondido(novo)
  }

  if (servidor.tipo === 'iniciando') return null
  if (servidor.tipo === 'falhou') {
    return (
      <footer>
        <span className="sinal ruim">{servidor.motivo}</span>
      </footer>
    )
  }
  const aberta = servidor.fontesAbertas > 0
  return (
    <footer>
      <span className={`sinal ${!visivel ? 'espera' : aberta ? 'bom' : 'neutro'}`} role="status">
        {!visivel ? 'Roleta escondida no OBS' : aberta ? 'Roleta aberta no OBS' : 'Roleta fora do OBS'}
      </span>
      <span className="endereco">
        <code>{escondido ? servidor.endereco.replace(/./g, '•') : servidor.endereco}</code>
        <button
          className="discreto olho"
          aria-label={escondido ? 'Mostrar endereço' : 'Esconder endereço'}
          title={escondido ? 'Mostrar endereço' : 'Esconder endereço'}
          onClick={() => esconder(!escondido)}
        >
          <Olho fechado={escondido} />
        </button>
      </span>
      <button
        className="discreto"
        onClick={() => void pedir(window.pokeroleta.copiar(servidor.endereco))}
      >
        Copiar endereço
      </button>
      <button
        className="visibilidade"
        onClick={() => void pedir(window.pokeroleta.mostrarTela(!visivel))}
      >
        {visivel ? 'Esconder no OBS' : 'Mostrar no OBS'}
      </button>
    </footer>
  )
}

function Olho({ fechado }: { fechado: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {fechado && <path d="M4 20 20 4" />}
    </svg>
  )
}
