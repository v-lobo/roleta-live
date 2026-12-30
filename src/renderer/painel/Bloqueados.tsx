import { useState, type FormEvent } from 'react'
import type { Conta } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

export function Bloqueados({ bloqueados, pedir }: { bloqueados: Conta[]; pedir: Pedir }) {
  const [nick, setNick] = useState('')

  const bloquear = async (evento: FormEvent) => {
    evento.preventDefault()
    if (await pedir(window.pokeroleta.bloquearNick(nick))) setNick('')
  }

  return (
    <section className="bloqueados" aria-label="Bloqueados">
      <h2>
        Bloqueados <span className="total">{bloqueados.length}</span>
      </h2>
      <p className="apoio">Bots e contas que nunca entram nos sorteios.</p>
      <form onSubmit={(evento) => void bloquear(evento)}>
        <input
          aria-label="Nick para bloquear"
          placeholder="Nick na Twitch"
          value={nick}
          onChange={(e) => setNick(e.target.value)}
        />
        <button disabled={!nick.trim()}>Bloquear</button>
      </form>
      {bloqueados.length > 0 && (
        <ul>
          {bloqueados.map(({ id, nome }) => (
            <li key={id}>
              <span className="nome">{nome}</span>
              <button
                className="discreto"
                aria-label={`Desbloquear ${nome}`}
                onClick={() => void pedir(window.pokeroleta.desbloquearConta(id))}
              >
                Desbloquear
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
