import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { descreverChance, descreverTempo } from '../../compartilhado/sorteio'
import { calcularResto, useAgora } from '../useAgora'
import { Faixa } from './Faixa'

const RESULTADO_NA_TELA_MS = 8_000

/** Visual provisório: a roleta com Pokémon entra na etapa 4. */
export function Cena({ cena }: { cena: CenaDaRoleta }) {
  const { fase } = cena
  const agora = useAgora(fase.tipo !== 'girando')

  if (fase.tipo === 'girando') {
    return (
      <div className="cena">
        <p className="etiqueta">Valendo {cena.premio}</p>
        <Faixa key={fase.inicio} giro={fase} />
      </div>
    )
  }

  if (fase.tipo === 'resgate') {
    const resto = calcularResto(fase, agora)
    return (
      <div className="cena">
        <div className="caixa">
          <p>Fale no chat para capturar {cena.premio}!</p>
          <strong>{fase.sorteado.nome}</strong>
          <p>{descreverTempo(resto)}</p>
          <span
            className="tempo"
            style={{ transform: `scaleX(${resto / (fase.fim - fase.inicio)})` }}
          />
        </div>
      </div>
    )
  }

  // Depois do resultado, a chamada volta: a palavra-chave vale até o sorteio ser encerrado.
  if (fase.tipo !== 'aberto' && agora < fase.em + RESULTADO_NA_TELA_MS) {
    const capturado = fase.tipo === 'capturado'
    return (
      <div className="cena">
        <div className={`caixa ${fase.tipo}`}>
          <p>{capturado ? `Capturou ${cena.premio}!` : 'Não respondeu a tempo...'}</p>
          <strong>{fase.sorteado.nome}</strong>
          <p>{capturado ? `Tinha ${descreverChance(fase.chance)} de chance` : 'Escapou!'}</p>
        </div>
      </div>
    )
  }

  return <Chamada cena={cena} agora={agora} />
}

function Chamada({ cena, agora }: { cena: CenaDaRoleta; agora: number }) {
  const { fase, horaDeGirar, participantes } = cena
  const falta = fase.tipo === 'aberto' && horaDeGirar !== null ? horaDeGirar - agora : null

  return (
    <div className="cena">
      <div className="caixa">
        <p>Sorteio de {cena.premio}! Digite no chat:</p>
        <strong>{cena.palavraChave}</strong>
        <p>
          {participantes} {participantes === 1 ? 'participante' : 'participantes'}
        </p>
        {falta !== null && (
          <p>{falta > 0 ? `Giro em ${descreverTempo(falta)}` : 'A roleta já vai girar!'}</p>
        )}
      </div>
    </div>
  )
}
