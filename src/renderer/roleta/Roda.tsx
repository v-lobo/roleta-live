import { memo, useLayoutEffect, useRef, type RefObject } from 'react'
import pokebola from '../pixels/imagens/pokebola.png'
import { acharImagem } from '../pixels/Pokemon'
import { LETRA } from '../pixels/texto'
import type { Pintor } from './Giro'
import ponteiro from './imagens/ponteiro.png'
import { acharAngulo, somarCasas, type FaseDeGiro } from './movimento'

const DIAMETRO = 172
const RAIO = DIAMETRO / 2
/** Até onde vão as fatias. O resto é a moldura. */
const RAIO_DAS_FATIAS = RAIO - 6
const RAIO_DO_MIOLO = 15
const VOLTA = Math.PI * 2
const CORES = ['#f07868', '#f8d058', '#88c870', '#78b0f0', '#f8a858', '#b898e8']
const TINTA = '#303038'
const PAPEL = '#f8f8f0'
const FONTE = '"Jersey 10", sans-serif'
const MAIOR_NOME = 10
/** Ao lado do ícone, um nome comprido diminui até aqui antes de ser cortado. */
const MENOR_NOME_INTEIRO = 7
/** Abaixo disso o nome seria só um risco. */
const MENOR_NOME = 2.5
/** Um nome mais comprido que isto é cortado, para não encolher demais. */
const MAXIMO_DE_LETRAS = 16
const LADO_DO_ICONE = 32
/** Largura da fatia, na altura do ícone, a partir da qual ele cabe. */
const FATIA_COM_ICONE = 22

export const Roda = memo(function Roda({
  giro,
  sorteio,
  pintor
}: {
  giro: FaseDeGiro
  sorteio: string
  pintor: RefObject<Pintor>
}) {
  const tela = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const canvas = tela.current
    const pincel = canvas?.getContext('2d')
    if (!canvas || !pincel) return
    let icones: (HTMLImageElement | null)[] = []
    let disco: HTMLCanvasElement | null = null
    let ultimoAvanco = 0

    pintor.current = (avanco) => {
      ultimoAvanco = avanco
      const lado = Math.round(canvas.getBoundingClientRect().width * devicePixelRatio)
      if (disco?.width !== lado) {
        canvas.width = canvas.height = lado
        disco = desenharDisco(giro, icones, lado)
      }
      pincel.setTransform(1, 0, 0, 1, lado / 2, lado / 2)
      pincel.clearRect(-lado / 2, -lado / 2, lado, lado)
      pincel.rotate(acharAngulo(giro, avanco) * VOLTA)
      pincel.drawImage(disco, -lado / 2, -lado / 2)
    }

    // O giro começa na hora. Os nomes e os ícones entram assim que a fonte e as imagens chegam.
    let desmontada = false
    const nomes = giro.casas.map(({ nome }) => nome).join('')
    const fonte = document.fonts.load(`10px ${FONTE}`, nomes).catch(() => [])
    void Promise.all([fonte, ...escolherIcones(giro, sorteio).map(baixar)]).then(
      ([, ...baixados]) => {
        if (desmontada) return
        icones = baixados
        disco = null
        pintor.current(ultimoAvanco)
      }
    )
    return () => {
      desmontada = true
    }
  }, [giro, sorteio, pintor])

  return (
    <div className="disco">
      <canvas ref={tela} />
      <img className="miolo" src={pokebola} alt="" />
      <img className="ponteiro" src={ponteiro} alt="" />
    </div>
  )
})

