import type { DatabaseSync, SQLOutputValue } from 'node:sqlite'
import type { Conta } from '../../compartilhado/painel'
import type { Intervalo } from '../../compartilhado/periodo'
import type { Criterio, Ranking } from '../../compartilhado/ranking'
import type { Moeda, Premio } from '../../compartilhado/sorteio'
import {
  lerDia,
  type Bloco,
  type ListaDoBloco,
  type Origem,
  type Perfil,
  type Vitoria
} from '../../compartilhado/vitorias'
import { montarLista, somar } from '../../nucleo/lista'
import { conferirPremio } from '../../nucleo/premio'
import { classificar } from '../../nucleo/ranking'
import { RegraViolada } from '../../nucleo/regra-violada'
import { emTransacao } from './banco'

type Linha = Record<string, SQLOutputValue>

const SELECIONAR_BLOCOS = `
  SELECT b.id, b.data, b.iniciado_em, b.encerrado_em, b.sorteios,
         (SELECT COUNT(*) FROM vitorias v WHERE v.bloco_id = b.id) AS vitorias
  FROM blocos b`

const SELECIONAR_VITORIAS = `
  SELECT v.id, v.bloco_id, b.data, v.viewer_id, w.nome, v.disputa, v.moeda, v.milesimos,
         v.especial, v.em, v.entrega_id, e.em AS entregue_em
  FROM vitorias v
  JOIN blocos b ON b.id = v.bloco_id
  JOIN viewers w ON w.id = v.viewer_id
  LEFT JOIN entregas e ON e.id = v.entrega_id`

/** Quem ganhou o quê, em que bloco e o que falta entregar. */
export class RegistroDeVitorias {
  readonly #banco: DatabaseSync

  constructor(banco: DatabaseSync) {
    this.#banco = banco
  }

  lerBlocoAberto(): Bloco | null {
    const linha = this.#banco.prepare(`${SELECIONAR_BLOCOS} WHERE b.encerrado_em IS NULL`).get()
    return linha ? lerBloco(linha) : null
  }

  /** Do mais novo para o mais antigo. */
  listarBlocos(): Bloco[] {
    return this.#banco
      .prepare(`${SELECIONAR_BLOCOS} ORDER BY b.iniciado_em DESC, b.id DESC`)
      .all()
      .map(lerBloco)
  }

  iniciarBloco(agora: number): void {
    if (this.lerBlocoAberto()) throw new RegraViolada('Já existe um bloco aberto.')
    this.#banco
      .prepare('INSERT INTO blocos (data, iniciado_em) VALUES (?, ?)')
      .run(lerDia(agora), agora)
  }

  /** Um bloco sem nenhuma vitória não deixa rastro. */
  encerrarBloco(agora: number): void {
    const bloco = this.lerBlocoAberto()
    if (!bloco) throw new RegraViolada('Não há bloco aberto.')
    if (bloco.vitorias === 0) {
      this.#banco.prepare('DELETE FROM blocos WHERE id = ?').run(bloco.id)
    } else {
      this.#banco.prepare('UPDATE blocos SET encerrado_em = ? WHERE id = ?').run(agora, bloco.id)
    }
  }

  /** Conta um sorteio no bloco aberto. */
  contarSorteio(): void {
    this.#banco.exec('UPDATE blocos SET sorteios = sorteios + 1 WHERE encerrado_em IS NULL')
  }

