import { randomInt } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  REGRAS_INICIAIS,
  type Participante,
  type Premio,
  type Regras,
  type Sorteio,
  type TipoDeRoleta
} from '../compartilhado/sorteio'
import {
  abrirSorteio,
  acharBarreira,
  acharBarreiraDeFollow,
  confirmarResgate,
  entrar,
  esgotarResgate,
  girar,
  mudarChanceDosSubs,
  mudarRoleta,
  ouvirSorteado,
  PAUSA_NO_FIM_MS,
  pararRoleta,
  pedeEntrada,
  remover,
  retomar
} from './sorteio'

const premio: Premio = { tipo: 'moeda', moeda: 'KK', quantia: 5 }
const pessoa = (nome: string, sub = false): Participante => ({ id: `id-${nome}`, nome, sub })
const abrir = (
  regras: Partial<Regras> = {},
  palavraChave = '!pokebola',
  roleta: TipoDeRoleta = 'roda'
) =>
  abrirSorteio(
    's1',
    { palavraChave, premio, regras: { ...REGRAS_INICIAIS, ...regras }, roleta },
    1_000
  )
const comPessoas = (sorteio: Sorteio, ...nomes: string[]) =>
  nomes.reduce((atual, nome) => entrar(atual, pessoa(nome)), sorteio)
const nomes = (pessoas: Participante[]) => pessoas.map((p) => p.nome)
const sempre = (ponto: number) => () => ponto
/** Gira e para no participante que ocupa aquele ponto. */
const sortear = (sorteio: Sorteio, ponto = 0) => pararRoleta(girar(sorteio, 0, sempre(ponto)), 8_000)

describe('palavra-chave', () => {
  it.each([
    '!pokebola',
    '  !POKEBOLA ',
    '!pokebola vem pra mim',
    '!pokebola \u{E0000}',
    '!poke\u200Bbola'
  ])('aceita %j', (texto) => expect(pedeEntrada(abrir(), texto)).toBe(true))

  it.each(['oi', 'digita !pokebola', '!pokebolas', ''])('ignora %j', (texto) =>
    expect(pedeEntrada(abrir(), texto)).toBe(false)
  )
})

describe('entrada', () => {
  it('aceita cada conta uma vez só, mesmo com outro nick', () => {
    const sorteio = entrar(comPessoas(abrir(), 'Ana', 'Beto', 'Ana'), {
      ...pessoa('AnaNova'),
      id: 'id-Ana'
    })
    expect(nomes(sorteio.participantes)).toEqual(['Ana', 'Beto'])
  })

  it('aceita só subs quando a regra pede', () => {
    const sorteio = abrir({ soSubs: true })
    expect(acharBarreira(sorteio, pessoa('Ana'))).toBe('nao-e-sub')
    expect(acharBarreira(sorteio, pessoa('Beto', true))).toBeNull()
  })

  it('barra quem já venceu no bloco só quando a regra pede', () => {
    expect(acharBarreira(abrir(), pessoa('Ana'), true)).toBeNull()
    const restrito = abrir({ umaVitoriaPorBloco: true })
    expect(acharBarreira(restrito, pessoa('Ana'), true)).toBe('venceu-no-bloco')
    expect(acharBarreira(restrito, pessoa('Ana'), false)).toBeNull()
  })

  it('deixa o dono do canal e os moderadores entrarem conforme as regras', () => {
    const dono = { ...pessoa('Dono'), dono: true }
    const mod = { ...pessoa('Mod'), moderador: true }
    expect(acharBarreira(abrir(), dono)).toBe('dono-do-canal')
    expect(acharBarreira(abrir(), mod)).toBeNull()
    const invertido = abrir({ donoParticipa: true, moderadoresParticipam: false })
    expect(acharBarreira(invertido, dono)).toBeNull()
    expect(acharBarreira(invertido, mod)).toBe('moderador')
  })

  it('não deixa quem foi removido voltar', () => {
    const sorteio = remover(comPessoas(abrir(), 'Ana', 'Beto'), 'id-Ana')
    expect(nomes(sorteio.participantes)).toEqual(['Beto'])
    expect(acharBarreira(sorteio, pessoa('Ana'))).toBe('removido')
    expect(entrar(sorteio, pessoa('Ana'))).toBe(sorteio)
  })

  it('confere o follow e o tempo mínimo', () => {
    const dia = 24 * 60 * 60_000
    const agora = 100 * dia
    const regras = { ...REGRAS_INICIAIS, diasDeFollow: 7 }
    expect(acharBarreiraDeFollow(regras, null, agora)).toBe('nao-segue')
    expect(acharBarreiraDeFollow(regras, agora - 6 * dia, agora)).toBe('follow-recente')
    expect(acharBarreiraDeFollow(regras, agora - 7 * dia, agora)).toBeNull()
    expect(acharBarreiraDeFollow({ ...regras, diasDeFollow: 0 }, agora, agora)).toBeNull()
    expect(acharBarreiraDeFollow({ ...regras, soSeguidores: false }, null, agora)).toBeNull()
  })
})

