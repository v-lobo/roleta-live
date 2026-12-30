import { useId, useState } from 'react'
import { descreverPremio, type Premio } from '../../compartilhado/sorteio'
import type { Pedir } from './Painel'
import { criarRascunhoDePremio, lerPremio, type RascunhoDePremio } from './rascunho'

const TIPOS: { valor: RascunhoDePremio['tipo']; nome: string }[] = [
  { valor: 'KK', nome: 'KK' },
  { valor: 'DD', nome: 'DD' },
  { valor: 'especial', nome: 'Especial' }
]

export function EscolhaDoPremio({
  premio,
  atalhos,
  mudar,
  pedir
}: {
  premio: RascunhoDePremio
  atalhos: Premio[]
  mudar: (premio: RascunhoDePremio) => void
  /** Presente onde os próprios atalhos também podem ser editados. */
  pedir?: Pedir
}) {
  const grupo = useId()

  return (
    <fieldset className="premio">
      <legend>Prêmio</legend>
      <div className="opcoes">
        {TIPOS.map(({ valor, nome }) => (
          <label key={valor}>
            <input
              type="radio"
              name={grupo}
              checked={premio.tipo === valor}
              onChange={() => mudar({ ...premio, tipo: valor })}
            />
            <span>{nome}</span>
          </label>
        ))}
      </div>
      {premio.tipo === 'especial' ? (
        <input
          aria-label="Item ou Pokémon"
          placeholder="Item ou Pokémon"
          maxLength={60}
          value={premio.descricao}
          onChange={(e) => mudar({ ...premio, descricao: e.target.value })}
        />
      ) : (
        <input
          aria-label={`Quantia em ${premio.tipo}`}
          placeholder={premio.tipo === 'KK' ? 'Quantia, como 5 ou 1,5' : 'Quantia, como 30'}
          inputMode="decimal"
          value={premio.quantia}
          onChange={(e) => mudar({ ...premio, quantia: e.target.value })}
        />
      )}
      <Atalhos
        atalhos={atalhos}
        atual={lerPremio(premio)}
        escolher={(atalho) => mudar(criarRascunhoDePremio(atalho))}
        pedir={pedir}
      />
    </fieldset>
  )
}

function Atalhos({
  atalhos,
  atual,
  escolher,
  pedir
}: {
  atalhos: Premio[]
  atual: Premio | null
  escolher: (premio: Premio) => void
  pedir: Pedir | undefined
}) {
  const [editando, setEditando] = useState(false)
  const nomes = atalhos.map(descreverPremio)
  const novo = atual && !nomes.includes(descreverPremio(atual)) ? atual : null

  if (!editando) {
    return (
      <div className="atalhos" role="group" aria-label="Atalhos de prêmio">
        {atalhos.map((atalho, i) => (
          <button key={nomes[i]} type="button" onClick={() => escolher(atalho)}>
            {nomes[i]}
          </button>
        ))}
        {pedir && (
          <button type="button" className="discreto" onClick={() => setEditando(true)}>
            Editar atalhos
          </button>
        )}
      </div>
    )
  }

  const gravar = (novos: Premio[]) => void pedir?.(window.pokeroleta.gravarAtalhos(novos))
  return (
    <div className="atalhos" role="group" aria-label="Atalhos de prêmio">
      {atalhos.map((atalho, i) => (
        <button
          key={nomes[i]}
          type="button"
          className="removivel"
          aria-label={`Remover atalho ${nomes[i]}`}
          onClick={() => gravar(atalhos.filter((a) => a !== atalho))}
        >
          {nomes[i]}
        </button>
      ))}
      {novo ? (
        <button type="button" onClick={() => gravar([...atalhos, novo])}>
          Adicionar {descreverPremio(novo)}
        </button>
      ) : (
        <span className="apoio">Preencha outro prêmio acima para adicionar.</span>
      )}
      <button type="button" className="discreto" onClick={() => setEditando(false)}>
        Pronto
      </button>
    </div>
  )
}
