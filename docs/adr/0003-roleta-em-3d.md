# Roleta em 3D no OBS

A fonte usa Three.js e WebGL 2 para a arena, a Pokébola, a roda e as miniaturas.
O texto fica no HTML para ser legível sobre a live e continuar disponível sem WebGL.
A câmera é ortográfica para manter a projeção dos cartões alinhada com o marcador.
O relógio da fase controla o movimento e o resultado continua vindo do sorteio.

## Consequências

- Uma textura reúne os retratos com transparência. A fonte reutiliza
  até sete malhas, mesmo com centenas de participantes. Ao encerrar o sorteio, cancela
  o desenho, descarta as texturas e libera o contexto.
- Os Pokémon usam sprites frontais de Champions com rotação limitada. A Pokébola e a
  base são construídas por código.
- O importador amostra os WebP de acordo com a duração do ciclo. Os quadros de cada
  Pokémon ficam juntos em uma imagem. A fonte carrega apenas a animação em destaque
  e a sincroniza pelo relógio. Durante o giro, antecipa o carregamento do sorteado.
- A escolha na roleta usa a quantidade de sprites importados. O ranking e o mural
  continuam com os 386 Pokémon em pixel art.
- Para importar os WebP locais, rode `npm run importar:champions -- "pasta"` antes do build.
