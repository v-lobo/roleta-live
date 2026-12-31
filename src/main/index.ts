import { existsSync, mkdirSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, shell } from 'electron'
import {
  CANAL_DE_ACAO,
  CANAL_DE_CONSULTA,
  CANAL_DO_ESTADO,
  type Acoes,
  type Consultas,
  type Resposta
} from '../compartilhado/painel'
import { descreverPagamentos, type ListaDoBloco } from '../compartilhado/vitorias'
import { RegraViolada } from '../nucleo/regra-violada'
import { CofreEmArquivo } from './cofre'
import { abrirBanco } from './dados/banco'
import { DistribuidorDeInstaladores } from './distribuidor'
import { explicar } from './explicar'
import { Programa } from './programa'
import { TWITCH, type EnderecosDaTwitch } from './twitch/enderecos'

const PASTA_DAS_TELAS = join(__dirname, '../renderer')
const VITE = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']
/** Em desenvolvimento as telas não são montadas, e os sprites só existem na pasta de origem. */
const PASTA_DOS_PUBLICOS = VITE
  ? join(app.getAppPath(), 'src/renderer/public')
  : PASTA_DAS_TELAS

// O mesmo appId do electron-builder.yml, para o atalho fixado na barra de tarefas ser o da janela.
if (app.isPackaged) app.setAppUserModelId('com.github.v-lobo.pokeroleta')

let janela: BrowserWindow | null = null

// Duas cópias abertas disputariam a porta da roleta e a chave de renovação do login.
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (janela?.isMinimized()) janela.restore()
    janela?.focus()
  })
  void app.whenReady().then(iniciar)
} else {
  app.quit()
}

async function iniciar(): Promise<void> {
  Menu.setApplicationMenu(null)
  const banco = abrirDados()
  if (!banco) return app.quit()
  const programa = new Programa({
    versao: app.getVersion(),
    distribuidor: temOndeBuscar() ? new DistribuidorDeInstaladores() : null,
    banco,
    twitch: escolherTwitch(),
    cofres: {
      streamer: new CofreEmArquivo(join(app.getPath('userData'), 'login-do-streamer')),
      bot: new CofreEmArquivo(join(app.getPath('userData'), 'login-do-bot'))
    },
    pastaDaRoleta: PASTA_DAS_TELAS,
    pastaDosMonstros: join(app.getPath('userData'), 'monstros'),
    monstrosOriginais: join(PASTA_DOS_PUBLICOS, 'monstros'),
    paginaDeDesenvolvimento: VITE && `${VITE}/roleta.html`,
    aoMudar: (estado) => {
      if (janela && !janela.isDestroyed()) janela.webContents.send(CANAL_DO_ESTADO, estado)
    }
  })
  registrarAcoes(programa)
  registrarConsultas(programa)
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => {
    programa.encerrar()
    banco.close()
  })

  janela = abrirPainel()
  await programa.iniciar()
}

async function procurarPasta(atual: string): Promise<string | null> {
  if (!janela) return null
  const { filePaths } = await dialog.showOpenDialog(janela, {
    title: 'Pasta dos sprites',
    properties: ['openDirectory'],
    ...(atual && { defaultPath: atual })
  })
  return filePaths[0] ?? null
}

async function exportarLista({ bloco, linhas }: ListaDoBloco): Promise<void> {
  if (!janela) return
  const { filePath } = await dialog.showSaveDialog(janela, {
    title: 'Exportar lista',
    defaultPath: `Lista ${bloco.data}.txt`,
    filters: [{ name: 'Texto', extensions: ['txt'] }]
  })
  if (!filePath) return
  try {
    await writeFile(filePath, `${descreverPagamentos(linhas)}\n`.replaceAll('\n', '\r\n'))
  } catch {
    throw new RegraViolada('Não foi possível gravar o arquivo. Tente em outra pasta.')
  }
}

/** O electron-builder só grava este arquivo quando há um endereço de onde baixar versões novas. */
function temOndeBuscar(): boolean {
  return app.isPackaged && existsSync(join(process.resourcesPath, 'app-update.yml'))
}

function abrirDados(): DatabaseSync | null {
  const pasta = app.getPath('userData')
  try {
    mkdirSync(pasta, { recursive: true })
    return abrirBanco(join(pasta, 'pokeroleta.db'))
  } catch (erro) {
    dialog.showErrorBox(
      'O PokeRoleta não conseguiu abrir os seus dados',
      `${erro instanceof Error ? erro.message : erro}\n\nOs dados ficam em ${pasta}. Nada foi apagado.`
    )
    return null
  }
}

function abrirPainel(): BrowserWindow {
  const painel = new BrowserWindow({
    width: 1080,
    height: 800,
    minWidth: 820,
    minHeight: 560,
    title: 'PokeRoleta',
    backgroundColor: '#15181d',
    show: false,
    webPreferences: { preload: join(__dirname, '../preload/index.cjs'), sandbox: true }
  })
  painel.once('ready-to-show', () => painel.show())
  painel.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  painel.webContents.on('will-navigate', (evento) => evento.preventDefault())
  if (VITE) void painel.loadURL(`${VITE}/painel.html`)
  else void painel.loadFile(join(PASTA_DAS_TELAS, 'painel.html'))
  return painel
}

type Atendente<Pedidos> = {
  [Nome in keyof Pedidos]: Pedidos[Nome] extends (...dados: infer Dados) => unknown
    ? (...dados: Dados) => unknown
    : never
}

