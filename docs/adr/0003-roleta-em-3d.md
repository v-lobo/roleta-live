# Roleta em 3D no OBS

A fonte usa Three.js e WebGL 2 para a arena, a Pokébola, a roda e as miniaturas.
O texto fica no HTML para ser legível sobre a live e continuar disponível sem WebGL.
A câmera é ortográfica para manter a projeção dos cartões alinhada com o marcador.
O relógio da fase controla o movimento e o resultado continua vindo do sorteio.

## Consequências

- Uma textura reúne os retratos com transparência. A fonte reutiliza
  até sete malhas, mesmo com centenas de participantes. Ao encerrar o sorteio, cancela
  o desenho, descarta as texturas e libera o contexto.
- Os monstros usam sprites frontais com rotação limitada. A Pokébola e a
  base são construídas por código.
- O importador amostra os WebP de acordo com a duração do ciclo. Os quadros de cada
  Pokémon ficam juntos em uma imagem. A fonte carrega apenas a animação em destaque
  e a sincroniza pelo relógio. Durante o giro, antecipa o carregamento do sorteado.
- O programa instalado também converte os sprites que o streamer importa. Por isso leva
  junto o sharp, uma biblioteca nativa que aumenta o instalador em uns 7 MB. Converter
  antes mantém a fonte leve: 151 sprites passam de 151 MB para 15 MB.
- A fonte lê os sprites em uso no endereço `/monstros`, sem saber se vieram com o programa
  ou de uma importação.
