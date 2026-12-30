/** Usa o programa inteiro como o streamer usaria, com uma Twitch de mentira. */
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, chromium, type Page } from 'playwright-core'
import { ENDERECO_DA_ROLETA } from '../src/compartilhado/enderecos.ts'
import { TwitchFalsa } from './twitch-falsa.mts'

const CAPTURAS = join(import.meta.dirname, 'capturas')
const VIEWERS = [
  'Ana', 'Beto_TV', 'caio_gamer', 'DudaPlays', 'elisa99', 'FehMestre', 'Gabs', 'HugoShiny',
  'isa_bell', 'JoaoDoPokemon', 'KakaTreinador', 'nome_bem_comprido_da_twit'
]

const twitch = new TwitchFalsa()
await twitch.iniciar()
await mkdir(CAPTURAS, { recursive: true })
const dados = await mkdtemp(join(tmpdir(), 'pokeroleta-app-'))

const abrirPrograma = () =>
  _electron.launch({
    args: [`--user-data-dir=${dados}`, '.'],
    env: { ...(process.env as Record<string, string>), POKEROLETA_TWITCH_FALSA: twitch.base }
  })

let programa = await abrirPrograma()
const navegador = await chromium.launch({ channel: 'msedge' })

try {
  let painel = await programa.firstWindow()
  const erros: string[] = []
  const vigiar = (pagina: Page, nome: string) => {
    pagina.on('pageerror', (erro) => erros.push(`${nome}: ${erro.message}`))
    pagina.on('console', (m) => m.type() === 'error' && erros.push(`${nome}: ${m.text()}`))
  }
  const fotografar = (pagina: Page, nome: string) =>
    pagina.screenshot({ path: join(CAPTURAS, `${nome}.png`) })
  vigiar(painel, 'painel')

  // Login
  await painel.getByRole('button', { name: 'Conectar com a Twitch' }).click()
  await painel.getByText('ABCDEFGH').waitFor()
  await fotografar(painel, '1-codigo')
  twitch.autorizado = true
  await painel.getByText('Lendo o chat').waitFor()

  // A roleta aberta em um navegador comum, como o OBS faz
  const roleta = await navegador.newPage({ viewport: { width: 1280, height: 720 } })
  vigiar(roleta, 'roleta')
  await roleta.goto(ENDERECO_DA_ROLETA)
  // Só para as capturas: no OBS o fundo é transparente.
  assert.equal(await roleta.evaluate('getComputedStyle(document.body).backgroundColor'), 'rgba(0, 0, 0, 0)')
  await roleta.addStyleTag({ content: 'body { background: #4d7a52 !important }' })
  await painel.getByText('Roleta aberta no OBS').waitFor()
  assert.equal(await roleta.locator('.cena').count(), 0, 'sem sorteio a roleta fica vazia')

  // Sorteio
  await painel.getByLabel('Quantia em KK').fill('1,5')
  await fotografar(painel, '2-novo-sorteio')
  await painel.getByRole('button', { name: 'Abrir sorteio de 1,5 KK' }).click()
  await roleta.getByText('!pokebola').waitFor()
  assert.ok(await painel.getByRole('button', { name: 'Girar roleta' }).isDisabled())
  VIEWERS.forEach((nome, i) => twitch.falar({ id: `v${i}`, nome, texto: '!Pokebola', sub: i % 3 === 0 }))
  twitch.falar({ id: 'x', nome: 'SoConversa', texto: 'boa noite' })
  await roleta.getByText('12 participantes').waitFor()
  assert.equal(await painel.locator('.participantes li').count(), 12)
  await fotografar(painel, '3-participantes')
  await fotografar(roleta, '4-roleta-aberta')

  // Giro: recarregar a fonte no meio não pode mudar o resultado
  await painel.getByRole('button', { name: 'Girar roleta' }).click()
  await roleta.locator('.trilho').waitFor()
  await roleta.waitForTimeout(1_500)
  await fotografar(roleta, '5-roleta-girando')
  await roleta.reload()
  await roleta.addStyleTag({ content: 'body { background: #4d7a52 !important }' })
  await roleta.locator('.trilho').waitFor()
  await roleta.waitForTimeout(5_700)
  const noMarcador = await roleta.evaluate(`
    [...document.querySelectorAll('.trilho li')].find((li) => {
      const { left, right } = li.getBoundingClientRect()
      return left <= innerWidth / 2 && right >= innerWidth / 2
    })?.textContent`)
  await fotografar(roleta, '6-roleta-parando')
  await painel.locator('.resultado strong').waitFor()
  const sorteado = await painel.locator('.resultado strong').textContent()
  assert.equal(noMarcador, sorteado, 'a roleta para no nome que o painel mostra')
  await roleta.getByText('com 8,3% de chance!').waitFor()
  assert.equal(await roleta.locator('.caixa strong').textContent(), sorteado)
  await fotografar(painel, '7-sorteado')
  await fotografar(roleta, '8-roleta-sorteado')

  // Encerrar limpa a live
  await painel.getByRole('button', { name: 'Encerrar sorteio' }).click()
  await roleta.locator('.cena').waitFor({ state: 'detached' })

  // Fechar e abrir de novo mantém o login e a fonte do OBS volta sozinha
  await programa.close()
  programa = await abrirPrograma()
  painel = await programa.firstWindow()
  vigiar(painel, 'painel reaberto')
  await painel.getByText('Lendo o chat').waitFor()
  await painel.getByText('Roleta aberta no OBS').waitFor()

  const inesperados = erros.filter((erro) => !erro.includes('ERR_CONNECTION_REFUSED') && !erro.includes('ERR_INCOMPLETE_CHUNKED'))
  assert.deepEqual(inesperados, [])
  console.log(`Programa inteiro: ok. Sorteado: ${sorteado}. Capturas em ${CAPTURAS}`)
} finally {
  await programa.close().catch(() => undefined)
  await navegador.close()
  twitch.parar()
  await rm(dados, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
