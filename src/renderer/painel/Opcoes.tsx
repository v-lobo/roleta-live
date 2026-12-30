import { useId } from 'react'

/** Escolhas lado a lado, das quais uma está sempre marcada. */
export function Opcoes<Valor extends string>({
  rotulo,
  opcoes,
  valor,
  impedida = false,
  className = '',
  mudar
}: {
  rotulo: string
  opcoes: readonly { valor: Valor; nome: string }[]
  valor: Valor
  impedida?: boolean
  className?: string
  mudar: (valor: Valor) => void
}) {
  const grupo = useId()
  return (
    <div
      className={`opcoes ${impedida ? 'desligada' : ''} ${className}`}
      role="group"
      aria-label={rotulo}
    >
      {opcoes.map((opcao) => (
        <label key={opcao.valor}>
          <input
            type="radio"
            name={grupo}
            disabled={impedida}
            checked={valor === opcao.valor}
            onChange={() => mudar(opcao.valor)}
          />
          <span>{opcao.nome}</span>
        </label>
      ))}
    </div>
  )
}
