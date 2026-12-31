import { useEffect } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { descreverChance, descreverTempo, type Fase } from '../../compartilhado/sorteio'
import { tocar, type Som } from '../sons'
import { calcularResto, useAgora } from '../useAgora'
import { Comemoracao } from './Comemoracao'
import { Icone, Texto } from './Texto'

type FaseDeCaptura = Extract<Fase, { tipo: 'resgate' | 'capturado' | 'escapou' }>

export function Captura({ cena, fase }: { cena: CenaDaRoleta; fase: FaseDeCaptura }) {
  const { sorteado, chance } = fase
  const resgate = fase.tipo === 'resgate'
  const ganhou = fase.tipo === 'capturado'
  const agora = useAgora(resgate)
  const resto = resgate ? calcularResto(fase, agora) : 0
  const parte = resgate ? resto / (fase.fim - fase.inicio) : 0
  useSons(fase, resgate ? fase.inicio : fase.em)
  return (
    <>
      <div className="efeitos">
        <div className="flash" />
        {ganhou &&
          Array.from({ length: 12 }, (_, i) => (
            <div className="raio" key={i} style={{ transform: `rotate(${i * 30}deg)` }}>
              <i style={{ animationDelay: `calc(var(--desde) + ${(i % 3) * 0.08}s)` }} />
            </div>
          ))}
      </div>
      <div className="painel">
        <div className="selo">
          <Icone nome={resgate ? 'tempo' : ganhou ? 'estrela' : 'fuga'} />
          {resgate ? 'Sorteado' : ganhou ? 'Capturado!' : 'Escapou!'}
        </div>
        <Texto tamanho={112} altura={140} coroa={sorteado.sub}>
          {sorteado.nome}
        </Texto>
        <p>Chance de {descreverChance(chance)}</p>
        <div className="linha" />
        <p>{resgate ? 'Fale no chat para ganhar' : ganhou ? 'Ganhou' : 'Não resgatou a tempo'}</p>
        <div className="premio">
          <Texto tamanho={65} altura={114}>
            {cena.premio}
          </Texto>
        </div>
        {resgate && (
          <footer className={parte <= 0.2 ? 'urgente' : ''}>
            <Icone nome="tempo" />
            <div className="barra">
              <div style={{ transform: `scaleX(${parte})` }} />
            </div>
            {descreverTempo(resto)}
          </footer>
        )}
      </div>
      {ganhou && <Comemoracao vencedor={sorteado} />}
    </>
  )
}

function useSons({ tipo, ...fase }: FaseDeCaptura, comeco: number): void {
  const duracao = 'fim' in fase ? fase.fim - comeco : 0
  useEffect(() => {
    const agora = Date.now()
    const relogios = listarSons(tipo, duracao)
      .map(([em, som]) => ({ falta: comeco + em - agora, som }))
      .filter(({ falta }) => falta > -100)
      .map(({ falta, som }) => setTimeout(() => tocar(som), falta))
    return () => relogios.forEach(clearTimeout)
  }, [tipo, comeco, duracao])
}

function listarSons(tipo: FaseDeCaptura['tipo'], duracao: number): [number, Som][] {
  if (tipo === 'capturado') return [[0, 'captura']]
  if (tipo === 'escapou') return [[250, 'fuga']]
  const sons: [number, Som][] = [
    [500, 'arremesso'],
    [1_000, 'abriu'],
    [1_600, 'quique'],
    [1_800, 'quique']
  ]
  for (let ciclo = 2_400; ciclo < duracao; ciclo += 4_000) {
    for (const balanco of [0, 800, 1_600]) sons.push([ciclo + balanco, 'balanco'])
  }
  return sons
}
