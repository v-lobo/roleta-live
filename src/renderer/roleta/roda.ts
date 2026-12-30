import * as T from 'three'
import { champions, colunas, escolherRetrato } from './colecao'
import { somarCasas, type FaseDeGiro } from './movimento'
import { aro, disco, montar, volta } from './objetos'

const cores = ['#40ecd0', '#75c8ff', '#c1abff', '#ff99ae', '#ffcf68', '#99ed79']

// Uma textura por giro, independente da quantidade de participantes.
export function pintarRoda(giro: FaseDeGiro, sorteio: string, atlas: T.Texture | null) {
  const tela = document.createElement('canvas')
  tela.width = tela.height = 1152
  const c = tela.getContext('2d', { alpha: false })!
  c.translate(576, 576)
  c.scale(1.5, 1.5)
  const total = somarCasas(giro.casas)
  const raio = 384
  c.fillStyle = '#233957'
  c.fillRect(-raio, -raio, raio * 2, raio * 2)
  const retrato = document.createElement('canvas')
  const tamanho = atlas ? atlas.image.width / colunas : 128
  retrato.width = retrato.height = tamanho
  const r = retrato.getContext('2d', { willReadFrequently: true })!
  let inicio = 0
  giro.casas.forEach(({ peso, nome, id }, i) => {
    const arco = (volta * peso) / total
    const ultima = i === giro.casas.length - 1
    const cor = cores[ultima && i > 0 && i % cores.length === 0 ? 2 : i % cores.length]!
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, raio, inicio, inicio + arco)
    c.closePath()
    c.fillStyle = cor
    c.fill()
    if (arco > 0.04 && giro.casas.length > 1) {
      c.strokeStyle = '#193a54'
      c.lineWidth = 2.5
      c.stroke()
    }
    c.save()
    c.rotate(inicio + arco / 2)
    const grande = arco > 1.2
    const lado = Math.min(grande ? 169 : 115, arco * 254)
    const cabe = lado >= 58
    if (cabe && atlas) {
      const indice = escolherRetrato(sorteio, id) - 1
      r.clearRect(0, 0, tamanho, tamanho)
      r.drawImage(
        atlas.image as ImageBitmap,
        (indice % colunas) * tamanho,
        Math.floor(indice / colunas) * tamanho,
        tamanho,
        tamanho,
        0,
        0,
        tamanho,
        tamanho
      )
      // Só o atlas original codifica altura no lugar da transparência.
      if (!champions) {
        const dados = r.getImageData(0, 0, tamanho, tamanho)
        for (let j = 3; j < dados.data.length; j += 4) if (dados.data[j]) dados.data[j] = 255
        r.putImageData(dados, 0, 0)
      }
      if (giro.casas.length === 1) {
        for (let j = 0; j < 6; j++) {
          c.drawImage(retrato, 171, -lado / 2, lado, lado)
          c.rotate(volta / 6)
        }
      } else c.drawImage(retrato, raio - lado - 16, -lado / 2, lado, lado)
    }
    const fim = raio - 17 - (cabe ? lado + 8 : 0)
    const fonte = Math.min(32, arco * 114)
    if (fonte >= 16 && giro.casas.length > 1) {
      c.font = `900 ${fonte}px Nunito, sans-serif`
      c.fillStyle = '#102f46'
      c.textAlign = 'right'
      c.textBaseline = 'middle'
      const largura = grande ? Math.min(230, arco * 137) : fim - 109
      let texto = nome
      while (c.measureText(texto).width > largura && texto.length > 2) {
        texto = texto.slice(0, -2) + '…'
      }
      if (grande) {
        c.translate(151, 0)
        c.rotate(-Math.PI / 2)
        c.textAlign = 'center'
        c.fillText(texto, 0, 0)
      } else c.fillText(texto, fim, 1)
    }
    c.restore()
    inicio += arco
  })
  const sombra = c.createRadialGradient(0, 0, 0, 0, 0, raio)
  sombra.addColorStop(0, '#0d2947')
  sombra.addColorStop(0.37, '#00314000')
  sombra.addColorStop(0.93, '#ffffff00')
  sombra.addColorStop(1, '#00314055')
  c.fillStyle = sombra
  c.fillRect(-raio, -raio, raio * 2, raio * 2)
  const textura = new T.CanvasTexture(tela)
  textura.colorSpace = T.SRGBColorSpace
  return textura
}

export function criarRoda() {
  const roda = new T.Group()
  disco(roda, 412, 62, '#102645', -36)
  disco(roda, 421, 32, '#8eb8d4', -19)
  disco(roda, 417, 17, '#173959', 0)
  aro(roda, 411, 5, '#e2fffe', 9)
  aro(roda, 384, 3, '#7cffee', 10)
  disco(roda, 379, 8, '#0c2846', 10)
  const face = new T.MeshBasicMaterial()
  const frente = montar(roda, new T.CircleGeometry(375, 180), face, 0, 15)
  disco(roda, 93, 23, '#17324d', 24)
  aro(roda, 88, 4, '#ffffff', 37)
  aro(roda, 79, 3, '#55faff', 37)
  const luzes = new T.Group()
  roda.add(luzes)
  for (let i = 0; i < 12; i++) {
    montar(
      luzes,
      new T.RingGeometry(393, 400, 20, 1, (i * volta) / 12, 0.3),
      new T.MeshBasicMaterial({ color: i % 3 ? '#4ef8f5' : '#ffcf4a' }),
      0,
      11
    )
  }
  roda.position.set(-361, 0, 0)
  roda.rotation.y = -0.16
  return { roda, frente, face, luzes }
}
