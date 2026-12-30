import * as T from 'three'

export const volta = 2 * Math.PI

export function montar(
  pai: T.Object3D,
  forma: T.BufferGeometry,
  acabamento: T.Material | string,
  y = 0,
  z = 0
) {
  const material =
    typeof acabamento === 'string'
      ? new T.MeshPhongMaterial({ color: acabamento, shininess: 50, specular: 0x555555 })
      : acabamento
  const peca = new T.Mesh(forma, material)
  peca.position.set(0, y, z)
  pai.add(peca)
  return peca
}

export function aro(pai: T.Object3D, raio: number, fio: number, cor: string, z: number) {
  return montar(
    pai,
    new T.TorusGeometry(raio, fio, 12, 128),
    new T.MeshBasicMaterial({ color: cor }),
    0,
    z
  )
}

export function disco(pai: T.Object3D, raio: number, altura: number, cor: string, z: number) {
  const base = montar(pai, new T.CylinderGeometry(raio, raio, altura, 128), cor, 0, z)
  base.rotation.x = Math.PI / 2
  return base
}

// Reflexos de dois painéis de luz e do chão, sem mapa de ambiente externo.
function esmalte(cor: string) {
  return new T.ShaderMaterial({
    uniforms: { pigmento: { value: new T.Color(cor) } },
    vertexShader: `
      varying vec3 normalDaVista;
      void main(){
        normalDaVista = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 pigmento;
      varying vec3 normalDaVista;
      void main(){
        vec3 n = normalize(normalDaVista);
        vec3 reflexo = reflect(vec3(0.,0.,-1.),n);
        float luz = dot(n,vec3(-.45,.73,.52));
        vec3 cor = pigmento * mix(vec3(.23,.31,.48),vec3(1.3,1.22,1.12), smoothstep(-.83,.86,luz));
        cor += vec3(.20,.57,.72) * pow(1.-max(0.,n.z),3.);
        cor += vec3(.12,.32,.38) * smoothstep(.74,.98,-n.y);
        float janela = length((reflexo.xy - vec2(-.52,.69)) * vec2(.65,1.3));
        cor += (1.-smoothstep(.10,.24,janela)) * .68 * smoothstep(-.2,.32,reflexo.z);
        cor += .32 * pow(max(0.,dot(n,normalize(vec3(.9,.34,.27)))),36.);
        gl_FragColor = vec4(cor,1.);
        #include <colorspace_fragment>
      }`
  })
}

export function criarBola() {
  const bola = new T.Group()
  const dobradica = new T.Group()
  dobradica.position.z = -95
  bola.add(dobradica)
  const metade = Math.PI / 2 - 0.067
  const casca = (inicio: number) => new T.SphereGeometry(100, 80, 32, 0, volta, inicio, metade)
  montar(dobradica, casca(0), esmalte('#ff192e'), 0, 95)
  montar(bola, casca(Math.PI - metade), esmalte('#fcffff'))
  for (const parte of [dobradica, bola]) {
    const topo = parte === dobradica
    const centro = topo ? 95 : 0
    const junta = montar(
      parte,
      new T.CylinderGeometry(99.6, 99.6, 7.5, 96),
      '#102037',
      topo ? 3.5 : -3.5,
      centro
    )
    montar(junta, new T.CylinderGeometry(90, 90, 2, 96), '#557083', topo ? -4 : 4)
    montar(junta, new T.CylinderGeometry(80, 80, 3, 96), '#142738', topo ? -5 : 5)
  }
  disco(bola, 29, 11, '#111e31', 99)
  disco(bola, 21, 6, '#edf9ff', 107)
  aro(bola, 14, 1.6, '#829dac', 110)
  const botao = new T.MeshBasicMaterial({ color: '#ffffff' })
  montar(bola, new T.CircleGeometry(12.8, 48), botao, 0, 111)
  return { bola, dobradica, botao }
}

export function criarBase() {
  const base = new T.Group()
  disco(base, 262, 32, '#132745', -46)
  disco(base, 297, 23, '#b4d3eb', -24)
  aro(base, 291, 7, '#45ffe1', -34)
  disco(base, 301, 18, '#23425a', -8)
  aro(base, 297, 4, '#fcffff', 1)
  disco(base, 283, 5, '#26758c', 1)
  aro(base, 274, 4, '#78fff3', 4)
  aro(base, 210, 2, '#80eced', 5)
  const marcas = new T.Group()
  base.add(marcas)
  for (let i = 0; i < 4; i++) {
    const marca = montar(
      marcas,
      new T.RingGeometry(241, 251, 48, 1, (i * volta) / 4, 1.28),
      new T.MeshBasicMaterial({ color: '#9bfff6' }),
      0,
      6
    )
    marca.renderOrder = 1
  }
  const sombra = montar(
    base,
    new T.CircleGeometry(175, 64),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 p;
      void main(){
        p = uv - .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 p;
      void main(){gl_FragColor = vec4(.01,.08,.18,.84*(1.-smoothstep(.0,.5,length(p))));}`
    }),
    0,
    7
  )
  base.rotation.x = -1.32
  return { base, marcas, sombra }
}
