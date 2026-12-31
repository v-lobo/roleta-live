import { DatabaseSync } from 'node:sqlite'

/** Cada item leva o banco à versão seguinte. Nunca edite um item já publicado: acrescente outro. */
const VERSOES = [
  `CREATE TABLE ajustes (
     nome TEXT PRIMARY KEY,
     valor TEXT NOT NULL
   ) STRICT;
   CREATE TABLE bloqueados (
     id TEXT PRIMARY KEY,
     nome TEXT NOT NULL
   ) STRICT;`,

  `CREATE TABLE viewers (
     id TEXT PRIMARY KEY,
     nome TEXT NOT NULL
   ) STRICT;
   CREATE TABLE blocos (
     id INTEGER PRIMARY KEY,
     data TEXT NOT NULL,
     iniciado_em INTEGER NOT NULL,
     encerrado_em INTEGER
   ) STRICT;
   CREATE UNIQUE INDEX so_um_bloco_aberto ON blocos ((1)) WHERE encerrado_em IS NULL;
   CREATE TABLE entregas (
     id INTEGER PRIMARY KEY,
     em INTEGER NOT NULL
   ) STRICT;
   -- As quantias ficam em milésimos inteiros, para as somas serem exatas.
   CREATE TABLE vitorias (
     id INTEGER PRIMARY KEY,
     bloco_id INTEGER NOT NULL REFERENCES blocos (id),
     viewer_id TEXT NOT NULL REFERENCES viewers (id),
     disputa TEXT,
     moeda TEXT CHECK (moeda IN ('KK', 'DD')),
     milesimos INTEGER CHECK (milesimos > 0),
     especial TEXT,
     em INTEGER NOT NULL,
     entrega_id INTEGER REFERENCES entregas (id),
     CHECK ((moeda IS NULL) = (milesimos IS NULL)),
     CHECK ((moeda IS NULL) <> (especial IS NULL))
   ) STRICT;
   CREATE INDEX vitorias_por_bloco ON vitorias (bloco_id);
   CREATE INDEX vitorias_por_viewer ON vitorias (viewer_id);`,

  `ALTER TABLE viewers ADD COLUMN sub INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE viewers ADD COLUMN sorteios INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE viewers ADD COLUMN ultimo_sorteio TEXT;
   ALTER TABLE viewers ADD COLUMN fugas INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE viewers ADD COLUMN dias INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE viewers ADD COLUMN ultimo_dia TEXT;
   ALTER TABLE viewers ADD COLUMN desde INTEGER;
   ALTER TABLE viewers ADD COLUMN visto_em INTEGER;
   -- O nome do sprite escolhido à mão. Nulo para quem continua com o inicial.
   ALTER TABLE viewers ADD COLUMN monstro TEXT;
   -- De antes desta versão só se sabe que a pessoa estava na live nos dias em que venceu.
   UPDATE viewers SET (dias, ultimo_dia) =
     (SELECT COUNT(DISTINCT b.data), MAX(b.data)
      FROM vitorias v JOIN blocos b ON b.id = v.bloco_id WHERE v.viewer_id = viewers.id);`,

  `ALTER TABLE viewers ADD COLUMN tokens INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE blocos ADD COLUMN sorteios INTEGER NOT NULL DEFAULT 0;`
]

/** Abre os dados do programa e os atualiza para esta versão, se preciso. */
export function abrirBanco(arquivo: string): DatabaseSync {
  const banco = new DatabaseSync(arquivo)
  try {
    banco.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
    atualizar(banco)
    return banco
  } catch (erro) {
    // Sem isso o arquivo ficaria preso até o programa fechar.
    banco.close()
    throw erro
  }
}

function atualizar(banco: DatabaseSync): void {
  const linha = banco.prepare('PRAGMA user_version').get()
  const atual = Number(linha?.['user_version'] ?? 0)
  if (atual > VERSOES.length) {
    throw new Error('Estes dados são de uma versão mais nova do PokeRoleta.')
  }
  for (const [indice, comandos] of VERSOES.entries()) {
    if (indice < atual) continue
    emTransacao(banco, () => banco.exec(`${comandos} PRAGMA user_version = ${indice + 1};`))
  }
}

/** Ou tudo o que `fazer` mudou fica gravado, ou nada fica. */
export function emTransacao<T>(banco: DatabaseSync, fazer: () => T): T {
  banco.exec('BEGIN')
  try {
    const resultado = fazer()
    banco.exec('COMMIT')
    return resultado
  } catch (erro) {
    banco.exec('ROLLBACK')
    throw erro
  }
}
