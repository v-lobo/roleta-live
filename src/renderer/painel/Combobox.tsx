import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

/** Um campo de texto livre com sugestões, que o teclado também percorre. */
export function Combobox({
  rotulo,
  valor,
  opcoes,
  placeholder,
  aoFocar,
  mudar
}: {
  rotulo: string
  valor: string
  opcoes: string[]
  placeholder?: string
  aoFocar?: () => void
  mudar: (valor: string) => void
}) {
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const [marcada, setMarcada] = useState(-1)
  const lista = useRef<HTMLUListElement>(null)
  const visivel = aberto && opcoes.length > 0

  useEffect(() => {
    lista.current?.children[marcada]?.scrollIntoView({ block: 'nearest' })
  }, [marcada])

  const trocar = (novo: string, manterAberto: boolean) => {
    mudar(novo)
    setMarcada(-1)
    setAberto(manterAberto)
  }

  const teclar = (evento: KeyboardEvent) => {
    const passo = { ArrowDown: 1, ArrowUp: -1 }[evento.key]
    if (passo && opcoes.length > 0) {
      evento.preventDefault()
      setAberto(true)
      const seguinte = marcada < 0 && passo < 0 ? -1 : marcada + passo
      setMarcada((seguinte + opcoes.length) % opcoes.length)
    }
    const escolhida = visivel ? opcoes[marcada] : undefined
    if (evento.key === 'Enter' && escolhida !== undefined) {
      evento.preventDefault()
      trocar(escolhida, false)
    }
    if (evento.key === 'Escape') setAberto(false)
  }

  return (
    <div className="combobox">
      <input
        role="combobox"
        aria-label={rotulo}
        aria-expanded={visivel}
        aria-controls={id}
        aria-autocomplete="list"
        aria-activedescendant={visivel && marcada >= 0 ? `${id}-${marcada}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={valor}
        onChange={(e) => trocar(e.target.value, true)}
        onKeyDown={teclar}
        onClick={() => setAberto(true)}
        onFocus={() => {
          aoFocar?.()
          setAberto(true)
        }}
        onBlur={() => setAberto(false)}
      />
      {visivel && (
        <ul
          id={id}
          ref={lista}
          role="listbox"
          aria-label={rotulo}
          // Sem isso o campo perderia o foco e a lista sumiria antes do clique.
          onMouseDown={(e) => e.preventDefault()}
        >
          {opcoes.map((opcao, i) => (
            <li
              key={opcao}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === marcada}
              onClick={() => trocar(opcao, false)}
            >
              {opcao}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
