/** Usa o programa inteiro como o streamer usaria, com uma Twitch de mentira. */
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, chromium, type Page } from 'playwright-core'
import { ENDERECO_DA_ROLETA } from '../src/compartilhado/enderecos.ts'
import { CANAL, TwitchFalsa } from './twitch-falsa.mts'

const CAPTURAS = join(import.meta.dirname, 'capturas')
const SEGUIDORES = [
  'Ana', 'Beto_TV', 'caio_gamer', 'DudaPlays', 'elisa99', 'FehMestre', 'Gabs', 'HugoShiny',
  'isa_bell', 'JoaoDoPokemon', 'KakaTreinador', 'nome_bem_comprido_da_twit'
]
const SUBS = ['Ana', 'DudaPlays', 'Gabs', 'JoaoDoPokemon']

const twitch = new TwitchFalsa()
SEGUIDORES.forEach((nome) => twitch.seguidores.set(nome, new Date('2026-01-10')))
twitch.contas.set('nightbot', { id: 'Nightbot', nome: 'Nightbot' })
twitch.seguidores.set('Nightbot', new Date('2026-01-10'))
await twitch.iniciar()
await mkdir(CAPTURAS, { recursive: true })
const dados = await mkdtemp(join(tmpdir(), 'pokeroleta-app-'))

const abrirPrograma = () =>
  _electron.launch({
    args: [`--user-data-dir=${dados}`, '.'],
    env: { ...(process.env as Record<string, string>), POKEROLETA_TWITCH_FALSA: twitch.base }
  })
