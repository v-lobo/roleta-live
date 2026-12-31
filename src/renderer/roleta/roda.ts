import * as T from 'three'
import { acharMonstro, type Trocas } from '../../compartilhado/monstros'
import { RAIO_DA_RODA } from '../../compartilhado/roleta'
import type { Colecao } from './colecao'
import { COROA } from './coroa'
import { somarCasas, type FaseDeGiro } from './movimento'
import { aro, disco, montar, volta } from './objetos'

const cores = ['#40ecd0', '#75c8ff', '#c1abff', '#ff99ae', '#ffcf68', '#99ed79']

// Uma textura por giro, independente da quantidade de participantes.
export function pintarRoda(
  giro: FaseDeGiro,
  colecao: Colecao | null,
  trocas: Trocas,
  escala: number
) {
  const tela = document.createElement('canvas')
  const lado = Math.round(1152 * escala)
  tela.width = tela.height = lado
  const c = tela.getContext('2d', { alpha: false })!
  c.translate(lado / 2, lado / 2)
  c.scale(lado / 768, lado / 768)
  const coroa = new Path2D(COROA)
  const total = somarCasas(giro.casas)
  const raio = 384
  c.fillStyle = '#233957'
  c.fillRect(-raio, -raio, raio * 2, raio * 2)
  let inicio = 0
  /** Logo depois do nick, na mesma altura dele. */
  const coroar = (x: number, fonte: number) => {
    c.save()
    c.translate(x + fonte * 0.2, -fonte * 0.52)
    c.scale(fonte / 25, fonte / 25)
    c.fillStyle = '#ffd23f'
    c.strokeStyle = '#102f46'
    c.lineWidth = 2.6
    c.lineJoin = 'round'
    c.stroke(coroa)
    c.fill(coroa)
    c.restore()
  }
  giro.casas.forEach(({ peso, nome, sub, id }, i) => {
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
    const lado = Math.min(grande ? 169 : 88, arco * 254)
    const cabe = lado >= 58
    if (cabe && colecao) {
      const { atlas, colunas, nomes } = colecao
      const tamanho = atlas.image.width / colunas
      const indice = acharMonstro(id, nomes, trocas) - 1
      const x = (indice % colunas) * tamanho
      const y = Math.floor(indice / colunas) * tamanho
      const retrato = (inicio: number) =>
        c.drawImage(atlas.image, x, y, tamanho, tamanho, inicio, -lado / 2, lado, lado)
      if (giro.casas.length === 1) {
        for (let j = 0; j < 6; j++) {
          retrato(171)
          c.rotate(volta / 6)
        }
      } else retrato(raio - lado - 16)
    }
    const fim = raio - 17 - (cabe ? lado + 8 : 0)
    let fonte = Math.min(32, arco * 114)
    if (fonte >= 16 && giro.casas.length > 1) {
      const espaco = grande ? Math.min(230, arco * 137) : fim - 109
      const escrever = () => {
        c.font = `900 ${fonte}px Nunito, sans-serif`
      }
      escrever()
      // A letra diminui antes de o nick ser cortado. A coroa dos subs também ocupa lugar.
      const precisa = c.measureText(nome).width + (sub ? fonte * 1.15 : 0)
      if (precisa > espaco) {
        fonte = Math.max(16, (fonte * espaco) / precisa)
        escrever()
      }
      c.fillStyle = '#102f46'
      c.textAlign = 'right'
      c.textBaseline = 'middle'
      const daCoroa = sub ? fonte * 1.15 : 0
      // Uma folga para o arredondamento não cortar o nick que acabou de caber.
      const largura = espaco - daCoroa + 1
      let texto = nome
      while (c.measureText(texto).width > largura && texto.length > 2) {
        texto = texto.slice(0, -2) + '…'
      }
      if (grande) {
        c.translate(151, 0)
        c.rotate(-Math.PI / 2)
        c.textAlign = 'center'
        c.fillText(texto, -daCoroa / 2, 0)
        if (sub) coroar(c.measureText(texto).width / 2 - daCoroa / 2, fonte)
      } else {
        c.fillText(texto, fim - daCoroa, 1)
        if (sub) coroar(fim - daCoroa, fonte)
      }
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
  disco(roda, RAIO_DA_RODA, 32, '#8eb8d4', -19)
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
