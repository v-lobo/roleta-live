/**
 * Publica a versão do package.json: confere tudo, monta o instalador e o envia ao repositório
 * público. Os programas já instalados encontram a versão nova sozinhos.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = join(import.meta.dirname, '..')

/** Devolve o que o comando escreveu, ou nulo se ele falhou. */
function perguntar(comando) {
  const { status, stdout } = spawnSync(comando, { cwd: RAIZ, shell: true, encoding: 'utf8' })
  return status === 0 ? stdout.trim() : null
}

function rodar(comando, ambiente = {}) {
  console.log(`\n> ${comando}`)
  const env = { ...process.env, ...ambiente }
  const { status } = spawnSync(comando, { cwd: RAIZ, shell: true, stdio: 'inherit', env })
  if (status !== 0) desistir(`"${comando}" falhou.`)
}

function desistir(motivo) {
  console.error(`\nNada foi publicado. ${motivo}`)
  process.exit(1)
}

const configuracao = readFileSync(join(RAIZ, 'electron-builder.yml'), 'utf8')
const lerCampo = (nome) => configuracao.match(new RegExp(`^  ${nome}: (.+)$`, 'm'))?.[1]
const repositorio = `${lerCampo('owner')}/${lerCampo('repo')}`
const { version: versao } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'))

// O instalador é público. Imagens locais ou mudanças pela metade não podem ir junto sem querer.
if (perguntar('git status --porcelain') !== '') {
  desistir('Há arquivos que não estão em um commit. Guarde-os ou tire-os da pasta antes.')
}
const token = perguntar('gh auth token')
if (!token) desistir('Entre no GitHub com "gh auth login".')
if (perguntar(`gh repo view ${repositorio} --json visibility --jq .visibility`) !== 'PUBLIC') {
  desistir(`O repositório ${repositorio} não existe ou não é público.`)
}
if (perguntar(`gh release view v${versao} --repo ${repositorio}`) !== null) {
  desistir(`A versão ${versao} já saiu. Rode "npm version patch" para criar a próxima.`)
}

rodar('npm run typecheck')
rodar('npm test')
rodar('npm run test:app')
rodar('npx electron-builder --win --publish always', { GH_TOKEN: token })
console.log(`\nVersão ${versao} publicada em https://github.com/${repositorio}/releases`)
