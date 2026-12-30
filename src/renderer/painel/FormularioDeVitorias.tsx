import { useState, type FormEvent } from 'react'
import { descreverPremio, type Premio } from '../../compartilhado/sorteio'
import type { Origem } from '../../compartilhado/vitorias'
import { CamposDoVencedor, lerVencedor, type RascunhoDeVencedor } from './CamposDoVencedor'
import { Combobox } from './Combobox'
import type { Pedir } from './Painel'
import { criarRascunhoDePremio } from './rascunho'
import { useConsulta } from './useConsulta'

const DISPUTAS_COMUNS = ['Marbles', 'Corrida de carrinhos']

type Linha = RascunhoDeVencedor & { chave: number }

let ultimaChave = 0
const criarLinha = (tipo: RascunhoDeVencedor['premio']['tipo'] = 'KK'): Linha => ({
  chave: ++ultimaChave,
  nick: '',
  premio: { ...criarRascunhoDePremio(null), tipo }
})

/** Registra vencedores informados à mão. */
export function FormularioDeVitorias({
  idDoBloco,
  atalhos,
  aceitaSorteio = false,
  pedir
}: {
  idDoBloco: number
  atalhos: Premio[]
  /** Permite registrar também a vitória de um sorteio que ficou de fora. */
  aceitaSorteio?: boolean
  pedir: Pedir
}) {
  const [tipo, setTipo] = useState<Origem['tipo']>(aceitaSorteio ? 'sorteio' : 'disputa')
  const [disputa, setDisputa] = useState('')
  const [linhas, setLinhas] = useState<Linha[]>(() => [criarLinha()])
  const [registrado, setRegistrado] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const usadas = useConsulta(() => window.pokeroleta.listarDisputas(), [registrado])

  const vencedores = linhas.flatMap((linha) => lerVencedor(linha) ?? [])
  const completo =
    vencedores.length === linhas.length && (tipo === 'sorteio' || disputa.trim() !== '')

  const mudarLinha = (chave: number, vencedor: RascunhoDeVencedor) => {
    setRegistrado(null)
    setLinhas((atuais) => atuais.map((l) => (l.chave === chave ? { ...vencedor, chave } : l)))
  }

  const registrar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (!completo || enviando) return
    const origem: Origem = tipo === 'sorteio' ? { tipo } : { tipo, nome: disputa }
    setEnviando(true)
    const deuCerto = await pedir(
      window.pokeroleta.registrarVitorias(idDoBloco, origem, vencedores)
    )
    setEnviando(false)
    if (!deuCerto) return
    const nomes = vencedores.map(({ nick, premio }) => `${nick} (${descreverPremio(premio)})`)
    setRegistrado(`Registrado: ${nomes.join(', ')}.`)
    setLinhas([criarLinha(linhas[0]?.premio.tipo)])
  }

  return (
    <form className="formulario" onSubmit={(evento) => void registrar(evento)}>
      {aceitaSorteio && (
        <div className="opcoes" role="group" aria-label="Origem da vitória">
          {(['sorteio', 'disputa'] as const).map((valor) => (
            <label key={valor}>
              <input
                type="radio"
                name="origem"
                checked={tipo === valor}
                onChange={() => setTipo(valor)}
              />
              <span>{valor === 'sorteio' ? 'De um sorteio' : 'De uma disputa externa'}</span>
            </label>
          ))}
        </div>
      )}
      {tipo === 'disputa' && (
        <div className="campo">
          <span>Disputa</span>
          <Combobox
            rotulo="Disputa"
            placeholder="Como Marbles ou Corrida de carrinhos"
            valor={disputa}
            opcoes={acharDisputas(usadas ?? [], disputa)}
            mudar={setDisputa}
          />
        </div>
      )}

      {linhas.map((linha, i) => (
        <section
          key={linha.chave}
          className="vencedor-informado"
          aria-label={linhas.length > 1 ? `Vencedor ${i + 1}` : 'Vencedor'}
        >
          <div className="titulo">
            <span>{linhas.length > 1 ? `Vencedor ${i + 1}` : 'Vencedor'}</span>
            {linhas.length > 1 && (
              <button
                type="button"
                className="discreto"
                aria-label={`Tirar vencedor ${i + 1}`}
                onClick={() => setLinhas(linhas.filter((l) => l !== linha))}
              >
                Tirar
              </button>
            )}
          </div>
          <CamposDoVencedor
            vencedor={linha}
            atalhos={atalhos}
            mudar={(vencedor) => mudarLinha(linha.chave, vencedor)}
          />
        </section>
      ))}

      <button
        type="button"
        onClick={() => setLinhas([...linhas, criarLinha(linhas.at(-1)?.premio.tipo)])}
      >
        Mais um vencedor
      </button>
      <button className="principal grande" disabled={!completo || enviando}>
        {linhas.length > 1 ? `Registrar ${linhas.length} vitórias` : 'Registrar vitória'}
      </button>
      {registrado && (
        <p className="registrado" role="status">
          {registrado}
        </p>
      )}
    </form>
  )
}

function acharDisputas(usadas: string[], texto: string): string[] {
  const simplificar = (nome: string) => nome.trim().toLowerCase()
  const vistas = new Set(usadas.map(simplificar))
  return [...usadas, ...DISPUTAS_COMUNS.filter((nome) => !vistas.has(simplificar(nome)))].filter(
    (nome) => simplificar(nome).includes(simplificar(texto))
  )
}
