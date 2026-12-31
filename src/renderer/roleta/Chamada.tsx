import { useEffect, useRef } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { descreverTempo } from '../../compartilhado/sorteio'
import { tocar } from '../sons'
import { useAgora } from '../useAgora'
import { Icone, Texto } from './Texto'

export function Chamada({ cena }: { cena: CenaDaRoleta }) {
  const { chegaram, participantes, horaDeGirar } = cena
  const agora = useAgora(horaDeGirar !== null)
  const ultimo = chegaram.at(-1)
  const anterior = useRef(cena)
  useEffect(() => {
    const antes = anterior.current
    if (
      ultimo &&
      participantes > antes.participantes &&
      !antes.chegaram.some((p) => p.id === ultimo.id)
    ) {
      tocar('entrada')
    }
    anterior.current = cena
  }, [cena, participantes, ultimo])
  return (
    <>
      {ultimo && (
        <div className="entrada" key={ultimo.id}>
          <Icone nome="pessoa" />
          <Texto tamanho={40} altura={54} coroa={ultimo.sub} fim=" entrou!">
            {ultimo.nome}
          </Texto>
        </div>
      )}
      <div className="painel">
        <div className="selo">
          <Icone nome="presente" />
          Prêmio
        </div>
        <Texto tamanho={86} altura={130}>
          {cena.premio}
        </Texto>
        <div className="linha" />
        <p>Digite no chat para participar</p>
        <div className="destaque">
          <Texto tamanho={85} altura={106}>
            {cena.palavraChave}
          </Texto>
        </div>
        <footer>
          <span>
            <Icone nome="pessoa" />
            {participantes} {participantes === 1 ? 'participante' : 'participantes'}
          </span>
          {horaDeGirar !== null && (
            <span>
              <Icone nome="tempo" />
              {horaDeGirar > agora
                ? `Giro em ${descreverTempo(horaDeGirar - agora)}`
                : 'Giro a seguir'}
            </span>
          )}
        </footer>
      </div>
    </>
  )
}
