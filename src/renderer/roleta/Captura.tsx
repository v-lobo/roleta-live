import { useEffect, useMemo, type CSSProperties } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { descreverChance, descreverTempo, type Fase } from '../../compartilhado/sorteio'
import { tocar, type Som } from '../sons'
import { calcularResto, useAgora } from '../useAgora'
import { Fala } from './Fala'
import estrela from './imagens/estrela.png'
import plataforma from './imagens/plataforma.png'
import aberta from './imagens/pokebola-aberta.png'
import fechada from './imagens/pokebola.png'
import { Pokemon } from './Pokemon'
import { escolherTamanho } from './texto'

type FaseDeCaptura = Extract<Fase, { tipo: 'resgate' | 'capturado' | 'escapou' }>

const LARGURA_DA_FALA = 284
const LINHAS_DA_FALA = 3
/** Um som atrasado menos do que isto ainda combina com a imagem. */
const TOLERANCIA_MS = 400
const CONFETES = Array.from({ length: 18 }, (_, i) => ({
  // 47 e 117 não têm divisor em comum, então os confetes se espalham sem formar fileiras.
  left: (i * 47) % 117,
  '--atraso': `${900 + i * 90}ms`
})) as CSSProperties[]

export function Captura({ cena, fase }: { cena: CenaDaRoleta; fase: FaseDeCaptura }) {
  const { sorteado, chance } = fase
  const comeco = fase.tipo === 'resgate' ? fase.inicio : fase.em
  // As animações descontam o tempo que já passou, então recarregar a fonte não as repete.
  const desde = useMemo(() => comeco - Date.now(), [comeco])
  const fala = escolherFala(fase, cena.premio)
  useSons(fase, comeco)

  return (
    <div
      className={`cena captura ${fase.tipo}`}
      style={{ '--desde': `${desde}ms` } as CSSProperties}
    >
      <div className="caixa ficha">
        <strong className={escolherTamanho(sorteado.nome, 148, 20)}>{sorteado.nome}</strong>
        {fase.tipo === 'resgate' ? (
          <>
            <span>Chance de {descreverChance(chance)}</span>
            <Prazo inicio={fase.inicio} fim={fase.fim} />
          </>
        ) : (
          <span>Tinha {descreverChance(chance)} de chance</span>
        )}
      </div>

      <div className="campo">
        <img className="chao" src={plataforma} alt="" />
        {/* A chave recomeça as animações quando a fase muda. */}
        <div key={fase.tipo}>
          <Pokemon
            className="bicho"
            tamanho="grande"
            sorteio={cena.id}
            participante={sorteado.id}
          />
          <span className="bola">
            <img className="fechada" src={fechada} alt="" />
            <img className="aberta" src={aberta} alt="" />
          </span>
          {fase.tipo === 'capturado' && (
            <>
              {['-34px', '0px', '34px'].map((x) => (
                <img
                  key={x}
                  className="estrela"
                  src={estrela}
                  alt=""
                  style={{ '--x': x } as CSSProperties}
                />
              ))}
              {CONFETES.map((estilo, i) => (
                <i key={i} className="confete" style={estilo} />
              ))}
            </>
          )}
        </div>
      </div>

      <Fala
        key={fase.tipo}
        className={escolherTamanho(fala, LARGURA_DA_FALA * LINHAS_DA_FALA, 20)}
        desde={comeco}
        texto={fala}
      />
    </div>
  )
}

function Prazo({ inicio, fim }: { inicio: number; fim: number }) {
  const resto = calcularResto({ inicio, fim }, useAgora(true))
  const parte = resto / (fim - inicio)
  const cor = parte > 0.5 ? 'cheia' : parte > 0.2 ? 'media' : 'baixa'
  return (
    <div className="prazo">
      <span>Prazo</span>
      <span className="barra">
        <span className={cor} style={{ transform: `scaleX(${parte})` }} />
      </span>
      <span>{descreverTempo(resto)}</span>
    </div>
  )
}

function escolherFala(fase: FaseDeCaptura, premio: string): string {
  const { nome } = fase.sorteado
  // "1,5 KK" não pode ficar metade em cada linha.
  const junto = premio.length > 12 ? premio : premio.replaceAll(' ', '\u00a0')
  if (fase.tipo === 'resgate') return `${nome}, fale no chat para ganhar ${junto}!`
  return fase.tipo === 'capturado'
    ? `Capturado! ${nome} ganhou ${junto}!`
    : `Ah, não! ${nome} não respondeu a tempo e escapou!`
}

function useSons({ tipo, ...fase }: FaseDeCaptura, comeco: number): void {
  const duracao = 'fim' in fase ? fase.fim - comeco : 0

  useEffect(() => {
    const agora = Date.now()
    const relogios = listarSons(tipo, duracao)
      .map(([em, som]) => ({ falta: comeco + em - agora, som }))
      .filter(({ falta }) => falta > -TOLERANCIA_MS)
      .map(({ falta, som }) => setTimeout(() => tocar(som), falta))
    return () => relogios.forEach(clearTimeout)
  }, [tipo, comeco, duracao])
}

/** Cada som em milissegundos desde o começo da fase, junto das animações de roleta.css. */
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
