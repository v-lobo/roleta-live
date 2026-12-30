import * as T from 'three'
import { champions, colunas, gradeDoCiclo, quadroDoCiclo } from './colecao'

export function criarMiniatura(grade: T.PlaneGeometry, atlas: T.Texture) {
  const origem = new T.Vector2()
  const tamanho = new T.Vector2()
  const material = new T.ShaderMaterial({
    defines: champions ? { CHAMPIONS: 1 } : {},
    transparent: champions,
    depthWrite: !champions,
    uniforms: {
      atlas: { value: atlas },
      origem: { value: origem },
      tamanho: { value: tamanho },
      brilho: { value: 0 }
    },
    vertexShader: `
      uniform sampler2D atlas;
      uniform vec2 origem, tamanho;
      varying vec2 ponto;
      void main(){
        ponto = (origem + vec2(uv.x, 1. - uv.y)) * tamanho;
        vec3 p = position;
        #ifdef CHAMPIONS
          p.z += max(0., .25 - dot(p.xy, p.xy)) * .4;
        #else
          p.z += texture2D(atlas, ponto).a * .164;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float brilho;
      uniform vec2 tamanho;
      uniform mat3 normalMatrix;
      varying vec2 ponto;
      float altura(vec2 d) {
        return texture2D(atlas, ponto + tamanho * d / 128.).a;
      }
      void main(){
        vec4 cor = texture2D(atlas, ponto);
        #ifdef CHAMPIONS
        gl_FragColor = vec4(mix(cor.rgb,vec3(1.),brilho),cor.a);
        #else
        if (cor.a < .065) discard;
        vec2 x = vec2(2.,0.);
        vec2 y = x.yx;
        vec3 n = normalize(normalMatrix * vec3(altura(-x)-altura(x), altura(y)-altura(-y), .25));
        float sol = dot(n,normalize(vec3(-.48,.76,.56)));
        float borda = pow(1.-clamp(n.z,0.,1.),2.);
        vec3 tinta = cor.rgb * (vec3(.74,.78,.86) + max(sol,0.) * vec3(.52,.46,.4));
        tinta += vec3(.32,.84,1.) * borda * .42 + .15 * pow(max(0.,sol),12.);
        gl_FragColor = vec4(mix(tinta,vec3(1.),brilho),1.);
        #endif
      }`
  })
  const malha = new T.Mesh(grade, material)
  return {
    malha,
    mostrar(numero: number, luz: number, agora: number, folha?: T.Texture) {
      const n = folha ? gradeDoCiclo(numero) : colunas
      const indice = folha ? quadroDoCiclo(numero, agora) : numero - 1
      material.uniforms.atlas!.value = folha ?? atlas
      tamanho.setScalar(1 / n)
      origem.set(indice % n, Math.floor(indice / n))
      material.uniforms.brilho!.value = luz
    }
  }
}