function registrarAcoes(programa: Programa): void {
  const acoes: Atendente<Acoes> = {
    conectarConta: (qual) => programa.conectarConta(qual),
    cancelarLogin: (qual) => programa.contas[qual].cancelarLogin(),
    desconectarConta: (qual) => programa.desconectarConta(qual),
    abrirPaginaDeLogin: (qual) => {
      const { estado } = programa.contas[qual]
      if (estado.tipo !== 'aguardando') return
      const { protocol, hostname } = new URL(estado.endereco)
      if (protocol !== 'https:' || hostname !== 'www.twitch.tv') {
        throw new Error('A Twitch indicou um endereço de login inesperado.')
      }
      return shell.openExternal(estado.endereco)
    },
    copiar: (texto) => clipboard.writeText(texto),
    iniciarBloco: () => programa.iniciarBloco(),
    encerrarBloco: () => programa.encerrarBloco(),
    abrirSorteio: (configuracao) => programa.abrirSorteio(configuracao),
    testarSorteio: (configuracao, quantos) => programa.testarSorteio(configuracao, quantos),
    mudarRoleta: (roleta) => programa.mudarRoleta(roleta),
    mudarChanceDosSubs: (multiplicador) => programa.mudarChanceDosSubs(multiplicador),
    girar: () => programa.girar(),
    confirmarResgate: () => programa.palco.confirmarResgate(),
    encerrarSorteio: () => programa.palco.encerrar(),
    removerParticipante: (id) => programa.palco.remover(id),
    bloquearConta: (conta) => programa.bloquear(conta),
    bloquearNick: (nick) => programa.bloquearNick(nick),
    desbloquearConta: (id) => programa.desbloquear(id),
    gravarAtalhos: (atalhos) => programa.gravarAtalhos(atalhos),
    mudarQuemFala: (quemFala) => programa.mudarQuemFala(quemFala),
    mudarMensagem: (acontecimento, mudanca) => programa.mudarMensagem(acontecimento, mudanca),
    testarMensagem: () => programa.testarMensagem(),
    gravarVolume: (volume) => programa.gravarVolume(volume),
    mudarTela: (mudanca) => programa.mudarTela(mudanca),
    mostrarTela: (visivel) => programa.mostrarTela(visivel),
    zerarRankings: () => programa.zerarRankings(),
    restaurarRankings: () => programa.restaurarRankings(),
    importarMonstros: (pasta) => programa.importarMonstros(pasta),
    trocarMonstro: (idDoViewer, nome) => programa.trocarMonstro(idDoViewer, nome),
    liberarTrocaPeloChat: (liberada) => programa.liberarTrocaPeloChat(liberada),
    mudarTokens: (idDoViewer, tokens) => programa.mudarTokens(idDoViewer, tokens),
    registrarVitorias: (bloco, origem, vencedores) =>
      programa.registrarVitorias(bloco, origem, vencedores),
    corrigirVitoria: (id, vencedor) => programa.corrigirVitoria(id, vencedor),
    anularVitoria: (id) => programa.anularVitoria(id),
    entregar: (idDoViewer) => programa.entregar(idDoViewer),
    desfazerEntrega: (idDaEntrega) => programa.desfazerEntrega(idDaEntrega),
    exportarLista: (idDoBloco) => exportarLista(programa.vitorias.lerLista(idDoBloco)),
    procurarAtualizacao: () => programa.atualizador.procurar(),
    instalarAtualizacao: () => programa.atualizador.instalarAgora()
  }

  ipcMain.handle(CANAL_DE_ACAO, async (_evento, nome, dados): Promise<Resposta> => {
    try {
      await atender(acoes, nome, dados)
      return { ok: true }
    } catch (erro) {
      return { ok: false, erro: explicar(erro) }
    }
  })
}

function registrarConsultas(programa: Programa): void {
  const consultas: Atendente<Consultas> = {
    lerEstado: () => programa.estado,
    listarBlocos: () => programa.vitorias.listarBlocos(),
    lerLista: (idDoBloco) => programa.vitorias.lerLista(idDoBloco),
    listarDisputas: () => programa.vitorias.listarDisputas(),
    listarVencedores: () => programa.vitorias.listarVencedores(),
    lerVitoriasDoBloco: (idDoBloco) => programa.vitorias.lerVitoriasDoBloco(idDoBloco),
    lerPerfil: (idDoViewer) => programa.vitorias.lerPerfil(idDoViewer),
    lerRanking: (criterio, intervalo) => programa.lerRanking(criterio, intervalo),
    lerMural: () => programa.lerMural(),
    listarViewers: () => programa.viewers.listar(),
    sugerirContas: (texto) => programa.sugestoes.buscar(texto),
    procurarPasta
  }
  ipcMain.handle(CANAL_DE_CONSULTA, (_evento, nome, dados) => atender(consultas, nome, dados))
}

function atender(pedidos: object, nome: string, dados: unknown[]): unknown {
  if (!Object.hasOwn(pedidos, nome)) throw new Error('Pedido desconhecido.')
  return (pedidos as Record<string, (...dados: unknown[]) => unknown>)[nome]?.(...dados)
}

/** Os testes do programa inteiro usam uma Twitch de mentira. O programa instalado, nunca. */
function escolherTwitch(): EnderecosDaTwitch {
  const falsa = process.env['POKEROLETA_TWITCH_FALSA']
  if (app.isPackaged || !falsa) return TWITCH
  return {
    login: `${falsa}/oauth2`,
    api: `${falsa}/helix`,
    eventos: `${falsa.replace(/^http/, 'ws')}/ws`
  }
}
