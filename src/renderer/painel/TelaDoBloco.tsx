import { useCallback, useState } from 'react'
import { acharQuemFala, explicarSilencio } from '../../compartilhado/mensagens'
import type { EstadoDoPainel } from '../../compartilhado/painel'
import {
  REGRAS_INICIAIS,
  type ConfiguracaoDoSorteio,
  type TipoDeRoleta
} from '../../compartilhado/sorteio'
import { descreverData, descreverHora, lerDia, type Bloco } from '../../compartilhado/vitorias'
import { AjustesDaRoleta } from './AjustesDaRoleta'
import { BotaoComPergunta } from './BotaoComPergunta'
import { Conexao } from './Conexao'
import { FormularioDeVitorias } from './FormularioDeVitorias'
import { FormularioDoSorteio, type Editar } from './FormularioDoSorteio'
import { Opcoes } from './Opcoes'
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

type Modo = 'sorteio' | 'disputa'

const MODOS: { valor: Modo; nome: string }[] = [
  { valor: 'sorteio', nome: 'Sorteio' },
  { valor: 'disputa', nome: 'Disputa externa' }
]

export function TelaDoBloco({
  estado,
  oculta,
  pedir,
  abrirLista,
  resolverMensagens
}: {
  estado: EstadoDoPainel
  /** A tela continua montada enquanto outra aparece, para não perder o que foi digitado. */
  oculta: boolean
  pedir: Pedir
  abrirLista: () => void
  /** Abre o lugar em que dá para acertar a conta que fala no chat. */
  resolverMensagens: () => void
}) {
  const { bloco, conta, bot, mensagens, falhaDaMensagem, sorteio } = estado
  const quemFala = acharQuemFala(mensagens.quemFala, bot) === 'bot' ? bot : conta
  const temOQueDizer =
    estado.trocaPeloChat || Object.values(mensagens.textos).some(({ ligada }) => ligada)
  // Sem a conta do canal, a tela inteira já pede para conectar.
  const semMensagens =
    conta.tipo === 'conectada' && temOQueDizer
      ? (explicarSilencio(quemFala) ?? falhaDaMensagem)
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
          <button onClick={resolverMensagens}>Resolver</button>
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
      <span>{bloco.sorteios === 1 ? '1 sorteio' : `${bloco.sorteios} sorteios`}</span>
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
  const { conta, chat, bloco, sorteio, portaria, atalhos, tela, volume } = estado
  // Fica aqui, e não no formulário, para sobreviver enquanto um sorteio está aberto.
  const [rascunho, setRascunho] = useState<RascunhoDeSorteio>(() =>
    criarRascunhoDeSorteio(estado.ultimaConfiguracao)
  )
  const [modo, setModo] = useState<Modo>('sorteio')
  const editar = useCallback<Editar>(
    (mudanca) => setRascunho((atual) => ({ ...atual, ...mudanca })),
    []
  )
  // O formulário acompanha, para o próximo sorteio já abrir com a mesma roleta.
  const mudarRoleta = async (roleta: TipoDeRoleta) => {
    if (await pedir(window.pokeroleta.mudarRoleta(roleta))) editar({ roleta })
  }
  const mudarChanceDosSubs = async (multiplicadorDeSub: number) => {
    if (!(await pedir(window.pokeroleta.mudarChanceDosSubs(multiplicadorDeSub)))) return
    setRascunho((atual) => ({ ...atual, regras: { ...atual.regras, multiplicadorDeSub } }))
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
            tela={tela}
            volume={volume}
            mudarRoleta={(roleta) => void mudarRoleta(roleta)}
            mudarChanceDosSubs={(multiplicador) => void mudarChanceDosSubs(multiplicador)}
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
            <Opcoes
              rotulo="O que fazer agora"
              className="modo"
              opcoes={MODOS}
              valor={modo}
              mudar={setModo}
            />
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
        <AjustesDaRoleta
          roleta={rascunho.roleta}
          tela={tela}
          volume={volume}
          mudarRoleta={(roleta) => editar({ roleta })}
          pedir={pedir}
        />
      </div>
    </main>
  )
}
