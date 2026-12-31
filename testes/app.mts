/** Usa o programa inteiro como o streamer usaria, com uma Twitch de mentira. */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { _electron, chromium, type Page } from 'playwright-core'
import sharp from 'sharp'
import { ENDERECO_DA_ROLETA } from '../src/compartilhado/enderecos.ts'
import { CANAL, TwitchFalsa } from './twitch-falsa.mts'

const CAPTURAS = join(import.meta.dirname, 'capturas')
const SEGUIDORES = [
  'Ana', 'Beto_TV', 'caio_gamer', 'DudaPlays', 'elisa99', 'FehMestre', 'Gabs', 'HugoShiny',
  'isa_bell', 'JoaoDoPokemon', 'KakaTreinador', 'nome_bem_comprido_da_twit'
]
const BOT = { id: 'PokeBot', login: 'pokebot', nome: 'PokeBot' }
const SUBS = ['Ana', 'DudaPlays', 'Gabs', 'JoaoDoPokemon']

const twitch = new TwitchFalsa()
for (const nome of SEGUIDORES) {
  twitch.seguidores.set(nome, new Date('2026-01-10'))
  twitch.contas.set(nome.toLowerCase(), { id: nome, nome })
}
twitch.contas.set('nightbot', { id: 'Nightbot', nome: 'Nightbot' })
twitch.seguidores.set('Nightbot', new Date('2026-01-10'))
twitch.contas.set('novato', { id: 'Novato', nome: 'Novato' })
// Está no chat sem seguir o canal: só pode vencer em uma disputa externa.
twitch.contas.set('zeca', { id: 'Zeca', nome: 'Zeca' })
twitch.noChat = [CANAL, ...['Nightbot', 'Zeca', ...SEGUIDORES].map((nome) => ({ id: nome, nome }))]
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

/** Oito sprites que mudam de tamanho. O 2 não existe, para o nome e a posição não coincidirem. */
const criarSprites = async (): Promise<string> => {
  const pasta = join(dados, 'meus sprites')
  await mkdir(pasta)
  const desenhar = (cor: string, raio: number) =>
    Buffer.from(`<svg width="128" height="128"><circle cx="64" cy="64" r="${raio}" fill="${cor}"/></svg>`)
  for (const numero of [1, 3, 4, 5, 6, 7, 8, 9]) {
    const cor = { 1: '#2a2', 4: '#e62', 7: '#28e' }[numero] ?? '#888'
    const quadros = [40, 50, 60].map((raio) => desenhar(cor, raio))
    await sharp(quadros, { join: { animated: true } })
      .webp({ delay: 200 })
      .toFile(join(pasta, `${numero}.webp`))
  }
  await writeFile(join(pasta, 'anotações.txt'), '')
  return pasta
}

