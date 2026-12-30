import type { CSSProperties } from 'react'

export function Confetes({ quantos, largura }: { quantos: number; largura: number }) {
  return Array.from({ length: quantos }, (_, i) => (
    <i
      key={i}
      className="confete"
      // 47 não tem divisor em comum com as larguras usadas, então eles não formam fileiras.
      style={{ left: (i * 47) % largura, '--atraso': `${900 + i * 90}ms` } as CSSProperties}
    />
  ))
}
