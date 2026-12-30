import { useState } from 'react'
import type { EstadoDoChat } from '../../compartilhado/painel'
import {
  descreverChance,
  descreverPremio,
  descreverTempo,
  type Fase,
  type Sorteio
} from '../../compartilhado/sorteio'
import { calcularResto, useAgora } from '../useAgora'
import type { Pedir } from './Painel'

const ROTULOS_DO_GIRO: Record<Exclude<Fase['tipo'], 'resgate'>, string> = {
  aberto: 'Girar roleta',
  girando: 'Girando…',
  capturado: 'Sortear outro vencedor',
  escapou: 'Girar de novo'
}

export function SorteioAberto({
  sorteio,
  chat,
  pedir
}: {
  sorteio: Sorteio
  chat: EstadoDoChat
  pedir: Pedir
}) {
  const { fase, participantes, vencedores, teste } = sorteio

  return (
    <div className="andamento">
      <h2>
        Sorteio de {descreverPremio(sorteio.premio)}
        {teste && <span className="selo de-teste">Teste</span>}
      </h2>

      <Momento sorteio={sorteio} />

      {(fase.tipo === 'resgate' || fase.tipo === 'escapou') &&
        !teste &&
        chat.tipo !== 'conectado' && (
          <p className="aviso">
            O PokeRoleta está sem o chat. Se {fase.sorteado.nome} respondeu, confirme por aqui.
          </p>
        )}
      {fase.tipo === 'resgate' ? (
        <button
          className="principal grande"
          onClick={() => void pedir(window.pokeroleta.confirmarResgate())}
        >
          Confirmar resgate
        </button>
      ) : (
        <button
          className="principal grande"
          disabled={fase.tipo === 'girando' || participantes.length === 0}
          onClick={() => void pedir(window.pokeroleta.girar())}
        >
          {ROTULOS_DO_GIRO[fase.tipo]}
        </button>
      )}
      {fase.tipo === 'escapou' && (
        <button onClick={() => void pedir(window.pokeroleta.confirmarResgate())}>
          Aceitar {fase.sorteado.nome} mesmo assim
        </button>
      )}
      <Encerrar
        // Mudar de fase desfaz um pedido de confirmação que ficou para trás.
        key={fase.tipo}
        perguntar={!teste && participantes.length > 0 && vencedores.length === 0}
        aoEncerrar={() => void pedir(window.pokeroleta.encerrarSorteio())}
      />

      {vencedores.length > 0 && (
        <p className="vencedores">
          {vencedores.length === 1 ? 'Vencedor' : 'Vencedores'} deste sorteio:{' '}
          <strong>{vencedores.map((v) => v.nome).join(', ')}</strong>
        </p>
      )}
    </div>
  )
}

function Momento({ sorteio }: { sorteio: Sorteio }) {
  const { fase, horaDeGirar } = sorteio
  const agora = useAgora(
    fase.tipo === 'resgate' || (fase.tipo === 'aberto' && horaDeGirar !== null)
  )

  if (fase.tipo === 'aberto') {
    return (
      <div className="momento">
        <span>Para entrar, digite no chat</span>
        <strong>{sorteio.palavraChave}</strong>
        {horaDeGirar !== null &&
          (agora < horaDeGirar ? (
            <span className="contagem">Giro em {descreverTempo(horaDeGirar - agora)}</span>
          ) : (
            <span className="hora-de-girar">Hora de girar!</span>
          ))}
      </div>
    )
  }

  if (fase.tipo === 'girando') {
    return (
      <div className="momento">
        <span>A roleta está girando</span>
        <strong>{sorteio.palavraChave}</strong>
        <span>Quem entrar agora vale para o próximo giro</span>
      </div>
    )
  }

  if (fase.tipo === 'resgate') {
    const resto = calcularResto(fase, agora)
    return (
      <div className="momento resgate" role="status">
        <span>Esperando uma mensagem no chat</span>
        <strong>{fase.sorteado.nome}</strong>
        <span className="contagem">{descreverTempo(resto)}</span>
        <progress max={fase.fim - fase.inicio} value={resto} aria-label="Tempo de resgate" />
      </div>
    )
  }

  return (
    <div className={`momento ${fase.tipo}`} role="status">
      <span>{fase.tipo === 'capturado' ? 'Capturado!' : 'Escapou! Não respondeu a tempo'}</span>
      <strong>{fase.sorteado.nome}</strong>
      <span>tinha {descreverChance(fase.chance)} de chance</span>
      {fase.falas.map((fala, i) => (
        <q key={i}>{fala}</q>
      ))}
    </div>
  )
}

function Encerrar({ perguntar, aoEncerrar }: { perguntar: boolean; aoEncerrar: () => void }) {
  const [perguntando, setPerguntando] = useState(false)

  if (!perguntando) {
    return (
      <button onClick={() => (perguntar ? setPerguntando(true) : aoEncerrar())}>
        Encerrar sorteio
      </button>
    )
  }
  return (
    <div className="confirmar">
      <p>Ninguém venceu ainda. Encerrar apaga a lista de participantes.</p>
      <button onClick={aoEncerrar}>Encerrar sem vencedor</button>
      <button className="discreto" onClick={() => setPerguntando(false)}>
        Continuar sorteio
      </button>
    </div>
  )
}
