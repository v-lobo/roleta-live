import { descreverMomento } from '../../compartilhado/vitorias'
import { BotaoComPergunta } from './BotaoComPergunta'
import type { Pedir } from './Painel'

export function ZerarRankings({ desde, pedir }: { desde: number | null; pedir: Pedir }) {
  return (
    <section aria-label="Rankings">
      <h2>Rankings</h2>
      <p className="apoio">
        {desde === null
          ? 'Somam todas as vitórias registradas.'
          : `Zerados em ${descreverMomento(desde)}. Só contam as vitórias depois disso.`}
      </p>
      <div className="botoes">
        <BotaoComPergunta
          rotulo="Zerar todos os rankings"
          pergunta="Zerar KK, DD, vitórias e o mural de especiais, em todos os períodos? O histórico e os prêmios a enviar continuam."
          sim="Zerar rankings"
          nao="Cancelar"
          agir={() => void pedir(window.pokeroleta.zerarRankings())}
        />
        {desde !== null && (
          <button onClick={() => void pedir(window.pokeroleta.restaurarRankings())}>
            Voltar a somar tudo
          </button>
        )}
      </div>
    </section>
  )
}
