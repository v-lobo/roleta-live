import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import type { CenaDaRoleta } from '../compartilhado/roleta'

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
}

const INTERVALO_DE_SINAL_MS = 15_000

/** Entrega a roleta ao OBS. Só atende este computador. */
export class ServidorDaRoleta {
  readonly #pasta: string
  readonly #paginaDeDesenvolvimento: string | undefined
  readonly #aoMudarFontes: (abertas: number) => void
  readonly #fontes = new Set<ServerResponse>()
  readonly #servidor: Server
  #evento = descreverEvento(null)
  #sinal: NodeJS.Timeout | undefined

  constructor(opcoes: {
    /** Pasta com roleta.html e as subpastas assets e pokemon. */
    pasta: string
    paginaDeDesenvolvimento?: string | undefined
    aoMudarFontes: (abertas: number) => void
  }) {
    this.#pasta = opcoes.pasta
    this.#paginaDeDesenvolvimento = opcoes.paginaDeDesenvolvimento
    this.#aoMudarFontes = opcoes.aoMudarFontes
    this.#servidor = createServer((pedido, resposta) => void this.#atender(pedido, resposta))
  }

  /** Devolve a porta em uso. */
  iniciar(porta: number): Promise<number> {
    return new Promise((resolve, reject) => {
      this.#servidor.once('error', reject)
      this.#servidor.listen(porta, '127.0.0.1', () => {
        this.#servidor.off('error', reject)
        // Sem tráfego, o navegador do OBS poderia achar que a conexão morreu.
        this.#sinal = setInterval(() => {
          for (const fonte of this.#fontes) fonte.write(': sinal\n\n')
        }, INTERVALO_DE_SINAL_MS)
        const endereco = this.#servidor.address()
        resolve(typeof endereco === 'object' && endereco ? endereco.port : porta)
      })
    })
  }

  mostrar(cena: CenaDaRoleta | null): void {
    const evento = descreverEvento(cena)
    if (evento === this.#evento) return
    this.#evento = evento
    for (const fonte of this.#fontes) fonte.write(evento)
  }

  parar(): void {
    clearInterval(this.#sinal)
    for (const fonte of this.#fontes) fonte.end()
    this.#servidor.close()
  }

  async #atender(pedido: IncomingMessage, resposta: ServerResponse): Promise<void> {
    // Impede que um site aberto no navegador alcance a roleta por um domínio apontado para cá.
    const host = (pedido.headers.host ?? '').replace(/:\d+$/, '')
    if (host !== '127.0.0.1' && host !== 'localhost') return responder(resposta, 403)
    if (pedido.method !== 'GET') return responder(resposta, 405)

    const caminho = new URL(pedido.url ?? '/', 'http://127.0.0.1').pathname
    if (caminho === '/eventos') return this.#ligarFonte(pedido, resposta)
    if (caminho === '/roleta') {
      if (this.#paginaDeDesenvolvimento) {
        resposta.writeHead(302, { location: this.#paginaDeDesenvolvimento }).end()
        return
      }
      return this.#enviarArquivo(resposta, 'roleta.html')
    }
    if (caminho.startsWith('/assets/')) return this.#enviarArquivo(resposta, caminho.slice(1))
    // Essas imagens nunca mudam, e um giro usa centenas delas.
    if (caminho.startsWith('/pokemon/')) {
      return this.#enviarArquivo(resposta, caminho.slice(1), 'max-age=86400')
    }
    responder(resposta, 404)
  }

  #ligarFonte(pedido: IncomingMessage, resposta: ServerResponse): void {
    resposta.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-store',
      connection: 'keep-alive'
    })
    resposta.write(`retry: 1000\n${this.#evento}`)
    this.#fontes.add(resposta)
    this.#aoMudarFontes(this.#fontes.size)
    pedido.on('close', () => {
      this.#fontes.delete(resposta)
      this.#aoMudarFontes(this.#fontes.size)
    })
  }

  async #enviarArquivo(
    resposta: ServerResponse,
    nome: string,
    memoria = 'no-cache'
  ): Promise<void> {
    const arquivo = normalize(join(this.#pasta, nome))
    const tipo = TIPOS[extname(arquivo)]
    if (!tipo || !arquivo.startsWith(normalize(this.#pasta) + sep)) return responder(resposta, 404)
    try {
      const conteudo = await readFile(arquivo)
      resposta.writeHead(200, { 'content-type': tipo, 'cache-control': memoria }).end(conteudo)
    } catch {
      responder(resposta, 404)
    }
  }
}

function descreverEvento(cena: CenaDaRoleta | null): string {
  return `data: ${JSON.stringify(cena)}\n\n`
}

function responder(resposta: ServerResponse, status: number): void {
  resposta.writeHead(status).end()
}
