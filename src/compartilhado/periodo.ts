import { descreverData } from './vitorias'

export type Periodo = 'diario' | 'semanal' | 'mensal' | 'geral'

/** Dias como "2026-12-30", com os dois incluídos. */
export interface Intervalo {
  de: string
  ate: string
}

/** O período do calendário que contém o dia. Nulo quando vale desde sempre. */
export function acharIntervalo(periodo: Periodo, dia: string): Intervalo | null {
  if (periodo === 'geral') return null
  if (periodo === 'diario') return { de: dia, ate: dia }
  const [ano = 0, mes = 1, doMes = 1] = dia.split('-').map(Number)
  if (periodo === 'mensal') return { de: escrever(ano, mes, 1), ate: escrever(ano, mes + 1, 0) }
  const desdeSegunda = (new Date(Date.UTC(ano, mes - 1, doMes)).getUTCDay() + 6) % 7
  const segunda = doMes - desdeSegunda
  return { de: escrever(ano, mes, segunda), ate: escrever(ano, mes, segunda + 6) }
}

export function descreverPeriodo(periodo: Periodo, intervalo: Intervalo | null): string {
  if (!intervalo) return 'All time'
  const de = descreverData(intervalo.de)
  if (periodo === 'diario') return `Dia ${de}`
  if (periodo === 'semanal') return `Semana de ${de} a ${descreverData(intervalo.ate)}`
  const mes = new Date(`${intervalo.de}T00:00:00Z`).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
  return mes.charAt(0).toUpperCase() + mes.slice(1)
}

/** Aceita dias fora do mês, como 0 para o último do mês anterior. Em UTC não há horário de verão. */
function escrever(ano: number, mes: number, dia: number): string {
  return new Date(Date.UTC(ano, mes - 1, dia)).toISOString().slice(0, 10)
}
