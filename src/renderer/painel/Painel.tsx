import { useCallback, useEffect, useState } from 'react'
import type { EstadoDoPainel, Resposta } from '../../compartilhado/painel'
import { Bloqueados } from './Bloqueados'
import { Cabecalho } from './Cabecalho'
import { Conexao } from './Conexao'
import { FonteDoObs } from './FonteDoObs'
import { FormularioDoSorteio, type Editar } from './FormularioDoSorteio'
import { Participantes } from './Participantes'
import { criarRascunho, type Rascunho } from './rascunho'
import { Regras } from './Regras'
import { SorteioAberto } from './SorteioAberto'

/** Mostra o erro, se houver, e diz se o pedido deu certo. */
export type Pedir = (acao: Promise<Resposta>) => Promise<boolean>

export function Painel() {
  const [estado, setEstado] = useState<EstadoDoPainel | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    const cancelar = window.pokeroleta.aoMudar(setEstado)
    // Um aviso pode chegar antes desta leitura, e ele é sempre mais novo.
    void window.pokeroleta.lerEstado().then((lido) => setEstado((atual) => atual ?? lido))
    return cancelar
  }, [])

  const pedir = useCallback<Pedir>(async (acao) => {
    const resposta = await acao
    setErro(resposta.ok ? null : resposta.erro)
    return resposta.ok
  }, [])

  if (!estado) return null

  return (
    <div className="painel">
      <Cabecalho conta={estado.conta} chat={estado.chat} pedir={pedir} />
      {erro && (
        <div className="erro" role="alert">
          <span>{erro}</span>
          <button className="discreto" onClick={() => setErro(null)}>
            Fechar
          </button>
        </div>
      )}
      <Principal estado={estado} pedir={pedir} />
      <FonteDoObs servidor={estado.servidor} pedir={pedir} />
    </div>
  )
}

function Principal({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { conta, chat, sorteio, portaria, bloqueados } = estado
  // Fica aqui, e não no formulário, para sobreviver enquanto um sorteio está aberto.
  const [rascunho, setRascunho] = useState<Rascunho>(() => criarRascunho(estado.ultimaConfiguracao))
  const editar = useCallback<Editar>(
    (mudanca) => setRascunho((atual) => ({ ...atual, ...mudanca })),
    []
  )

  if (!sorteio) {
    if (conta.tipo !== 'conectada') {
      return (
        <main className="sozinha">
          <Conexao conta={conta} pedir={pedir} />
        </main>
      )
    }
    return (
      <main>
        <section className="controle" aria-label="Sorteio">
          <FormularioDoSorteio rascunho={rascunho} editar={editar} pedir={pedir} />
        </section>
        <div className="preparo">
          <Regras rascunho={rascunho} editar={editar} />
          <Bloqueados bloqueados={bloqueados} pedir={pedir} />
        </div>
      </main>
    )
  }

  return (
    <main>
      <section className="controle" aria-label="Sorteio">
        <SorteioAberto sorteio={sorteio} chat={chat} pedir={pedir} />
      </section>
      {conta.tipo !== 'conectada' && !sorteio.teste ? (
        // O login caiu no meio do sorteio: o controle continua ao lado enquanto ele é refeito.
        <Conexao conta={conta} pedir={pedir} />
      ) : (
        <Participantes sorteio={sorteio} portaria={portaria} pedir={pedir} />
      )}
    </main>
  )
}
