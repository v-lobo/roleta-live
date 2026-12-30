import { useState } from 'react'

/** Um botão que pede confirmação ali mesmo antes de agir. */
export function BotaoComPergunta({
  rotulo,
  nome,
  pergunta,
  sim,
  nao,
  discreto = false,
  impedido,
  agir
}: {
  rotulo: string
  /** O que leitores de tela dizem, quando o rótulo sozinho não basta. */
  nome?: string
  /** Sem pergunta, o botão age na hora. */
  pergunta: string | null
  sim: string
  nao: string
  discreto?: boolean
  /** Por que o botão não pode ser usado agora. */
  impedido?: string | undefined
  agir: () => void
}) {
  const [perguntando, setPerguntando] = useState(false)

  if (!perguntando || !pergunta) {
    return (
      <button
        type="button"
        className={discreto ? 'discreto' : undefined}
        aria-label={nome}
        disabled={Boolean(impedido)}
        title={impedido}
        onClick={() => (pergunta ? setPerguntando(true) : agir())}
      >
        {rotulo}
      </button>
    )
  }
  return (
    <div className="pergunta">
      <p>{pergunta}</p>
      <button
        type="button"
        onClick={() => {
          setPerguntando(false)
          agir()
        }}
      >
        {sim}
      </button>
      <button type="button" className="discreto" onClick={() => setPerguntando(false)}>
        {nao}
      </button>
    </div>
  )
}
