import { randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { WebSocketServer, type WebSocket } from 'ws'

export const CANAL = { id: '1000', login: 'streamer', nome: 'Streamer' }

interface Fala {
  id: string
  nome: string
  texto: string
  sub?: boolean
  /** O selo de moderação, que pode ser o comum ou o de líder. */
  moderacao?: 'moderator' | 'lead_moderator'
  /** Canal de origem em um chat compartilhado. */
  origem?: string
  idDaMensagem?: string
}

interface Autorizacao {
  conta: typeof CANAL
  permissoes: string[]
}

/** Imita só as partes da Twitch que o PokeRoleta usa, com as mesmas regras de uso único e recusa. */
export class TwitchFalsa {
  autorizado = false
  recusarLeitura = false
  recusarFollows = false
  /** IDs de quem segue o canal e desde quando. */
  seguidores = new Map<string, Date>()
  /** Contas que existem, além da do canal, por login. */
  contas = new Map<string, { id: string; nome: string }>()
  /** As próximas autorizações serão desta conta. */
  entrando = CANAL
  /** Com isto, a autorização vem sem falar no chat, como em logins de versões antigas. */
  semFalar = false
  /** O que foi escrito no chat pelo programa. */
  ditas: { autor: string; texto: string }[] = []
  /** Quando preenchido, a Twitch segura as mensagens por este motivo. */
  motivoParaSegurar: string | null = null
  /** Quem está com o chat aberto. */
  noChat: { id: string; nome: string }[] = []
  /** Quantas pessoas do chat a Twitch devolve por vez. */
  pessoasPorPagina = 1000
  /** Segundos de validade de cada acesso novo. */
  validade = 14_400
  renovacoes = 0
  inscricoes = 0
  /** Conexões de chat abertas desde o início, inclusive as que já fecharam. */
  aberturas = 0
  base = ''
  revogados: string[] = []

  #acessos = new Map<string, Autorizacao>()
  #renovacoes = new Map<string, Autorizacao>()
  #permissoesPedidas = ''
  #sessoes = new Map<string, WebSocket>()
  #escutando = new Set<WebSocket>()
  #http = createServer((pedido, resposta) => {
    void this.#atender(pedido).then(({ status, corpo }) => {
      resposta.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(corpo))
    })
  })
  #ws = new WebSocketServer({ server: this.#http })

  constructor() {
    this.#ws.on('connection', (soquete, pedido) => {
      const id = randomUUID()
      this.aberturas += 1
      this.#sessoes.set(id, soquete)
      const vida = setInterval(() => enviar(soquete, 'session_keepalive', {}), 5_000)
      soquete.on('close', () => {
        clearInterval(vida)
        this.#sessoes.delete(id)
        this.#escutando.delete(soquete)
      })
      const herdada = pedido.url?.includes('troca=1') ?? false
      if (herdada) this.#escutando.add(soquete)
      enviar(soquete, 'session_welcome', {
        session: { id, status: 'connected', keepalive_timeout_seconds: 10, reconnect_url: null }
      })
    })
  }

  get conexoes(): number {
    return this.#sessoes.size
  }

  async iniciar(): Promise<void> {
    await new Promise<void>((resolve) => this.#http.listen(0, '127.0.0.1', resolve))
    this.base = `http://127.0.0.1:${(this.#http.address() as AddressInfo).port}`
  }

  parar(): void {
    this.derrubar()
    this.#ws.close()
    this.#http.close()
    this.#http.closeAllConnections()
  }

  falar(fala: Fala): void {
    for (const soquete of this.#escutando) {
      enviar(
        soquete,
        'notification',
        {
          event: {
            chatter_user_id: fala.id,
            chatter_user_login: fala.nome.toLowerCase(),
            chatter_user_name: fala.nome,
            message: { text: fala.texto },
            badges: [
              ...(fala.moderacao ? [{ set_id: fala.moderacao, id: '1', info: '' }] : []),
              ...(fala.sub ? [{ set_id: 'subscriber', id: '3', info: '4' }] : [])
            ],
            source_broadcaster_user_id: fala.origem ?? null
          }
        },
        fala.idDaMensagem
      )
    }
  }

  pedirTroca(): void {
    for (const soquete of this.#escutando) {
      enviar(soquete, 'session_reconnect', {
        session: { id: 'x', reconnect_url: `${this.base.replace('http', 'ws')}/ws?troca=1` }
      })
    }
  }

  retirarAcesso(): void {
    for (const soquete of this.#escutando) enviar(soquete, 'revocation', {})
  }

  derrubar(): void {
    for (const soquete of this.#sessoes.values()) soquete.terminate()
  }

  /** Faz todos os acessos atuais deixarem de valer, como quando o prazo deles acaba. */
  vencerAcessos(): void {
    this.#acessos.clear()
  }

  async #atender(pedido: IncomingMessage): Promise<{ status: number; corpo: unknown }> {
    const bruto = await lerCorpo(pedido)
    const campos = new URLSearchParams(bruto)
    const acesso = pedido.headers.authorization?.split(' ')[1] ?? ''
    const { pathname: caminho, searchParams: consulta } = new URL(pedido.url ?? '/', this.base)

    switch (caminho) {
      case '/oauth2/device':
        this.#permissoesPedidas = campos.get('scopes') ?? ''
        return ok({
          device_code: 'segredo',
          user_code: 'ABCDEFGH',
          verification_uri: 'https://www.twitch.tv/activate?device-code=ABCDEFGH',
          expires_in: 1800,
          interval: 0.02
        })
      case '/oauth2/token':
        if (campos.get('grant_type') === 'refresh_token') {
          const chave = campos.get('refresh_token') ?? ''
          const autorizacao = this.#renovacoes.get(chave)
          if (!autorizacao) return { status: 400, corpo: { message: 'Invalid refresh token' } }
          this.#renovacoes.delete(chave)
          this.renovacoes += 1
          return ok(this.#emitir(autorizacao))
        }
        return this.autorizado
          ? ok(this.#emitir({ conta: this.entrando, permissoes: this.#listarPermissoes() }))
          : { status: 400, corpo: { message: 'authorization_pending' } }
      case '/oauth2/validate': {
        const autorizacao = this.#acessos.get(acesso)
        if (!autorizacao) return { status: 401, corpo: { message: 'invalid access token' } }
        const { conta, permissoes } = autorizacao
        return ok({ user_id: conta.id, login: conta.login, scopes: permissoes })
      }
      case '/oauth2/revoke':
        this.revogados.push(campos.get('token') ?? '')
        return ok({})
    }

    const autorizacao = this.#acessos.get(acesso)
    if (!autorizacao) return { status: 401, corpo: { message: 'Invalid OAuth token' } }
    if (caminho === '/helix/users') {
      const login = consulta.get('login')
      const { conta: propria } = autorizacao
      if (!login) return ok({ data: [{ ...propria, display_name: propria.nome }] })
      const conta = this.contas.get(login)
      return ok({ data: conta ? [{ id: conta.id, login, display_name: conta.nome }] : [] })
    }
    if (caminho === '/helix/channels/followers') {
      if (this.recusarFollows) return { status: 401, corpo: { message: 'sem permissão' } }
      const id = consulta.get('user_id') ?? ''
      const desde = consulta.get('broadcaster_id') === CANAL.id && this.seguidores.get(id)
      return ok({ total: 1, data: desde ? [{ user_id: id, followed_at: desde.toISOString() }] : [] })
    }
    if (caminho === '/helix/chat/messages') {
      const { broadcaster_id: canal, sender_id: autor, message: texto } = JSON.parse(bruto)
      const { conta, permissoes } = autorizacao
      if (!permissoes.includes('user:write:chat') || autor !== conta.id) {
        return { status: 401, corpo: { message: 'sem permissão' } }
      }
      if (canal !== CANAL.id) return { status: 400, corpo: { message: 'canal desconhecido' } }
      if (this.motivoParaSegurar) {
        const motivo = { code: 'segurada', message: this.motivoParaSegurar }
        return ok({ data: [{ message_id: '', is_sent: false, drop_reason: motivo }] })
      }
      this.ditas.push({ autor: conta.nome, texto })
      // Como na Twitch, quem lê o chat recebe também o que o programa escreveu.
      this.falar({ id: conta.id, nome: conta.nome, texto })
      return ok({ data: [{ message_id: randomUUID(), is_sent: true }] })
    }
    if (caminho === '/helix/chat/chatters') {
      const inicio = Number(consulta.get('after') ?? 0)
      const fim = inicio + this.pessoasPorPagina
      return ok({
        data: this.noChat.slice(inicio, fim).map(({ id, nome }) => ({
          user_id: id,
          user_login: nome.toLowerCase(),
          user_name: nome
        })),
        pagination: fim < this.noChat.length ? { cursor: String(fim) } : {}
      })
    }
    if (caminho === '/helix/eventsub/subscriptions') {
      if (this.recusarLeitura) return { status: 403, corpo: { message: 'sem permissão' } }
      const soquete = this.#sessoes.get(JSON.parse(bruto).transport.session_id)
      if (!soquete) return { status: 400, corpo: { message: 'sessão desconhecida' } }
      this.inscricoes += 1
      this.#escutando.add(soquete)
      return { status: 202, corpo: { data: [] } }
    }
    return { status: 404, corpo: {} }
  }

  #listarPermissoes(): string[] {
    const pedidas = this.#permissoesPedidas.split(' ')
    return this.semFalar ? pedidas.filter((p) => p !== 'user:write:chat') : pedidas
  }

  #emitir(autorizacao: Autorizacao) {
    const acesso = randomUUID()
    const renovacao = randomUUID()
    this.#acessos.set(acesso, autorizacao)
    this.#renovacoes.set(renovacao, autorizacao)
    return { access_token: acesso, refresh_token: renovacao, expires_in: this.validade }
  }
}

function ok(corpo: unknown) {
  return { status: 200, corpo }
}

function enviar(soquete: WebSocket, tipo: string, payload: unknown, id: string = randomUUID()): void {
  soquete.send(JSON.stringify({ metadata: { message_id: id, message_type: tipo }, payload }))
}

async function lerCorpo(pedido: IncomingMessage): Promise<string> {
  let corpo = ''
  for await (const parte of pedido) corpo += parte
  return corpo
}
