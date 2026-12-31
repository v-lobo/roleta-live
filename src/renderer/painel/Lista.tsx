import { Fragment, useEffect, useState } from 'react'
import { descreverPremio, type Premio } from '../../compartilhado/sorteio'
import {
  descreverData,
  descreverHora,
  descreverHorario,
  descreverOrigem,
  descreverPagamentos,
  descreverTotal,
  estaVazio,
  lerDia,
  resumirVitorias,
  type Bloco,
  type Entrega,
  type LinhaDaLista,
  type ListaDoBloco,
  type Vitoria
} from '../../compartilhado/vitorias'
import { BotaoComPergunta } from './BotaoComPergunta'
import { CamposDoVencedor, lerVencedor, type RascunhoDeVencedor } from './CamposDoVencedor'
import { FormularioDeVitorias } from './FormularioDeVitorias'
import type { Pedir } from './Painel'
import { criarRascunhoDePremio } from './rascunho'
import { useConsulta } from './useConsulta'

export function Lista({
  versao,
  atalhos,
  pedir
}: {
  versao: number
  atalhos: Premio[]
  pedir: Pedir
}) {
  const [escolhido, setEscolhido] = useState<number | null>(null)
  const [adicionando, setAdicionando] = useState(false)
  const blocos = useConsulta(() => window.pokeroleta.listarBlocos(), [versao])
  const atual = blocos?.find((b) => b.id === escolhido) ?? blocos?.[0]
  const lista = useConsulta(
    async () => (atual ? window.pokeroleta.lerLista(atual.id) : null),
    [atual?.id, versao]
  )

  if (!blocos || (atual && !lista)) return <main className="sozinha" />
  if (!atual || !lista) {
    return (
      <main className="sozinha">
        <p className="vazio">A lista de quem venceu aparece aqui depois do primeiro bloco.</p>
      </main>
    )
  }

  const { bloco, linhas } = lista
  const deHoje = bloco.encerradoEm === null || bloco.data === lerDia(Date.now())
  const aEnviar = linhas.filter(({ pendente }) => !estaVazio(pendente)).length

  return (
    <main className="lista">
      <div className="topo">
        <select
          aria-label="Bloco"
          value={atual.id}
          onChange={(e) => setEscolhido(Number(e.target.value))}
        >
          {blocos.map((b) => (
            <option key={b.id} value={b.id}>
              {descreverData(b.data)}, {descreverHorario(b)}
            </option>
          ))}
        </select>
        {linhas.length > 0 && (
          <span className={`sinal ${aEnviar ? 'espera' : 'bom'}`} role="status">
            {aEnviar === 0
              ? 'Tudo enviado'
              : `Falta enviar para ${aEnviar === 1 ? '1 pessoa' : `${aEnviar} pessoas`}`}
          </span>
        )}
        <div className="botoes">
          <LevarLista lista={lista} pedir={pedir} />
          <button aria-expanded={adicionando} onClick={() => setAdicionando(!adicionando)}>
            {adicionando ? 'Fechar' : 'Adicionar vitória'}
          </button>
        </div>
      </div>

      {adicionando && (
        <section className="adicionar" aria-label="Adicionar vitória">
          <p className="apoio">
            Para o que ficou fora do registro. Entra no bloco de {descreverData(bloco.data)}.
          </p>
          <FormularioDeVitorias
            key={bloco.id}
            idDoBloco={bloco.id}
            atalhos={atalhos}
            aceitaSorteio
            pedir={pedir}
          />
        </section>
      )}

      {linhas.length === 0 ? (
        <p className="vazio">Ninguém venceu neste bloco ainda.</p>
      ) : (
        <table className="envios">
          <thead>
            <tr>
              <th scope="col">Nick</th>
              <th scope="col">Total pendente</th>
              <th scope="col">Envio</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <LinhaDoVencedor
                key={linha.viewer.id}
                linha={linha}
                bloco={bloco}
                quando={deHoje ? 'Hoje' : 'Neste bloco'}
                atalhos={atalhos}
                pedir={pedir}
              />
            ))}
          </tbody>
        </table>
      )}
    </main>
  )
}

/** Os nomes e o que falta enviar, para pagar fora do programa. */
function LevarLista({ lista: { bloco, linhas }, pedir }: { lista: ListaDoBloco; pedir: Pedir }) {
  const texto = descreverPagamentos(linhas)
  const [copiou, setCopiou] = useState(false)
  useEffect(() => {
    if (!copiou) return
    const relogio = setTimeout(() => setCopiou(false), 2_000)
    return () => clearTimeout(relogio)
  }, [copiou])

  return (
    <>
      <button
        className="copiar-lista"
        disabled={!texto}
        onClick={async () => setCopiou(await pedir(window.pokeroleta.copiar(texto)))}
      >
        {copiou ? 'Copiada!' : 'Copiar lista'}
      </button>
      <button
        disabled={!texto}
        onClick={() => void pedir(window.pokeroleta.exportarLista(bloco.id))}
      >
        Exportar .txt
      </button>
    </>
  )
}

