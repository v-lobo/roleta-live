import type { QuemFala } from '../../compartilhado/mensagens'
import type { Pedir } from './Painel'

export function TrocaPeloChat({
  liberada,
  quemFala,
  pedir
}: {
  liberada: boolean
  quemFala: QuemFala
  pedir: Pedir
}) {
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
      {liberada && quemFala === 'ninguem' && (
        <p className="aviso">
          Os comandos funcionam, mas ninguém responde no chat. Escolha quem fala em Configurações.
        </p>
      )}
    </section>
  )
}