  /** Registra todas as vitórias ou nenhuma. */
  registrar(
    idDoBloco: number,
    origem: Origem,
    vencedores: { viewer: Conta; premio: Premio }[],
    agora: number
  ): void {
    if (vencedores.length === 0) throw new RegraViolada('Informe pelo menos um vencedor.')
    const disputa = origem.tipo === 'disputa' ? conferirDisputa(origem.nome) : null
    emTransacao(this.#banco, () => {
      const bloco = this.#exigirBloco(idDoBloco)
      // Uma vitória esquecida entra na hora do bloco a que pertence, não na de hoje.
      const em = Math.min(agora, bloco.encerradoEm ?? agora)
      for (const { viewer, premio } of vencedores) {
        this.#guardarViewer(viewer)
        const { moeda, milesimos, especial } = separarPremio(premio)
        this.#banco
          .prepare(
            `INSERT INTO vitorias (bloco_id, viewer_id, disputa, moeda, milesimos, especial, em)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(bloco.id, viewer.id, disputa, moeda, milesimos, especial, em)
      }
    })
  }

  corrigir(id: number, viewer: Conta, premio: Premio): void {
    emTransacao(this.#banco, () => {
      this.#exigirPendente(id)
      this.#guardarViewer(viewer)
      const { moeda, milesimos, especial } = separarPremio(premio)
      this.#banco
        .prepare(
          `UPDATE vitorias SET viewer_id = ?, moeda = ?, milesimos = ?, especial = ? WHERE id = ?`
        )
        .run(viewer.id, moeda, milesimos, especial, id)
    })
  }

  anular(id: number): void {
    emTransacao(this.#banco, () => {
      this.#exigirPendente(id)
      this.#banco.prepare('DELETE FROM vitorias WHERE id = ?').run(id)
    })
  }

  /** Entrega de uma vez tudo o que o viewer tem pendente, de todos os blocos. */
  entregar(idDoViewer: string, agora: number): void {
    emTransacao(this.#banco, () => {
      const { lastInsertRowid } = this.#banco
        .prepare('INSERT INTO entregas (em) VALUES (?)')
        .run(agora)
      const { changes } = this.#banco
        .prepare('UPDATE vitorias SET entrega_id = ? WHERE viewer_id = ? AND entrega_id IS NULL')
        .run(lastInsertRowid, idDoViewer)
      if (Number(changes) === 0) throw new RegraViolada('Não há nada pendente para esta pessoa.')
    })
  }

  desfazerEntrega(idDaEntrega: number): void {
    emTransacao(this.#banco, () => {
      this.#banco
        .prepare('UPDATE vitorias SET entrega_id = NULL WHERE entrega_id = ?')
        .run(idDaEntrega)
      this.#banco.prepare('DELETE FROM entregas WHERE id = ?').run(idDaEntrega)
    })
  }

  /**
   * No bloco mais novo entram também as pendências antigas e quem já recebeu desde que ele começou.
   * Em um bloco antigo entram só os vencedores dele, com tudo o que ainda têm a receber.
   */
  lerLista(idDoBloco: number): ListaDoBloco {
    const bloco = this.#exigirBloco(idDoBloco)
    const maisNovo = this.listarBlocos()[0]?.id === bloco.id
    const linhas = maisNovo
      ? this.#banco
          .prepare(
            `${SELECIONAR_VITORIAS} WHERE v.bloco_id = ? OR v.entrega_id IS NULL OR e.em >= ?`
          )
          .all(bloco.id, bloco.iniciadoEm)
      : this.#banco
          .prepare(
            `${SELECIONAR_VITORIAS}
             WHERE v.viewer_id IN (SELECT viewer_id FROM vitorias WHERE bloco_id = ?)
               AND (v.bloco_id = ? OR v.entrega_id IS NULL)`
          )
          .all(bloco.id, bloco.id)
    return { bloco, linhas: montarLista(linhas.map(lerVitoria), bloco.id) }
  }

  venceuNoBloco(idDoViewer: string, idDoBloco: number): boolean {
    return Boolean(
      this.#banco
        .prepare('SELECT 1 FROM vitorias WHERE viewer_id = ? AND bloco_id = ? LIMIT 1')
        .get(idDoViewer, idDoBloco)
    )
  }

  /** Na ordem em que aconteceram. */
  lerVitoriasDoBloco(idDoBloco: number): Vitoria[] {
    return this.#banco
      .prepare(`${SELECIONAR_VITORIAS} WHERE v.bloco_id = ? ORDER BY v.em, v.id`)
      .all(idDoBloco)
      .map(lerVitoria)
  }

  lerPerfil(idDoViewer: string): Perfil | null {
    const vitorias = this.#banco
      .prepare(`${SELECIONAR_VITORIAS} WHERE v.viewer_id = ? ORDER BY v.em DESC, v.id DESC`)
      .all(idDoViewer)
      .map(lerVitoria)
    const viewer = vitorias[0]?.viewer
    if (!viewer) return null
    return {
      viewer,
      ganho: somar(vitorias),
      pendente: somar(vitorias.filter((v) => !v.entrega)),
      vitorias
    }
  }

  /**
   * O intervalo vale para a data do bloco. Nulo soma desde sempre. As vitórias de antes de `desde`,
   * quando o streamer zerou os rankings, ficam de fora.
   */
  lerRanking(criterio: Criterio, intervalo: Intervalo | null, desde = 0): Ranking {
    const moeda = criterio === 'vitorias' ? null : criterio
    const { de, ate } = intervalo ?? { de: '0000', ate: '9999' }
    const total = moeda ? 'SUM(v.milesimos) / 1000.0' : 'COUNT(*)'
    const contam = '(:moeda IS NULL OR v.moeda = :moeda) AND v.em >= :desde'
    const totais = this.#banco
      .prepare(
        // Entre empatados, aparece antes quem chegou primeiro àquele total.
        `SELECT w.id, w.nome, ${total} AS total
         FROM vitorias v JOIN blocos b ON b.id = v.bloco_id JOIN viewers w ON w.id = v.viewer_id
         WHERE ${contam} AND b.data BETWEEN :de AND :ate
         GROUP BY w.id ORDER BY total DESC, MAX(v.em), w.nome`
      )
      .all({ moeda, de, ate, desde })
    const vizinhos = this.#banco
      .prepare(
        `SELECT MAX(b.data) FILTER (WHERE b.data < :de) AS anterior,
                MIN(b.data) FILTER (WHERE b.data > :ate) AS seguinte
         FROM vitorias v JOIN blocos b ON b.id = v.bloco_id WHERE ${contam}`
      )
      .get({ moeda, de, ate, desde })
    return {
      ...classificar(
        totais.map((linha) => ({
          viewer: { id: String(linha['id']), nome: String(linha['nome']) },
          total: Number(linha['total'])
        }))
      ),
      anterior: lerTexto(vizinhos?.['anterior']),
      seguinte: lerTexto(vizinhos?.['seguinte'])
    }
  }

  /** As vitórias com prêmio especial, da mais nova para a mais antiga. */
  lerMural(desde = 0): Vitoria[] {
    return this.#banco
      .prepare(
        `${SELECIONAR_VITORIAS}
         WHERE v.especial IS NOT NULL AND v.em >= ? ORDER BY v.em DESC, v.id DESC`
      )
      .all(desde)
      .map(lerVitoria)
  }

  /** Quem já venceu alguma vez, do mais recente para o mais antigo. */
  listarVencedores(): Conta[] {
    return this.#banco
      .prepare(
        `SELECT w.id, w.nome FROM viewers w JOIN vitorias v ON v.viewer_id = w.id
         GROUP BY w.id ORDER BY MAX(v.em) DESC`
      )
      .all()
      .map((linha) => ({ id: String(linha['id']), nome: String(linha['nome']) }))
  }

  /** Nomes de disputas já usados, do mais recente para o mais antigo. */
  listarDisputas(): string[] {
    return this.#banco
      .prepare(
        `SELECT disputa FROM vitorias WHERE disputa IS NOT NULL
         GROUP BY disputa COLLATE NOCASE ORDER BY MAX(em) DESC`
      )
      .all()
      .map((linha) => String(linha['disputa']))
  }

  /** Guarda sempre o nick mais recente: o histórico segue a conta, não o nome. */
  #guardarViewer({ id, nome }: Conta): void {
    this.#banco
      .prepare(
        `INSERT INTO viewers (id, nome) VALUES (?, ?)
         ON CONFLICT (id) DO UPDATE SET nome = excluded.nome`
      )
      .run(id, nome)
  }

  #exigirBloco(id: number): Bloco {
    const linha = this.#banco.prepare(`${SELECIONAR_BLOCOS} WHERE b.id = ?`).get(id)
    if (!linha) throw new RegraViolada('Este bloco não existe mais.')
    return lerBloco(linha)
  }

  #exigirPendente(id: number): void {
    const linha = this.#banco.prepare('SELECT entrega_id FROM vitorias WHERE id = ?').get(id)
    if (!linha) throw new RegraViolada('Esta vitória não existe mais.')
    if (linha['entrega_id'] !== null) {
      throw new RegraViolada('Este prêmio já foi enviado. Desfaça o envio antes de mudar a vitória.')
    }
  }
}

function conferirDisputa(nome: string): string {
  const limpo = nome.trim()
  if (!limpo) throw new RegraViolada('Diga qual foi a disputa.')
  if (limpo.length > 40) throw new RegraViolada('O nome da disputa pode ter até 40 caracteres.')
  return limpo
}

function separarPremio(bruto: Premio) {
  const premio = conferirPremio(bruto)
  return premio.tipo === 'moeda'
    ? { moeda: premio.moeda, milesimos: Math.round(premio.quantia * 1000), especial: null }
    : { moeda: null, milesimos: null, especial: premio.descricao }
}

function lerTexto(valor: SQLOutputValue | undefined): string | null {
  return typeof valor === 'string' ? valor : null
}

function lerBloco(linha: Linha): Bloco {
  const encerradoEm = linha['encerrado_em']
  return {
    id: Number(linha['id']),
    data: String(linha['data']),
    iniciadoEm: Number(linha['iniciado_em']),
    encerradoEm: encerradoEm === null ? null : Number(encerradoEm),
    sorteios: Number(linha['sorteios']),
    vitorias: Number(linha['vitorias'])
  }
}

function lerVitoria(linha: Linha): Vitoria {
  const { moeda, especial, disputa, entrega_id: idDaEntrega } = linha
  return {
    id: Number(linha['id']),
    bloco: { id: Number(linha['bloco_id']), data: String(linha['data']) },
    viewer: { id: String(linha['viewer_id']), nome: String(linha['nome']) },
    origem: disputa === null ? { tipo: 'sorteio' } : { tipo: 'disputa', nome: String(disputa) },
    premio:
      moeda === null
        ? { tipo: 'especial', descricao: String(especial) }
        : { tipo: 'moeda', moeda: moeda as Moeda, quantia: Number(linha['milesimos']) / 1000 },
    em: Number(linha['em']),
    entrega: idDaEntrega === null ? null : { id: Number(idDaEntrega), em: Number(linha['entregue_em']) }
  }
}
