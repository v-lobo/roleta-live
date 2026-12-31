import { escolherQuemResponde, explicarSilencio } from '../../compartilhado/mensagens'
import type { EstadoDoPainel } from '../../compartilhado/painel'
import { Conexao } from './Conexao'
import type { Pedir } from './Painel'

export function TrocaPeloChat({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const liberada = estado.trocaPeloChat
  return (
    <section className="troca-pelo-chat" aria-label="Troca pelo chat">
      <h2>Troca pelo chat</h2>
      <label className="marcar">
        <input
          type="checkbox"
          checked={liberada}
          onChange={(e) => void pedir(window.pokeroleta.liberarTrocaPeloChat(e.target.checked))}
        />
        Deixar os viewers trocarem de sprite com tokens
      </label>
      <dl>
        <dt>
          <code>!sprite 25</code>
        </dt>
        <dd>Qualquer pessoa troca para o sprite 25 e gasta 1 token. Todo mundo começa com 0.</dd>
        <dt>
          <code>!token nick 3</code>
        </dt>
        <dd>Você ou um moderador dá 3 tokens para uma pessoa.</dd>
        <dt>
          <code>!tokenstodos 3</code>
        </dt>
        <dd>Você ou um moderador dá 3 tokens para todos os viewers.</dd>
      </dl>
      {liberada && <QuemResponde estado={estado} pedir={pedir} />}
    </section>
  )
}

function QuemResponde({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { conta, bot, mensagens, falhaDaMensagem } = estado
  const qual = escolherQuemResponde(mensagens.quemFala)
  const quem = qual === 'bot' ? bot : conta
  if (quem.tipo !== 'conectada') return <Conexao qual={qual} conta={quem} pedir={pedir} />

  const silencio = explicarSilencio(qual, conta, bot)
  if (silencio) {
    return (
      <div className="quem-fala">
        <p className="aviso">Os comandos funcionam, mas sem resposta no chat. {silencio}</p>
        <button
          className="principal"
          onClick={() => void pedir(window.pokeroleta.conectarConta(qual))}
        >
          Autorizar na Twitch
        </button>
      </div>
    )
  }
  return (
    <>
      <p className="apoio">
        Cada troca e cada token dado é confirmado no chat por <strong>{quem.usuario.nome}</strong>.
      </p>
      {falhaDaMensagem && (
        <p className="aviso">A última mensagem não saiu. {falhaDaMensagem}</p>
      )}
    </>
  )
}