describe('chance', () => {
  it('dá ao sub o peso do multiplicador', () => {
    const sorteio = [pessoa('Ana'), pessoa('Beto', true), pessoa('Caio')].reduce(
      entrar,
      abrir({ multiplicadorDeSub: 3 })
    )
    // Pesos 1, 3 e 1: o Beto ocupa os pontos 1, 2 e 3.
    const saidas = [0, 1, 2, 3, 4].map((ponto) => {
      const { fase } = girar(sorteio, 0, sempre(ponto))
      return fase.tipo === 'girando' ? [fase.sorteado.nome, fase.chance] : null
    })
    expect(saidas).toEqual([
      ['Ana', 0.2],
      ['Beto', 0.6],
      ['Beto', 0.6],
      ['Beto', 0.6],
      ['Caio', 0.2]
    ])
  })

  it('na prática sorteia na proporção prometida', () => {
    const sorteio = [pessoa('Ana', true), pessoa('Beto'), pessoa('Caio')].reduce(entrar, abrir())
    const giros = 20_000
    let daAna = 0
    for (let i = 0; i < giros; i++) {
      const { fase } = girar(sorteio, 0, (n) => randomInt(n))
      if (fase.tipo === 'girando' && fase.sorteado.nome === 'Ana') daAna++
    }
    // A Ana tem 50%. O desvio padrão é 0,35%, então 2% de folga nunca falha por azar.
    expect(daAna / giros).toBeGreaterThan(0.48)
    expect(daAna / giros).toBeLessThan(0.52)
  })
})

describe('giro', () => {
  it('para no nome do sorteado e o tira da lista', () => {
    const ritmo = { segundosGirando: 5, segundosFreando: 10 }
    const girando = girar(comPessoas(abrir(), 'Ana', 'Beto', 'Caio'), 1_000, sempre(1), ritmo)
    if (girando.fase.tipo !== 'girando') throw new Error('deveria estar girando')
    expect(girando.fase.sorteado.nome).toBe('Beto')
    expect(girando.fase.casas.map((c) => c.nome)).toEqual(['Ana', 'Beto', 'Caio'])
    expect(girando.fase.parada).toBe(1)
    expect(girando.fase).toMatchObject({
      inicio: 1_000,
      freiaEm: 6_000,
      paraEm: 16_000,
      fim: 16_000 + PAUSA_NO_FIM_MS
    })
    expect(nomes(girando.participantes)).toEqual(['Ana', 'Caio'])
    expect(acharBarreira(girando, pessoa('Beto'))).toBe('participando')
  })

  it('põe o sorteado no ponto de parada da faixa, entre outros participantes', () => {
    const faixa = mudarRoleta(comPessoas(abrir(), 'Ana', 'Beto', 'Caio'), 'faixa')
    const { fase } = girar(faixa, 0, (n) => randomInt(n))
    if (fase.tipo !== 'girando') throw new Error('deveria estar girando')
    expect(fase.casas).toHaveLength(60)
    expect(fase.casas[fase.parada]?.id).toBe(fase.sorteado.id)
    expect(fase.encaixe).toBeGreaterThanOrEqual(0.1)
    expect(fase.encaixe).toBeLessThanOrEqual(0.9)
  })

  it('dá ao sub uma fatia maior na roda', () => {
    const { fase } = girar([pessoa('Ana', true), pessoa('Beto')].reduce(entrar, abrir()), 0, sempre(0))
    expect(fase.tipo === 'girando' && fase.casas.map((c) => c.peso)).toEqual([2, 1])
  })

  it('muda a chance dos subs no meio do sorteio sem mexer no giro em andamento', () => {
    const sorteio = [pessoa('Ana', true), pessoa('Beto')].reduce(entrar, abrir())
    const girando = girar(sorteio, 0, sempre(2))
    expect(mudarChanceDosSubs(girando, 9).fase).toBe(girando.fase)
    const { fase } = girar(mudarChanceDosSubs(sorteio, 9), 0, sempre(0))
    expect(fase).toMatchObject({ sorteado: { nome: 'Ana' }, chance: 0.9 })
    expect(() => mudarChanceDosSubs(sorteio, 11)).toThrow('de 1 a 10')
  })

  it('só deixa trocar o tipo de roleta quando ela está parada', () => {
    const girando = girar(comPessoas(abrir(), 'Ana', 'Beto'), 0, sempre(0))
    expect(() => mudarRoleta(girando, 'faixa')).toThrow('Espere a roleta parar')
    expect(mudarRoleta(pararRoleta(girando, 0), 'faixa').roleta).toBe('faixa')
  })

  it('deixa quem entra durante o giro para o próximo', () => {
    const girando = girar(comPessoas(abrir(), 'Ana'), 0, sempre(0))
    const depois = entrar(girando, pessoa('Beto'))
    expect(depois.fase).toBe(girando.fase)
    expect(nomes(depois.participantes)).toEqual(['Beto'])
  })

  it('não gira vazio, girando ou durante um resgate', () => {
    expect(() => girar(abrir(), 0, sempre(0))).toThrow('Ainda não há participantes')
    const girando = girar(comPessoas(abrir(), 'Ana', 'Beto'), 0, sempre(0))
    expect(() => girar(girando, 0, sempre(0))).toThrow('já está girando')
    expect(() => girar(pararRoleta(girando, 0), 0, sempre(0))).toThrow('Espere o resgate')
  })
})

