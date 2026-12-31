import { useCallback, useEffect, useState } from 'react'
import type { EstadoDoPainel, Resposta } from '../../compartilhado/painel'
import { lerDia } from '../../compartilhado/vitorias'
import { Cabecalho, type Aba } from './Cabecalho'
import { Configuracoes } from './Configuracoes'
import { FonteDoObs } from './FonteDoObs'
import { Historico } from './Historico'
import { Lista } from './Lista'
import { Rankings } from './Rankings'
import { Sprites } from './Sprites'
import { TelaDoBloco } from './TelaDoBloco'
import { AvisoDeAtualizacao } from './VersaoDoPrograma'
import { Viewers } from './Viewers'

/** Mostra o erro, se houver, e diz se o pedido deu certo. */
export type Pedir = (acao: Promise<Resposta>) => Promise<boolean>

export function Painel() {
  const [estado, setEstado] = useState<EstadoDoPainel | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aba, setAba] = useState<Aba>('bloco')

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

  const mudarDeAba = (nova: Aba) => {
    setErro(null)
    setAba(nova)
  }

  if (!estado) return null
  const { atualizacao } = estado

  return (
    <div className="painel">
      <Cabecalho
        conta={estado.conta}
        chat={estado.chat}
        aba={aba}
        mudarDeAba={mudarDeAba}
      />
      {erro && (
        <div className="erro" role="alert">
          <span>{erro}</span>
          <button className="discreto" onClick={() => setErro(null)}>
            Fechar
          </button>
        </div>
      )}
      {atualizacao.tipo === 'pronta' && !estado.bloco && !estado.sorteio && (
        <AvisoDeAtualizacao versao={atualizacao.versao} pedir={pedir} />
      )}
      <TelaDoBloco
        estado={estado}
        oculta={aba !== 'bloco'}
        pedir={pedir}
        abrirLista={() => mudarDeAba('lista')}
        abrirConfiguracoes={() => mudarDeAba('configuracoes')}
      />
      {aba === 'lista' && (
        <Lista versao={estado.versaoDosDados} atalhos={estado.atalhos} pedir={pedir} />
      )}
      {aba === 'rankings' && (
        <Rankings
          versao={estado.versaoDosDados}
          hoje={estado.bloco?.data ?? lerDia(Date.now())}
          monstros={estado.monstros}
        />
      )}
      {aba === 'historico' && <Historico versao={estado.versaoDosDados} />}
      {aba === 'viewers' && <Viewers estado={estado} pedir={pedir} />}
      {aba === 'configuracoes' && <Configuracoes estado={estado} pedir={pedir} />}
      {aba === 'sprites' && (
        <Sprites
          monstros={estado.monstros}
          comSorteio={estado.sorteio !== null}
          trocaPeloChat={estado.trocaPeloChat}
          quemFala={estado.mensagens.quemFala}
          pedir={pedir}
        />
      )}
      <FonteDoObs servidor={estado.servidor} visivel={estado.telaVisivel} pedir={pedir} />
    </div>
  )
}
