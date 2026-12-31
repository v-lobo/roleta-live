import type { EstadoDoServidor } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

export function FonteDoObs({
  servidor,
  visivel,
  pedir
}: {
  servidor: EstadoDoServidor
  visivel: boolean
  pedir: Pedir
}) {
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
      <code>{servidor.endereco}</code>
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
