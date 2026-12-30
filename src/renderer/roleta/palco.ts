import * as T from 'three'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { criarDestaque, escolherRetrato, lerAtlas } from './colecao'
import { criarMiniatura } from './miniatura'
import { acharAngulo, acharPosicao, calcularAvanco } from './movimento'
import { criarBase, criarBola, volta } from './objetos'
import { criarParticulas } from './particulas'
import { criarRoda, pintarRoda } from './roda'
import { projetar } from './trilho'

const limitar = (n: number) => Math.min(1, Math.max(0, n))
const suave = (n: number) => limitar(n) ** 2 * (3 - 2 * limitar(n))
const salto = (n: number) => 4 * limitar(n) * (1 - limitar(n))

export function montarPalco(
  tela: HTMLCanvasElement,
  contexto: WebGL2RenderingContext,
  aoFalhar: () => void
) {
  const motor = new T.WebGLRenderer({
    canvas: tela,
    context: contexto,
    alpha: true,
    antialias: true
  })
  const cena = new T.Scene()
  const camera = new T.OrthographicCamera(-800, 800, 450, -450, 1, 3400)
  camera.position.z = 1800
  const luz = new T.DirectionalLight(0xfffaff, 2.3)
  luz.position.set(-380, 600, 480)
  const recorte = new T.DirectionalLight(0x68eeff, 2.6)
  recorte.position.set(400, 150, -220)
  cena.add(luz, recorte, new T.HemisphereLight(0xeeffff, 0x749ae7, 1.65))
  const { base, marcas, sombra } = criarBase()
  const { bola, dobradica, botao } = criarBola()
  const { roda, frente, face, luzes } = criarRoda()
  const { particulas, animar } = criarParticulas()
  cena.add(base, bola, roda, particulas)

  let atlas: T.Texture | null = null
  const destaque = criarDestaque(motor)
  const grade = new T.PlaneGeometry(1, 1, 88, 88)
  const bonecos: ReturnType<typeof criarMiniatura>[] = []
  let fechado = false
  let repintar = true
  void lerAtlas()
    .then((textura) => {
      if (fechado) {
        textura.image.close()
        textura.dispose()
        return
      }
      atlas = textura
      motor.initTexture(atlas)
      for (let i = 0; i < 7; i++) {
        const boneco = criarMiniatura(grade, atlas)
        bonecos.push(boneco)
        cena.add(boneco.malha)
      }
      repintar = true
    })
    .catch(() => {
      if (!fechado) aoFalhar()
    })
  void document.fonts.load('900 32px Nunito').then(() => {
    repintar = true
  })

  const ajustar = () => {
    const escala = Math.min(
      1.2,
      (innerWidth / 1600) * devicePixelRatio,
      (innerHeight / 900) * devicePixelRatio
    )
    motor.setSize(Math.round(1600 * escala), Math.round(900 * escala), false)
  }
  ajustar()
  window.addEventListener('resize', ajustar)
  let ultimoGiro: number | undefined

  function desenhar(dados: CenaDaRoleta, agora: number, selecionado = 0) {
    const { fase } = dados
    const t = agora / 1000
    const giro = fase.tipo === 'girando' ? fase : null
    const avanco = giro ? calcularAvanco(giro, agora) : 0
    const naRoda = giro?.roleta === 'roda'
    const faixa = giro?.roleta === 'faixa'
    const foco = fase.tipo === 'aberto' ? dados.chegaram.at(-1)?.id : fase.sorteado.id
    destaque.preparar(foco ? escolherRetrato(dados.id, foco) : 0)
    roda.visible = naRoda
    base.visible = !faixa
    bola.visible = !faixa
    particulas.visible = false
    let aproximacao = 0
    for (const { malha } of bonecos) malha.visible = false
    function exibir(
      indice: number,
      id: string,
      x: number,
      y: number,
      lado: number,
      giroY: number,
      luz = 0
    ) {
      const b = bonecos[indice]
      if (!b || lado < 1) return
      const numero = escolherRetrato(dados.id, id)
      const folha = !giro || avanco === 1 ? destaque.obter(numero) : undefined
      b.mostrar(numero, luz, agora, folha)
      b.malha.visible = true
      b.malha.position.set(x, y, 110)
      b.malha.scale.setScalar(lado)
      b.malha.rotation.set(0, giroY, 0)
    }

    if (giro && faixa) {
      const posicao = acharPosicao(giro, avanco)
      for (let i = 0; i < 7; i++) {
        const indice = Math.floor(posicao) + i - 3
        const casa = giro.casas[indice]
        if (!casa) continue
        const { x, y, angulo, escala } = projetar(indice + 0.5 - posicao)
        exibir(i, casa.id, x, y + 28 * escala, 216 * escala, angulo)
      }
    } else if (giro && naRoda) {
      if (ultimoGiro !== giro.inicio || repintar) {
        face.map?.dispose()
        face.map = pintarRoda(giro, dados.id, atlas)
        face.needsUpdate = true
        ultimoGiro = giro.inicio
        repintar = false
      }
      frente.rotation.z = -acharAngulo(giro, avanco) * volta
      roda.rotation.y = -0.16 - 0.34 * (1 - suave((agora - giro.inicio) / 850))
      luzes.rotation.z = frente.rotation.z * 0.25
      base.position.set(392, -141, 0)
      base.scale.setScalar(0.85)
      bola.position.set(-361 + 45 * Math.sin(roda.rotation.y), 0, 45)
      bola.scale.setScalar(0.75)
      bola.rotation.set(0.12, -0.16, 0.14 * Math.sin(t * 3))
      dobradica.rotation.x = 0
      botao.color.set(avanco === 1 ? '#65ffe0' : '#ffffff')

      const casa = giro.casas[selecionado]
      const pulo = salto((agora - giro.fim + 900) / 560)
      if (casa) exibir(0, casa.id, 392, 34 + 44 * pulo, 335 + 20 * pulo, 0.12 * Math.sin(t * 2))
    } else if (fase.tipo !== 'girando') {
      const chamada = fase.tipo === 'aberto'
      const resgate = fase.tipo === 'resgate'
      const ganhou = fase.tipo === 'capturado'
      const tempo = chamada ? 0 : t - (resgate ? fase.inicio : fase.em) / 1000
      if (!chamada) {
        animar(tempo, fase.tipo)
        aproximacao = resgate ? 0.12 * salto((tempo - 0.84) / 0.86) : 0.11 * salto(tempo / 1.35)
      }
      const id = foco
      const centro = -390
      base.position.set(centro, -185, 0)
      base.scale.setScalar(1)
      let x = 0,
        y = -35,
        tamanho = 1.5,
        abrir = 0,
        rolar = 0,
        virar = 0
      let bx = 0,
        by = 18,
        lado = 385,
        brilho = 0
      if (chamada) {
        x = id ? 159 : 0
        tamanho = id ? 0.94 : 1.98
        y = id ? -113 : 27 + 14 * Math.sin(t * 2)
        bx = -46
        by = 39 + 9 * Math.sin(t * 2.8)
        virar = -0.24 + 0.27 * Math.sin(t * 1.7)
        rolar = -0.13
      } else if (resgate) {
        const voo = limitar((tempo - 0.5) / 0.5)
        const recolher = suave((tempo - 1) / 0.4)
        const cair = limitar((tempo - 1.4) / 0.2)
        const ciclo = (tempo - 2.4) % 4
        const balanco = ciclo < 0 || ciclo > 2.24 ? 0 : (ciclo % 0.8) / 0.64
        rolar = -volta * (1 - voo) + 0.32 * Math.sin(balanco * volta) * salto(balanco)
        x = 224 * (1 - voo) + 73 * salto(voo) - 90 * rolar * voo
        y =
          -104 +
          voo * 246 +
          192 * salto(voo) -
          177 * cair * cair +
          60 * salto((tempo - 1.6) / 0.2) +
          21 * salto((tempo - 1.8) / 0.17)
        tamanho = 0.87 - 0.18 * voo + 0.81 * suave((tempo - 1.35) / 0.4)
        abrir = suave((tempo - 1) / 0.1) - suave((tempo - 1.31) / 0.14)
        lado *= 1 - recolher
        by += 130 * recolher
        brilho = suave((tempo - 1) / 0.14)
      } else if (ganhou) {
        const revelar = suave((tempo - 0.6) / 0.55)
        x = 168 * revelar
        y -= 79 * revelar
        tamanho -= 0.58 * revelar
        lado *= revelar
        by = 12 + 64 * salto((tempo - 0.65) / 0.8) + 17 * Math.abs(Math.sin(tempo * 3.2))
        bx = -40 * revelar
        brilho = 1 - revelar
        rolar = -0.2 * revelar
      } else {
        abrir = suave((tempo - 0.25) / 0.25)
        const sair = suave((tempo - 0.25) / 0.46)
        const fugir = suave((tempo - 1.5) / 1.15)
        x = 120 * sair
        y -= 64 * sair
        tamanho -= 0.54 * sair
        lado *= sair * (1 - fugir)
        bx = -62 * sair - 215 * fugir
        by += 71 * salto((tempo - 0.25) / 0.88) + 240 * salto(fugir)
        brilho = 1 - sair
        rolar = -0.23 * sair
      }
      bola.position.set(centro + x, y, 302)
      bola.rotation.set(0.17, virar, rolar)
      bola.scale.setScalar(tamanho)
      dobradica.rotation.x = -abrir * 1.12
      botao.color.set(
        ganhou
          ? '#4bffbb'
          : abrir > 0 || (Math.abs(rolar) > 0.06 && resgate)
            ? '#ff6f77'
            : '#ffffff'
      )
      if (id) exibir(0, id, centro + bx, by, lado, 0.17 * Math.sin(t * 2.3), brilho)
    }
    if (camera.zoom !== 1 + aproximacao) {
      camera.zoom = 1 + aproximacao
      camera.position.x = -390 * (1 - 1 / camera.zoom)
      camera.updateProjectionMatrix()
    }
    sombra.scale.setScalar(naRoda ? 0.88 : 1)
    marcas.rotation.z = t * 0.42
    motor.render(cena, camera)
  }

  return {
    desenhar,
    fechar() {
      fechado = true
      window.removeEventListener('resize', ajustar)
      face.map?.dispose()
      particulas.dispose()
      destaque.fechar()
      atlas?.image.close()
      atlas?.dispose()
      cena.traverse((peca) => {
        if (peca instanceof T.Mesh) {
          peca.geometry.dispose()
          peca.material.dispose()
        }
      })
      grade.dispose()
      motor.dispose()
      motor.forceContextLoss()
    }
  }
}
