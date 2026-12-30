import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { tocar } from '../sons'
import { acharCasa, acharPosicao, calcularAvanco, type FaseDeGiro } from './movimento'
import { projetar } from './trilho'
import { Icone, Texto } from './Texto'

export type Pintor = (agora: number) => number

export function Giro({
  cena,
  giro: recebido,
  pintar
}: {
  cena: CenaDaRoleta
  giro: FaseDeGiro
  pintar: RefObject<Pintor | null>
}) {
  const [giro] = useState(recebido)
  const trilho = useRef<HTMLOListElement>(null)
  const [atual, setAtual] = useState(() => ler(giro, Date.now()))
  useLayoutEffect(() => {
    let mostrado = atual
    let trocou = 0
    pintar.current = (agora) => {
      const ponto = ler(giro, agora)
      const parou = ponto.parou && !mostrado.parou
      if (parou || (ponto.casa !== mostrado.casa && agora - trocou >= 90)) {
        mostrado = ponto
        trocou = agora
        setAtual(ponto)
        tocar(parou ? 'parou' : 'passo')
      }
      if (trilho.current) {
        const posicao = acharPosicao(giro, ponto.avanco)
        const itens = trilho.current.children
        for (let i = 0; i < itens.length; i++) {
          const cartao = itens[i] as HTMLElement
          const distancia = i + 0.5 - posicao
          const visivel = Math.abs(distancia) <= 3.5
          if (cartao.hidden === visivel) cartao.hidden = !visivel
          if (!visivel) continue
          const { x, y, angulo, escala } = projetar(distancia)
          cartao.style.transform = `translate(${x}px,${-y}px) scale(${escala}) rotateY(${angulo}rad)`
          cartao.classList.toggle('ativo', i === ponto.casa)
        }
      }
      return mostrado.casa
    }
    return () => {
      pintar.current = null
    }
  }, [giro, pintar])
  return (
    <div className={atual.parou ? 'giro parou' : 'giro'}>
      {giro.roleta === 'roda' ? (
        <div className="disco">
          <div className="seta" />
        </div>
      ) : (
        <ol className="trilho" ref={trilho}>
          {giro.casas.map(({ nome }, i) => (
            <li key={i} hidden>
              <span>{nome}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="valendo">
        <Icone nome="presente" />
        <Texto tamanho={54} altura={110}>
          {cena.premio}
        </Texto>
      </div>
      <div className="placa">
        <Texto tamanho={58} altura={80}>
          {giro.casas[atual.casa]?.nome}
        </Texto>
      </div>
    </div>
  )
}

function ler(giro: FaseDeGiro, agora: number) {
  const avanco = calcularAvanco(giro, agora)
  return { avanco, casa: acharCasa(giro, avanco), parou: avanco === 1 }
}
