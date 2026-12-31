import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { CenaDaRoleta } from '../../compartilhado/roleta'
import { Captura } from './Captura'
import { Chamada } from './Chamada'
import { Giro, type Pintor } from './Giro'
import { Lista } from './Lista'
import { montarPalco } from './palco'
import { acharEscalas, enquadrar } from './quadro'

/** Por quanto tempo o resultado fica na tela antes de ela voltar a chamar gente. */
const RESULTADO_MS = { capturado: 12_000, escapou: 8_000 }

export function Cena({ cena }: { cena: CenaDaRoleta }) {
  const fim = 'em' in cena.fase ? cena.fase.em + RESULTADO_MS[cena.fase.tipo] : null
  const [voltou, setVoltou] = useState<number | null>(null)
  useEffect(() => {
    if (fim === null) return
    const relogio = setTimeout(() => setVoltou(fim), fim - Date.now())
    return () => clearTimeout(relogio)
  }, [fim])
  const dados: CenaDaRoleta =
    fim !== null && (voltou === fim || Date.now() >= fim)
      ? { ...cena, fase: { tipo: 'aberto' }, horaDeGirar: null }
      : cena
  const { fase } = dados
  const atual = useRef(dados)
  const tela = useRef<HTMLCanvasElement>(null)
  const pintar = useRef<Pintor | null>(null)
  const [falhou, setFalhou] = useState(false)
  useLayoutEffect(() => {
    atual.current = dados
  })

  // O WebGL e o texto do ponteiro usam a mesma amostra do relógio.
  useLayoutEffect(() => {
    const canvas = tela.current!
    let palco: ReturnType<typeof montarPalco> | undefined
    let disponivel = true
    const falhar = () => {
      disponivel = false
      setFalhou(true)
    }
    canvas.addEventListener('webglcontextlost', falhar)
    try {
      const contexto = canvas.getContext('webgl2', { alpha: true, antialias: true })
      if (contexto) palco = montarPalco(canvas, contexto, falhar)
      else falhar()
    } catch {
      falhar()
    }
    let quadro = 0
    let proximo = 0
    function atualizar(tempo: number) {
      quadro = requestAnimationFrame(atualizar)
      // Em monitores de alta frequência, reservar a GPU para o jogo e o OBS.
      if (tempo + 0.5 < proximo) return
      proximo = Math.max(tempo, proximo + 1000 / 60)
      const agora = Date.now()
      const casa = pintar.current?.(agora)
      if (disponivel) palco?.desenhar(atual.current, agora, casa)
    }
    atualizar(performance.now())
    return () => {
      cancelAnimationFrame(quadro)
      canvas.removeEventListener('webglcontextlost', falhar)
      palco?.fechar()
    }
  }, [])

  const tipo = fase.tipo === 'girando' ? fase.roleta : fase.tipo
  const { arena, faixa } = acharEscalas(dados)
  const inicio = 'inicio' in fase ? fase.inicio : 'em' in fase ? fase.em : fim
  const estilo = useMemo(
    () => ({ '--desde': `${inicio === null ? 0 : inicio - Date.now()}ms` }) as CSSProperties,
    [inicio]
  )
  return (
    <main
      className={`cena ${tipo} ${falhou ? 'sem-webgl' : ''}`}
      style={
        {
          '--arena': arena,
          '--faixa': faixa,
          '--sobra': `${enquadrar(dados).sobra}px`
        } as CSSProperties
      }
    >
      {tipo !== 'faixa' && (
        <div className="orbita" key={tipo === 'roda' ? 'lateral' : 'campo'}>
          <div className="alvo" />
          {Array.from({ length: 18 }, (_, i) => (
            <i
              key={i}
              style={{
                left: `${50 + Math.sin(i * 2.4) * (34 + (i % 5) * 4)}%`,
                top: `${50 + Math.cos(i * 2.4) * (34 + (i % 5) * 4)}%`,
                animationDelay: `-${i * 0.43}s`
              }}
            />
          ))}
        </div>
      )}
      <canvas ref={tela} className="palco" />
      <section key={tipo} style={estilo}>
        {fase.tipo === 'girando' ? (
          <Giro key={fase.inicio} cena={dados} giro={fase} pintar={pintar} />
        ) : fase.tipo === 'aberto' ? (
          <Chamada cena={dados} />
        ) : (
          <Captura fase={fase} cena={dados} />
        )}
      </section>
      {dados.lista && <Lista participantes={dados.lista} />}
    </main>
  )
}
