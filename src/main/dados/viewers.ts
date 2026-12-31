import type { DatabaseSync } from 'node:sqlite'
import type { Trocas } from '../../compartilhado/monstros'
import type { Conta } from '../../compartilhado/painel'
import type { Participante } from '../../compartilhado/sorteio'
import { MAXIMO_DE_TOKENS, type ViewerConhecido } from '../../compartilhado/viewers'
import { lerDia } from '../../compartilhado/vitorias'
import { RegraViolada } from '../../nucleo/regra-violada'
import { emTransacao } from './banco'

/** Uma live que passa da meia-noite continua sendo do dia em que começou. */
const VIRADA_DO_DIA_MS = 6 * 60 * 60_000

/** Quem já apareceu na live, com o monstro que o streamer escolheu para cada um. */
export class RegistroDeViewers {
  readonly #banco: DatabaseSync
  /** Quem já teve o dia de hoje contado, para não gravar a cada mensagem do chat. */
  #presentes = { dia: '', ids: new Set<string>() }

  constructor(banco: DatabaseSync) {
    this.#banco = banco
  }

  /** Conta o dia de quem escreveu no chat. Devolve falso para quem já tinha escrito hoje. */
  registrarPresenca({ id, nome, sub }: Participante, agora: number): boolean {
    const dia = lerDia(agora - VIRADA_DO_DIA_MS)
    if (this.#presentes.dia !== dia) this.#presentes = { dia, ids: new Set() }
    if (this.#presentes.ids.has(id)) return false
    this.#banco
      .prepare(
        `INSERT INTO viewers (id, nome, sub, dias, ultimo_dia, desde, visto_em)
         VALUES (:id, :nome, :sub, 1, :dia, :agora, :agora)
         ON CONFLICT (id) DO UPDATE SET
           nome = excluded.nome,
           sub = excluded.sub,
           dias = dias + (ultimo_dia IS NOT excluded.ultimo_dia),
           ultimo_dia = excluded.ultimo_dia,
           desde = COALESCE(desde, excluded.desde),
           visto_em = excluded.visto_em`
      )
      .run({ id, nome, sub: Number(sub), dia, agora })
    this.#presentes.ids.add(id)
    return true
  }

  /** Quem sai e volta ao mesmo sorteio conta uma vez só. */
  registrarEntrada({ id, nome, sub }: Participante, idDoSorteio: string, agora: number): void {
    this.#banco
      .prepare(
        `INSERT INTO viewers (id, nome, sub, sorteios, ultimo_sorteio, desde, visto_em)
         VALUES (:id, :nome, :sub, 1, :sorteio, :agora, :agora)
         ON CONFLICT (id) DO UPDATE SET
           nome = excluded.nome,
           sub = excluded.sub,
           sorteios = sorteios + (ultimo_sorteio IS NOT excluded.ultimo_sorteio),
           ultimo_sorteio = excluded.ultimo_sorteio,
           desde = COALESCE(desde, excluded.desde),
           visto_em = excluded.visto_em`
      )
      .run({ id, nome, sub: Number(sub), sorteio: idDoSorteio, agora })
  }

  /** Soma -1 quando o streamer aceita quem já tinha escapado. */
  contarFuga(idDoViewer: string, quantas: 1 | -1): void {
    this.#banco
      .prepare('UPDATE viewers SET fugas = MAX(0, fugas + ?) WHERE id = ?')
      .run(quantas, idDoViewer)
  }

  /**
   * Quem já escreveu no chat, venceu ou tem tokens, de quem apareceu por último para quem não aparece
   * há mais tempo. Fica de fora quem só tinha uma vitória que foi anulada.
   */
  listar(): ViewerConhecido[] {
    return this.#banco
      .prepare(
        `SELECT w.id, w.nome, w.sub, w.dias, w.sorteios, w.fugas, w.tokens,
                COUNT(v.id) FILTER (WHERE v.disputa IS NULL) AS sorteios_vencidos,
                COUNT(v.disputa) AS disputas_vencidas,
                MIN(COALESCE(w.desde, MIN(v.em)), COALESCE(MIN(v.em), w.desde)) AS primeira_vez,
                MAX(COALESCE(w.visto_em, 0), COALESCE(MAX(v.em), 0)) AS ultima_vez
         FROM viewers w LEFT JOIN vitorias v ON v.viewer_id = w.id
         GROUP BY w.id
         HAVING w.dias > 0 OR w.sorteios > 0 OR COUNT(v.id) > 0 OR w.monstro IS NOT NULL
                OR w.tokens > 0
         ORDER BY ultima_vez DESC, w.nome COLLATE NOCASE`
      )
      .all()
      .map((linha) => ({
        id: String(linha['id']),
        nome: String(linha['nome']),
        sub: linha['sub'] === 1,
        dias: Number(linha['dias']),
        primeiraVezEm: Number(linha['primeira_vez']) || null,
        ultimaVezEm: Number(linha['ultima_vez']) || null,
        sorteios: Number(linha['sorteios']),
        sorteiosVencidos: Number(linha['sorteios_vencidos']),
        disputasVencidas: Number(linha['disputas_vencidas']),
        fugas: Number(linha['fugas']),
        tokens: Number(linha['tokens'])
      }))
  }

  lerTrocas(): Trocas {
    const linhas = this.#banco
      .prepare('SELECT id, monstro FROM viewers WHERE monstro IS NOT NULL')
      .all()
    return Object.fromEntries(linhas.map(({ id, monstro }) => [String(id), String(monstro)]))
  }

  /** Nulo devolve o monstro inicial da pessoa. */
  trocarMonstro(idDoViewer: string, nome: string | null): void {
    const { changes } = this.#banco
      .prepare('UPDATE viewers SET monstro = ? WHERE id = ?')
      .run(nome, idDoViewer)
    if (Number(changes) === 0) throw new RegraViolada('Este viewer não existe mais.')
  }

  /** Troca o monstro e cobra um token. Devolve falso, sem mudar nada, para quem não tem nenhum. */
  comprarMonstro(idDoViewer: string, nome: string): boolean {
    const { changes } = this.#banco
      .prepare('UPDATE viewers SET monstro = ?, tokens = tokens - 1 WHERE id = ? AND tokens > 0')
      .run(nome, idDoViewer)
    return Number(changes) > 0
  }

  lerTokens(idDoViewer: string): number {
    const linha = this.#banco.prepare('SELECT tokens FROM viewers WHERE id = ?').get(idDoViewer)
    return Number(linha?.['tokens'] ?? 0)
  }

  /** Devolve o nick da pessoa. */
  mudarTokens(idDoViewer: string, tokens: number): string {
    if (!Number.isInteger(tokens) || tokens < 0 || tokens > MAXIMO_DE_TOKENS) {
      throw new RegraViolada(`Os tokens vão de 0 a ${MAXIMO_DE_TOKENS}.`)
    }
    const linha = this.#banco
      .prepare('UPDATE viewers SET tokens = ? WHERE id = ? RETURNING nome')
      .get(tokens, idDoViewer)
    if (!linha) throw new RegraViolada('Este viewer não existe mais.')
    return String(linha['nome'])
  }

  /** Vale também para quem ainda não apareceu na live. */
  darTokens({ id, nome }: Conta, quantos: number): void {
    this.#banco
      .prepare(
        `INSERT INTO viewers (id, nome, tokens) VALUES (:id, :nome, MIN(:quantos, :maximo))
         ON CONFLICT (id) DO UPDATE SET
           nome = excluded.nome,
           tokens = MIN(tokens + :quantos, :maximo)`
      )
      .run({ id, nome, quantos, maximo: MAXIMO_DE_TOKENS })
  }

  /** Dá a todos os que o programa conhece e a quem está no chat agora, mesmo sem ter escrito nada. */
  darTokensATodos(noChat: Conta[], quantos: number, agora: number): void {
    emTransacao(this.#banco, () => {
      this.#guardarQuemEsta(noChat, agora)
      this.#banco
        .prepare('UPDATE viewers SET tokens = MIN(tokens + ?, ?)')
        .run(quantos, MAXIMO_DE_TOKENS)
    })
  }

  /** Deixa todos com o mesmo total, sem somar ao que tinham. Vale para os mesmos de `darTokensATodos`. */
  mudarTokensDeTodos(noChat: Conta[], tokens: number, agora: number): void {
    emTransacao(this.#banco, () => {
      this.#guardarQuemEsta(noChat, agora)
      this.#banco.prepare('UPDATE viewers SET tokens = ?').run(tokens)
    })
  }

  #guardarQuemEsta(noChat: Conta[], agora: number): void {
    const guardar = this.#banco.prepare(
      `INSERT INTO viewers (id, nome, desde, visto_em) VALUES (:id, :nome, :agora, :agora)
       ON CONFLICT (id) DO NOTHING`
    )
    for (const { id, nome } of noChat) guardar.run({ id, nome, agora })
  }
}
