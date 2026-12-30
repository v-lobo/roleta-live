import { useState, type FormEvent } from 'react'
import { descreverPremio } from '../../compartilhado/sorteio'
import type { Pedir } from './Painel'
import { lerPremio, lerRascunho, type Rascunho } from './rascunho'

const TIPOS: { valor: Rascunho['tipo']; nome: string }[] = [
  { valor: 'KK', nome: 'KK' },
  { valor: 'DD', nome: 'DD' },
  { valor: 'especial', nome: 'Especial' }
]

const CRONOMETROS = [
  { segundos: 0, nome: 'Sem cronômetro' },
  { segundos: 30, nome: '30 segundos' },
  { segundos: 60, nome: '1 minuto' },
  { segundos: 120, nome: '2 minutos' },
  { segundos: 180, nome: '3 minutos' },
  { segundos: 300, nome: '5 minutos' },
  { segundos: 600, nome: '10 minutos' }
]

export type Editar = (mudanca: Partial<Rascunho>) => void

export function FormularioDoSorteio({
  rascunho,
  editar,
  pedir
}: {
  rascunho: Rascunho
  editar: Editar
  pedir: Pedir
}) {
  const [falsos, setFalsos] = useState('30')
  const premio = lerPremio(rascunho)
  const configuracao = lerRascunho(rascunho)

  const abrir = (evento: FormEvent) => {
    evento.preventDefault()
    if (configuracao) void pedir(window.pokeroleta.abrirSorteio(configuracao))
  }
  const testar = () => {
    if (configuracao) void pedir(window.pokeroleta.testarSorteio(configuracao, Number(falsos)))
  }

  return (
    <form className="formulario" onSubmit={abrir}>
      <h2>Novo sorteio</h2>

      <fieldset>
        <legend>Prêmio</legend>
        <div className="opcoes">
          {TIPOS.map(({ valor, nome }) => (
            <label key={valor}>
              <input
                type="radio"
                name="tipo"
                checked={rascunho.tipo === valor}
                onChange={() => editar({ tipo: valor })}
              />
              <span>{nome}</span>
            </label>
          ))}
        </div>
        {rascunho.tipo === 'especial' ? (
          <input
            aria-label="Item ou Pokémon"
            placeholder="Item ou Pokémon"
            maxLength={60}
            value={rascunho.descricao}
            onChange={(e) => editar({ descricao: e.target.value })}
          />
        ) : (
          <input
            aria-label={`Quantia em ${rascunho.tipo}`}
            placeholder={rascunho.tipo === 'KK' ? 'Quantia, como 5 ou 1,5' : 'Quantia, como 30'}
            inputMode="decimal"
            value={rascunho.quantia}
            onChange={(e) => editar({ quantia: e.target.value })}
          />
        )}
      </fieldset>

      <div className="lado-a-lado">
        <label className="campo">
          <span>Palavra-chave</span>
          <input
            maxLength={30}
            value={rascunho.palavraChave}
            onChange={(e) => editar({ palavraChave: e.target.value })}
          />
        </label>
        <label className="campo">
          <span>Cronômetro</span>
          <select
            value={rascunho.regras.segundosParaGirar}
            onChange={(e) =>
              editar({ regras: { ...rascunho.regras, segundosParaGirar: Number(e.target.value) } })
            }
          >
            {CRONOMETROS.map(({ segundos, nome }) => (
              <option key={segundos} value={segundos}>
                {nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button className="principal grande" disabled={!configuracao}>
        {premio ? `Abrir sorteio de ${descreverPremio(premio)}` : 'Abrir sorteio'}
      </button>

      <div className="testar">
        <button type="button" disabled={!configuracao} onClick={testar}>
          Testar
        </button>
        <span>com</span>
        <input
          type="number"
          aria-label="Quantidade de participantes falsos"
          min={1}
          max={500}
          value={falsos}
          onChange={(e) => setFalsos(e.target.value)}
        />
        <span>participantes falsos</span>
      </div>
    </form>
  )
}
