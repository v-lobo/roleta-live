import type { DatabaseSync } from 'node:sqlite'
import { MENSAGENS_INICIAIS, type Mensagens } from '../../compartilhado/mensagens'
import type { Conta } from '../../compartilhado/painel'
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

const ATALHOS_INICIAIS: Premio[] = [
  { tipo: 'moeda', moeda: 'KK', quantia: 1 },
  { tipo: 'moeda', moeda: 'KK', quantia: 5 },
  { tipo: 'moeda', moeda: 'KK', quantia: 10 },
  { tipo: 'moeda', moeda: 'DD', quantia: 10 }
]

const VOLUME_INICIAL = 60

type Nome = 'sorteio' | 'atalhos' | 'sorteio-em-andamento' | 'mensagens' | 'volume'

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
    return this.#ler('mensagens', conferirMensagens) ?? MENSAGENS_INICIAIS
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

function conferirVolume(volume: number): number {
  if (!Number.isInteger(volume) || volume < 0 || volume > 100) {
    throw new RegraViolada('O volume vai de 0 a 100.')
  }
  return volume
}
