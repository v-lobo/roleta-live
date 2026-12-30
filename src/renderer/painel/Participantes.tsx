import { useState } from 'react'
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
  const [busca, setBusca] = useState('')
  const nick = busca.trim().replace(/^@/, '').toLowerCase()
  const achar = <Pessoa extends { nome: string }>(pessoas: Pessoa[]) =>
    nick ? pessoas.filter(({ nome }) => nome.toLowerCase().includes(nick)) : pessoas
  const achados = achar(participantes)
  // A busca também responde por que alguém não entrou.
  const barradosAchados = achar(barrados)

  return (
    <section
      className={`participantes ${nick && achados.length === 0 ? 'sem-achados' : ''}`}
      aria-label="Participantes"
    >
      <div className="topo-dos-participantes">
        <h2>
          Participantes{' '}
          <span className="total">
            {nick ? `${achados.length} de ${participantes.length}` : participantes.length}
          </span>
          {conferindo > 0 && <span className="conferindo">conferindo {conferindo}</span>}
        </h2>
        {(participantes.length > 0 || barrados.length > 0) && (
          <input
            type="search"
            aria-label="Buscar participante"
            placeholder="Buscar nick"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        )}
      </div>
      {achados.length > 0 ? (
        <ul>
          {achados.map((p) => (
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
        <p className="apoio">
          {nick && participantes.length > 0
            ? `Nenhum participante com "${busca.trim()}" no nick.`
            : `Quem digitar ${sorteio.palavraChave} no chat aparece aqui.`}
        </p>
      )}
      {barradosAchados.length > 0 && (
        // Enquanto ninguém entrou, ou quando a busca acha alguém aqui, o motivo já fica à vista.
        <details open={participantes.length === 0 || nick !== ''}>
          <summary>
            {barradosAchados.length === 1
              ? '1 pessoa não entrou'
              : `${barradosAchados.length} pessoas não entraram`}
          </summary>
          <ul>
            {barradosAchados.map(({ id, nome, motivo }) => (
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
