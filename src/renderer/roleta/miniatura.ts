import * as T from 'three'
import { TOTAL_DE_POKEMON } from '../../compartilhado/pokemon'
import endereco from './miniaturas.png'

// O alfa guarda altura, não opacidade. A conversão via canvas perderia cores nas bordas.
export async function lerAtlas() {
  const resposta = await fetch(endereco)
  const imagem = await createImageBitmap(await resposta.blob(), {
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none'
  })
  const atlas = new T.Texture(imagem)
  atlas.generateMipmaps = false
  atlas.minFilter = T.LinearFilter
  atlas.flipY = false
  atlas.needsUpdate = true
  return atlas
}

export function criarMiniatura(grade: T.PlaneGeometry, atlas: T.Texture) {
  const origem = new T.Vector2()
  const material = new T.ShaderMaterial({
    uniforms: {
      atlas: { value: atlas },
      origem: { value: origem },
      tamanho: { value: new T.Vector2(1 / 20, 1 / Math.ceil(TOTAL_DE_POKEMON / 20)) },
      brilho: { value: 0 }
    },
    vertexShader: `
      uniform sampler2D atlas;
      uniform vec2 origem, tamanho;
      varying vec2 ponto;
      void main(){
        ponto = (origem + vec2(uv.x, 1. - uv.y)) * tamanho;
        vec3 p = position;
        p.z += texture2D(atlas, ponto).a * .164;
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
        if (cor.a < .065) discard;
        vec2 x = vec2(2.,0.);
        vec2 y = x.yx;
        vec3 n = normalize(normalMatrix * vec3(altura(-x)-altura(x), altura(y)-altura(-y), .25));
        float sol = dot(n,normalize(vec3(-.48,.76,.56)));
        float borda = pow(1.-clamp(n.z,0.,1.),2.);
        vec3 tinta = cor.rgb * (vec3(.74,.78,.86) + max(sol,0.) * vec3(.52,.46,.4));
        tinta += vec3(.32,.84,1.) * borda * .42 + .15 * pow(max(0.,sol),12.);
        gl_FragColor = vec4(mix(tinta,vec3(1.),brilho),1.);
      }`
  })
  const malha = new T.Mesh(grade, material)
  return {
    malha,
    mostrar(numero: number, luz = 0) {
      origem.set((numero - 1) % 20, Math.floor((numero - 1) / 20))
      material.uniforms.brilho!.value = luz
    }
  }
}
