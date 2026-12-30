import { useCallback, useEffect, useState } from 'react'
import type { EstadoDoPainel, Resposta } from '../../compartilhado/painel'
import { Cabecalho } from './Cabecalho'
import { Conexao } from './Conexao'
import { FonteDoObs } from './FonteDoObs'
import { FormularioDoSorteio, RASCUNHO_INICIAL } from './FormularioDoSorteio'
import { Participantes } from './Participantes'
import { SorteioAberto } from './SorteioAberto'

export function Painel() {
  const [estado, setEstado] = useState<EstadoDoPainel | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  // Fica aqui para o próximo sorteio já abrir com os valores do anterior.
  const [rascunho, setRascunho] = useState(RASCUNHO_INICIAL)

  useEffect(() => {
    const cancelar = window.pokeroleta.aoMudar(setEstado)
    // Um aviso pode chegar antes desta leitura, e ele é sempre mais novo.
    void window.pokeroleta.lerEstado().then((lido) => setEstado((atual) => atual ?? lido))
    return cancelar
  }, [])

  const pedir = useCallback(async (acao: Promise<Resposta>) => {
    const resposta = await acao
    setErro(resposta.ok ? null : resposta.erro)
  }, [])

  if (!estado) return null
  const { conta, chat, servidor, sorteio } = estado

  return (
    <div className="painel">
      <Cabecalho conta={conta} chat={chat} pedir={pedir} />
      {erro && (
        <div className="erro" role="alert">
          <span>{erro}</span>
          <button className="discreto" onClick={() => setErro(null)}>
            Fechar
          </button>
        </div>
      )}
      <main>
        {conta.tipo !== 'conectada' && !sorteio ? (
          <Conexao conta={conta} pedir={pedir} />
        ) : (
          <>
            <section className="controle" aria-label="Sorteio">
              {sorteio ? (
                <SorteioAberto sorteio={sorteio} pedir={pedir} />
              ) : (
                <FormularioDoSorteio rascunho={rascunho} aoEditar={setRascunho} pedir={pedir} />
              )}
            </section>
            <Participantes sorteio={sorteio} />
          </>
        )}
      </main>
      <FonteDoObs servidor={servidor} pedir={pedir} />
    </div>
  )
}

export type Pedir = (acao: Promise<Resposta>) => Promise<void>
