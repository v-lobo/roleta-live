import { describe, expect, it } from 'vitest'
import { MENSAGENS_INICIAIS, type Acontecimento, type Mensagens } from '../compartilhado/mensagens'
import { REGRAS_INICIAIS, type Sorteio } from '../compartilhado/sorteio'
import { conferirMensagens, preencher } from './mensagens'
import {
  abrirSorteio,
  confirmarResgate,
  entrar,
  esgotarResgate,
  girar,
  pararRoleta
} from './sorteio'

const aberto = abrirSorteio(
  's1',
  {
    palavraChave: '!eevee',
    premio: { tipo: 'moeda', moeda: 'KK', quantia: 1.5 },
    regras: { ...REGRAS_INICIAIS, segundosParaResgatar: 45 },
    roleta: 'roda'
  },
  0
)
const comGente = ['Ana', 'Beto', 'Caio', 'Duda'].reduce<Sorteio>(
  (sorteio, nome) => entrar(sorteio, { id: nome, nome, sub: false }),
  aberto
)
const resgate = pararRoleta(girar(comGente, 0, () => 0), 0)
const trocar = (id: Acontecimento, texto: string, ligada = true): Mensagens => ({
  ...MENSAGENS_INICIAIS,
  textos: { ...MENSAGENS_INICIAIS.textos, [id]: { ligada, texto } }
})

describe('texto das mensagens', () => {
  const { textos } = MENSAGENS_INICIAIS

  it('preenche os campos de cada momento', () => {
    expect(preencher(textos.aberto.texto, aberto)).toBe(
      'Sorteio de 1,5 KK aberto! Digite !eevee no chat para participar.'
    )
    expect(preencher(textos.sorteado.texto, resgate)).toBe(
      '@Ana, a roleta parou em você! Mande qualquer mensagem em até 45 segundos para ganhar 1,5 KK. Sua chance era de 25%.'
    )
    expect(preencher(textos.escapou.texto, esgotarResgate(resgate, 1))).toContain('Ana não respondeu')
  })

  it('lista os vencedores no encerramento, mesmo sem nenhum', () => {
    expect(preencher(textos.encerrado.texto, aberto)).toContain('Quem venceu: ninguém desta vez.')
    expect(preencher(textos.encerrado.texto, confirmarResgate(resgate, 1))).toContain(
      'Quem venceu: Ana.'
    )
  })

  it('cabe sempre no limite da Twitch', () => {
    const comMuitos = {
      ...aberto,
      vencedores: Array.from({ length: 60 }, (_, i) => ({
        id: `${i}`,
        nome: `vencedor_numero_${i}`,
        sub: false
      }))
    }
    expect(preencher(textos.encerrado.texto, comMuitos)).toHaveLength(500)
  })
})

describe('edição das mensagens', () => {
  it('aceita os textos iniciais e arruma espaços', () => {
    expect(conferirMensagens(MENSAGENS_INICIAIS)).toEqual(MENSAGENS_INICIAIS)
    expect(conferirMensagens(trocar('aberto', '  Vai  {palavra}\n')).textos.aberto.texto).toBe(
      'Vai {palavra}'
    )
  })

  it('recusa um campo que não existe naquele momento', () => {
    expect(() => conferirMensagens(trocar('aberto', 'Oi {nick}'))).toThrow('não aceita {nick}')
    expect(() => conferirMensagens(trocar('sorteado', '{premi}'))).toThrow('não aceita {premi}')
  })

  it('só deixa em branco o que está desligado', () => {
    expect(() => conferirMensagens(trocar('escapou', ' '))).toThrow('ou desligue-a')
    expect(conferirMensagens(trocar('escapou', ' ', false)).textos.escapou.texto).toBe('')
  })
})
