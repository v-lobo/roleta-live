import { useRef, useState } from 'react'
import type { Conta } from '../../compartilhado/painel'
import type { Premio } from '../../compartilhado/sorteio'
import type { VencedorInformado } from '../../compartilhado/vitorias'
import { Combobox } from './Combobox'
import { EscolhaDoPremio } from './EscolhaDoPremio'
import { lerPremio, type RascunhoDePremio } from './rascunho'

export interface RascunhoDeVencedor {
  nick: string
  /** Conhecido quando o nick veio das sugestões. */
  id?: string | undefined
  premio: RascunhoDePremio
}

/** Devolve null enquanto falta o nick ou o prêmio. */
export function lerVencedor({ nick, id, premio }: RascunhoDeVencedor): VencedorInformado | null {
  const pronto = lerPremio(premio)
  return nick.trim() && pronto ? { nick: nick.trim(), id, premio: pronto } : null
}

export function CamposDoVencedor({
  vencedor,
  atalhos,
  mudar
}: {
  vencedor: RascunhoDeVencedor
  atalhos: Premio[]
  mudar: (vencedor: RascunhoDeVencedor) => void
}) {
  const [sugestoes, setSugestoes] = useState<Conta[]>([])
  const ultimaBusca = useRef(0)

  const sugerir = async (texto: string) => {
    const busca = ++ultimaBusca.current
    const contas = await window.pokeroleta.sugerirContas(texto)
    if (busca === ultimaBusca.current) setSugestoes(contas)
  }

  const mudarNick = (nick: string) => {
    const conta = sugestoes.find(({ nome }) => nome.toLowerCase() === nick.trim().toLowerCase())
    mudar({ ...vencedor, nick, id: conta?.id })
    void sugerir(nick)
  }

  return (
    <div className="campos-do-vencedor">
      <Combobox
        rotulo="Nick do vencedor"
        placeholder="Nick na Twitch"
        valor={vencedor.nick}
        opcoes={sugestoes.map(({ nome }) => nome)}
        aoFocar={() => void sugerir(vencedor.nick)}
        mudar={mudarNick}
      />
      <EscolhaDoPremio
        premio={vencedor.premio}
        atalhos={atalhos}
        mudar={(premio) => mudar({ ...vencedor, premio })}
      />
    </div>
  )
}
