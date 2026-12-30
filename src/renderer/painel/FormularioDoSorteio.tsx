import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { descreverPremio, type Moeda, type Premio } from '../../compartilhado/sorteio'
import type { Pedir } from './Painel'

export interface Rascunho {
  palavraChave: string
  tipo: Moeda | 'especial'
  quantia: string
  descricao: string
}

export const RASCUNHO_INICIAL: Rascunho = {
  palavraChave: '!pokebola',
  tipo: 'KK',
  quantia: '',
  descricao: ''
}

const TIPOS: { valor: Rascunho['tipo']; nome: string }[] = [
  { valor: 'KK', nome: 'KK' },
  { valor: 'DD', nome: 'DD' },
  { valor: 'especial', nome: 'Especial' }
]

export function FormularioDoSorteio({
  rascunho,
  aoEditar,
  pedir
}: {
  rascunho: Rascunho
  aoEditar: Dispatch<SetStateAction<Rascunho>>
  pedir: Pedir
}) {
  const premio = lerPremio(rascunho)
  const pronto = premio && rascunho.palavraChave.trim()
  const editar = (mudanca: Partial<Rascunho>) => aoEditar((atual) => ({ ...atual, ...mudanca }))

  const abrir = (evento: FormEvent) => {
    evento.preventDefault()
    if (!pronto) return
    void pedir(window.pokeroleta.abrirSorteio({ palavraChave: rascunho.palavraChave, premio }))
  }

  return (
    <form onSubmit={abrir}>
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

      <label className="campo">
        <span>Palavra-chave no chat</span>
        <input
          maxLength={30}
          value={rascunho.palavraChave}
          onChange={(e) => editar({ palavraChave: e.target.value })}
        />
      </label>

      <button className="principal grande" disabled={!pronto}>
        {premio ? `Abrir sorteio de ${descreverPremio(premio)}` : 'Abrir sorteio'}
      </button>
    </form>
  )
}

function lerPremio({ tipo, quantia, descricao }: Rascunho): Premio | null {
  if (tipo === 'especial') {
    return descricao.trim() ? { tipo: 'especial', descricao: descricao.trim() } : null
  }
  const limpa = quantia.trim()
  if (!/^\d+([.,]\d+)?$/.test(limpa)) return null
  const valor = Number(limpa.replace(',', '.'))
  return valor > 0 ? { tipo: 'moeda', moeda: tipo, quantia: valor } : null
}