const falar = (nome: string, texto: string) =>
  twitch.falar({ id: nome, nome, texto, sub: SUBS.includes(nome) })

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
  const clicar = (nome: string) => painel.getByRole('button', { name: nome, exact: true }).click()
  const nomeEmDestaque = () => painel.locator('.momento strong').textContent()
  vigiar(painel, 'painel')

  // A roleta aberta em um navegador comum, como o OBS faz
  const roleta = await navegador.newPage({ viewport: { width: 1280, height: 720 } })
  vigiar(roleta, 'roleta')
  await roleta.goto(ENDERECO_DA_ROLETA)
  assert.equal(
    await roleta.evaluate('getComputedStyle(document.body).backgroundColor'),
    'rgba(0, 0, 0, 0)',
    'no OBS o fundo é transparente'
  )
  const pintarFundo = () =>
    roleta.addStyleTag({ content: 'body { background: #4d7a52 !important }' })
  await pintarFundo()
  await painel.getByText('Roleta aberta no OBS').waitFor()

  // Sorteio de teste, antes mesmo de conectar a conta
  await clicar('Testar a roleta sem conectar')
  await roleta.getByText('30 participantes').waitFor()
  await fotografar(painel, '01-teste')
  await clicar('Girar roleta')
  await painel.getByText('Capturado!').waitFor({ timeout: 20_000 })
  await painel.getByText('cheguei!').waitFor()
  await clicar('Encerrar sorteio')
  await roleta.locator('.cena').waitFor({ state: 'detached' })

  // Login
  await clicar('Conectar com a Twitch')
  await painel.getByText('ABCDEFGH').waitFor()
  await fotografar(painel, '02-codigo')
  twitch.autorizado = true
  await painel.getByText('Lendo o chat').waitFor()

  // Bloqueados e regras
  await painel.getByLabel('Nick para bloquear').fill('ninguem')
  await clicar('Bloquear')
  await painel.getByText('Não existe uma conta "ninguem" na Twitch.').waitFor()
  await painel.getByLabel('Nick para bloquear').fill('@Nightbot')
  await clicar('Bloquear')
  await painel.getByRole('button', { name: 'Desbloquear Nightbot' }).waitFor()
  assert.equal(await painel.getByRole('alert').count(), 0, 'o erro some quando dá certo')
  await painel.getByLabel('Prazo para resgatar').selectOption('15')
  await painel.getByLabel('Quantia em KK').fill('1,5')
  await fotografar(painel, '03-novo-sorteio')

  // Entradas
  await clicar('Abrir sorteio de 1,5 KK')
  await roleta.getByText('Giro em 1:5').waitFor()
  assert.ok(await painel.getByRole('button', { name: 'Girar roleta' }).isDisabled())
  SEGUIDORES.forEach((nome) => falar(nome, '!Pokebola'))
  falar('Nightbot', '!pokebola')
  falar('Intruso', '!pokebola')
  falar('SoConversa', 'boa noite')
  twitch.falar({ id: CANAL.id, nome: CANAL.nome, texto: '!pokebola', sub: true })
  await roleta.getByText('12 participantes').waitFor()
  await painel.getByText('1 pessoa não entrou').click()
  await painel.getByText('não segue o canal').waitFor()
  await painel.getByText('12,5%').first().waitFor()
  assert.equal(await painel.getByText('12,5%').count(), 4, 'cada sub tem 2 de 16')
  assert.equal(await painel.getByText('6,3%').count(), 8, 'cada um dos outros tem 1 de 16')
  await fotografar(painel, '04-participantes')
  await fotografar(roleta, '05-roleta-aberta')
  await clicar('Remover elisa99')
  await roleta.getByText('11 participantes').waitFor()
  falar('elisa99', '!pokebola')

  // Giro: recarregar a fonte no meio não pode mudar o resultado
  await clicar('Girar roleta')
  await roleta.locator('.trilho').waitFor()
  await roleta.waitForTimeout(1_500)
  await roleta.reload()
  await pintarFundo()
  await roleta.locator('.trilho').waitFor()
  await roleta.waitForTimeout(5_700)
  const noMarcador = await roleta.evaluate(`
    [...document.querySelectorAll('.trilho li')].find((li) => {
      const { left, right } = li.getBoundingClientRect()
      return left <= innerWidth / 2 && right >= innerWidth / 2
    })?.textContent`)
  await fotografar(roleta, '06-roleta-parando')

  // Resgate no chat
  await painel.getByText('Esperando uma mensagem no chat').waitFor()
  const primeiro = (await nomeEmDestaque()) ?? ''
  assert.equal(noMarcador, primeiro, 'a roleta para no nome que o painel mostra')
  assert.notEqual(primeiro, 'elisa99', 'quem foi removido não concorre')
  await fotografar(painel, '07-resgate')
  await fotografar(roleta, '08-roleta-resgate')
  falar('Intruso', 'sou eu!')
  falar(primeiro, 'EUUU')
  await painel.getByText('Capturado!').waitFor()
  await painel.getByText('EUUU').waitFor()
  await roleta.getByText('Capturou 1,5 KK!').waitFor()
  await fotografar(painel, '09-capturado')
  await fotografar(roleta, '10-roleta-capturado')
  await roleta.getByText('10 participantes').waitFor({ timeout: 10_000 })

  // Fuga, com o login vencendo no meio, e o streamer aceitando mesmo assim
  await clicar('Sortear outro vencedor')
  await painel.getByText('Escapou! Não respondeu a tempo').waitFor({ timeout: 30_000 })
  const segundo = (await nomeEmDestaque()) ?? ''
  assert.notEqual(segundo, primeiro)
  await fotografar(painel, '11-escapou')
  await fotografar(roleta, '12-roleta-escapou')
  falar(segundo, '!pokebola')
  await painel.locator('.participantes').getByText(segundo, { exact: true }).waitFor()
  await clicar(`Aceitar ${segundo} mesmo assim`)
  await painel.getByText(`${primeiro}, ${segundo}`).waitFor()
  assert.equal(await painel.locator('.participantes > ul > li').count(), 9)
  await clicar('Encerrar sorteio')
  await roleta.locator('.cena').waitFor({ state: 'detached' })

  // Fechar e abrir de novo mantém login, bloqueados, regras e a fonte do OBS
  await programa.close()
  programa = await abrirPrograma()
  painel = await programa.firstWindow()
  vigiar(painel, 'painel reaberto')
  await painel.getByText('Lendo o chat').waitFor()
  await painel.getByText('Roleta aberta no OBS').waitFor()
  await painel.getByRole('button', { name: 'Desbloquear Nightbot' }).waitFor()
  assert.equal(await painel.getByLabel('Prazo para resgatar').inputValue(), '15')
  await painel.getByRole('button', { name: 'Abrir sorteio de 1,5 KK' }).waitFor()

  // Com o programa fechado, a roleta perde a conexão e o navegador registra isso como erro
  const inesperados = erros.filter((erro) => !/ERR_(CONNECTION|INCOMPLETE_CHUNKED)/.test(erro))
  assert.deepEqual(inesperados, [])
  console.log(`Programa inteiro: ok. Vencedores: ${primeiro} e ${segundo}. Capturas em ${CAPTURAS}`)
} finally {
  await programa.close().catch(() => undefined)
  await navegador.close()
  twitch.parar()
  await rm(dados, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
