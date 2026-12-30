import { useCallback, useState } from 'react'
import { explicarSilencio } from '../../compartilhado/mensagens'
import type { EstadoDoPainel } from '../../compartilhado/painel'
import {
  REGRAS_INICIAIS,
  type ConfiguracaoDoSorteio,
  type TipoDeRoleta
} from '../../compartilhado/sorteio'
import { descreverData, descreverHora, lerDia, type Bloco } from '../../compartilhado/vitorias'
import { BotaoComPergunta } from './BotaoComPergunta'
import { Conexao } from './Conexao'
import { FormularioDeVitorias } from './FormularioDeVitorias'
import { FormularioDoSorteio, type Editar } from './FormularioDoSorteio'
import type { Pedir } from './Painel'
import { Participantes } from './Participantes'
import { criarRascunhoDeSorteio, lerSorteio, type RascunhoDeSorteio } from './rascunho'
import { Regras } from './Regras'
import { SorteioAberto } from './SorteioAberto'

const DEMONSTRACAO: ConfiguracaoDoSorteio = {
  palavraChave: '!pokebola',
  premio: { tipo: 'moeda', moeda: 'KK', quantia: 5 },
  regras: REGRAS_INICIAIS,
  roleta: 'roda'
}
const FALSOS_NA_DEMONSTRACAO = 30

export function TelaDoBloco({
  estado,
  oculta,
  pedir,
  abrirLista,
  abrirConfiguracoes
}: {
  estado: EstadoDoPainel
  /** A tela continua montada enquanto outra aparece, para não perder o que foi digitado. */
  oculta: boolean
  pedir: Pedir
  abrirLista: () => void
  abrirConfiguracoes: () => void
}) {
  const { bloco, conta, bot, mensagens, falhaDaMensagem, sorteio } = estado
  // Sem a conta do canal, a tela inteira já pede para conectar.
  const semMensagens =
    conta.tipo === 'conectada'
      ? (explicarSilencio(mensagens.quemFala, conta, bot) ?? falhaDaMensagem)
      : null

  const encerrar = async () => {
    const temVencedores = bloco !== null && bloco.vitorias > 0
    // O passo seguinte é enviar os prêmios.
    if ((await pedir(window.pokeroleta.encerrarBloco())) && temVencedores) abrirLista()
  }

  return (
    <div className="tela" hidden={oculta}>
      {bloco && (
        <BarraDoBloco
          bloco={bloco}
          comSorteio={sorteio !== null && !sorteio.teste}
          encerrar={() => void encerrar()}
        />
      )}
      {semMensagens && (
        <p className="barra aviso" role="status">
          As mensagens não estão saindo no chat. {semMensagens}
          <button onClick={abrirConfiguracoes}>Resolver</button>
        </p>
      )}
      <Conteudo estado={estado} pedir={pedir} />
    </div>
  )
}

function BarraDoBloco({
  bloco,
  comSorteio,
  encerrar
}: {
  bloco: Bloco
  comSorteio: boolean
  encerrar: () => void
}) {
  const data = descreverData(bloco.data)
  const virouODia = bloco.data !== lerDia(Date.now())
  return (
    <section className="barra" aria-label="Bloco aberto">
      <strong>Bloco de {data}</strong>
      <span>desde {descreverHora(bloco.iniciadoEm)}</span>
      <span>{bloco.vitorias === 1 ? '1 vitória' : `${bloco.vitorias} vitórias`}</span>
      {virouODia && <span className="aviso">As vitórias de agora contam para {data}</span>}
      <BotaoComPergunta
        rotulo="Encerrar bloco"
        pergunta="Encerrar o bloco? Ele não pode ser reaberto."
        sim="Encerrar"
        nao="Continuar"
        impedido={comSorteio ? 'Encerre o sorteio primeiro' : undefined}
        agir={encerrar}
      />
    </section>
  )
}

function Conteudo({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { conta, chat, bloco, sorteio, portaria, atalhos } = estado
  // Fica aqui, e não no formulário, para sobreviver enquanto um sorteio está aberto.
  const [rascunho, setRascunho] = useState<RascunhoDeSorteio>(() =>
    criarRascunhoDeSorteio(estado.ultimaConfiguracao)
  )
  const [modo, setModo] = useState<'sorteio' | 'disputa'>('sorteio')
  const editar = useCallback<Editar>(
    (mudanca) => setRascunho((atual) => ({ ...atual, ...mudanca })),
    []
  )
  // O formulário acompanha, para o próximo sorteio já abrir com a mesma roleta.
  const mudarRoleta = async (roleta: TipoDeRoleta) => {
    if (await pedir(window.pokeroleta.mudarRoleta(roleta))) editar({ roleta })
  }
  const testar = () =>
    void pedir(
      window.pokeroleta.testarSorteio(lerSorteio(rascunho) ?? DEMONSTRACAO, FALSOS_NA_DEMONSTRACAO)
    )

  if (sorteio) {
    return (
      <main>
        <section className="controle" aria-label="Sorteio">
          <SorteioAberto
            sorteio={sorteio}
            chat={chat}
            mudarRoleta={(roleta) => void mudarRoleta(roleta)}
            pedir={pedir}
          />
        </section>
        {conta.tipo !== 'conectada' && !sorteio.teste ? (
          // O login caiu no meio do sorteio: o controle continua ao lado enquanto ele é refeito.
          <Conexao qual="streamer" conta={conta} pedir={pedir} />
        ) : (
          <Participantes sorteio={sorteio} portaria={portaria} pedir={pedir} />
        )}
      </main>
    )
  }

  if (conta.tipo !== 'conectada') {
    return (
      <main className="sozinha">
        <Conexao qual="streamer" conta={conta} pedir={pedir} testar={testar} />
      </main>
    )
  }

  return (
    <main>
      <section className="controle" aria-label={bloco ? 'Registrar no bloco' : 'Iniciar bloco'}>
        {bloco ? (
          <>
            <div className="opcoes modo" role="group" aria-label="O que fazer agora">
              {(['sorteio', 'disputa'] as const).map((valor) => (
                <label key={valor}>
                  <input
                    type="radio"
                    name="modo"
                    checked={modo === valor}
                    onChange={() => setModo(valor)}
                  />
                  <span>{valor === 'sorteio' ? 'Sorteio' : 'Disputa externa'}</span>
                </label>
              ))}
            </div>
            <div hidden={modo !== 'sorteio'}>
              <FormularioDoSorteio
                rascunho={rascunho}
                atalhos={atalhos}
                editar={editar}
                pedir={pedir}
              />
            </div>
            <div hidden={modo !== 'disputa'}>
              <FormularioDeVitorias idDoBloco={bloco.id} atalhos={atalhos} pedir={pedir} />
            </div>
          </>
        ) : (
          <div className="formulario">
            <h2>Comece o bloco de hoje</h2>
            <p className="apoio">
              Os sorteios e as disputas ficam registrados em {descreverData(lerDia(Date.now()))},
              mesmo que a live passe da meia-noite.
            </p>
            <button
              className="principal grande"
              onClick={() => void pedir(window.pokeroleta.iniciarBloco())}
            >
              Iniciar bloco
            </button>
            <button onClick={testar}>Testar a roleta</button>
          </div>
        )}
      </section>
      <div className="preparo">
        <Regras rascunho={rascunho} editar={editar} />
      </div>
    </main>
  )
}
