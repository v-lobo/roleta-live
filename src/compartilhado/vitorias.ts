import type { Conta } from './painel'
import { descreverPremio, type Moeda, type Premio } from './sorteio'

export interface Bloco {
  id: number
  /** Dia em que o bloco começou, como "2026-12-30". Não muda se a live passar da meia-noite. */
  data: string
  iniciadoEm: number
  encerradoEm: number | null
  /** Quantos sorteios já giraram a roleta neste bloco. */
  sorteios: number
  vitorias: number
}

export type Origem = { tipo: 'sorteio' } | { tipo: 'disputa'; nome: string }

export interface Vitoria {
  id: number
  bloco: { id: number; data: string }
  viewer: Conta
  origem: Origem
  premio: Premio
  em: number
  /** Nula enquanto o prêmio está pendente. */
  entrega: Entrega | null
}

export interface Entrega {
  id: number
  em: number
}

export interface Total {
  KK: number
  DD: number
  especiais: string[]
}

export interface LinhaDaLista {
  viewer: Conta
  /** Quantas vitórias no bloco da lista. Zero para quem só tem pendência antiga. */
  vitoriasNoBloco: number
  ganhoNoBloco: Total
  pendente: Total
  /** A mais recente entre as vitórias mostradas. */
  ultimaEntrega: Entrega | null
  /** Da mais nova para a mais antiga. */
  vitorias: Vitoria[]
}

export interface ListaDoBloco {
  bloco: Bloco
  linhas: LinhaDaLista[]
}

/** Tudo o que uma pessoa já ganhou. */
export interface Perfil {
  viewer: Conta
  ganho: Total
  pendente: Total
  /** Da mais nova para a mais antiga. */
  vitorias: Vitoria[]
}

/** Um vencedor informado à mão. Sem `id`, o programa procura o nick na Twitch. */
export interface VencedorInformado {
  nick: string
  id?: string | undefined
  premio: Premio
}

export function estaVazio(total: Total): boolean {
  return total.KK === 0 && total.DD === 0 && total.especiais.length === 0
}

export function descreverTotal(total: Total): string {
  const moedas = (['KK', 'DD'] as Moeda[])
    .filter((moeda) => total[moeda] > 0)
    .map((moeda) => descreverPremio({ tipo: 'moeda', moeda, quantia: total[moeda] }))
  return [...moedas, ...total.especiais].join(' + ')
}

/** Quem ainda tem algo a receber, um por linha, como "Ana: 5 KK + 10 DD". */
export function descreverPagamentos(linhas: LinhaDaLista[]): string {
  return linhas
    .filter(({ pendente }) => !estaVazio(pendente))
    .map(({ viewer, pendente }) => `${viewer.nome}: ${descreverTotal(pendente)}`)
    .join('\n')
}

export function resumirVitorias(quantas: number, ganho: Total): string {
  return `${quantas === 1 ? '1 vitória' : `${quantas} vitórias`}, com ${descreverTotal(ganho)}`
}

export function descreverOrigem(origem: Origem): string {
  return origem.tipo === 'sorteio' ? 'Sorteio' : origem.nome
}

/** Recebe "2026-12-30" e devolve "30/12/2026". */
export function descreverData(data: string): string {
  return data.split('-').reverse().join('/')
}

export function descreverHora(instante: number): string {
  return new Date(instante).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

/** Como "30/12/2026, 21:05". */
export function descreverMomento(instante: number): string {
  return new Date(instante).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function descreverHorario({ iniciadoEm, encerradoEm }: Bloco): string {
  const inicio = descreverHora(iniciadoEm)
  return encerradoEm === null
    ? `aberto desde ${inicio}`
    : `das ${inicio} às ${descreverHora(encerradoEm)}`
}

/** O dia no fuso deste computador, como "2026-12-30". */
export function lerDia(instante: number): string {
  const dia = new Date(instante)
  const doisDigitos = (n: number) => String(n).padStart(2, '0')
  return `${dia.getFullYear()}-${doisDigitos(dia.getMonth() + 1)}-${doisDigitos(dia.getDate())}`
}
