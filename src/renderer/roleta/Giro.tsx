import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { marcarSons } from '../sons'
import {
  acharCasa,
  acharPosicao,
  calcularAvanco,
  listarPassos,
  PAUSA_ENTRE_NOMES_MS,
  type FaseDeGiro
} from './movimento'
import { acharEscalas } from './quadro'
import { acharOpacidade, projetar } from './trilho'
import { Coroa, Icone, Texto } from './Texto'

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
  const escalaDaFaixa = acharEscalas(cena).faixa
  useEffect(
    () =>
      marcarSons([
        ...listarPassos(giro).map((em) => ({ em, som: 'passo' as const })),
        { em: giro.paraEm, som: 'parou' }
      ]),
    [giro]
  )
  useLayoutEffect(() => {
    let mostrado = atual
    let trocou = 0
    pintar.current = (agora) => {
      const ponto = ler(giro, agora)
      const parou = ponto.parou && !mostrado.parou
      if (parou || (ponto.casa !== mostrado.casa && agora - trocou >= PAUSA_ENTRE_NOMES_MS)) {
        mostrado = ponto
        trocou = agora
        setAtual(ponto)
      }
      if (trilho.current) {
        const posicao = acharPosicao(giro, ponto.avanco)
        const itens = trilho.current.children
        for (let i = 0; i < itens.length; i++) {
          const cartao = itens[i] as HTMLElement
          // A faixa dá a volta: cada cartão aparece no lugar mais perto do marcador.
          const reta = i + 0.5 - posicao
          const distancia = reta - itens.length * Math.round(reta / itens.length)
          const opacidade = acharOpacidade(distancia, escalaDaFaixa)
          const visivel = opacidade > 0
          if (cartao.hidden === visivel) cartao.hidden = !visivel
          if (!visivel) continue
          const { x, y, angulo, escala } = projetar(distancia)
          cartao.style.transform = `translate(${x}px,${-y}px) scale(${escala}) rotateY(${angulo}rad)`
          cartao.style.opacity = String(opacidade)
          cartao.classList.toggle('ativo', i === ponto.casa)
        }
      }
      return mostrado.casa
    }
    return () => {
      pintar.current = null
    }
  }, [giro, pintar, escalaDaFaixa])
  const noPonteiro = giro.casas[atual.casa]
  return (
    <div className={atual.parou ? 'giro parou' : 'giro'}>
      {giro.roleta === 'roda' ? (
        <div className="disco">
          <div className="seta" />
        </div>
      ) : (
        <ol className="trilho" ref={trilho}>
          {giro.casas.map(({ nome, sub }, i) => (
            <li key={i} hidden>
              <div>
                <span>{nome}</span>
                {sub && <Coroa />}
              </div>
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
        <Texto tamanho={100} altura={128} coroa={noPonteiro?.sub ?? false}>
          {noPonteiro?.nome}
        </Texto>
      </div>
    </div>
  )
}

function ler(giro: FaseDeGiro, agora: number) {
  const avanco = calcularAvanco(giro, agora)
  return { avanco, casa: acharCasa(giro, avanco), parou: avanco === 1 }
}
