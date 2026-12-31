import { expect, it } from 'vitest'
import { lerComando } from './comandos'

it.each([
  ['!sprite 25', { tipo: 'sprite', nome: '25' }],
  ['  !SPRITE   25  por favor', { tipo: 'sprite', nome: '25' }],
  ['!sprite 25 \u{E0000}', { tipo: 'sprite', nome: '25' }],
  ['!sprite', { tipo: 'sprite', nome: '' }],
  ['!token @Ana 3', { tipo: 'token', nick: '@ana', quantos: 3 }],
  ['!token ana', { tipo: 'token', nick: 'ana', quantos: null }],
  ['!tokenstodos 2', { tipo: 'tokens-para-todos', quantos: 2 }],
  ['!SetarTokens 0', { tipo: 'tokens-de-todos', quantos: 0 }],
  ['!setartokens 1001', { tipo: 'tokens-de-todos', quantos: null }],
  ['!setartokens', { tipo: 'tokens-de-todos', quantos: null }]
])('entende %j', (texto, comando) => expect(lerComando(texto)).toEqual(comando))

it.each(['0', '-1', '1,5', '1001', 'dois', ''])('não aceita %j como quantidade', (quantos) =>
  expect(lerComando(`!tokenstodos ${quantos}`)).toEqual({
    tipo: 'tokens-para-todos',
    quantos: null
  })
)

it.each(['oi', '!sprites 25', 'digita !sprite 25', '!tokens 2', ''])('ignora %j', (texto) =>
  expect(lerComando(texto)).toBeNull()
)
