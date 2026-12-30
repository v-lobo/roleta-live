import type { Barrado, Portaria } from '../../compartilhado/painel'
import {
  calcularPeso,
  descreverChance,
  somarPesos,
  type Sorteio
} from '../../compartilhado/sorteio'
import type { Pedir } from './Painel'

const MOTIVOS: Record<Barrado['motivo'], string> = {
  'nao-e-sub': 'não é sub',
  'venceu-no-bloco': 'já venceu neste bloco',
  'nao-segue': 'não segue o canal',
  'follow-recente': 'segue há pouco tempo',
  'sem-conferencia': 'não deu para conferir o follow',
  'dono-do-canal': 'é a conta do canal',
  moderador: 'é da moderação',
  bloqueado: 'está na lista de bloqueados',
  bot: 'é a conta do bot'
}

export function Participantes({
  sorteio,
  portaria,
  pedir
}: {
  sorteio: Sorteio
  portaria: Portaria
  pedir: Pedir
}) {
  const { participantes, regras } = sorteio
  const { conferindo, barrados } = portaria
  const total = somarPesos(participantes, regras)

  return (
    <section className="participantes" aria-label="Participantes">
      <h2>
        Participantes <span className="total">{participantes.length}</span>
        {conferindo > 0 && <span className="conferindo">conferindo {conferindo}</span>}
      </h2>
      {participantes.length > 0 ? (
        <ul>
          {participantes.map((p) => (
            <li key={p.id}>
              <span className="nome">{p.nome}</span>
              {p.sub && <span className="selo">Sub</span>}
              <span className="chance">{descreverChance(calcularPeso(p, regras) / total)}</span>
              <span className="acoes">
                <button
                  className="discreto"
                  aria-label={`Remover ${p.nome}`}
                  onClick={() => void pedir(window.pokeroleta.removerParticipante(p.id))}
                >
                  Remover
                </button>
                {!sorteio.teste && (
                  <button
                    className="discreto"
                    aria-label={`Bloquear ${p.nome}`}
                    onClick={() =>
                      void pedir(window.pokeroleta.bloquearConta({ id: p.id, nome: p.nome }))
                    }
                  >
                    Bloquear
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="apoio">Quem digitar {sorteio.palavraChave} no chat aparece aqui.</p>
      )}
      {barrados.length > 0 && (
        // Enquanto ninguém entrou, o motivo já fica à vista.
        <details open={participantes.length === 0}>
          <summary>
            {barrados.length === 1
              ? '1 pessoa não entrou'
              : `${barrados.length} pessoas não entraram`}
          </summary>
          <ul>
            {barrados.map(({ id, nome, motivo }) => (
              <li key={id}>
                <span className="nome">{nome}</span>
                <span className="chance">{MOTIVOS[motivo]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