/** O disco inteiro é desenhado uma vez só e depois apenas girado, mesmo com centenas de fatias. */
function desenharDisco(
  { casas }: FaseDeGiro,
  icones: (HTMLImageElement | null)[],
  lado: number
): HTMLCanvasElement {
  const disco = document.createElement('canvas')
  disco.width = disco.height = lado
  const pincel = disco.getContext('2d')
  if (!pincel) return disco
  pincel.imageSmoothingEnabled = false
  pincel.scale(lado / DIAMETRO, lado / DIAMETRO)
  pincel.translate(RAIO, RAIO)
  pintarCirculo(pincel, RAIO, TINTA)
  pintarCirculo(pincel, RAIO - 1.5, PAPEL)
  pintarCirculo(pincel, RAIO_DAS_FATIAS + 1.5, TINTA)

  const total = somarCasas(casas)
  let inicio = 0
  casas.forEach(({ nome, peso }, i) => {
    const angulo = (peso / total) * VOLTA
    pincel.beginPath()
    if (casas.length > 1) pincel.moveTo(0, 0)
    pincel.arc(0, 0, RAIO_DAS_FATIAS, inicio, inicio + angulo)
    pincel.closePath()
    pincel.fillStyle = escolherCor(i, casas.length)
    pincel.fill()
    // Em fatias muito finas, o contorno cobriria a cor.
    if (casas.length > 1 && angulo * RAIO_DAS_FATIAS > 5) {
      pincel.strokeStyle = TINTA
      pincel.lineWidth = 1
      pincel.stroke()
    }

    pincel.save()
    pincel.rotate(inicio + angulo / 2)
    const icone = icones[i]
    if (icone) pincel.drawImage(icone, RAIO_DAS_FATIAS - LADO_DO_ICONE, -LADO_DO_ICONE / 2)
    // As imagens têm uma margem vazia, então o nome pode chegar um pouco mais perto.
    escreverNome(pincel, nome, angulo, RAIO_DAS_FATIAS - (icone ? LADO_DO_ICONE - 2 : 4))
    pincel.restore()
    inicio += angulo
  })

  pintarCirculo(pincel, RAIO_DO_MIOLO, TINTA)
  return disco
}

/** O nome vai do miolo para a borda, então fica na horizontal quando a fatia chega ao ponteiro. */
function escreverNome(
  pincel: CanvasRenderingContext2D,
  nome: string,
  angulo: number,
  fim: number
): void {
  const letras = Math.min(nome.length, MAXIMO_DE_LETRAS)
  const espaco = fim - RAIO_DO_MIOLO - 2
  const paraCaber = Math.max(MENOR_NOME_INTEIRO, espaco / (letras * LETRA))
  // A fatia afina perto do miolo, então o limite é a altura dela onde o nome começa.
  const daFatia = (angulo * fim) / (0.75 + letras * LETRA * angulo)
  const tamanho = Math.min(MAIOR_NOME, paraCaber, daFatia)
  if (tamanho < MENOR_NOME) return
  pincel.font = `${tamanho}px ${FONTE}`
  pincel.textAlign = 'right'
  pincel.textBaseline = 'middle'
  pincel.fillStyle = TINTA
  const largura = Math.min(espaco, MAXIMO_DE_LETRAS * LETRA * tamanho)
  let texto = nome
  for (let quantas = nome.length - 1; quantas > 0; quantas--) {
    if (pincel.measureText(texto).width <= largura) break
    texto = `${nome.slice(0, quantas)}…`
  }
  pincel.fillText(texto, fim, 0)
}

function pintarCirculo(pincel: CanvasRenderingContext2D, raio: number, cor: string): void {
  pincel.beginPath()
  pincel.arc(0, 0, raio, 0, VOLTA)
  pincel.fillStyle = cor
  pincel.fill()
}

/** A última fatia encosta na primeira, então não pode repetir a cor dela. */
function escolherCor(posicao: number, quantas: number): string {
  const repetiria = posicao > 0 && posicao === quantas - 1 && posicao % CORES.length === 0
  return CORES[repetiria ? 2 : posicao % CORES.length] as string
}

function escolherIcones({ casas }: FaseDeGiro, sorteio: string): (string | null)[] {
  const total = somarCasas(casas)
  const raio = RAIO_DAS_FATIAS - LADO_DO_ICONE / 2
  return casas.map(({ id, peso }) => {
    const cabe = (peso / total) * VOLTA * raio >= FATIA_COM_ICONE
    return cabe ? acharImagem('icone', sorteio, id) : null
  })
}

async function baixar(endereco: string | null): Promise<HTMLImageElement | null> {
  if (!endereco) return null
  const imagem = new Image()
  imagem.src = endereco
  return imagem.decode().then(
    () => imagem,
    () => null
  )
}
