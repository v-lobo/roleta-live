import type { EstadoDaConta } from '../../compartilhado/painel'
import { REGRAS_INICIAIS, type ConfiguracaoDoSorteio } from '../../compartilhado/sorteio'
import type { Pedir } from './Painel'

const DEMONSTRACAO: ConfiguracaoDoSorteio = {
  palavraChave: '!pokebola',
  premio: { tipo: 'moeda', moeda: 'KK', quantia: 5 },
  regras: REGRAS_INICIAIS
}

export function Conexao({
  conta,
  pedir
}: {
  conta: Exclude<EstadoDaConta, { tipo: 'conectada' }>
  pedir: Pedir
}) {
  if (conta.tipo === 'aguardando') {
    return (
      <section className="conexao">
        <h2>Autorize no site da Twitch</h2>
        <p>Confira se o site mostra este código e se você está na conta do canal.</p>
        <output className="codigo">{conta.codigo}</output>
        <div className="botoes">
          <button
            className="principal"
            onClick={() => void pedir(window.pokeroleta.abrirPaginaDeLogin())}
          >
            Abrir a Twitch
          </button>
          <button onClick={() => void pedir(window.pokeroleta.copiar(conta.endereco))}>
            Copiar link
          </button>
          <button
            className="discreto"
            onClick={() => void pedir(window.pokeroleta.cancelarLogin())}
          >
            Cancelar
          </button>
        </div>
        <p className="apoio">Esta tela muda sozinha assim que você autorizar.</p>
      </section>
    )
  }

  return (
    <section className="conexao">
      <h2>
        {conta.tipo === 'expirada'
          ? `O login de ${conta.usuario.nome} expirou`
          : 'Conecte a conta do canal'}
      </h2>
      <p>
        O PokeRoleta lê o chat dessa conta para saber quem entrou no sorteio. A senha é digitada só
        no site da Twitch.
      </p>
      {conta.tipo === 'desconectada' && conta.aviso && <p className="aviso">{conta.aviso}</p>}
      <div className="botoes">
        <button
          className="principal"
          onClick={() => void pedir(window.pokeroleta.conectarConta())}
        >
          Conectar com a Twitch
        </button>
        {conta.tipo === 'desconectada' && (
          <button
            className="discreto"
            onClick={() => void pedir(window.pokeroleta.testarSorteio(DEMONSTRACAO, 30))}
          >
            Testar a roleta sem conectar
          </button>
        )}
      </div>
    </section>
  )
}
