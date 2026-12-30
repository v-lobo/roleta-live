import type { EstadoDaAtualizacao } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

/** Fica nas Configurações. Com um bloco aberto, é o único lugar que fala de atualização. */
export function VersaoDoPrograma({
  versao,
  atualizacao,
  comBloco,
  pedir
}: {
  versao: string
  atualizacao: EstadoDaAtualizacao
  comBloco: boolean
  pedir: Pedir
}) {
  const { tipo } = atualizacao
  return (
    <section>
      <h2>Versão do programa</h2>
      <div className="quem-fala">
        <span>
          PokeRoleta <strong>{versao}</strong>
        </span>
        {tipo === 'pronta' && !comBloco && <BotaoDeAtualizar pedir={pedir} />}
        {(tipo === 'em-dia' || tipo === 'falhou' || tipo === 'procurando') && (
          <button
            disabled={tipo === 'procurando'}
            onClick={() => void pedir(window.pokeroleta.procurarAtualizacao())}
          >
            Procurar atualização
          </button>
        )}
        <p className={tipo === 'falhou' ? 'aviso' : 'apoio'} role="status">
          {descrever(atualizacao, comBloco)}
        </p>
      </div>
    </section>
  )
}

/** Aparece em qualquer tela, mas nunca durante um bloco ou um sorteio. */
export function AvisoDeAtualizacao({ versao, pedir }: { versao: string; pedir: Pedir }) {
  return (
    <p className="barra" role="status">
      <strong>Versão {versao} pronta.</strong>
      <span>Ela será instalada quando você fechar o programa.</span>
      <BotaoDeAtualizar pedir={pedir} />
    </p>
  )
}

function BotaoDeAtualizar({ pedir }: { pedir: Pedir }) {
  return (
    <button onClick={() => void pedir(window.pokeroleta.instalarAtualizacao())}>
      Atualizar agora
    </button>
  )
}

function descrever(atualizacao: EstadoDaAtualizacao, comBloco: boolean): string {
  switch (atualizacao.tipo) {
    case 'desligada':
      return 'As atualizações só funcionam no programa instalado.'
    case 'procurando':
      return 'Procurando uma versão nova…'
    case 'em-dia':
      return 'Esta é a versão mais nova.'
    case 'encontrada':
      return `A versão ${atualizacao.versao} será baixada depois que o bloco for encerrado.`
    case 'baixando':
      return `Baixando a versão ${atualizacao.versao}: ${atualizacao.porcento}%`
    case 'pronta':
      return comBloco
        ? `A versão ${atualizacao.versao} está pronta e espera o bloco ser encerrado.`
        : `A versão ${atualizacao.versao} será instalada quando você fechar o programa.`
    case 'falhou':
      return atualizacao.motivo
  }
}