describe('resgate', () => {
  it('conta o prazo a partir da parada da roleta', () => {
    const { fase } = sortear(comPessoas(abrir({ segundosParaResgatar: 45 }), 'Ana'))
    expect(fase).toMatchObject({ tipo: 'resgate', inicio: 8_000, fim: 53_000 })
  })

  it('captura com qualquer mensagem do sorteado', () => {
    const sorteio = ouvirSorteado(sortear(comPessoas(abrir(), 'Ana')), 'id-Ana', 'eu!!', 9_000)
    expect(sorteio.fase).toMatchObject({ tipo: 'capturado', falas: ['eu!!'] })
    expect(nomes(sorteio.vencedores)).toEqual(['Ana'])
  })

  it('ignora mensagens de outras pessoas e as enviadas durante o giro', () => {
    const girando = girar(comPessoas(abrir(), 'Ana'), 0, sempre(0))
    expect(ouvirSorteado(girando, 'id-Ana', 'fala cedo', 1)).toBe(girando)
    const resgate = pararRoleta(girando, 8_000)
    expect(ouvirSorteado(resgate, 'id-Beto', 'sou eu', 9_000)).toBe(resgate)
  })

  it('deixa escapar quando o prazo acaba, sem contar como vitória', () => {
    const escapou = esgotarResgate(sortear(comPessoas(abrir(), 'Ana', 'Beto')), 38_000)
    expect(escapou.fase.tipo).toBe('escapou')
    expect(escapou.vencedores).toEqual([])
    expect(nomes(escapou.participantes)).toEqual(['Beto'])
  })

  it('deixa quem escapou voltar com a palavra-chave', () => {
    const escapou = esgotarResgate(sortear(comPessoas(abrir(), 'Ana', 'Beto')), 38_000)
    expect(nomes(entrar(escapou, pessoa('Ana')).participantes)).toEqual(['Beto', 'Ana'])
  })

  it('permite confirmar à mão, inclusive depois do prazo', () => {
    const resgate = sortear(comPessoas(abrir(), 'Ana', 'Beto'))
    expect(nomes(confirmarResgate(resgate, 9_000).vencedores)).toEqual(['Ana'])

    const voltou = entrar(esgotarResgate(resgate, 38_000), pessoa('Ana'))
    const confirmado = confirmarResgate(voltou, 39_000)
    expect(nomes(confirmado.vencedores)).toEqual(['Ana'])
    expect(nomes(confirmado.participantes)).toEqual(['Beto'])
    expect(() => confirmarResgate(confirmado, 40_000)).toThrow('Não há resgate')
  })

  it('não deixa quem venceu entrar de novo no mesmo sorteio', () => {
    const primeira = confirmarResgate(sortear(comPessoas(abrir(), 'Ana', 'Beto')), 9_000)
    expect(acharBarreira(primeira, pessoa('Ana'))).toBe('participando')
    const segunda = confirmarResgate(sortear(primeira), 9_000)
    expect(acharBarreira(segunda, pessoa('Ana'))).toBe('venceu')
    expect(nomes(segunda.vencedores)).toEqual(['Ana', 'Beto'])
  })
})

