import { expect, it } from 'vitest'
import { abrirSorteio, entrar, girar, pararRoleta } from '../nucleo/sorteio'
import { ESCALAS, medirDesenho, medirFonte, montarCena, RAIO_DA_RODA, TELA_INICIAL } from './roleta'
import { REGRAS_INICIAIS, type Sorteio } from './sorteio'

const sorteio = ['Zeca', 'ana', 'Érica', 'Beto'].reduce<Sorteio>(
  (atual, nome) => entrar(atual, { id: nome, nome, sub: nome === 'ana' }),
  abrirSorteio(
    's1',
    {
      palavraChave: '!pokebola',
      premio: { tipo: 'moeda', moeda: 'KK', quantia: 5 },
      regras: REGRAS_INICIAIS,
      roleta: 'roda'
    },
    0
  )
)
const montar = (atual: Sorteio, mostrarParticipantes = true) =>
  montarCena(atual, { tela: { ...TELA_INICIAL, mostrarParticipantes }, volume: 60, trocas: {} })
const listar = (atual: Sorteio) => montar(atual)?.lista?.map(({ nome }) => nome)

it.each(['pequena', 'grande', 'gigante'] as const)('cabe inteira no tamanho %s', (tamanho) => {
  const pequena = medirDesenho('roda', 'pequena', false)
  const { largura, altura } = medirDesenho('roda', tamanho, false)
  const diametro = 2 * RAIO_DA_RODA * ESCALAS[tamanho].roda
  expect(altura).toBeGreaterThan(diametro)
  // Ao lado da roda sobra sempre o mesmo espaço para o cartão.
  expect(largura - diametro).toBeCloseTo(pequena.largura - 2 * RAIO_DA_RODA)
  expect(medirDesenho('faixa', tamanho, false)).toEqual(medirDesenho('faixa', 'pequena', false))
})

it('diz ao streamer de que tamanho a fonte do OBS precisa ser', () => {
  expect(medirFonte('roda', 'pequena', false)).toEqual({ largura: 1280, altura: 720 })
  expect(medirFonte('faixa', 'gigante', true)).toEqual({ largura: 1616, altura: 720 })
  expect(medirFonte('roda', 'grande', false)).toEqual({ largura: 1482, altura: 922 })
})

it('só leva a lista de participantes quando o streamer quer mostrá-la', () => {
  expect(montar(sorteio, false)?.lista).toBeNull()
  expect(listar(sorteio)).toEqual(['ana', 'Beto', 'Érica', 'Zeca'])
})

it('não revela o sorteado pela lista antes de a roleta parar', () => {
  const girando = girar(sorteio, 0, () => 0)
  expect(girando.fase).toMatchObject({ sorteado: { nome: 'Zeca' } })
  expect(listar(girando)).toEqual(listar(sorteio))
  expect(listar(pararRoleta(girando, 9_000))).toEqual(['ana', 'Beto', 'Érica'])
})
