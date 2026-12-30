import { describe, expect, it } from 'vitest'
import { acharIntervalo, descreverPeriodo } from './periodo'

describe('intervalo do período', () => {
  it('a semana vai de segunda a domingo, mesmo passando de mês e de ano', () => {
    const semana = { de: '2026-12-28', ate: '2027-01-03' }
    for (const dia of ['2026-12-28', '2026-12-31', '2027-01-03']) {
      expect(acharIntervalo('semanal', dia)).toEqual(semana)
    }
    expect(acharIntervalo('semanal', '2027-01-04')).toEqual({ de: '2027-01-04', ate: '2027-01-10' })
  })

  it('o mês vai do primeiro ao último dia', () => {
    expect(acharIntervalo('mensal', '2028-02-10')).toEqual({ de: '2028-02-01', ate: '2028-02-29' })
    expect(acharIntervalo('mensal', '2026-12-30')).toEqual({ de: '2026-12-01', ate: '2026-12-31' })
  })

  it('o dia é ele mesmo, e all time não tem limite', () => {
    expect(acharIntervalo('diario', '2026-12-30')).toEqual({ de: '2026-12-30', ate: '2026-12-30' })
    expect(acharIntervalo('geral', '2026-12-30')).toBeNull()
  })
})

it('descreve cada período', () => {
  const descrever = (periodo: Parameters<typeof acharIntervalo>[0]) =>
    descreverPeriodo(periodo, acharIntervalo(periodo, '2026-12-30'))
  expect(descrever('diario')).toBe('Dia 30/12/2026')
  expect(descrever('semanal')).toBe('Semana de 28/12/2026 a 03/01/2027')
  expect(descrever('mensal')).toBe('Dezembro de 2026')
  expect(descrever('geral')).toBe('All time')
})
