import * as T from 'three'
import { volta } from './objetos'

// Trajetórias fixas para que a fonte possa ser recarregada no meio do efeito.
export function criarParticulas() {
  const matriz = new T.Object3D()
  const material = new T.MeshBasicMaterial({ color: 0xffffff })
  const particulas = new T.InstancedMesh(new T.OctahedronGeometry(1), material, 64)
  particulas.frustumCulled = false
  particulas.instanceMatrix.setUsage(T.DynamicDrawUsage)
  function animar(tempo: number, tipo: 'resgate' | 'capturado' | 'escapou') {
    const captura = tipo === 'capturado'
    const resgate = tipo === 'resgate'
    const origem = resgate ? 1 : captura ? 0.06 : 0.25
    const duracao = resgate ? 0.52 : captura ? 3.2 : 1.4
    const etapa = (tempo - origem) / duracao
    particulas.visible = etapa >= 0 && etapa < 1
    if (!particulas.visible) return
    const cor = new T.Color(captura ? '#ffbd1b' : resgate ? '#86ffff' : '#ffb4ee')
    const branco = new T.Color('#ffffff')
    for (let i = 0; i < 64; i++) {
      const p = Math.max(0, Math.min(1, etapa * 1.2 - (i % 7) / 30))
      const a = volta * i * 0.618 + p * (resgate ? -1.9 : 0.6)
      const raio = (resgate ? 1 - p : 1 - (1 - p) ** 3) * (135 + 22 * (i % 10))
      const y = resgate ? 145 * p : captura ? 640 * p - 755 * p * p : 167 * p
      matriz.position.set(
        -390 + Math.cos(a) * raio,
        y + Math.sin(a) * raio * 0.88,
        160 + 175 * Math.cos(a * 3)
      )
      matriz.rotation.set(a, p * 7, a * 2)
      const escala = Math.sin(Math.PI * p) * ((i % 3) + 2) * 2
      matriz.scale.set(escala, escala * 2.5, escala)
      matriz.updateMatrix()
      particulas.setMatrixAt(i, matriz.matrix)
      particulas.setColorAt(i, i % 3 ? cor : branco)
    }
    particulas.instanceMatrix.needsUpdate = true
    particulas.instanceColor!.needsUpdate = true
  }
  return { particulas, animar }
}
