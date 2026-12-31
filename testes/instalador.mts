/**
 * Instala o programa de verdade neste Windows e o atualiza dos dois jeitos: com um servidor local e
 * abrindo o instalador da versão nova.
 * Usa um nome só seu, "PokeRoleta Teste", para não tocar no programa nem nos dados de quem roda o
 * teste, e desinstala tudo no fim. Leva alguns minutos.
 */
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { promisify } from 'node:util'
import { build } from 'electron-builder'
import { _electron, type ElectronApplication, type Page } from 'playwright-core'

const executar = promisify(execFile)
const RAIZ = join(import.meta.dirname, '..')
const CAPTURAS = join(import.meta.dirname, 'capturas')
const NOME = 'PokeRoleta Teste'
const NOME_DA_PASTA = 'pokeroleta-teste'
const local = process.env['LOCALAPPDATA'] ?? ''
const INSTALADO = join(local, 'Programs', NOME_DA_PASTA)
const PROGRAMA = join(INSTALADO, `${NOME}.exe`)
const DADOS = join(process.env['APPDATA'] ?? '', NOME)
const BAIXADOS = join(local, `${NOME_DA_PASTA}-updater`)
const VERSOES = ['0.0.1', '0.0.2', '0.0.3', '0.0.4'] as const

const montados = await mkdtemp(join(tmpdir(), 'pokeroleta-instalador-'))
await mkdir(CAPTURAS, { recursive: true })

