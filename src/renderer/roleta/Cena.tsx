import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { useAgora } from '../useAgora'
import { Captura } from './Captura'
import { Chamada } from './Chamada'
import { Giro } from './Giro'

const RESULTADO_NA_TELA_MS = 8_000

export function Cena({ cena }: { cena: CenaDaRoleta }) {
  const { fase } = cena
  const terminou = fase.tipo === 'capturado' || fase.tipo === 'escapou'
  const agora = useAgora(terminou)

  if (fase.tipo === 'girando') return <Giro key={fase.inicio} cena={cena} giro={fase} />
  // Depois do resultado, a chamada volta: a palavra-chave vale até o sorteio ser encerrado.
  if (fase.tipo === 'aberto' || (terminou && agora >= fase.em + RESULTADO_NA_TELA_MS)) {
    return <Chamada cena={cena} />
  }
  return <Captura cena={cena} fase={fase} />
}
