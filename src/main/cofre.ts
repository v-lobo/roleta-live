import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { safeStorage } from 'electron'
import type { Cofre } from './twitch/conta'
import type { Sessao } from './twitch/login'

/** Guarda o login em um arquivo que só o usuário deste Windows consegue abrir. */
export class CofreEmArquivo implements Cofre {
  readonly #arquivo: string
  #fila: Promise<void> = Promise.resolve()

  constructor(arquivo: string) {
    this.#arquivo = arquivo
  }

  async ler(): Promise<Sessao | null> {
    try {
      return JSON.parse(safeStorage.decryptString(await readFile(this.#arquivo))) as Sessao
    } catch {
      // Arquivo ausente, corrompido ou de outro usuário: em todos os casos é preciso conectar de novo.
      return null
    }
  }

  gravar(sessao: Sessao): Promise<void> {
    return this.#enfileirar(async () => {
      const temporario = `${this.#arquivo}.novo`
      await mkdir(dirname(this.#arquivo), { recursive: true })
      await writeFile(temporario, safeStorage.encryptString(JSON.stringify(sessao)))
      // A troca é atômica: uma queda de energia não deixa o login pela metade.
      await rename(temporario, this.#arquivo)
    })
  }

  apagar(): Promise<void> {
    return this.#enfileirar(() => rm(this.#arquivo, { force: true }))
  }

  #enfileirar(tarefa: () => Promise<void>): Promise<void> {
    const resultado = this.#fila.then(tarefa)
    this.#fila = resultado.catch(() => undefined)
    return resultado
  }
}
