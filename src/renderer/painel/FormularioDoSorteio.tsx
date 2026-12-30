import { useState, type FormEvent } from 'react'
import { descreverPremio, type Premio } from '../../compartilhado/sorteio'
import { EscolhaDoPremio } from './EscolhaDoPremio'
import type { Pedir } from './Painel'
import { lerSorteio, type RascunhoDeSorteio } from './rascunho'

const CRONOMETROS = [
  { segundos: 0, nome: 'Sem cronômetro' },
  { segundos: 30, nome: '30 segundos' },
  { segundos: 60, nome: '1 minuto' },
  { segundos: 120, nome: '2 minutos' },
  { segundos: 180, nome: '3 minutos' },
  { segundos: 300, nome: '5 minutos' },
  { segundos: 600, nome: '10 minutos' }
]

export type Editar = (mudanca: Partial<RascunhoDeSorteio>) => void

export function FormularioDoSorteio({
  rascunho,
  atalhos,
  editar,
  pedir
}: {
  rascunho: RascunhoDeSorteio
  atalhos: Premio[]
  editar: Editar
  pedir: Pedir
}) {
  const [falsos, setFalsos] = useState('30')
  const configuracao = lerSorteio(rascunho)

  const abrir = (evento: FormEvent) => {
    evento.preventDefault()
    if (configuracao) void pedir(window.pokeroleta.abrirSorteio(configuracao))
  }
  const testar = () => {
    if (configuracao) void pedir(window.pokeroleta.testarSorteio(configuracao, Number(falsos)))
  }

  return (
    <form className="formulario" onSubmit={abrir}>
      <EscolhaDoPremio
        premio={rascunho.premio}
        atalhos={atalhos}
        mudar={(premio) => editar({ premio })}
        pedir={pedir}
      />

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
        {configuracao
          ? `Abrir sorteio de ${descreverPremio(configuracao.premio)}`
          : 'Abrir sorteio'}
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
