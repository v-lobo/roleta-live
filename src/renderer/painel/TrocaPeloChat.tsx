import { acharQuemFala, explicarSilencio } from '../../compartilhado/mensagens'
import type { EstadoDoPainel } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

export function TrocaPeloChat({
  estado,
  pedir,
  resolverMensagens
}: {
  estado: EstadoDoPainel
  pedir: Pedir
  resolverMensagens: () => void
}) {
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
        <dt>
          <code>!setartokens 3</code>
        </dt>
        <dd>Você ou um moderador deixa todos os viewers com 3 tokens, seja qual for o total deles.</dd>
      </dl>
      {liberada && <QuemResponde estado={estado} resolver={resolverMensagens} />}
    </section>
  )
}

function QuemResponde({ estado, resolver }: { estado: EstadoDoPainel; resolver: () => void }) {
  const { conta, bot, mensagens, falhaDaMensagem } = estado
  const quem = acharQuemFala(mensagens.quemFala, bot) === 'bot' ? bot : conta
  const problema = explicarSilencio(quem) ?? falhaDaMensagem
  if (problema || quem.tipo !== 'conectada') {
    return (
      <div className="quem-fala">
        <p className="aviso">As respostas não estão saindo no chat. {problema}</p>
        <button onClick={resolver}>Resolver</button>
      </div>
    )
  }
  return (
    <p className="apoio">
      Cada troca e cada token dado é confirmado no chat por <strong>{quem.usuario.nome}</strong>. A
      conta que fala é escolhida nas Configurações.
    </p>
  )
}
