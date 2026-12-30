import { useState } from 'react'
import {
  ACONTECIMENTOS,
  explicarSilencio,
  MENSAGENS_INICIAIS,
  type Campo,
  type Mensagem,
  type QuemFala
} from '../../compartilhado/mensagens'
import type { EstadoDoPainel } from '../../compartilhado/painel'
import { Conexao } from './Conexao'
import type { Pedir } from './Painel'

const QUEM_FALA: { valor: QuemFala; nome: string }[] = [
  { valor: 'ninguem', nome: 'Ninguém' },
  { valor: 'streamer', nome: 'Minha conta' },
  { valor: 'bot', nome: 'Conta do bot' }
]

const CAMPOS: Record<Campo, string> = {
  premio: 'o prêmio',
  palavra: 'a palavra-chave',
  nick: 'quem foi sorteado',
  chance: 'a chance que a pessoa tinha',
  prazo: 'os segundos para responder',
  vencedores: 'quem venceu'
}

export function MensagensDoChat({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { mensagens } = estado

  return (
    <section className="mensagens">
      <h2>Mensagens no chat</h2>
      <div className="opcoes" role="group" aria-label="Quem fala no chat">
        {QUEM_FALA.map(({ valor, nome }) => (
          <label key={valor}>
            <input
              type="radio"
              name="quem-fala"
              checked={mensagens.quemFala === valor}
              onChange={() => void pedir(window.pokeroleta.mudarQuemFala(valor))}
            />
            <span>{nome}</span>
          </label>
        ))}
      </div>
      <QuemEstaFalando estado={estado} pedir={pedir} />

      {ACONTECIMENTOS.map(({ id, nome, campos }) => {
        const atual = mensagens.textos[id]
        return (
          <TextoDaMensagem
            // Um texto novo guardado, já sem espaços sobrando, substitui o que está no campo.
            key={`${id}:${atual.texto}`}
            nome={nome}
            campos={campos}
            original={MENSAGENS_INICIAIS.textos[id].texto}
            {...atual}
            gravar={(mudanca) => pedir(window.pokeroleta.mudarMensagem(id, mudanca))}
          />
        )
      })}
    </section>
  )
}

function QuemEstaFalando({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { conta, bot, falhaDaMensagem, mensagens } = estado
  const { quemFala } = mensagens
  const [enviada, setEnviada] = useState(false)
  const testar = async () => {
    setEnviada(false)
    setEnviada(await pedir(window.pokeroleta.testarMensagem()))
  }

  if (quemFala === 'ninguem') {
    return <p className="apoio">O PokeRoleta não escreve nada no chat.</p>
  }

  const quem = quemFala === 'bot' ? bot : conta
  if (quem.tipo !== 'conectada') return <Conexao qual={quemFala} conta={quem} pedir={pedir} />

  const silencio = explicarSilencio(quemFala, conta, bot)
  return (
    <div className="quem-fala">
      <p>
        As mensagens saem como <strong>{quem.usuario.nome}</strong>.
      </p>
      {silencio ? (
        <>
          <p className="aviso">{silencio}</p>
          <button
            className="principal"
            onClick={() => void pedir(window.pokeroleta.conectarConta(quemFala))}
          >
            Autorizar na Twitch
          </button>
        </>
      ) : (
        <button onClick={() => void testar()}>Enviar mensagem de teste</button>
      )}
      {quemFala === 'bot' && (
        <button
          className="discreto"
          onClick={() => void pedir(window.pokeroleta.desconectarConta('bot'))}
        >
          Desconectar bot
        </button>
      )}
      {enviada && !silencio && !falhaDaMensagem && (
        <span className="enviado" role="status">
          Enviada
        </span>
      )}
      {!silencio && falhaDaMensagem && (
        <p className="aviso">A última mensagem não saiu. {falhaDaMensagem}</p>
      )}
      {quemFala === 'bot' && !silencio && (
        <p className="apoio">
          Para o chat não segurar as mensagens, torne o bot moderador: digite no chat{' '}
          <code>/mod {quem.usuario.login}</code>
        </p>
      )}
    </div>
  )
}

function TextoDaMensagem({
  nome,
  campos,
  original,
  ligada,
  texto,
  gravar
}: {
  nome: string
  campos: Campo[]
  original: string
  ligada: boolean
  texto: string
  gravar: (mudanca: Partial<Mensagem>) => Promise<boolean>
}) {
  const [rascunho, setRascunho] = useState(texto)
  const [recusado, setRecusado] = useState(false)

  const gravarTexto = async () => {
    if (rascunho.trim() !== texto) setRecusado(!(await gravar({ texto: rascunho })))
    else setRecusado(false)
  }

  return (
    <div className="mensagem">
      <label className="marcar">
        <input
          type="checkbox"
          checked={ligada}
          onChange={(e) => void gravar({ ligada: e.target.checked })}
        />
        {nome}
      </label>
      <textarea
        aria-label={`Mensagem: ${nome}`}
        aria-invalid={recusado}
        rows={2}
        maxLength={350}
        disabled={!ligada}
        value={rascunho}
        onChange={(e) => setRascunho(e.target.value)}
        onBlur={() => void gravarTexto()}
      />
      {ligada && (
        <p className="campos">
          {campos.map((campo) => (
            <span key={campo} title={`Vira ${CAMPOS[campo]}`}>{`{${campo}}`}</span>
          ))}
          {rascunho !== original && (
            <button className="discreto" onClick={() => void gravar({ texto: original })}>
              Voltar ao texto original
            </button>
          )}
        </p>
      )}
    </div>
  )
}