describe('quem vence continua no sorteio', () => {
  const vencer = (sorteio: Sorteio) => confirmarResgate(sortear(sorteio), 9_000)

  it('volta para a lista e pode vencer de novo', () => {
    const primeira = vencer(comPessoas(abrir({ vencedorContinua: true }), 'Ana', 'Beto'))
    expect(nomes(primeira.participantes)).toEqual(['Beto', 'Ana'])
    const terceira = vencer(vencer(primeira))
    expect(nomes(terceira.vencedores)).toEqual(['Ana', 'Beto', 'Ana'])
    expect(nomes(terceira.participantes)).toEqual(['Beto', 'Ana'])
  })

  it('não repete na lista quem escapou, voltou e foi aceito depois', () => {
    const escapou = esgotarResgate(sortear(comPessoas(abrir({ vencedorContinua: true }), 'Ana')), 38_000)
    const aceito = confirmarResgate(entrar(escapou, pessoa('Ana')), 39_000)
    expect(nomes(aceito.participantes)).toEqual(['Ana'])
  })

  it('não vale junto com uma vitória por bloco', () => {
    const regras = { vencedorContinua: true, umaVitoriaPorBloco: true }
    expect(vencer(comPessoas(abrir(regras), 'Ana')).participantes).toEqual([])
  })
})

describe('retomada depois de fechar o programa', () => {
  it('dá o prazo inteiro de novo a quem já tinha sido sorteado', () => {
    const girando = girar(comPessoas(abrir(), 'Ana'), 0, sempre(0))
    const esperado = { tipo: 'resgate', sorteado: { nome: 'Ana' }, inicio: 90_000, fim: 120_000 }
    expect(retomar(girando, 90_000).fase).toMatchObject(esperado)
    expect(retomar(pararRoleta(girando, 8_000), 90_000).fase).toMatchObject(esperado)
  })

  it('não mexe nas outras fases', () => {
    const aberto = comPessoas(abrir(), 'Ana')
    expect(retomar(aberto, 90_000)).toBe(aberto)
  })
})

describe('configuração', () => {
  it('marca a hora de girar só quando há cronômetro', () => {
    expect(abrir({ segundosParaGirar: 60 }).horaDeGirar).toBe(61_000)
    expect(abrir({ segundosParaGirar: 0 }).horaDeGirar).toBeNull()
  })

  it.each([
    ['', 'Escolha a palavra-chave'],
    ['\u200B', 'Escolha a palavra-chave'],
    ['eu quero', 'não pode ter espaços']
  ])('recusa a palavra-chave %j', (palavraChave, motivo) => {
    expect(() => abrir({}, palavraChave)).toThrow(motivo)
  })

  it.each<[Partial<Regras>, string]>([
    [{ multiplicadorDeSub: 0 }, 'de 1 a 10'],
    [{ multiplicadorDeSub: 1.5 }, 'número inteiro'],
    [{ segundosParaResgatar: 2 }, 'de 5 a 600'],
    [{ diasDeFollow: Number.NaN }, 'número inteiro']
  ])('recusa as regras %j', (regras, motivo) => {
    expect(() => abrir(regras)).toThrow(motivo)
  })

  it.each<[Premio, string]>([
    [{ tipo: 'moeda', moeda: 'KK', quantia: 0 }, 'maior que zero'],
    [{ tipo: 'moeda', moeda: 'KK', quantia: Number.NaN }, 'maior que zero'],
    [{ tipo: 'moeda', moeda: 'KK', quantia: 1.2345 }, '3 casas decimais'],
    [{ tipo: 'moeda', moeda: 'DD', quantia: 1.5 }, 'números inteiros'],
    [{ tipo: 'especial', descricao: '  ' }, 'Descreva o prêmio']
  ])('recusa o prêmio %j', (recusado, motivo) => {
    const configuracao = {
      palavraChave: '!a',
      premio: recusado,
      regras: REGRAS_INICIAIS,
      roleta: 'roda' as const
    }
    expect(() => abrirSorteio('s1', configuracao, 0)).toThrow(motivo)
  })
})