/** Mostra só o necessário para pagar. O que a pessoa ganhou aparece ao abrir a linha. */
function LinhaDoVencedor({
  linha,
  bloco,
  quando,
  atalhos,
  pedir
}: {
  linha: LinhaDaLista
  bloco: Bloco
  quando: string
  atalhos: Premio[]
  pedir: Pedir
}) {
  const [aberta, setAberta] = useState(false)
  const { viewer, vitoriasNoBloco, ganhoNoBloco, pendente, ultimaEntrega, vitorias } = linha
  const temPendencia = !estaVazio(pendente)
  const doBloco = vitorias.filter((v) => v.bloco.id === bloco.id)
  const deOutros = vitorias.filter((v) => v.bloco.id !== bloco.id)

  const listar = (grupo: Vitoria[]) => (
    <ul>
      {grupo.map((vitoria) => (
        <LinhaDaVitoria
          key={vitoria.id}
          vitoria={vitoria}
          comData={vitoria.bloco.id !== bloco.id}
          // Uma entrega cobre várias vitórias, e a última já pode ser desfeita na linha de cima.
          desfaz={
            (temPendencia || vitoria.entrega?.id !== ultimaEntrega?.id) &&
            vitorias.find((v) => v.entrega?.id === vitoria.entrega?.id) === vitoria
          }
          atalhos={atalhos}
          pedir={pedir}
        />
      ))}
    </ul>
  )

  return (
    <Fragment>
      <tr>
        <th scope="row">
          <button
            className="abrir-linha"
            aria-expanded={aberta}
            title="Ver e corrigir as vitórias"
            onClick={() => setAberta(!aberta)}
          >
            {viewer.nome}
          </button>
        </th>
        <td>
          {temPendencia ? <strong>{descreverTotal(pendente)}</strong> : '–'}
          {deOutros.some((v) => !v.entrega) && (
            <>
              {' '}
              <span className="de-fora">inclui outros blocos</span>
            </>
          )}
        </td>
        <td>
          {temPendencia ? (
            <button
              aria-label={`Marcar ${viewer.nome} como enviado`}
              onClick={() => void pedir(window.pokeroleta.entregar(viewer.id))}
            >
              Marcar enviado
            </button>
          ) : (
            ultimaEntrega && (
              <span className="enviado">
                Enviado {descreverMomento(ultimaEntrega.em)}
                <DesfazerEnvio entrega={ultimaEntrega} nome={viewer.nome} pedir={pedir} />
              </span>
            )
          )}
        </td>
      </tr>
      {aberta && (
        <tr className="detalhes">
          <td colSpan={3}>
            {doBloco.length > 0 && (
              <section aria-label={`${quando}: ${viewer.nome}`}>
                <h3>
                  {quando} <span>{resumirVitorias(vitoriasNoBloco, ganhoNoBloco)}</span>
                </h3>
                {listar(doBloco)}
              </section>
            )}
            {deOutros.length > 0 && (
              <section aria-label={`De outros blocos: ${viewer.nome}`}>
                <h3>De outros blocos</h3>
                {listar(deOutros)}
              </section>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  )
}

function LinhaDaVitoria({
  vitoria,
  comData,
  desfaz,
  atalhos,
  pedir
}: {
  vitoria: Vitoria
  comData: boolean
  desfaz: boolean
  atalhos: Premio[]
  pedir: Pedir
}) {
  const [correcao, setCorrecao] = useState<RascunhoDeVencedor | null>(null)
  const { id, bloco, viewer, origem, premio, em, entrega } = vitoria

  if (correcao && !entrega) {
    const vencedor = lerVencedor(correcao)
    const salvar = async () => {
      if (vencedor && (await pedir(window.pokeroleta.corrigirVitoria(id, vencedor)))) {
        setCorrecao(null)
      }
    }
    return (
      <li className="correcao">
        <form
          onSubmit={(evento) => {
            evento.preventDefault()
            void salvar()
          }}
        >
          <CamposDoVencedor vencedor={correcao} atalhos={atalhos} mudar={setCorrecao} />
          <div className="botoes">
            <button className="principal" disabled={!vencedor}>
              Salvar correção
            </button>
            <button type="button" className="discreto" onClick={() => setCorrecao(null)}>
              Cancelar
            </button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li>
      <span className="quando">
        {comData && `${descreverData(bloco.data)}, `}
        {descreverHora(em)}
      </span>
      <span className="origem">{descreverOrigem(origem)}</span>
      <strong>{descreverPremio(premio)}</strong>
      {entrega ? (
        <span className="enviado">
          Enviado {descreverMomento(entrega.em)}
          {desfaz && <DesfazerEnvio entrega={entrega} nome={viewer.nome} pedir={pedir} />}
        </span>
      ) : (
        <span className="correcoes">
          <button
            className="discreto"
            onClick={() =>
              setCorrecao({
                nick: viewer.nome,
                id: viewer.id,
                premio: criarRascunhoDePremio(premio)
              })
            }
          >
            Corrigir
          </button>
          <BotaoComPergunta
            rotulo="Anular"
            pergunta="Anular apaga a vitória do histórico e dos rankings."
            sim="Anular vitória"
            nao="Manter"
            discreto
            agir={() => void pedir(window.pokeroleta.anularVitoria(id))}
          />
        </span>
      )}
    </li>
  )
}

function DesfazerEnvio({ entrega, nome, pedir }: { entrega: Entrega; nome: string; pedir: Pedir }) {
  return (
    <button
      className="discreto"
      aria-label={`Desfazer envio de ${nome}`}
      onClick={() => void pedir(window.pokeroleta.desfazerEntrega(entrega.id))}
    >
      Desfazer
    </button>
  )
}

function descreverMomento(instante: number): string {
  const dia = lerDia(instante)
  return dia === lerDia(Date.now()) ? `às ${descreverHora(instante)}` : `em ${descreverData(dia)}`
}
