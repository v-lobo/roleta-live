import type { EstadoDaConta, QualConta } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

const TEXTOS: Record<QualConta, { titulo: string; motivo: string; conferir: string }> = {
  streamer: {
    titulo: 'Conecte a conta do canal',
    motivo:
      'O PokeRoleta lê o chat dessa conta para saber quem entrou no sorteio. A senha é digitada só no site da Twitch.',
    conferir: 'Confira se o site mostra este código e se você está na conta do canal.'
  },
  bot: {
    titulo: 'Conecte a conta do bot',
    motivo:
      'Crie uma conta comum na Twitch com o nome que quiser para o bot e conecte-a aqui. A senha é digitada só no site da Twitch.',
    conferir:
      'Entre na Twitch com a conta do bot, não com a do canal. O jeito mais fácil é copiar o link e abrir em uma janela anônima.'
  }
}

export function Conexao({
  qual,
  conta,
  pedir,
  testar
}: {
  qual: QualConta
  conta: Exclude<EstadoDaConta, { tipo: 'conectada' }>
  pedir: Pedir
  /** Ausente quando já existe um sorteio na tela. */
  testar?: () => void
}) {
  const { titulo, motivo, conferir } = TEXTOS[qual]

  if (conta.tipo === 'aguardando') {
    return (
      <section className="conexao">
        <h2>Autorize no site da Twitch</h2>
        <p>{conferir}</p>
        <output className="codigo">{conta.codigo}</output>
        <div className="botoes">
          <button
            className="principal"
            onClick={() => void pedir(window.pokeroleta.abrirPaginaDeLogin(qual))}
          >
            Abrir a Twitch
          </button>
          <button onClick={() => void pedir(window.pokeroleta.copiar(conta.endereco))}>
            Copiar link
          </button>
          <button
            className="discreto"
            onClick={() => void pedir(window.pokeroleta.cancelarLogin(qual))}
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
        {conta.tipo === 'expirada' ? `O login de ${conta.usuario.nome} expirou` : titulo}
      </h2>
      <p>{motivo}</p>
      {conta.tipo === 'desconectada' && conta.aviso && <p className="aviso">{conta.aviso}</p>}
      <div className="botoes">
        <button
          className="principal"
          onClick={() => void pedir(window.pokeroleta.conectarConta(qual))}
        >
          {qual === 'bot' ? 'Conectar o bot' : 'Conectar com a Twitch'}
        </button>
        {testar && (
          <button className="discreto" onClick={testar}>
            Testar a roleta sem conectar
          </button>
        )}
      </div>
    </section>
  )
}
