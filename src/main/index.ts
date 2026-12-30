import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, shell } from 'electron'
import {
  CANAL_DE_ACAO,
  CANAL_DO_ESTADO,
  CANAL_LER_ESTADO,
  type Acoes,
  type Resposta
} from '../compartilhado/painel'
import { Banco } from './banco'
import { CofreEmArquivo } from './cofre'
import { Programa } from './programa'
import { TWITCH, type EnderecosDaTwitch } from './twitch/enderecos'

const PASTA_DAS_TELAS = join(__dirname, '../renderer')
const VITE = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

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
  const banco = abrirBanco()
  if (!banco) return app.quit()
  const programa = new Programa({
    banco,
    twitch: escolherTwitch(),
    cofre: new CofreEmArquivo(join(app.getPath('userData'), 'login-do-streamer')),
    pastaDaRoleta: PASTA_DAS_TELAS,
    paginaDeDesenvolvimento: VITE && `${VITE}/roleta.html`,
    aoMudar: (estado) => {
      if (janela && !janela.isDestroyed()) janela.webContents.send(CANAL_DO_ESTADO, estado)
    }
  })
  registrarAcoes(programa)
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => programa.encerrar())

  janela = abrirPainel()
  await programa.iniciar()
}

function abrirBanco(): Banco | null {
  const pasta = app.getPath('userData')
  try {
    mkdirSync(pasta, { recursive: true })
    return new Banco(join(pasta, 'pokeroleta.db'))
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
    height: 720,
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

function registrarAcoes(programa: Programa): void {
  const acoes: { [Nome in keyof Acoes]: (...dados: Parameters<Acoes[Nome]>) => unknown } = {
    conectarConta: () => programa.conta.conectar(),
    cancelarLogin: () => programa.conta.cancelarLogin(),
    desconectarConta: () => programa.desconectarConta(),
    abrirPaginaDeLogin: () => {
      const { conta } = programa.estado
      if (conta.tipo !== 'aguardando') return
      const { protocol, hostname } = new URL(conta.endereco)
      if (protocol !== 'https:' || hostname !== 'www.twitch.tv') {
        throw new Error('A Twitch indicou um endereço de login inesperado.')
      }
      return shell.openExternal(conta.endereco)
    },
    copiar: (texto) => clipboard.writeText(texto),
    abrirSorteio: (configuracao) => programa.abrirSorteio(configuracao),
    testarSorteio: (configuracao, quantos) => programa.testarSorteio(configuracao, quantos),
    girar: () => programa.palco.girar(),
    confirmarResgate: () => programa.palco.confirmarResgate(),
    encerrarSorteio: () => programa.palco.encerrar(),
    removerParticipante: (id) => programa.palco.remover(id),
    bloquearConta: (conta) => programa.bloquear(conta),
    bloquearNick: (nick) => programa.bloquearNick(nick),
    desbloquearConta: (id) => programa.desbloquear(id)
  }

  ipcMain.handle(CANAL_LER_ESTADO, () => programa.estado)
  ipcMain.handle(
    CANAL_DE_ACAO,
    async (_evento, nome: keyof Acoes, dados: unknown[]): Promise<Resposta> => {
      try {
        if (!Object.hasOwn(acoes, nome)) throw new Error('Ação desconhecida.')
        await (acoes[nome] as (...dados: unknown[]) => unknown)(...dados)
        return { ok: true }
      } catch (erro) {
        return { ok: false, erro: explicar(erro) }
      }
    }
  )
}

function explicar(erro: unknown): string {
  // O fetch do Node descreve falhas de rede em inglês e sem explicação útil.
  const semRede = erro instanceof TypeError && erro.message === 'fetch failed'
  if (semRede || (erro instanceof Error && erro.name === 'TimeoutError')) {
    return 'Sem conexão com a Twitch. Confira a internet e tente de novo.'
  }
  return erro instanceof Error ? erro.message : 'Algo deu errado. Tente de novo.'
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
