import { useEffect, useRef, useState } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { descreverTempo } from '../../compartilhado/sorteio'
import { Pokemon } from '../pixels/Pokemon'
import { escolherTamanho } from '../pixels/texto'
import { tocar } from '../sons'
import { useAgora } from '../useAgora'

const LARGURA_DO_TEXTO = 270

export function Chamada({ cena }: { cena: CenaDaRoleta }) {
  const { fase, horaDeGirar, participantes, palavraChave, premio } = cena
  const contando = fase.tipo === 'aberto' && horaDeGirar !== null
  const agora = useAgora(contando)
  const falta = contando ? horaDeGirar - agora : null
  const novato = useNovato(cena)

  return (
    <div className="cena chamada">
      <div className="fila">
        {cena.chegaram.map(({ id }) => (
          <Pokemon key={id} tamanho="icone" sorteio={cena.id} participante={id} />
        ))}
        {novato && (
          <p key={novato.id} className="caixa balao">
            {novato.nome} entrou!
          </p>
        )}
      </div>
      <div className="caixa">
        <p className={escolherTamanho(`Sorteio de ${premio}`, LARGURA_DO_TEXTO, 20)}>
          Sorteio de <em>{premio}</em>
        </p>
        <p>Para participar, digite no chat</p>
        <strong className={escolherTamanho(palavraChave, LARGURA_DO_TEXTO, 30)}>
          {palavraChave}
        </strong>
        <div className="rodape">
          <span>
            {participantes} {participantes === 1 ? 'participante' : 'participantes'}
          </span>
          {falta !== null && (
            <span>{falta > 0 ? `Giro em ${descreverTempo(falta)}` : 'A roleta já vai girar!'}</span>
          )}
        </div>
      </div>
    </div>
  )
}

/** Quem acabou de entrar. Em uma leva de entradas, só a última pessoa aparece. */
function useNovato({ chegaram, participantes }: CenaDaRoleta) {
  const [novato, setNovato] = useState<{ id: string; nome: string } | null>(null)
  const vistos = useRef(new Set(chegaram.map(({ id }) => id)))
  const quantos = useRef(participantes)

  useEffect(() => {
    const novos = chegaram.filter(({ id }) => !vistos.current.has(id))
    // Quando alguém é removido, um antigo volta para a fila sem ter acabado de entrar.
    const entrou = participantes > quantos.current ? novos.at(-1) : undefined
    novos.forEach(({ id }) => vistos.current.add(id))
    quantos.current = participantes
    if (!entrou) return
    setNovato(entrou)
    tocar('entrada')
  }, [chegaram, participantes])

  return novato
}
