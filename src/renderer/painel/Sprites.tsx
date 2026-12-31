import { useState, type FormEvent } from 'react'
import type { QuemFala } from '../../compartilhado/mensagens'
import { acharIniciais, type EstadoDosMonstros } from '../../compartilhado/monstros'
import { descreverMomento } from '../../compartilhado/vitorias'
import { GradeDeSprites } from './GradeDeSprites'
import type { Pedir } from './Painel'
import { TrocaPeloChat } from './TrocaPeloChat'

export function Sprites({
  monstros,
  comSorteio,
  trocaPeloChat,
  quemFala,
  pedir
}: {
  monstros: EstadoDosMonstros
  comSorteio: boolean
  trocaPeloChat: boolean
  quemFala: QuemFala
  pedir: Pedir
}) {
  const { emUso, andamento } = monstros
  const { nomes, importadosEm } = emUso
  const iniciais = acharIniciais(nomes)
  const [pasta, setPasta] = useState(monstros.pasta)

  const procurar = async () => {
    const escolhida = await window.pokeroleta.procurarPasta(pasta)
    if (escolhida) setPasta(escolhida)
  }
  const importar = (evento: FormEvent) => {
    evento.preventDefault()
    void pedir(window.pokeroleta.importarMonstros(pasta))
  }

  return (
    <main className="sprites">
      <section>
        <h2>Importar sprites</h2>
        <form onSubmit={importar}>
          <input
            aria-label="Pasta dos sprites"
            placeholder="C:\monstros\grande"
            spellCheck={false}
            value={pasta}
            onChange={(e) => setPasta(e.target.value)}
          />
          <button type="button" onClick={() => void procurar()}>
            Procurar…
          </button>
          <button
            className="principal"
            disabled={!pasta.trim() || andamento !== null || comSorteio}
          >
            Importar
          </button>
        </form>
        {comSorteio && <p className="aviso">Encerre o sorteio para importar.</p>}
        <p className="apoio">
          Informe a pasta com os sprites em <code>.webp</code>, com o número do monstro no nome:{' '}
          <code>1.webp</code>, <code>2.webp</code>… Cada importação troca todos os sprites em uso.
        </p>
        {andamento && (
          <div className="importando" role="status">
            <progress
              aria-label="Sprites importados"
              max={andamento.total || 1}
              value={andamento.feitos}
            />
            <span>
              Importando {andamento.feitos} de {andamento.total}…
            </span>
          </div>
        )}
      </section>

      <TrocaPeloChat liberada={trocaPeloChat} quemFala={quemFala} pedir={pedir} />

      <section>
        <h2>
          Em uso <span className="total">{nomes.length}</span>
        </h2>
        <p className="apoio">
          {importadosEm === null
            ? 'Os sprites que vêm com o programa.'
            : `Importados em ${descreverMomento(importadosEm)}.`}{' '}
          Cada viewer começa com o {listarNomes(iniciais.map((i) => nomes[i - 1] ?? ''))}, ao acaso.
          Para trocar o de alguém, use a aba Viewers.
        </p>
        <GradeDeSprites rotulo="Sprites em uso" emUso={emUso} marcados={iniciais} />
      </section>
    </main>
  )
}

/** Como "1, 4 ou 7". */
function listarNomes(nomes: string[]): string {
  return new Intl.ListFormat('pt-BR', { type: 'disjunction' }).format(nomes)
}
