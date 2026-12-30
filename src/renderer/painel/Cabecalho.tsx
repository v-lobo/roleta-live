import type { EstadoDaConta, EstadoDoChat } from '../../compartilhado/painel'
import type { Pedir } from './Painel'

const CHAT: Record<EstadoDoChat['tipo'], { texto: string; sinal: string }> = {
  parado: { texto: 'Chat desligado', sinal: 'neutro' },
  conectando: { texto: 'Conectando ao chat', sinal: 'espera' },
  conectado: { texto: 'Lendo o chat', sinal: 'bom' },
  reconectando: { texto: 'Reconectando ao chat', sinal: 'espera' },
  recusado: { texto: 'Sem acesso ao chat', sinal: 'ruim' }
}

export type Aba = 'bloco' | 'lista' | 'configuracoes'

const ABAS: { valor: Aba; nome: string }[] = [
  { valor: 'bloco', nome: 'Bloco' },
  { valor: 'lista', nome: 'Lista' },
  { valor: 'configuracoes', nome: 'Configurações' }
]

export function Cabecalho({
  conta,
  chat,
  aba,
  mudarDeAba,
  pedir
}: {
  conta: EstadoDaConta
  chat: EstadoDoChat
  aba: Aba
  mudarDeAba: (aba: Aba) => void
  pedir: Pedir
}) {
  const { texto, sinal } = CHAT[chat.tipo]
  return (
    <header>
      <h1>
        <span className="pokebola" aria-hidden="true" />
        PokeRoleta
      </h1>
      <nav aria-label="Telas">
        {ABAS.map(({ valor, nome }) => (
          <button
            key={valor}
            aria-current={aba === valor ? 'page' : undefined}
            onClick={() => mudarDeAba(valor)}
          >
            {nome}
          </button>
        ))}
      </nav>
      {conta.tipo === 'conectada' && (
        <div className="situacao">
          <span className={`sinal ${sinal}`} role="status">
            {texto}
          </span>
          <strong>{conta.usuario.nome}</strong>
          <button
            className="discreto"
            onClick={() => void pedir(window.pokeroleta.desconectarConta('streamer'))}
          >
            Desconectar
          </button>
        </div>
      )}
      {'motivo' in chat && <p className="motivo">{chat.motivo}</p>}
    </header>
  )
}
