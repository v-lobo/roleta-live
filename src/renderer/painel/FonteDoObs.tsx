import type { EstadoDoServidor } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

export function FonteDoObs({ servidor, pedir }: { servidor: EstadoDoServidor; pedir: Pedir }) {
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
      <span className={`sinal ${aberta ? 'bom' : 'neutro'}`} role="status">
        {aberta ? 'Roleta aberta no OBS' : 'Roleta fora do OBS'}
      </span>
      <code>{servidor.endereco}</code>
      <button
        className="discreto"
        onClick={() => void pedir(window.pokeroleta.copiar(servidor.endereco))}
      >
        Copiar endereço
      </button>
    </footer>
  )
}
