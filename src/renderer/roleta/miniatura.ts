import * as T from 'three'
import { acharQuadro, type Colecao } from './colecao'

export function criarMiniatura(
  grade: T.PlaneGeometry,
  { atlas, colunas, ciclos }: Colecao
) {
  const origem = new T.Vector2()
  const tamanho = new T.Vector2()
  const material = new T.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: {
      atlas: { value: atlas },
      origem: { value: origem },
      tamanho: { value: tamanho },
      brilho: { value: 0 },
      opacidade: { value: 1 }
    },
    vertexShader: `
      uniform vec2 origem, tamanho;
      varying vec2 ponto;
      void main(){
        ponto = (origem + vec2(uv.x, 1. - uv.y)) * tamanho;
        vec3 p = position;
        p.z += max(0., .25 - dot(p.xy, p.xy)) * .4;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float brilho, opacidade;
      varying vec2 ponto;
      void main(){
        vec4 cor = texture2D(atlas, ponto);
        gl_FragColor = vec4(mix(cor.rgb, vec3(cor.a), brilho), cor.a) * opacidade;
      }`
  })
  const malha = new T.Mesh(grade, material)
  return {
    malha,
    mostrar(numero: number, luz: number, opacidade: number, agora: number, folha?: T.Texture) {
      const ciclo = ciclos[numero - 1]!
      const n = folha ? ciclo.grade : colunas
      const indice = folha ? acharQuadro(ciclo, agora) : numero - 1
      material.uniforms.atlas!.value = folha ?? atlas
      tamanho.setScalar(1 / n)
      origem.set(indice % n, Math.floor(indice / n))
      material.uniforms.brilho!.value = luz
      material.uniforms.opacidade!.value = opacidade
    }
  }
}
