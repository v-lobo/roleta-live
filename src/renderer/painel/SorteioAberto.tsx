import type { EstadoDoChat } from '../../compartilhado/painel'
import type { TelaDaRoleta } from '../../compartilhado/roleta'
import {
  descreverChance,
  descreverPremio,
  descreverTempo,
  LIMITES,
  listarVencedores,
  MUITA_GENTE_NA_RODA,
  podeVencerDeNovo,
  type Fase,
  type Sorteio,
  type TipoDeRoleta
} from '../../compartilhado/sorteio'
import { calcularResto, useAgora } from '../useAgora'
import { AjustesDaRoleta } from './AjustesDaRoleta'
import { BotaoComPergunta } from './BotaoComPergunta'
import { Deslizador } from './Deslizador'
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
  tela,
  volume,
  mudarRoleta,
  mudarChanceDosSubs,
  pedir
}: {
  sorteio: Sorteio
  chat: EstadoDoChat
  tela: TelaDaRoleta
  volume: number
  mudarRoleta: (roleta: TipoDeRoleta) => void
  mudarChanceDosSubs: (multiplicador: number) => void
  pedir: Pedir
}) {
  const { fase, participantes, regras, roleta, vencedores, teste } = sorteio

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
      {(fase.tipo === 'capturado' || fase.tipo === 'escapou') && participantes.length === 0 && (
        <p className="apoio">
          A lista está vazia. Espere alguém digitar {sorteio.palavraChave} ou encerre este sorteio
          para abrir outro.
          {vencedores.length > 0 &&
            !podeVencerDeNovo(regras) &&
            ' Pelas regras deste, quem já venceu não volta.'}
        </p>
      )}
      {fase.tipo === 'escapou' && (
        <button onClick={() => void pedir(window.pokeroleta.confirmarResgate())}>
          Aceitar {fase.sorteado.nome} mesmo assim
        </button>
      )}
      <BotaoComPergunta
        // Mudar de fase desfaz uma pergunta que ficou para trás.
        key={fase.tipo}
        rotulo="Encerrar sorteio"
        pergunta={
          !teste && participantes.length > 0 && vencedores.length === 0
            ? 'Ninguém venceu ainda. Encerrar apaga a lista de participantes.'
            : null
        }
        sim="Encerrar sem vencedor"
        nao="Continuar sorteio"
        agir={() => void pedir(window.pokeroleta.encerrarSorteio())}
      />

      {vencedores.length > 0 && (
        <p className="vencedores">
          {vencedores.length === 1 ? 'Vencedor' : 'Vencedores'} deste sorteio:{' '}
          <strong>{listarVencedores(vencedores)}</strong>
        </p>
      )}

      <AjustesDaRoleta
        roleta={roleta}
        girando={fase.tipo === 'girando'}
        tela={tela}
        volume={volume}
        mudarRoleta={mudarRoleta}
        pedir={pedir}
      >
        {roleta === 'roda' && participantes.length >= MUITA_GENTE_NA_RODA && (
          <p className="apoio">
            Com {participantes.length} participantes, os nomes ficam pequenos na roda. A faixa mostra
            melhor.
          </p>
        )}
        <Deslizador
          rotulo="Chance dos subs"
          valor={regras.multiplicadorDeSub}
          limites={LIMITES.multiplicadorDeSub}
          impedido={regras.soSubs}
          descrever={(vezes) => `${vezes}x`}
          gravar={mudarChanceDosSubs}
        />
      </AjustesDaRoleta>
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
