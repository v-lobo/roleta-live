import { DatabaseSync } from 'node:sqlite'
import type { Conta } from '../compartilhado/painel'
import { REGRAS_INICIAIS, type ConfiguracaoDoSorteio } from '../compartilhado/sorteio'
import { conferirConfiguracao } from '../nucleo/sorteio'

/** Cada item leva o banco à versão seguinte. Nunca edite um item já publicado: acrescente outro. */
const VERSOES = [
  `CREATE TABLE ajustes (
     nome TEXT PRIMARY KEY,
     valor TEXT NOT NULL
   ) STRICT;
   CREATE TABLE bloqueados (
     id TEXT PRIMARY KEY,
     nome TEXT NOT NULL
   ) STRICT;`
]

/** Tudo o que o programa lembra entre uma live e outra, menos os logins. */
export class Banco {
  readonly #db: DatabaseSync

  constructor(arquivo: string) {
    this.#db = new DatabaseSync(arquivo)
    try {
      this.#db.exec('PRAGMA journal_mode = WAL')
      this.#atualizar()
    } catch (erro) {
      // Sem isso o arquivo ficaria preso até o programa fechar.
      this.#db.close()
      throw erro
    }
  }

  lerUltimaConfiguracao(): ConfiguracaoDoSorteio | null {
    const linha = this.#db.prepare('SELECT valor FROM ajustes WHERE nome = ?').get('sorteio')
    if (!linha) return null
    try {
      const guardada = JSON.parse(String(linha['valor'])) as ConfiguracaoDoSorteio
      // Uma versão nova do programa pode ter regras que a configuração guardada não conhece.
      return conferirConfiguracao({
        ...guardada,
        regras: { ...REGRAS_INICIAIS, ...guardada.regras }
      })
    } catch {
      return null
    }
  }

  gravarUltimaConfiguracao(configuracao: ConfiguracaoDoSorteio): void {
    this.#db
      .prepare(
        `INSERT INTO ajustes (nome, valor) VALUES ('sorteio', ?)
         ON CONFLICT (nome) DO UPDATE SET valor = excluded.valor`
      )
      .run(JSON.stringify(configuracao))
  }

  listarBloqueados(): Conta[] {
    return this.#db
      .prepare('SELECT id, nome FROM bloqueados ORDER BY nome COLLATE NOCASE')
      .all()
      .map((linha) => ({ id: String(linha['id']), nome: String(linha['nome']) }))
  }

  bloquear({ id, nome }: Conta): void {
    this.#db
      .prepare(
        `INSERT INTO bloqueados (id, nome) VALUES (?, ?)
         ON CONFLICT (id) DO UPDATE SET nome = excluded.nome`
      )
      .run(id, nome)
  }

  desbloquear(id: string): void {
    this.#db.prepare('DELETE FROM bloqueados WHERE id = ?').run(id)
  }

  fechar(): void {
    this.#db.close()
  }

  #atualizar(): void {
    const linha = this.#db.prepare('PRAGMA user_version').get()
    const atual = Number(linha?.['user_version'] ?? 0)
    if (atual > VERSOES.length) {
      throw new Error('Estes dados são de uma versão mais nova do PokeRoleta.')
    }
    for (const [indice, comandos] of VERSOES.entries()) {
      if (indice < atual) continue
      this.#db.exec(`BEGIN; ${comandos} PRAGMA user_version = ${indice + 1}; COMMIT;`)
    }
  }
}
