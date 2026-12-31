/** Efeitos curtos de console portátil, criados na hora a partir de ondas simples. */
export type Som =
  | 'entrada'
  | 'passo'
  | 'parou'
  | 'arremesso'
  | 'abriu'
  | 'quique'
  | 'balanco'
  | 'captura'
  | 'fuga'

interface Nota {
  onda: 'square' | 'triangle' | 'chiado'
  /** Quando começa, em segundos desde o início do som. */
  em: number
  dura: number
  /** Frequência em Hz. O som desliza até a segunda, quando há uma. */
  de: number
  ate?: number
  forca: number
}

const melodia = (passo: number, notas: number[]): Nota[] =>
  notas.map((de, i) => ({ onda: 'square', em: i * passo, dura: passo, de, forca: 0.5 }))

const SONS: Record<Som, Nota[]> = {
  entrada: melodia(0.06, [880, 1320]),
  passo: [{ onda: 'square', em: 0, dura: 0.03, de: 1300, ate: 900, forca: 0.3 }],
  parou: [
    ...melodia(0.09, [659, 831, 988]),
    { onda: 'square', em: 0.27, dura: 0.35, de: 1319, forca: 0.6 }
  ],
  arremesso: [{ onda: 'triangle', em: 0, dura: 0.42, de: 280, ate: 950, forca: 0.9 }],
  abriu: [
    { onda: 'chiado', em: 0, dura: 0.12, de: 0, forca: 0.4 },
    { onda: 'square', em: 0.02, dura: 0.3, de: 1700, ate: 260, forca: 0.4 }
  ],
  quique: [{ onda: 'triangle', em: 0, dura: 0.09, de: 240, ate: 90, forca: 1 }],
  balanco: [
    { onda: 'square', em: 0, dura: 0.07, de: 520, ate: 360, forca: 0.45 },
    { onda: 'square', em: 0.12, dura: 0.09, de: 440, ate: 290, forca: 0.45 }
  ],
  captura: [
    ...melodia(0.1, [523, 659, 784, 1047]),
    { onda: 'square', em: 0.4, dura: 0.14, de: 880, forca: 0.5 },
    { onda: 'square', em: 0.55, dura: 0.6, de: 1319, forca: 0.55 },
    { onda: 'triangle', em: 0, dura: 0.38, de: 262, forca: 0.8 },
    { onda: 'triangle', em: 0.4, dura: 0.14, de: 220, forca: 0.8 },
    { onda: 'triangle', em: 0.55, dura: 0.6, de: 330, forca: 0.8 }
  ],
  fuga: [
    { onda: 'chiado', em: 0, dura: 0.14, de: 0, forca: 0.35 },
    ...melodia(0.13, [784, 622, 494, 370]).map((nota) => ({ ...nota, em: nota.em + 0.12 })),
    { onda: 'triangle', em: 0.64, dura: 0.4, de: 185, ate: 92, forca: 1 }
  ]
}

const FORCA_MAXIMA = 0.35

interface NotaMarcada {
  fonte: AudioScheduledSourceNode
  /** No relógio do áudio, em segundos. */
  inicio: number
}

interface Aparelho {
  audio: AudioContext
  saida: GainNode
}

let aparelho: Aparelho | undefined

/** De 0 a 100. Vale também para os sons já marcados. */
export function mudarVolume(volume: number): void {
  // Ligar o áudio leva um instante. Feito aqui, ele não engole o primeiro som.
  aparelho ??= ligar()
  // O ouvido percebe o volume em curva: com o quadrado, a metade soa como metade.
  aparelho.saida.gain.value = (volume / 100) ** 2 * FORCA_MAXIMA
}

function ligar(): Aparelho {
  const audio = new AudioContext()
  const saida = audio.createGain()
  saida.connect(audio.destination)
  // Um navegador comum segura o áudio até alguém usar a página, e não o solta sozinho depois.
  const liberar = () => {
    if (audio.state !== 'running') void audio.resume()
  }
  addEventListener('click', liberar)
  addEventListener('keydown', liberar)
  return { audio, saida }
}

/** Se o navegador está segurando o som até alguém clicar na página. */
export function somEstaBloqueado(): boolean {
  return aparelho?.audio.state === 'suspended' && aparelho.saida.gain.value > 0
}

export function tocar(som: Som): void {
  if (aparelho?.audio.state === 'running') tocarNotas(aparelho, som, 0)
}

/**
 * Marca todos os sons de uma vez no relógio do áudio, em milissegundos desde a época. Com a janela
 * coberta por outra, o navegador atrasa os desenhos e os outros relógios. Devolve como cancelar.
 */
export function marcarSons(sons: { em: number; som: Som }[]): () => void {
  if (!aparelho) return () => undefined
  const { audio, saida } = aparelho
  let marcadas: NotaMarcada[] = []
  // A nota que já começou vai até o fim: cortada no meio, ela estala.
  const cancelar = () => {
    for (const { fonte, inicio } of marcadas) if (inicio > audio.currentTime) fonte.stop()
    marcadas = []
  }
  // Se o áudio só for liberado no meio, o que ainda não passou é marcado nessa hora.
  const marcar = () => {
    cancelar()
    if (audio.state !== 'running') return
    const agora = Date.now()
    marcadas = sons
      .filter(({ em }) => em - agora > -100)
      .flatMap(({ em, som }) => tocarNotas({ audio, saida }, som, Math.max(0, em - agora) / 1000))
  }
  marcar()
  audio.addEventListener('statechange', marcar)
  return () => {
    audio.removeEventListener('statechange', marcar)
    cancelar()
  }
}

function tocarNotas({ audio, saida }: Aparelho, som: Som, daquiA: number): NotaMarcada[] {
  return SONS[som].map((nota) => tocarNota(audio, saida, nota, audio.currentTime + daquiA))
}

function tocarNota(
  audio: AudioContext,
  saida: AudioNode,
  nota: Nota,
  comeco: number
): NotaMarcada {
  const inicio = comeco + nota.em
  const fim = inicio + nota.dura
  const envelope = audio.createGain()
  envelope.gain.setValueAtTime(nota.forca, inicio)
  envelope.gain.setValueAtTime(nota.forca, inicio + nota.dura * 0.6)
  envelope.gain.linearRampToValueAtTime(0, fim)
  envelope.connect(saida)

  const fonte = nota.onda === 'chiado' ? criarChiado(audio, nota.dura) : audio.createOscillator()
  if (fonte instanceof OscillatorNode && nota.onda !== 'chiado') {
    fonte.type = nota.onda
    fonte.frequency.setValueAtTime(nota.de, inicio)
    if (nota.ate) fonte.frequency.exponentialRampToValueAtTime(nota.ate, fim)
  }
  fonte.connect(envelope)
  fonte.start(inicio)
  fonte.stop(fim)
  return { fonte, inicio }
}

function criarChiado(audio: AudioContext, segundos: number): AudioBufferSourceNode {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * segundos), audio.sampleRate)
  const amostras = buffer.getChannelData(0)
  for (let i = 0; i < amostras.length; i++) amostras[i] = Math.random() * 2 - 1
  const fonte = audio.createBufferSource()
  fonte.buffer = buffer
  return fonte
}
