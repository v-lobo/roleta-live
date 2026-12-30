import type { Sorteio } from '../../compartilhado/sorteio'

export function Participantes({ sorteio }: { sorteio: Sorteio | null }) {
  const participantes = sorteio?.participantes ?? []
  const sorteado = sorteio?.fase.tipo === 'sorteado' ? sorteio.fase.sorteado.id : null

  return (
    <section className="participantes" aria-label="Participantes">
      <h2>
        Participantes <span className="total">{participantes.length}</span>
      </h2>
      {participantes.length > 0 ? (
        <ul>
          {participantes.map((p) => (
            <li key={p.id} className={p.id === sorteado ? 'sorteado' : undefined}>
              <span>{p.nome}</span>
              {p.sub && <span className="selo">Sub</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="vazio">
          {sorteio
            ? `Quem digitar ${sorteio.palavraChave} no chat aparece aqui.`
            : 'Abra um sorteio para os viewers começarem a entrar.'}
        </p>
      )}
    </section>
  )
}
