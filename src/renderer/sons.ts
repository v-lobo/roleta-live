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

let contexto: AudioContext | undefined
let volume = 0

/** De 0 a 100. */
export function mudarVolume(novo: number): void {
  volume = novo
  // Ligar o áudio leva um instante. Feito aqui, ele não engole o primeiro som.
  contexto ??= new AudioContext()
}

export function tocar(som: Som): void {
  // Um navegador comum só libera o áudio depois de um clique. No OBS ele já vem liberado.
  if (!contexto || contexto.state !== 'running' || volume === 0) return
  const saida = contexto.createGain()
  // O ouvido percebe o volume em curva: com o quadrado, a metade soa como metade.
  saida.gain.value = (volume / 100) ** 2 * FORCA_MAXIMA
  saida.connect(contexto.destination)
  for (const nota of SONS[som]) tocarNota(contexto, saida, nota)
}

function tocarNota(audio: AudioContext, saida: AudioNode, nota: Nota): void {
  const inicio = audio.currentTime + nota.em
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
}

function criarChiado(audio: AudioContext, segundos: number): AudioBufferSourceNode {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * segundos), audio.sampleRate)
  const amostras = buffer.getChannelData(0)
  for (let i = 0; i < amostras.length; i++) amostras[i] = Math.random() * 2 - 1
  const fonte = audio.createBufferSource()
  fonte.buffer = buffer
  return fonte
}
