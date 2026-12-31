import { useState } from 'react'
import {
  ACONTECIMENTOS,
  acharQuemFala,
  explicarSilencio,
  MENSAGENS_INICIAIS,
  type Campo,
  type Mensagem
} from '../../compartilhado/mensagens'
import type { EstadoDoPainel, QualConta } from '../../compartilhado/painel'
import { Conexao } from './Conexao'
import { Opcoes } from './Opcoes'
import type { Pedir } from './Painel'

const QUEM_FALA: { valor: QualConta; nome: string }[] = [
  { valor: 'streamer', nome: 'Minha conta' },
  { valor: 'bot', nome: 'Conta do bot' }
]

const CAMPOS: Record<Campo, string> = {
  premio: 'o prêmio',
  palavra: 'a palavra-chave',
  nick: 'quem foi sorteado',
  chance: 'a chance que a pessoa tinha',
  prazo: 'os segundos para responder',
  vencedores: 'quem venceu'
}

export function MensagensDoChat({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { mensagens } = estado

  return (
    <section className="mensagens">
      <h2>Mensagens no chat</h2>
      <Opcoes
        rotulo="Quem fala no chat"
        opcoes={QUEM_FALA}
        valor={mensagens.quemFala}
        mudar={(quemFala) => void pedir(window.pokeroleta.mudarQuemFala(quemFala))}
      />
      <QuemEstaFalando estado={estado} pedir={pedir} />
      <p className="apoio">
        A mesma conta anuncia os sorteios e responde à troca de sprites. Desmarque abaixo o que não
        quiser anunciar.
      </p>

      {ACONTECIMENTOS.map(({ id, nome, campos }) => {
        const atual = mensagens.textos[id]
        return (
          <TextoDaMensagem
            // Um texto novo guardado, já sem espaços sobrando, substitui o que está no campo.
            key={`${id}:${atual.texto}`}
            nome={nome}
            campos={campos}
            original={MENSAGENS_INICIAIS.textos[id].texto}
            {...atual}
            gravar={(mudanca) => pedir(window.pokeroleta.mudarMensagem(id, mudanca))}
          />
        )
      })}
    </section>
  )
}

function QuemEstaFalando({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { conta, bot, falhaDaMensagem, mensagens } = estado
  const { quemFala } = mensagens
  const [enviada, setEnviada] = useState(false)
  const testar = async () => {
    setEnviada(false)
    setEnviada(await pedir(window.pokeroleta.testarMensagem()))
  }

  const quem = quemFala === 'bot' ? bot : conta
  const substituta = quemFala !== acharQuemFala(quemFala, bot) && !explicarSilencio(conta) && (
    <p className="apoio">Enquanto o bot não pode falar, as mensagens saem pela sua conta.</p>
  )
  if (quem.tipo !== 'conectada') {
    return (
      <>
        <Conexao qual={quemFala} conta={quem} pedir={pedir} />
        {substituta}
      </>
    )
  }

  const silencio = explicarSilencio(quem)
  return (
    <div className="quem-fala">
      {!silencio && (
        <p>
          As mensagens saem como <strong>{quem.usuario.nome}</strong>.
        </p>
      )}
      {substituta}
      {silencio ? (
        <>
          <p className="aviso">{silencio}</p>
          <button
            className="principal"
            onClick={() => void pedir(window.pokeroleta.conectarConta(quemFala))}
          >
            Autorizar na Twitch
          </button>
        </>
      ) : (
        <button onClick={() => void testar()}>Enviar mensagem de teste</button>
      )}
      {quemFala === 'bot' && (
        <button
          className="discreto"
          onClick={() => void pedir(window.pokeroleta.desconectarConta('bot'))}
        >
          Desconectar bot
        </button>
      )}
      {enviada && !silencio && !falhaDaMensagem && (
        <span className="enviado" role="status">
          Enviada
        </span>
      )}
      {!silencio && falhaDaMensagem && (
        <p className="aviso">A última mensagem não saiu. {falhaDaMensagem}</p>
      )}
      {quemFala === 'bot' && !silencio && (
        <p className="apoio">
          Para o chat não segurar as mensagens, torne o bot moderador: digite no chat{' '}
          <code>/mod {quem.usuario.login}</code>
        </p>
      )}
    </div>
  )
}

function TextoDaMensagem({
  nome,
  campos,
  original,
  ligada,
  texto,
  gravar
}: {
  nome: string
  campos: Campo[]
  original: string
  ligada: boolean
  texto: string
  gravar: (mudanca: Partial<Mensagem>) => Promise<boolean>
}) {
  const [rascunho, setRascunho] = useState(texto)
  const [recusado, setRecusado] = useState(false)

  const gravarTexto = async () => {
    if (rascunho.trim() !== texto) setRecusado(!(await gravar({ texto: rascunho })))
    else setRecusado(false)
  }

  return (
    <div className="mensagem">
      <label className="marcar">
        <input
          type="checkbox"
          checked={ligada}
          onChange={(e) => void gravar({ ligada: e.target.checked })}
        />
        {nome}
      </label>
      <textarea
        aria-label={`Mensagem: ${nome}`}
        aria-invalid={recusado}
        rows={2}
        maxLength={350}
        disabled={!ligada}
        value={rascunho}
        onChange={(e) => setRascunho(e.target.value)}
        onBlur={() => void gravarTexto()}
      />
      {ligada && (
        <p className="campos">
          {campos.map((campo) => (
            <span key={campo} title={`Vira ${CAMPOS[campo]}`}>{`{${campo}}`}</span>
          ))}
          {rascunho !== original && (
            <button className="discreto" onClick={() => void gravar({ texto: original })}>
              Voltar ao texto original
            </button>
          )}
        </p>
      )}
    </div>
  )
}
