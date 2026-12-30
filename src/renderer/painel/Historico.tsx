import { useState } from 'react'
import { descreverPremio } from '../../compartilhado/sorteio'
import {
  descreverData,
  descreverHora,
  descreverHorario,
  descreverOrigem,
  descreverTotal,
  estaVazio,
  type Bloco,
  type Perfil,
  type Vitoria
} from '../../compartilhado/vitorias'
import { Combobox } from './Combobox'
import { useConsulta } from './useConsulta'

const SUGESTOES = 50

export function Historico({ versao }: { versao: number }) {
  const [busca, setBusca] = useState('')
  const blocos = useConsulta(() => window.pokeroleta.listarBlocos(), [versao])
  const vencedores = useConsulta(() => window.pokeroleta.listarVencedores(), [versao])

  if (!blocos || !vencedores) return <main className="sozinha" />
  if (blocos.length === 0) {
    return (
      <main className="sozinha">
        <p className="vazio">Os blocos e quem venceu em cada um ficam guardados aqui.</p>
      </main>
    )
  }

  const nick = busca.trim().replace(/^@/, '').toLowerCase()
  const parecidos = vencedores.filter(({ nome }) => nome.toLowerCase().includes(nick))
  const pessoa = nick
    ? (parecidos.find(({ nome }) => nome.toLowerCase() === nick) ??
      (parecidos.length === 1 ? parecidos[0] : undefined))
    : undefined

  return (
    <main className="lista">
      <div className="topo">
        <div className="busca">
          <Combobox
            rotulo="Buscar por nick"
            placeholder="Buscar por nick"
            valor={busca}
            opcoes={parecidos.slice(0, SUGESTOES).map(({ nome }) => nome)}
            mudar={setBusca}
          />
        </div>
        {busca && <button onClick={() => setBusca('')}>Ver todos os blocos</button>}
      </div>

      {pessoa ? (
        <TudoDaPessoa key={pessoa.id} idDoViewer={pessoa.id} versao={versao} />
      ) : parecidos.length === 0 && nick ? (
        <p className="vazio">Ninguém com esse nick venceu ainda.</p>
      ) : (
        <div>
          {blocos.map((bloco, i) => (
            <BlocoDoHistorico
              key={bloco.id}
              bloco={bloco}
              versao={versao}
              comecaAberto={i === 0}
              abrirPessoa={setBusca}
            />
          ))}
        </div>
      )}
    </main>
  )
}

function BlocoDoHistorico({
  bloco,
  versao,
  comecaAberto,
  abrirPessoa
}: {
  bloco: Bloco
  versao: number
  comecaAberto: boolean
  abrirPessoa: (nick: string) => void
}) {
  const [aberto, setAberto] = useState(comecaAberto)
  return (
    <section className="bloco-antigo" aria-label={`Bloco de ${descreverData(bloco.data)}`}>
      <h2>
        <button className="abrir-linha" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          {descreverData(bloco.data)}
        </button>
        <span className="apoio">{descreverHorario(bloco)}</span>
        <span className="apoio">
          {bloco.vitorias === 1 ? '1 vitória' : `${bloco.vitorias} vitórias`}
        </span>
      </h2>
      {aberto && <VitoriasDoBloco id={bloco.id} versao={versao} abrirPessoa={abrirPessoa} />}
    </section>
  )
}

function VitoriasDoBloco({
  id,
  versao,
  abrirPessoa
}: {
  id: number
  versao: number
  abrirPessoa: (nick: string) => void
}) {
  const vitorias = useConsulta(() => window.pokeroleta.lerVitoriasDoBloco(id), [id, versao])
  if (!vitorias) return null
  if (vitorias.length === 0) return <p className="apoio">Ninguém venceu neste bloco ainda.</p>
  return <Vitorias vitorias={vitorias} abrirPessoa={abrirPessoa} />
}

function TudoDaPessoa({ idDoViewer, versao }: { idDoViewer: string; versao: number }) {
  const perfil = useConsulta(
    () => window.pokeroleta.lerPerfil(idDoViewer),
    [idDoViewer, versao]
  )
  if (!perfil) return null
  const { viewer, vitorias } = perfil
  return (
    <section aria-label={`Histórico de ${viewer.nome}`} className="pessoa">
      <h2>{viewer.nome}</h2>
      <p>{resumir(perfil)}</p>
      <Vitorias vitorias={vitorias} />
    </section>
  )
}

/** Mostra o nick quando são de um bloco, e a data quando são todas da mesma pessoa. */
function Vitorias({
  vitorias,
  abrirPessoa
}: {
  vitorias: Vitoria[]
  abrirPessoa?: (nick: string) => void
}) {
  return (
    <table className="vitorias">
      <thead>
        <tr>
          <th scope="col">{abrirPessoa ? 'Hora' : 'Data'}</th>
          {abrirPessoa && <th scope="col">Nick</th>}
          <th scope="col">Prêmio</th>
          <th scope="col">Origem</th>
          <th scope="col">Envio</th>
        </tr>
      </thead>
      <tbody>
        {vitorias.map(({ id, bloco, em, viewer, premio, origem, entrega }) => (
          <tr key={id}>
            <td className="quando">
              {abrirPessoa ? descreverHora(em) : descreverData(bloco.data)}
            </td>
            {abrirPessoa && (
              <td>
                <button
                  className="nick"
                  title={`Ver tudo o que ${viewer.nome} já ganhou`}
                  onClick={() => abrirPessoa(viewer.nome)}
                >
                  {viewer.nome}
                </button>
              </td>
            )}
            <td>{descreverPremio(premio)}</td>
            <td className="origem">{descreverOrigem(origem)}</td>
            <td>
              {entrega ? (
                <span className="enviado">Enviado</span>
              ) : (
                <span className="aviso">Pendente</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function resumir({ ganho, pendente, vitorias }: Perfil): string {
  const vezes = vitorias.length === 1 ? '1 vitória' : `${vitorias.length} vitórias`
  const falta = estaVazio(pendente) ? 'Tudo enviado.' : `Falta enviar ${descreverTotal(pendente)}.`
  return `${vezes}, com ${descreverTotal(ganho)}. ${falta}`
}
