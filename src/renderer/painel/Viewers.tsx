import { useEffect, useState, type FormEvent } from 'react'
import { acharMonstro } from '../../compartilhado/monstros'
import type { EstadoDoPainel } from '../../compartilhado/painel'
import { MAXIMO_DE_TOKENS, type ViewerConhecido } from '../../compartilhado/viewers'
import { descreverData, descreverTotal, estaVazio, lerDia } from '../../compartilhado/vitorias'
import { Monstro } from '../pixels/Monstro'
import { GradeDeSprites } from './GradeDeSprites'
import { Vitorias } from './Historico'
import type { Pedir } from './Painel'
import { useConsulta } from './useConsulta'

/** Depois de muitas lives são milhares. Quem não aparece é achado pela busca. */
const MAXIMO_NA_TELA = 100

export function Viewers({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const [busca, setBusca] = useState('')
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const viewers = useConsulta(
    () => window.pokeroleta.listarViewers(),
    [estado.versaoDosDados, estado.versaoDosViewers, estado.sorteio?.participantes.length]
  )
  // Quem chega ao chat entra no começo da lista e, sem isto, tomaria o lugar da ficha aberta.
  const primeiro = viewers?.[0]?.id ?? null
  useEffect(() => setEscolhido((atual) => atual ?? primeiro), [primeiro])

  if (!viewers) return <main className="sozinha" />
  if (viewers.length === 0) {
    return (
      <main className="sozinha">
        <p className="vazio">Quem escrever no chat com o PokeRoleta aberto aparece aqui.</p>
      </main>
    )
  }

  const nick = busca.trim().replace(/^@/, '').toLowerCase()
  const achados = viewers.filter(({ nome }) => nome.toLowerCase().includes(nick))
  const aberto = achados.find(({ id }) => id === escolhido) ?? achados[0]

  return (
    <main className="viewers">
      <section aria-label="Todos os viewers">
        <h2>
          Viewers{' '}
          <span className="total">
            {nick ? `${achados.length} de ${viewers.length}` : viewers.length}
          </span>
        </h2>
        <input
          type="search"
          aria-label="Buscar viewer"
          placeholder="Buscar nick"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {achados.length === 0 && (
          <p className="apoio">Nenhum viewer com "{busca.trim()}" no nick.</p>
        )}
        <ul>
          {achados.slice(0, MAXIMO_NA_TELA).map((viewer) => (
            <li key={viewer.id}>
              <button
                aria-current={viewer.id === aberto?.id ? 'true' : undefined}
                onClick={() => setEscolhido(viewer.id)}
              >
                <Monstro viewer={viewer.id} monstros={estado.monstros} />
                <span className="nome">{viewer.nome}</span>
                {viewer.sub && <span className="selo">Sub</span>}
              </button>
            </li>
          ))}
        </ul>
        {achados.length > MAXIMO_NA_TELA && (
          <p className="apoio">
            Aqui estão os {MAXIMO_NA_TELA} que apareceram por último. Os outros estão na busca.
          </p>
        )}
      </section>
      {aberto && <Ficha key={aberto.id} viewer={aberto} estado={estado} pedir={pedir} />}
    </main>
  )
}

function Ficha({
  viewer,
  estado,
  pedir
}: {
  viewer: ViewerConhecido
  estado: EstadoDoPainel
  pedir: Pedir
}) {
  const { id, nome, sub } = viewer
  const { emUso, trocas } = estado.monstros
  const [trocando, setTrocando] = useState(false)
  const perfil = useConsulta(() => window.pokeroleta.lerPerfil(id), [id, estado.versaoDosDados])
  const posicao = acharMonstro(id, emUso.nomes, trocas)

  const trocar = async (sprite: string | null) => {
    if (await pedir(window.pokeroleta.trocarMonstro(id, sprite))) setTrocando(false)
  }

  return (
    <section className="ficha" aria-label={`Ficha de ${nome}`}>
      <div className="topo-da-ficha">
        <Monstro viewer={id} monstros={estado.monstros} />
        <div>
          <h2>
            {nome} {sub && <span className="selo">Sub</span>}{' '}
            {estado.bloqueados.some((conta) => conta.id === id) && (
              <span className="selo">Bloqueado</span>
            )}
          </h2>
          <p className="apoio">
            Sprite {emUso.nomes[posicao - 1]}
            {trocas[id] === undefined ? ', o inicial' : ', trocado'}
          </p>
          <div className="botoes">
            <button aria-expanded={trocando} onClick={() => setTrocando(!trocando)}>
              {trocando ? 'Cancelar' : 'Trocar sprite'}
            </button>
            {trocas[id] !== undefined && (
              <button onClick={() => void trocar(null)}>Voltar ao inicial</button>
            )}
          </div>
        </div>
      </div>

      {trocando ? (
        <GradeDeSprites
          rotulo={`Sprites para ${nome}`}
          emUso={emUso}
          marcados={[posicao]}
          escolher={(sprite) => void trocar(sprite)}
        />
      ) : (
        <>
          <dl>
            <Dado nome="Primeira vez">{descreverDia(viewer.primeiraVezEm)}</Dado>
            <Dado nome="Última vez">{descreverDia(viewer.ultimaVezEm)}</Dado>
            <Dado nome="Dias na live">{viewer.dias || '–'}</Dado>
            {/* Quem venceu antes de o programa contar as participações não tem esse número. */}
            <Dado nome="Sorteios em que entrou">{viewer.sorteios || '–'}</Dado>
            <Dado nome="Sorteios vencidos">{viewer.sorteiosVencidos}</Dado>
            <Dado nome="Vezes que escapou">{viewer.fugas}</Dado>
            <Dado nome="Disputas vencidas">{viewer.disputasVencidas}</Dado>
            <Dado nome="Ganhou">{perfil ? descreverTotal(perfil.ganho) : 'Nada ainda'}</Dado>
            <Dado nome="Falta enviar">
              {perfil && !estaVazio(perfil.pendente) ? descreverTotal(perfil.pendente) : 'Nada'}
            </Dado>
          </dl>
          <Tokens key={viewer.tokens} viewer={viewer} pedir={pedir} />
          {perfil && <Vitorias vitorias={perfil.vitorias} />}
        </>
      )}
    </section>
  )
}

/** Tudo pode ser feito pelo chat. Aqui dá para conferir e corrigir. */
function Tokens({ viewer, pedir }: { viewer: ViewerConhecido; pedir: Pedir }) {
  const [tokens, setTokens] = useState(String(viewer.tokens))
  const mudou = tokens.trim() !== '' && Number(tokens) !== viewer.tokens

  const gravar = (evento: FormEvent) => {
    evento.preventDefault()
    void pedir(window.pokeroleta.mudarTokens(viewer.id, Number(tokens)))
  }

  return (
    <form className="tokens" onSubmit={gravar}>
      <label>
        Tokens para trocar de sprite{' '}
        <input
          type="number"
          min={0}
          max={MAXIMO_DE_TOKENS}
          value={tokens}
          onChange={(e) => setTokens(e.target.value)}
        />
      </label>
      {mudou && <button>Gravar</button>}
    </form>
  )
}

function descreverDia(instante: number | null): string {
  return instante === null ? '–' : descreverData(lerDia(instante))
}

function Dado({ nome, children }: { nome: string; children: string | number }) {
  return (
    <div>
      <dt>{nome}</dt>
      <dd>{children}</dd>
    </div>
  )
}