let programa = await abrirPrograma()
const navegador = await chromium.launch({
  channel: 'msedge',
  // Como o navegador do OBS, que toca som sem esperar um clique.
  args: ['--autoplay-policy=no-user-gesture-required']
})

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
  const preencher = (nome: string, valor: string) =>
    painel.getByRole('textbox', { name: nome, exact: true }).fill(valor)
  const abrirAba = (nome: string) =>
    painel.getByRole('navigation').getByRole('button', { name: nome }).click()
  /** Para opções que só mudam depois que o programa guarda a escolha. */
  const escolher = async (nome: string) => {
    await painel.getByRole('radio', { name: nome }).click()
    await painel.getByRole('radio', { name: nome, checked: true }).waitFor()
  }
  /**
   * O que falta enviar e, ao abrir a linha, o resumo do que a pessoa ganhou no bloco e se há
   * vitórias de outros. A tela muda logo depois do clique.
   */
  const conferirLinha = async (nome: string, ...esperado: string[]) => {
    const linha = painel
      .locator('tbody tr')
      .filter({ has: painel.getByRole('rowheader', { name: nome, exact: true }) })
    const abrir = linha.getByRole('button', { name: nome, exact: true })
    await abrir.click()
    const ler = async () =>
      [
        await linha.locator('td').first().innerText(),
        ...(await painel.locator('.detalhes h3').allInnerTexts())
      ].map((texto) => texto.replace(/\s+/g, ' '))
    for (let vez = 0; vez < 20 && (await ler()).join() !== esperado.join(); vez++) {
      await painel.waitForTimeout(50)
    }
    assert.deepEqual(await ler(), esperado)
    await abrir.click()
  }
  const CONTAR_NOTAS = `
    window.notas = 0
    const criar = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      window.notas += 1
      return criar.call(this)
    }`
  const lerNotas = (pagina: Page) => pagina.evaluate<number>('window.notas')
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
  // A roleta se recarrega a cada sorteio, e isto precisa valer também para as páginas seguintes.
  await roleta.addInitScript(CONTAR_NOTAS)
  await roleta.addInitScript(`document.addEventListener('DOMContentLoaded', () => {
    document.body.style.background = '#4d7a52'
  })`)
  await roleta.reload()
  await painel.getByText('Roleta aberta no OBS').waitFor()

  /** O nome na placa da roleta e, na faixa, também o do cartão que está no marcador. */
  const lerRoletaParada = async () => {
    await roleta.locator('.parou').waitFor({ timeout: 20_000 })
    return {
      placa: await roleta.locator('.placa').textContent(),
      cartao: await roleta.evaluate(`
        [...document.querySelectorAll('.trilho li')].find((li) => {
          const { left, right } = li.getBoundingClientRect()
          return left <= innerWidth / 2 && right >= innerWidth / 2
        })?.textContent`)
    }
  }
  const lerFalas = () => twitch.ditas.map(({ autor, texto }) => `${autor}: ${texto}`)

  // Sorteio de teste, antes mesmo de conectar a conta
  await roleta.evaluate('window.antiga = true')
  await clicar('Testar a roleta sem conectar')
  await roleta.getByText('30 participantes').waitFor()
  assert.equal(await roleta.evaluate('window.antiga'), undefined, 'um sorteio novo recarrega a roleta')
  await fotografar(painel, '01-teste')
  await clicar('Girar roleta')
  await roleta.locator('.disco').waitFor()
  await painel.getByText('Capturado!').waitFor({ timeout: 20_000 })
  await painel.getByText('cheguei!').waitFor()
  await clicar('Encerrar sorteio')
  await roleta.locator('.cena').waitFor({ state: 'detached' })
  assert.ok((await lerNotas(roleta)) > 30, 'o giro e a captura têm som')

  // Login
  await clicar('Conectar com a Twitch')
  await painel.getByText('ABCDEFGH').waitFor()
  await fotografar(painel, '02-codigo')
  twitch.semFalar = true
  twitch.autorizado = true
  await painel.getByText('Lendo o chat').waitFor()

  // Sem um bloco não há sorteio de verdade
  await fotografar(painel, '03-iniciar-bloco')
  await clicar('Iniciar bloco')
  await painel.getByText('0 vitórias').waitFor()

  // Quem fala no chat: a conta do canal, que precisa autorizar de novo, ou um bot
  await painel.getByText('As mensagens não estão saindo no chat.').waitFor()
  await fotografar(painel, '03-sem-mensagens')
  await clicar('Resolver')
  await painel.getByText('Falta autorizar Streamer a escrever no chat.').last().waitFor()
  twitch.semFalar = false
  twitch.autorizado = false
  await clicar('Autorizar na Twitch')
  await painel.getByText('ABCDEFGH').last().waitFor()
  await clicar('Cancelar')
  await clicar('Autorizar na Twitch')
  await painel.getByText('ABCDEFGH').last().waitFor()
  twitch.autorizado = true
  await clicar('Enviar mensagem de teste')
  await painel.getByText('Enviada', { exact: true }).waitFor()
  await escolher('Conta do bot')
  await painel.getByText('as mensagens saem pela sua conta').waitFor()
  await fotografar(painel, '03-conectar-bot')
  twitch.entrando = BOT
  await clicar('Conectar o bot')
  await painel.getByText('As mensagens saem como PokeBot.').waitFor()
  await clicar('Enviar mensagem de teste')
  for (let vez = 0; vez < 40 && twitch.ditas.length < 2; vez++) await painel.waitForTimeout(50)
  const doTeste = 'Teste do PokeRoleta: as mensagens vão aparecer aqui.'
  assert.deepEqual(lerFalas(), [`Streamer: ${doTeste}`, `PokeBot: ${doTeste}`])
  twitch.ditas = []

  // Textos: um campo que não existe é recusado, e a correção é guardada ao sair do campo
  await preencher('Mensagem: Prêmio resgatado', 'Boa, {nik}!')
  await preencher('Mensagem: Sorteio aberto', '{palavra} vale {premio}!')
  await painel.getByText('A mensagem "Prêmio resgatado" não aceita {nik}.').waitFor()
  await preencher('Mensagem: Prêmio resgatado', 'Boa, {nick}! {premio} na conta.')
  await painel.getByRole('checkbox', { name: 'Prazo esgotado' }).click()
  await painel.locator('textarea:disabled').waitFor()

  // Bloqueados
  await painel.getByLabel('Nick para bloquear').fill('ninguem')
  await clicar('Bloquear')
  await painel.getByText('Não existe uma conta "ninguem" na Twitch.').waitFor()
  await painel.getByLabel('Nick para bloquear').fill('@Nightbot')
  await clicar('Bloquear')
  await painel.getByRole('button', { name: 'Desbloquear Nightbot' }).waitFor()
  assert.equal(await painel.getByRole('alert').count(), 0, 'o erro some quando dá certo')
  await painel.getByText('Para atualizar, abra o instalador da versão nova.').waitFor()
  await fotografar(painel, '03-configuracoes')

  // Regras, ajustes da roleta e atalhos
  await abrirAba('Bloco')
  await painel.getByRole('slider', { name: 'Volume da roleta' }).fill('30')
  await painel.getByRole('slider', { name: 'Volume da roleta' }).blur()
  await painel.evaluate(CONTAR_NOTAS)
  await clicar('Ouvir')
  assert.ok((await lerNotas(painel)) > 0, 'dá para ouvir o volume escolhido')
  await painel.getByLabel('Prazo para resgatar').selectOption('15')
  await clicar('10 DD')
  await painel.getByRole('button', { name: 'Abrir sorteio de 10 DD' }).waitFor()
  await painel.getByRole('radio', { name: 'KK' }).check()
  await preencher('Quantia em KK', '1,5')
  await clicar('Editar atalhos')
  await clicar('Adicionar 1,5 KK')
  await painel.getByRole('button', { name: 'Remover atalho 1,5 KK' }).waitFor()
  await clicar('Remover atalho 1 KK')
  await painel.getByRole('button', { name: 'Remover atalho 1 KK' }).waitFor({ state: 'detached' })
  await clicar('Pronto')
  await painel.getByRole('button', { name: '1,5 KK', exact: true }).waitFor()
  await fotografar(painel, '04-novo-sorteio')

  // Quem vence sai da lista ou continua, conforme a regra
  const testarUmVencedor = async () => {
    await painel.getByLabel('Quantidade de participantes falsos').fill('1')
    await clicar('Testar')
    await painel.locator('.participantes > ul > li').waitFor()
    await clicar('Girar roleta')
    await painel.getByText('Capturado!').waitFor({ timeout: 20_000 })
  }
  await testarUmVencedor()
  await painel.getByText('quem já venceu não volta').waitFor()
  await fotografar(painel, '04-lista-vazia')
  await clicar('Encerrar sorteio')
  await painel.getByLabel('Quem vence continua no sorteio').check()
  await testarUmVencedor()
  assert.equal(await painel.locator('.participantes > ul > li').count(), 1)
  assert.ok(await painel.getByRole('button', { name: 'Sortear outro vencedor' }).isEnabled())
  await clicar('Encerrar sorteio')
  await painel.getByLabel('Quem vence continua no sorteio').uncheck()

  // Entradas
  assert.deepEqual(twitch.ditas, [], 'sorteio de teste não fala no chat')
  await clicar('Abrir sorteio de 1,5 KK')
  await roleta.getByText('Giro em 1:5').waitFor()
  assert.ok(await painel.getByRole('button', { name: 'Girar roleta' }).isDisabled())
  SEGUIDORES.forEach((nome) => falar(nome, '!Pokebola'))
  falar('Nightbot', '!pokebola')
  falar('Intruso', '!pokebola')
  falar('SoConversa', 'boa noite')
  twitch.falar({ id: CANAL.id, nome: CANAL.nome, texto: '!pokebola', sub: true })
  await roleta.getByText('12 participantes').waitFor()
  await painel.getByText('3 pessoas não entraram').click()
  await painel.getByText('não segue o canal').waitFor()
  await painel.getByText('é a conta do canal').waitFor()
  await painel.getByText('está na lista de bloqueados').waitFor()
  await painel.getByText('12,5%').first().waitFor()
  assert.equal(await painel.getByText('12,5%').count(), 4, 'cada sub tem 2 de 16')
  assert.equal(await painel.getByText('6,3%').count(), 8, 'cada um dos outros tem 1 de 16')
  await fotografar(painel, '05-participantes')
  await fotografar(roleta, '06-roleta-aberta')
  // A busca acha quem entrou e também por que alguém ficou de fora
  const buscar = painel.getByRole('searchbox', { name: 'Buscar participante' })
  await painel.getByText('3 pessoas não entraram').click()
  await buscar.fill('@du')
  await painel.getByText('1 de 12').waitFor()
  assert.deepEqual(await painel.locator('.participantes > ul .nome').allInnerTexts(), ['DudaPlays'])
  await fotografar(painel, '05-busca')
  await buscar.fill('intruso')
  await painel.getByText('Nenhum participante com "intruso" no nick.').waitFor()
  assert.ok(await painel.getByText('não segue o canal').isVisible())
  await buscar.fill('')
  assert.equal(await painel.locator('.participantes > ul > li').count(), 12)
  await clicar('Remover elisa99')
  await roleta.getByText('11 participantes').waitFor()
  falar('elisa99', '!pokebola')

  // Giro na faixa: recarregar a fonte no meio não pode mudar o resultado
  await escolher('Faixa')
  await clicar('Girar roleta')
  await roleta.locator('.trilho').waitFor()
  await roleta.waitForTimeout(1_500)
  await roleta.reload()
  await roleta.locator('.trilho').waitFor()
  const naFaixa = await lerRoletaParada()
  await fotografar(roleta, '07-roleta-faixa')

  // Resgate no chat
  await painel.getByText('Esperando uma mensagem no chat').waitFor()
  const primeiro = (await nomeEmDestaque()) ?? ''
  assert.equal(naFaixa.placa, primeiro, 'a placa mostra o nome que o painel mostra')
  assert.equal(naFaixa.cartao, primeiro, 'a faixa para no cartão dessa pessoa')
  assert.notEqual(primeiro, 'elisa99', 'quem foi removido não concorre')
  await fotografar(painel, '08-resgate')
  await fotografar(roleta, '09-roleta-resgate')
  falar('Intruso', 'sou eu!')
  falar(primeiro, 'EUUU')
  await painel.getByText('Capturado!').waitFor()
  await painel.getByText('EUUU').waitFor()
  const resultado = roleta.locator('.capturado .painel')
  for (const texto of ['Capturado!', primeiro, 'Ganhou', '1,5 KK']) {
    await resultado.getByText(texto, { exact: true }).waitFor()
  }
  await fotografar(painel, '10-capturado')
  await fotografar(roleta, '11-roleta-capturado')

  // Uma fonte reaberta sem aceleração ainda precisa mostrar o resultado inteiro.
  const simples = await navegador.newPage({ viewport: { width: 800, height: 450 } })
  vigiar(simples, 'roleta sem WebGL')
  await simples.addInitScript(`
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (tipo, ...args) {
      return tipo === 'webgl2' ? null : original.call(this, tipo, ...args)
    }
  `)
  await simples.goto(ENDERECO_DA_ROLETA)
  const resumo = simples.locator('.sem-webgl .painel')
  for (const texto of ['Capturado!', primeiro, 'Ganhou', '1,5 KK']) {
    await resumo.getByText(texto, { exact: true }).waitFor()
  }
  await simples.close()
  await roleta.getByText('10 participantes').waitFor({ timeout: 15_000 })
  assert.deepEqual(lerFalas(), [
    'PokeBot: !pokebola vale 1,5 KK!',
    `PokeBot: @${primeiro}, a roleta parou em você! Mande qualquer mensagem em até 15 segundos para ganhar 1,5 KK. Sua chance era de ${SUBS.includes(primeiro) ? '13,3%' : '6,7%'}.`,
    `PokeBot: Boa, ${primeiro}! 1,5 KK na conta.`
  ])

  // Fuga, com o login vencendo no meio, e o streamer aceitando mesmo assim
  await escolher('Roda')
  await clicar('Sortear outro vencedor')
  const naRoda = await lerRoletaParada()
  await fotografar(roleta, '11-roleta-roda')
  await painel.getByText('Escapou! Não respondeu a tempo').waitFor({ timeout: 30_000 })
  const segundo = (await nomeEmDestaque()) ?? ''
  assert.notEqual(segundo, primeiro)
  assert.equal(naRoda.placa, segundo, 'a roda para no nome que o painel mostra')
  await fotografar(painel, '12-escapou')
  await fotografar(roleta, '13-roleta-escapou')
  falar(segundo, '!pokebola')
  await painel.locator('.participantes').getByText(segundo, { exact: true }).waitFor()
  await clicar(`Aceitar ${segundo} mesmo assim`)
  await painel.getByText(`${primeiro}, ${segundo}`).waitFor()
  assert.equal(await painel.locator('.participantes > ul > li').count(), 9)
  await clicar('Encerrar sorteio')
  await roleta.locator('.cena').waitFor({ state: 'detached' })

  await painel.getByText('2 vitórias').waitFor()
  assert.equal(lerFalas().length, 6, 'aberto, dois sorteados, dois capturados e encerrado')
  assert.equal(
    lerFalas().at(-1),
    `PokeBot: Sorteio de 1,5 KK encerrado. Quem venceu: ${primeiro}, ${segundo}.`
  )
  assert.equal(await painel.getByText('As mensagens não estão saindo').count(), 0)

  // Disputa externa: sugestões do chat, nick que não existe e nada registrado pela metade
  await painel.getByRole('radio', { name: 'Disputa externa' }).check()
  await painel.getByRole('combobox', { name: 'Disputa' }).fill('mar')
  await painel.getByRole('option', { name: 'Marbles' }).click()
  const nick = () => painel.getByRole('combobox', { name: 'Nick do vencedor' })
  await nick().click()
  await painel.getByRole('option', { name: 'FehMestre' }).waitFor()
  assert.equal(
    await painel.getByRole('listbox').getByRole('option').count(),
    14,
    'todo mundo que está no chat, menos o bloqueado'
  )
  await nick().fill('ec')
  await painel.getByRole('option', { name: 'Zeca' }).waitFor()
  await fotografar(painel, '14-disputa-sugestoes')
  await nick().press('ArrowDown')
  await nick().press('Enter')
  assert.equal(await nick().inputValue(), 'Zeca')
  await clicar('5 KK')
  await clicar('Mais um vencedor')
  await nick().nth(1).fill('ninguem')
  await nick().nth(1).press('Escape')
  const segundoVencedor = painel.getByRole('region', { name: 'Vencedor 2' })
  await segundoVencedor.getByRole('radio', { name: 'Especial' }).check()
  await segundoVencedor.getByRole('textbox', { name: 'Item ou Pokémon' }).fill('Eevee shiny')
  await fotografar(painel, '15-disputa')
  await clicar('Registrar 2 vitórias')
  await painel.getByText('Não existe uma conta "ninguem" na Twitch.').waitFor()
  await painel.getByText('2 vitórias', { exact: true }).waitFor()
  await nick().nth(1).fill('novato')
  await clicar('Registrar 2 vitórias')
  await painel.getByText('Registrado: Zeca (5 KK), novato (Eevee shiny).').waitFor()
  await painel.getByText('4 vitórias').waitFor()

  // Lista: envio, desfazer, correção e anulação
  await abrirAba('Lista')
  await painel.getByText('Falta enviar para 4 pessoas').waitFor()
  await conferirLinha(primeiro, '1,5 KK', 'Hoje 1 vitória, com 1,5 KK')
  await conferirLinha('Zeca', '5 KK', 'Hoje 1 vitória, com 5 KK')
  await conferirLinha('Novato', 'Eevee shiny', 'Hoje 1 vitória, com Eevee shiny')
  await clicar(`Marcar ${primeiro} como enviado`)
  await painel.getByText('Falta enviar para 3 pessoas').waitFor()
  await conferirLinha(primeiro, '–', 'Hoje 1 vitória, com 1,5 KK')
  await clicar(`Desfazer envio de ${primeiro}`)
  await painel.getByText('Falta enviar para 4 pessoas').waitFor()
  await clicar(`Marcar ${primeiro} como enviado`)
  await clicar('Zeca')
  await clicar('Corrigir')
  await preencher('Quantia em KK', '7,25')
  await fotografar(painel, '16-lista-correcao')
  await clicar('Salvar correção')
  await painel.getByRole('cell', { name: '7,25 KK', exact: true }).waitFor()
  await clicar('Zeca')
  await clicar('Novato')
  await clicar('Anular')
  await clicar('Anular vitória')
  await painel.getByRole('rowheader', { name: 'Novato' }).waitFor({ state: 'detached' })
  await clicar('Zeca')
  await painel.getByText('Falta enviar para 2 pessoas').waitFor()
  await fotografar(painel, '17-lista')
  await abrirAba('Bloco')
  assert.equal(
    await painel.getByRole('combobox', { name: 'Disputa' }).inputValue(),
    'Marbles',
    'trocar de aba não apaga o que foi digitado'
  )

  // Quem já venceu no bloco fica de fora quando a regra está ligada
  await painel.getByRole('radio', { name: 'Sorteio' }).check()
  await painel.getByLabel('Impedir quem já venceu no bloco').check()
  await painel.getByLabel('Dono do canal pode participar').check()
  await painel.getByLabel('Moderadores podem participar').uncheck()
  assert.ok(await painel.getByLabel('Quem vence continua no sorteio').isDisabled())
  await fotografar(painel, '17-regras')
  await clicar('Abrir sorteio de 1,5 KK')
  const novos = SEGUIDORES.filter((nome) => ![primeiro, segundo].includes(nome)).slice(0, 2)
  ;[primeiro, 'Zeca', ...novos].forEach((nome) => falar(nome, '!pokebola'))
  twitch.falar({ id: CANAL.id, nome: CANAL.nome, texto: '!pokebola' })
  twitch.falar({ id: 'Mod', nome: 'Mod', texto: '!pokebola', moderacao: 'moderator' })
  await roleta.getByText('3 participantes').waitFor()
  await painel.locator('.participantes > ul').getByText(CANAL.nome).waitFor()
  assert.ok(await painel.getByRole('button', { name: 'Encerrar bloco' }).isDisabled())
  await painel.getByText('3 pessoas não entraram').click()
  await painel.getByText('é da moderação').waitFor()
  assert.equal(await painel.getByText('já venceu neste bloco').count(), 2)

  // Fechar o programa no meio do resgate não perde o sorteio, e a pessoa é chamada de novo
  twitch.ditas = []
  await clicar('Girar roleta')
  await painel.getByText('Esperando uma mensagem no chat').waitFor({ timeout: 20_000 })
  const terceiro = (await nomeEmDestaque()) ?? ''
  await roleta.evaluate('window.antiga = true')
  await programa.close()
  programa = await abrirPrograma()
  painel = await programa.firstWindow()
  vigiar(painel, 'painel retomado')
  await painel.getByText('Lendo o chat').waitFor()
  await painel.getByText('Esperando uma mensagem no chat').waitFor()
  assert.equal(await nomeEmDestaque(), terceiro)
  // Depois de uma atualização, a página que ficou aberta no OBS seria a da versão antiga.
  await roleta.waitForFunction('!window.antiga && document.querySelector(".resgate")')
  for (let vez = 0; vez < 40 && twitch.ditas.length < 2; vez++) await painel.waitForTimeout(50)
  assert.equal(lerFalas().filter((fala) => fala.startsWith(`PokeBot: @${terceiro},`)).length, 2)
  assert.equal(await painel.locator('.participantes > ul > li').count(), 2)
  twitch.falar({ id: terceiro === CANAL.nome ? CANAL.id : terceiro, nome: terceiro, texto: 'voltei' })
  await painel.getByText('Capturado!').waitFor()
  await clicar('Encerrar sorteio')
  await painel.getByText('4 vitórias').waitFor()

  // Fim do bloco: a lista abre sozinha e aceita uma vitória esquecida
  await clicar('Encerrar bloco')
  await painel.getByText('Ele não pode ser reaberto.').waitFor()
  await fotografar(painel, '18-encerrar-bloco')
  await clicar('Encerrar')
  await painel.getByText('Falta enviar para 3 pessoas').waitFor()
  await clicar('Adicionar vitória')
  await nick().fill(primeiro)
  await nick().press('Escape')
  await clicar('10 DD')
  await fotografar(painel, '19-adicionar-vitoria')
  await clicar('Registrar vitória')
  await painel.getByText(`Registrado: ${primeiro} (10 DD).`).waitFor()
  await conferirLinha(primeiro, '10 DD', 'Hoje 2 vitórias, com 1,5 KK + 10 DD')
  await nick().fill('novato')
  await nick().press('Escape')
  await painel.getByRole('radio', { name: 'Especial' }).check()
  await painel.getByRole('textbox', { name: 'Item ou Pokémon' }).fill('Eevee shiny')
  await clicar('Registrar vitória')
  await conferirLinha('Novato', 'Eevee shiny', 'Hoje 1 vitória, com Eevee shiny')

  // O que ficou pendente aparece no bloco seguinte
  await abrirAba('Bloco')
  await clicar('Iniciar bloco')
  await painel.getByText('0 vitórias').waitFor()
  await abrirAba('Lista')
  await painel.getByText('Falta enviar para 5 pessoas').waitFor()
  await conferirLinha(primeiro, '10 DD inclui outros blocos', 'De outros blocos')
  await fotografar(painel, '20-lista-pendencias')

  // Os nomes e o que falta pagar vão para a área de transferência ou para um arquivo
  const arquivo = join(dados, 'lista.txt')
  await programa.evaluate(({ clipboard, dialog }, filePath) => {
    // Sem mexer no que a pessoa que roda o teste copiou.
    clipboard.writeText = async (texto) => {
      Object.assign(globalThis, { copiado: texto })
    }
    dialog.showSaveDialog = async () => ({ canceled: false, filePath })
  }, arquivo)
  await clicar('Copiar lista')
  await painel.getByRole('button', { name: 'Copiada!' }).waitFor()
  const copiado = await programa.evaluate(() => (globalThis as { copiado?: string }).copiado ?? '')
  assert.equal(copiado.split('\n').length, 5)
  assert.ok(copiado.split('\n').includes(`${primeiro}: 10 DD`))
  await clicar('Exportar .txt')
  for (let vez = 0; vez < 40 && !existsSync(arquivo); vez++) await painel.waitForTimeout(50)
  assert.equal(await readFile(arquivo, 'utf8'), `${copiado}\n`.replaceAll('\n', '\r\n'))

  await painel.getByRole('combobox', { name: 'Bloco' }).selectOption({ index: 1 })
  await painel.getByRole('cell', { name: '10 DD', exact: true }).waitFor()

  // Fechar e abrir de novo mantém login, bloqueados, regras, bloco e a fonte do OBS
  await programa.close()
  // Leva o primeiro bloco para outra época, para os rankings terem um período anterior.
  const banco = new DatabaseSync(join(dados, 'pokeroleta.db'))
  banco.exec("UPDATE blocos SET data = '2025-06-18' WHERE encerrado_em IS NOT NULL")
  banco.close()
  programa = await abrirPrograma()
  painel = await programa.firstWindow()
  vigiar(painel, 'painel reaberto')
  await painel.getByText('Lendo o chat').waitFor()
  await painel.getByText('Roleta aberta no OBS').waitFor()
  await abrirAba('Configurações')
  await painel.getByRole('button', { name: 'Desbloquear Nightbot' }).waitFor()
  await painel.getByText('As mensagens saem como PokeBot.').waitFor()
  assert.equal(
    await painel.getByRole('textbox', { name: 'Mensagem: Sorteio aberto' }).inputValue(),
    '{palavra} vale {premio}!'
  )
  await abrirAba('Bloco')
  assert.equal(
    await painel.getByRole('slider', { name: 'Volume da roleta' }).inputValue(),
    '30'
  )
  assert.ok(await painel.getByRole('radio', { name: 'Roda' }).isChecked())
  assert.equal(await painel.getByLabel('Prazo para resgatar').inputValue(), '15')
  await painel.getByRole('button', { name: 'Abrir sorteio de 1,5 KK' }).waitFor()
  assert.ok(await painel.getByLabel('Impedir quem já venceu no bloco').isChecked())

  // Rankings: o período atual está vazio, e o anterior com vitórias fica a um clique
  const lerRanking = async (lista: string) =>
    (await painel.locator(lista).allInnerTexts()).map((texto) => texto.replace(/\s+/g, ' '))
  await abrirAba('Rankings')
  await painel.getByText('Ninguém ganhou KK neste período.').waitFor()
  await clicar('Período anterior')
  await painel.getByText('Semana de 16/06/2025 a 22/06/2025').waitFor()
  assert.deepEqual(await lerRanking('.podio li'), [
    'Zeca 7,25 KK 1',
    `${primeiro} 1,5 KK 2`,
    `${segundo} 1,5 KK 2`
  ])
  assert.deepEqual(await lerRanking('.colocados li'), [`2 ${terceiro} 1,5 KK`])
  await painel.getByRole('radio', { name: 'DD' }).check()
  await painel.getByText('Ranking de DD').waitFor()
  assert.deepEqual(await lerRanking('.podio li'), [`${primeiro} 10 DD 1`])
  await painel.getByRole('radio', { name: 'Vitórias' }).check()
  await painel.getByRole('radio', { name: 'Mensal' }).check()
  await painel.getByText('Junho de 2025').waitFor()
  assert.deepEqual(await lerRanking('.podio li'), [
    `${primeiro} 2 vitórias 1`,
    `${segundo} 1 vitória 2`,
    'Zeca 1 vitória 2'
  ])
  assert.ok(await painel.getByRole('button', { name: 'Período anterior' }).isDisabled())
  await painel.waitForTimeout(4_000)
  await fotografar(painel, '21-rankings')
  assert.deepEqual(
    await painel.evaluate(`[
      [...document.querySelectorAll('.salao img')].every((img) => img.naturalWidth > 0),
      document.fonts.check('10px "Jersey 10"')
    ]`),
    [true, true],
    'imagens e fonte também abrem dentro do programa'
  )

  // Tela cheia: as setas trocam de período e os controles só aparecem com o mouse
  await clicar('Tela cheia')
  await painel.locator('.vitrine:fullscreen').waitFor()
  const verControles = () =>
    painel.evaluate<string>("getComputedStyle(document.querySelector('.vitrine .barra')).opacity")
  // O mouse de verdade de quem roda o teste também conta, então espera ele ficar parado.
  for (let vez = 0; vez < 60 && (await verControles()) !== '0'; vez++) {
    await painel.waitForTimeout(500)
  }
  assert.equal(await verControles(), '0')
  await fotografar(painel, '22-tela-cheia')
  await painel.keyboard.press('ArrowRight')
  await painel.getByText('Ninguém venceu neste período.').waitFor()
  await painel.keyboard.press('ArrowLeft')
  await painel.getByText('Junho de 2025').waitFor()
  await painel.mouse.move(200, 200)
  await painel.mouse.move(260, 220)
  assert.equal(await verControles(), '1')
  await painel.getByRole('radio', { name: 'Especiais' }).check()
  await painel.getByText('Mural de especiais').waitFor()
  assert.deepEqual(await lerRanking('.mural li'), ['Eevee shiny Novato 18/06/2025 · Sorteio'])
  await clicar('Sair da tela cheia')
  await painel.getByRole('button', { name: 'Tela cheia', exact: true }).waitFor()

  // Histórico: um bloco antigo, e tudo o que uma pessoa já ganhou
  await abrirAba('Histórico')
  await painel.getByText('Ninguém venceu neste bloco ainda.').waitFor()
  await clicar('18/06/2025')
  await painel.getByRole('cell', { name: 'Eevee shiny' }).waitFor()
  assert.equal(await painel.locator('tbody tr').count(), 6)
  await fotografar(painel, '23-historico')
  await painel.getByRole('button', { name: primeiro, exact: true }).first().click()
  await painel
    .getByText('2 vitórias, com 1,5 KK + 10 DD. Falta enviar 10 DD.', { exact: true })
    .waitFor()
  assert.equal(await painel.locator('tbody tr').count(), 2)
  await fotografar(painel, '24-historico-pessoa')
  await painel.getByRole('combobox', { name: 'Buscar por nick' }).fill('zzz')
  await painel.getByText('Ninguém com esse nick venceu ainda.').waitFor()
  await clicar('Ver todos os blocos')
  await painel.getByRole('button', { name: '18/06/2025' }).waitFor()
  await abrirAba('Bloco')

  // Viewers: quem escreveu no chat, mesmo sem participar, e a troca do sprite de um deles
  await abrirAba('Viewers')
  await painel.getByRole('searchbox', { name: 'Buscar viewer' }).fill('elisa')
  const ficha = painel.getByRole('region', { name: 'Ficha de elisa99' })
  await ficha.getByText(', o inicial').waitFor()
  await clicar('Trocar sprite')
  await clicar('Usar o sprite 25')
  await ficha.getByText('Sprite 25, trocado').waitFor()
  await fotografar(painel, '24-viewers')
  await clicar('Voltar ao inicial')
  await ficha.getByText(', o inicial').waitFor()
  await painel.getByRole('searchbox', { name: 'Buscar viewer' }).fill('soconversa')
  await painel.getByRole('region', { name: 'Ficha de SoConversa' }).waitFor()
  await painel.getByRole('searchbox', { name: 'Buscar viewer' }).fill('nightbot')
  await painel.getByText('Nenhum viewer com "nightbot" no nick.').waitFor()

  // Tokens pelo chat: cada operação é confirmada pela mesma conta que anuncia os sorteios
  await abrirAba('Configurações')
  await escolher('Minha conta')
  await abrirAba('Sprites')
  await painel.getByLabel('Deixar os viewers trocarem de sprite com tokens').click()
  await painel.getByText('confirmado no chat por Streamer').waitFor()
  await fotografar(painel, '24-troca-pelo-chat')
  twitch.ditas = []
  const esperarFalas = async (quantas: number) => {
    for (let vez = 0; vez < 60 && twitch.ditas.length < quantas; vez++) await painel.waitForTimeout(50)
  }
  twitch.falar({ id: CANAL.id, nome: CANAL.nome, texto: '!token novato 2' })
  await esperarFalas(1)
  falar('Novato', '!sprite 25')
  await esperarFalas(2)
  await abrirAba('Viewers')
  await painel.getByRole('searchbox', { name: 'Buscar viewer' }).fill('novato')
  await painel.getByLabel('Tokens para trocar de sprite').fill('5')
  await clicar('Gravar')
  await esperarFalas(3)
  twitch.falar({ id: CANAL.id, nome: CANAL.nome, texto: '!setartokens 1' })
  await esperarFalas(4)
  assert.deepEqual(lerFalas(), [
    'Streamer: @Novato ganhou 2 tokens e agora tem 2! Para trocar de sprite, digite !sprite e o número dele.',
    'Streamer: @Novato, agora você está com o sprite 25! Resta 1 token.',
    'Streamer: @Novato, agora você tem 5 tokens.',
    'Streamer: Agora todo mundo tem 1 token! Para trocar de sprite, digite !sprite e o número dele.'
  ])

  // O endereço da roleta pode ficar escondido
  await clicar('Esconder endereço')
  assert.equal(await painel.getByText('/roleta').count(), 0)
  await clicar('Mostrar endereço')
  await painel.getByText('/roleta').waitFor()
  await abrirAba('Bloco')

  // Sprites do streamer: entram na roleta e nos rankings, mas nunca no meio de um sorteio
  const testarGiro = async () => {
    await painel.getByLabel('Quantidade de participantes falsos').fill('8')
    await clicar('Testar')
    await roleta.getByText('8 participantes').waitFor()
  }
  const pastaDosSprites = await criarSprites()
  await testarGiro()
  await abrirAba('Sprites')
  await painel.getByText('Os sprites que vêm com o programa.').waitFor()
  await preencher('Pasta dos sprites', join(pastaDosSprites, 'nada'))
  await painel.getByText('Encerre o sorteio para importar.').waitFor()
  assert.ok(await painel.getByRole('button', { name: 'Importar' }).isDisabled())
  await abrirAba('Bloco')
  await clicar('Encerrar sorteio')
  await abrirAba('Sprites')
  await preencher('Pasta dos sprites', join(pastaDosSprites, 'nada'))
  await clicar('Importar')
  await painel.getByText('Não encontrei a pasta').waitFor()
  await preencher('Pasta dos sprites', pastaDosSprites)
  await clicar('Importar')
  await painel.getByText('Importados em').waitFor({ timeout: 60_000 })
  assert.equal(await painel.getByRole('alert').count(), 0)
  const emUso = painel.getByRole('list', { name: 'Sprites em uso' })
  assert.deepEqual(await emUso.locator('li').allInnerTexts(), ['1', '3', '4', '5', '6', '7', '8', '9'])
  assert.deepEqual(await emUso.locator('.marcado').allInnerTexts(), ['1', '4', '7'])
  await fotografar(painel, '25-sprites')

  await abrirAba('Bloco')
  await testarGiro()
  await clicar('Girar roleta')
  await lerRoletaParada()
  await fotografar(roleta, '26-roleta-com-sprites')
  assert.equal(await roleta.locator('.sem-webgl').count(), 0, 'a roleta abre os sprites importados')
  await painel.getByText('Capturado!').waitFor({ timeout: 20_000 })
  await clicar('Encerrar sorteio')

  await abrirAba('Rankings')
  await painel.getByRole('radio', { name: 'All time' }).check()
  await painel.locator('.podio li').nth(2).waitFor()
  await painel.waitForTimeout(4_000)
  await fotografar(painel, '27-ranking-com-sprites')
  assert.deepEqual(
    await painel.evaluate(`[...document.querySelectorAll('.podio li')].map((li) => {
      const monstro = li.querySelector('.monstro')
      const [pe, topo] = [monstro.getBoundingClientRect(), li.querySelector('.degrau').getBoundingClientRect()]
      return monstro.naturalWidth > 0 && pe.top < topo.top && pe.bottom < topo.top + topo.height / 4
    })`),
    [true, true, true],
    'os monstros importados ficam em cima dos degraus'
  )
  await abrirAba('Bloco')

  // Um bloco sem vitórias não deixa rastro
  await clicar('Encerrar bloco')
  await clicar('Encerrar')
  await painel.getByRole('button', { name: 'Iniciar bloco' }).waitFor()
  await abrirAba('Lista')
  await painel.getByRole('combobox', { name: 'Bloco' }).waitFor()
  assert.equal(await painel.getByRole('combobox', { name: 'Bloco' }).locator('option').count(), 1)

  // Com o programa fechado, a roleta perde a conexão e o navegador registra isso como erro
  const inesperados = erros.filter((erro) => !/ERR_(CONNECTION|INCOMPLETE_CHUNKED)/.test(erro))
  assert.deepEqual(inesperados, [])
  console.log(`Programa inteiro: ok. Vencedores: ${primeiro} e ${segundo}. Capturas em ${CAPTURAS}`)
} catch (erro) {
  const janela = programa.windows()[0]
  await janela?.screenshot({ path: join(CAPTURAS, 'falha.png') }).catch(() => undefined)
  throw erro
} finally {
  await programa.close().catch(() => undefined)
  await navegador.close()
  twitch.parar()
  await rm(dados, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