const PEDACO = 1024 * 1024
/** O que o servidor oferece agora. Devagar, um download leva mais de um minuto. */
let oferecida: string = VERSOES[0]
let devagar = false
/** Quanto dos instaladores já saiu daqui. */
let enviados = 0
const servidor = createServer((pedido, resposta) => void atender(pedido.url ?? '/', resposta))
await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto))
const endereco = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`

async function atender(url: string, resposta: ServerResponse): Promise<void> {
  const nome = basename(decodeURIComponent(new URL(url, endereco).pathname))
  const arquivo = join(montados, oferecida, nome)
  if (!existsSync(arquivo)) return void resposta.writeHead(404).end()
  const conteudo = await readFile(arquivo)
  resposta.writeHead(200, { 'content-length': conteudo.length })
  if (!nome.endsWith('.exe')) return void resposta.end(conteudo)
  for (let inicio = 0; inicio < conteudo.length && !resposta.destroyed; inicio += PEDACO) {
    // Só conta o que foi mesmo entregue, e não o que ficou esperando na fila.
    await new Promise((entregue) => {
      resposta.write(conteudo.subarray(inicio, inicio + PEDACO), entregue)
    })
    if (!resposta.destroyed) enviados += PEDACO
    if (devagar) await esperar(200)
  }
  resposta.end()
}

const montar = (versao: string) =>
  build({
    projectDir: RAIZ,
    publish: 'never',
    config: {
      extends: './electron-builder.yml',
      appId: 'com.github.v-lobo.pokeroleta.teste',
      productName: NOME,
      extraMetadata: { name: NOME_DA_PASTA, productName: NOME, version: versao },
      directories: { output: join(montados, versao) },
      compression: 'store',
      publish: [{ provider: 'generic', url: endereco }]
    }
  })

const instalar = (versao: (typeof VERSOES)[number]) =>
  executar(join(montados, versao, `PokeRoleta-Instalador-${versao}.exe`), ['/S'])

/** A versão que está gravada no executável instalado. */
async function lerVersaoInstalada(): Promise<string> {
  const comando = `(Get-Item -LiteralPath '${PROGRAMA}').VersionInfo.ProductVersion`
  const { stdout } = await executar('powershell', ['-NoProfile', '-Command', comando])
  return stdout.trim().split('.').slice(0, 3).join('.')
}

/** Os processos do programa de teste, e de mais nenhum. */
async function listarProcessos(): Promise<number[]> {
  const comando = `Get-CimInstance Win32_Process | Where-Object ExecutablePath -like '${INSTALADO}\\*' | ForEach-Object ProcessId`
  const { stdout } = await executar('powershell', ['-NoProfile', '-Command', comando])
  return stdout.split(/\s+/).filter(Boolean).map(Number)
}

function esperar(tempo: number): Promise<void> {
  return new Promise((passou) => setTimeout(passou, tempo))
}

async function esperarAte(oQue: string, conferir: () => Promise<boolean>): Promise<void> {
  const limite = Date.now() + 90_000
  while (Date.now() < limite) {
    if (await conferir().catch(() => false)) return
    await esperar(500)
  }
  throw new Error(`Passou do tempo: ${oQue}`)
}

async function fecharProcessos(): Promise<void> {
  for (const id of await listarProcessos()) {
    try {
      process.kill(id)
    } catch {
      // Os processos auxiliares fecham junto com o principal.
    }
  }
  await esperarAte('o programa de teste fechar', async () => (await listarProcessos()).length === 0)
}

let programa: ElectronApplication | null = null
let painel!: Page
/** O TypeScript não percebe que `abrir` muda a variável. */
const acharAberto = (): ElectronApplication | null => programa
const abrir = async () => {
  programa = await _electron.launch({ executablePath: PROGRAMA })
  painel = await programa.firstWindow()
  await painel.getByRole('navigation').getByRole('button', { name: 'Configurações' }).click()
}
const fechar = async () => {
  await programa?.close()
  programa = null
  // Uma instalação ao fechar começaria nestes instantes.
  await esperar(5_000)
}
const pedir = (acao: 'iniciarBloco' | 'encerrarBloco') =>
  painel.evaluate(`window.pokeroleta.${acao}()`)
const ler = (texto: string) => painel.getByText(texto).first().waitFor({ timeout: 60_000 })
const aviso = () => painel.getByText(/^Versão .* pronta\.$/)
const fotografar = (nome: string) => painel.screenshot({ path: join(CAPTURAS, `${nome}.png`) })

try {
  assert.ok(!existsSync(INSTALADO), `Já existe algo em ${INSTALADO}`)
  for (const versao of VERSOES) await montar(versao)
  await instalar('0.0.1')
  assert.equal(await lerVersaoInstalada(), '0.0.1')

  // A última versão já está instalada
  await abrir()
  await ler('Esta é a versão mais nova.')
  await painel.evaluate('window.pokeroleta.gravarVolume(35)')
  await fotografar('30-versao-em-dia')

  // Iniciar o bloco no meio do download interrompe tudo até ele terminar
  oferecida = '0.0.2'
  devagar = true
  await painel.getByRole('button', { name: 'Procurar atualização' }).click()
  await ler('Baixando a versão 0.0.2')
  await esperarAte('o instalador começar a ser baixado', async () => enviados > 5 * PEDACO)
  await pedir('iniciarBloco')
  await ler('A versão 0.0.2 será baixada depois que o bloco for encerrado.')
  await esperar(1_000)
  const naInterrupcao = enviados
  await esperar(5_000)
  assert.equal(enviados, naInterrupcao, 'nada mais é baixado durante o bloco')
  await fotografar('31-versao-espera-o-bloco')
  await fechar()
  assert.equal(await lerVersaoInstalada(), '0.0.1')

  // O bloco continua aberto na volta, e a versão nova continua esperando
  devagar = false
  await abrir()
  await ler('A versão 0.0.2 será baixada depois que o bloco for encerrado.')
  await pedir('encerrarBloco')
  await aviso().waitFor({ timeout: 60_000 })
  await fotografar('32-versao-pronta')

  // Já baixada, ela não entra se o programa for fechado durante um bloco
  await pedir('iniciarBloco')
  await aviso().waitFor({ state: 'detached' })
  await ler('A versão 0.0.2 está pronta e espera o bloco ser encerrado.')
  const recusa = await painel.evaluate<{ ok: boolean }>('window.pokeroleta.instalarAtualizacao()')
  assert.equal(recusa.ok, false)
  await fechar()
  assert.equal(await lerVersaoInstalada(), '0.0.1')

  // Sem bloco, ela é instalada ao fechar o programa, que continua fechado
  await abrir()
  await pedir('encerrarBloco')
  await aviso().waitFor({ timeout: 60_000 })
  await fechar()
  await esperarAte('a instalação ao fechar', async () => (await lerVersaoInstalada()) === '0.0.2')
  await esperarAte('o instalador terminar', async () => (await listarProcessos()).length === 0)

  // "Atualizar agora" fecha, instala e abre de novo
  oferecida = '0.0.3'
  await abrir()
  await ler('PokeRoleta 0.0.2')
  await aviso().waitFor({ timeout: 60_000 })
  await painel.getByRole('button', { name: 'Atualizar agora' }).first().click()
  await esperarAte('a instalação pelo botão', async () => (await lerVersaoInstalada()) === '0.0.3')
  await esperarAte('o programa abrir de novo', async () => (await listarProcessos()).length > 0)
  programa = null
  await fecharProcessos()

  // Os dados atravessaram as duas atualizações
  await abrir()
  await ler('PokeRoleta 0.0.3')
  await ler('Esta é a versão mais nova.')
  const lerVolume = () =>
    painel.evaluate<number>('window.pokeroleta.lerEstado().then(({ volume }) => volume)')
  assert.equal(await lerVolume(), 35)

  // À mão: o instalador fecha o programa, mesmo com um bloco aberto, e o bloco continua na volta
  await pedir('iniciarBloco')
  await instalar('0.0.4')
  programa = null
  assert.equal(await lerVersaoInstalada(), '0.0.4')
  await fecharProcessos()
  await abrir()
  await ler('PokeRoleta 0.0.4')
  assert.equal(await lerVolume(), 35)
  await painel.getByRole('navigation').getByRole('button', { name: 'Bloco' }).click()
  await painel.getByRole('button', { name: 'Encerrar bloco' }).waitFor()
  await fechar()
  console.log('Instalador: ok. Instalou, esperou o bloco e atualizou ao fechar, pelo botão e à mão.')
} catch (erro) {
  const janela = acharAberto()?.windows()[0]
  await janela?.screenshot({ path: join(CAPTURAS, 'falha.png') }).catch(() => undefined)
  throw erro
} finally {
  await acharAberto()?.close().catch(() => undefined)
  servidor.closeAllConnections()
  servidor.close()
  await fecharProcessos().catch(() => undefined)
  const desinstalador = join(INSTALADO, `Uninstall ${NOME}.exe`)
  if (existsSync(desinstalador)) {
    await executar(desinstalador, ['/S'])
    // O desinstalador continua o trabalho em uma cópia dele mesmo.
    await esperarAte('a desinstalação', async () => !existsSync(PROGRAMA))
  }
  for (const pasta of [DADOS, BAIXADOS, montados, INSTALADO]) {
    await rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
  }
}
