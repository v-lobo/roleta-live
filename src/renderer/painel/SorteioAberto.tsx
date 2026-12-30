import { descreverChance, descreverPremio, type Sorteio } from '../../compartilhado/sorteio'
import type { Pedir } from './Painel'

export function SorteioAberto({ sorteio, pedir }: { sorteio: Sorteio; pedir: Pedir }) {
  const { fase } = sorteio
  const girando = fase.tipo === 'girando'
  const concorrentes =
    fase.tipo === 'sorteado'
      ? sorteio.participantes.filter((p) => p.id !== fase.sorteado.id).length
      : sorteio.participantes.length

  return (
    <div className="andamento">
      <h2>Sorteio de {descreverPremio(sorteio.premio)}</h2>

      {fase.tipo === 'sorteado' ? (
        <div className="resultado" role="status">
          <span>Sorteado</span>
          <strong>{fase.sorteado.nome}</strong>
          <span>com {descreverChance(fase.chance)} de chance</span>
        </div>
      ) : (
        <div className="chamada">
          <span>{girando ? 'A roleta está girando' : 'Para entrar, digite no chat'}</span>
          <strong>{sorteio.palavraChave}</strong>
        </div>
      )}

      <button
        className="principal grande"
        disabled={girando || concorrentes === 0}
        onClick={() => void pedir(window.pokeroleta.girar())}
      >
        {girando ? 'Girando…' : fase.tipo === 'sorteado' ? 'Girar de novo' : 'Girar roleta'}
      </button>
      <button onClick={() => void pedir(window.pokeroleta.encerrarSorteio())}>
        Encerrar sorteio
      </button>
    </div>
  )
}
