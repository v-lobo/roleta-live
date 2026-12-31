import type { DatabaseSync } from 'node:sqlite'
import { MENSAGENS_INICIAIS, type Mensagens } from '../../compartilhado/mensagens'
import type { Conta } from '../../compartilhado/painel'
import { TELA_INICIAL, type TelaDaRoleta } from '../../compartilhado/roleta'
import {
  REGRAS_INICIAIS,
  type ConfiguracaoDoSorteio,
  type Premio,
  type Sorteio
} from '../../compartilhado/sorteio'
import { conferirMensagens } from '../../nucleo/mensagens'
import { conferirPremio } from '../../nucleo/premio'
import { RegraViolada } from '../../nucleo/regra-violada'
import { conferirConfiguracao } from '../../nucleo/sorteio'
import { conferirTela } from '../../nucleo/tela'

const ATALHOS_INICIAIS: Premio[] = [
  { tipo: 'moeda', moeda: 'KK', quantia: 1 },
  { tipo: 'moeda', moeda: 'KK', quantia: 5 },
  { tipo: 'moeda', moeda: 'KK', quantia: 10 },
  { tipo: 'moeda', moeda: 'DD', quantia: 10 }
]

const VOLUME_INICIAL = 60

type Nome =
  | 'sorteio'
  | 'atalhos'
  | 'sorteio-em-andamento'
  | 'mensagens'
  | 'volume'
  | 'monstros'
  | 'tela'
  | 'troca-pelo-chat'
  | 'rankings-desde'

/** Os sprites que estão em uso no lugar dos originais. */
export interface ColecaoImportada {
  /** A pasta que o streamer informou. */
  origem: string
  /** Quando foi importada. */
  em: number
}

/** As preferências do streamer e o que precisa sobreviver ao programa fechar. */
export class Ajustes {
  readonly #banco: DatabaseSync

  constructor(banco: DatabaseSync) {
    this.#banco = banco
  }

  lerUltimaConfiguracao(): ConfiguracaoDoSorteio | null {
    return this.#ler('sorteio', (guardada: ConfiguracaoDoSorteio) =>
      // Uma versão nova do programa pode ter regras que a configuração guardada não conhece.
      conferirConfiguracao({ ...guardada, regras: { ...REGRAS_INICIAIS, ...guardada.regras } })
    )
  }

  gravarUltimaConfiguracao(configuracao: ConfiguracaoDoSorteio): void {
    this.#gravar('sorteio', configuracao)
  }

  lerAtalhos(): Premio[] {
    return this.#ler('atalhos', (guardados: Premio[]) => guardados.map(conferirPremio)) ?? ATALHOS_INICIAIS
  }

  gravarAtalhos(atalhos: Premio[]): void {
    this.#gravar('atalhos', atalhos.map(conferirPremio))
  }

  lerMensagens(): Mensagens {
    const guardadas = this.#ler('mensagens', (lidas: Mensagens) =>
      // Até a versão 1.1.1 dava para guardar que ninguém falava.
      conferirMensagens({ ...lidas, quemFala: lidas.quemFala === 'bot' ? 'bot' : 'streamer' })
    )
    return guardadas ?? MENSAGENS_INICIAIS
  }

  gravarMensagens(mensagens: Mensagens): void {
    this.#gravar('mensagens', conferirMensagens(mensagens))
  }

  lerVolume(): number {
    return this.#ler('volume', conferirVolume) ?? VOLUME_INICIAL
  }

  gravarVolume(volume: number): void {
    this.#gravar('volume', conferirVolume(volume))
  }

  lerTela(): TelaDaRoleta {
    return this.#ler('tela', conferirTela) ?? TELA_INICIAL
  }

  gravarTela(tela: TelaDaRoleta): void {
    this.#gravar('tela', conferirTela(tela))
  }

  lerTrocaPeloChat(): boolean {
    return this.#ler('troca-pelo-chat', Boolean) ?? false
  }

  gravarTrocaPeloChat(liberada: boolean): void {
    this.#gravar('troca-pelo-chat', Boolean(liberada))
  }

  /** Nulo quando os rankings somam tudo. */
  lerRankingsDesde(): number | null {
    return this.#ler('rankings-desde', (guardado: number | null) =>
      Number.isInteger(guardado) ? guardado : null
    )
  }

  gravarRankingsDesde(instante: number | null): void {
    this.#gravar('rankings-desde', instante)
  }

  lerColecao(): ColecaoImportada | null {
    return this.#ler('monstros', conferirColecao)
  }

  gravarColecao(colecao: ColecaoImportada): void {
    this.#gravar('monstros', colecao)
  }

  /** O sorteio que estava aberto quando o programa fechou. */
  lerSorteioEmAndamento(): Sorteio | null {
    return this.#ler('sorteio-em-andamento', (guardado: Sorteio) => ({
      ...guardado,
      regras: { ...REGRAS_INICIAIS, ...guardado.regras },
      roleta: guardado.roleta ?? 'roda'
    }))
  }

  gravarSorteioEmAndamento(sorteio: Sorteio | null): void {
    if (sorteio) this.#gravar('sorteio-em-andamento', sorteio)
    else this.#banco.prepare('DELETE FROM ajustes WHERE nome = ?').run('sorteio-em-andamento')
  }

  listarBloqueados(): Conta[] {
    return this.#banco
      .prepare('SELECT id, nome FROM bloqueados ORDER BY nome COLLATE NOCASE')
      .all()
      .map((linha) => ({ id: String(linha['id']), nome: String(linha['nome']) }))
  }

  bloquear({ id, nome }: Conta): void {
    this.#banco
      .prepare(
        `INSERT INTO bloqueados (id, nome) VALUES (?, ?)
         ON CONFLICT (id) DO UPDATE SET nome = excluded.nome`
      )
      .run(id, nome)
  }

  desbloquear(id: string): void {
    this.#banco.prepare('DELETE FROM bloqueados WHERE id = ?').run(id)
  }

  /** Um valor estragado vale como ausente: é melhor perder uma preferência do que não abrir. */
  #ler<Guardado, T>(nome: Nome, conferir: (guardado: Guardado) => T): T | null {
    const linha = this.#banco.prepare('SELECT valor FROM ajustes WHERE nome = ?').get(nome)
    if (!linha) return null
    try {
      return conferir(JSON.parse(String(linha['valor'])) as Guardado)
    } catch {
      return null
    }
  }

  #gravar(nome: Nome, valor: unknown): void {
    this.#banco
      .prepare(
        `INSERT INTO ajustes (nome, valor) VALUES (?, ?)
         ON CONFLICT (nome) DO UPDATE SET valor = excluded.valor`
      )
      .run(nome, JSON.stringify(valor))
  }
}

function conferirColecao({ origem, em }: ColecaoImportada): ColecaoImportada {
  if (!Number.isInteger(em)) throw new RegraViolada('A coleção de sprites guardada não é válida.')
  return { origem: String(origem), em }
}

function conferirVolume(volume: number): number {
  if (!Number.isInteger(volume) || volume < 0 || volume > 100) {
    throw new RegraViolada('O volume vai de 0 a 100.')
  }
  return volume
}
