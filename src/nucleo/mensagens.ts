import {
  ACONTECIMENTOS,
  type Acontecimento,
  type Campo,
  type Mensagem,
  type Mensagens
} from '../compartilhado/mensagens'
import {
  descreverChance,
  descreverPremio,
  listarVencedores,
  type Sorteio
} from '../compartilhado/sorteio'
import { RegraViolada } from './regra-violada'

/** Limite da Twitch para uma mensagem. */
const TAMANHO_MAXIMO = 500
/** Sobra espaço para os campos crescerem quando forem preenchidos. */
const TAMANHO_DO_TEXTO = 350

export function preencher(texto: string, sorteio: Sorteio): string {
  const { fase } = sorteio
  const valores: Record<Campo, string> = {
    premio: descreverPremio(sorteio.premio),
    palavra: sorteio.palavraChave,
    nick: fase.tipo === 'aberto' ? '' : fase.sorteado.nome,
    chance: fase.tipo === 'aberto' ? '' : descreverChance(fase.chance),
    prazo: String(sorteio.regras.segundosParaResgatar),
    vencedores: listarVencedores(sorteio.vencedores) || 'ninguém desta vez'
  }
  const pronto = texto.replace(/\{(\w+)\}/g, (inteiro, campo: string) =>
    Object.hasOwn(valores, campo) ? valores[campo as Campo] : inteiro
  )
  return pronto.length > TAMANHO_MAXIMO ? `${pronto.slice(0, TAMANHO_MAXIMO - 1)}…` : pronto
}

export function conferirMensagens(mensagens: Mensagens): Mensagens {
  const { quemFala, textos } = mensagens
  if (!['ninguem', 'streamer', 'bot'].includes(quemFala)) {
    throw new RegraViolada('Escolha quem fala no chat.')
  }
  const conferidos = ACONTECIMENTOS.map(({ id, nome, campos }) => {
    const ligada = Boolean(textos[id].ligada)
    const texto = textos[id].texto.trim().replace(/\s+/g, ' ')
    if (ligada && !texto) throw new RegraViolada(`Escreva a mensagem "${nome}" ou desligue-a.`)
    if (texto.length > TAMANHO_DO_TEXTO) {
      throw new RegraViolada(`A mensagem "${nome}" pode ter até ${TAMANHO_DO_TEXTO} caracteres.`)
    }
    const estranho = [...texto.matchAll(/\{([^{}]*)\}/g)].find(
      ([, campo]) => !campos.includes(campo as Campo)
    )
    if (estranho) throw new RegraViolada(`A mensagem "${nome}" não aceita ${estranho[0]}.`)
    return [id, { ligada, texto }] as const
  })
  return {
    quemFala,
    textos: Object.fromEntries(conferidos) as Record<Acontecimento, Mensagem>
  }
}
