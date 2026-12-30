import { useEffect, useRef, useState } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { acharImagem, Pokemon } from '../pixels/Pokemon'
import { escolherTamanho } from '../pixels/texto'
import { tocar } from '../sons'
import { Faixa } from './Faixa'
import plataforma from './imagens/plataforma.png'
import { acharCasa, calcularAvanco, type FaseDeGiro } from './movimento'
import { Roda } from './Roda'

/** Trocar o Pokémon a cada quadro seria um pisca-pisca. */
const PAUSA_ENTRE_CASAS_MS = 90
const LARGURA_AO_LADO = 116
const LARGURA_NA_FAIXA = 200

/** Redesenha a roleta em um ponto do giro. */
export type Pintor = (avanco: number) => void

export function Giro({ cena, giro: recebido }: { cena: CenaDaRoleta; giro: FaseDeGiro }) {
  // Cada entrada no chat traz a cena de novo. O giro é o mesmo, e a roda não deve ser refeita.
  const [giro] = useState(recebido)
  const pintor = useRef<Pintor>(() => undefined)
  const [{ casa, parou }, setPonteiro] = useState(() => lerPonteiro(giro))
  const naVez = giro.casas[casa]

  useEffect(() => {
    let quadro = 0
    let mostrado = lerPonteiro(giro)
    let trocouEm = 0
    const desenhar = () => {
      pintor.current(calcularAvanco(giro, Date.now()))
      const atual = lerPonteiro(giro)
      const acabouDeParar = atual.parou && !mostrado.parou
      const passou = atual.casa !== mostrado.casa && Date.now() - trocouEm >= PAUSA_ENTRE_CASAS_MS
      if (acabouDeParar || passou) {
        mostrado = atual
        trocouEm = Date.now()
        setPonteiro(atual)
        tocar(acabouDeParar ? 'parou' : 'passo')
      }
      if (!atual.parou) quadro = requestAnimationFrame(desenhar)
    }
    desenhar()
    return () => cancelAnimationFrame(quadro)
  }, [giro])

  // Baixadas antes, as imagens não falham ao passar pelo ponteiro.
  useEffect(() => {
    for (const { id } of giro.casas) new Image().src = acharImagem('grande', cena.id, id)
  }, [giro, cena.id])

  if (!naVez) return null
  const naRoda = giro.roleta === 'roda'
  const largura = naRoda ? LARGURA_AO_LADO : LARGURA_NA_FAIXA
  const titulo = (
    <p className="caixa titulo">
      <span>Valendo</span> <em className={escolherTamanho(cena.premio, largura, 20)}>{cena.premio}</em>
    </p>
  )
  const placa = (
    <p className={`caixa placa ${escolherTamanho(naVez.nome, largura, 20)}`}>{naVez.nome}</p>
  )

  return naRoda ? (
    <div className={`cena giro na-roda ${parou ? 'parou' : ''}`}>
      <Roda giro={giro} sorteio={cena.id} pintor={pintor} />
      <div className="ao-lado">
        {titulo}
        <div className="palanque">
          <img src={plataforma} alt="" />
          <Pokemon className="bicho" tamanho="grande" sorteio={cena.id} participante={naVez.id} />
        </div>
        {placa}
      </div>
    </div>
  ) : (
    <div className={`cena giro na-faixa ${parou ? 'parou' : ''}`}>
      {titulo}
      <Faixa giro={giro} sorteio={cena.id} pintor={pintor} />
      {placa}
    </div>
  )
}

function lerPonteiro(giro: FaseDeGiro): { casa: number; parou: boolean } {
  const avanco = calcularAvanco(giro, Date.now())
  return { casa: acharCasa(giro, avanco), parou: avanco === 1 }
}
