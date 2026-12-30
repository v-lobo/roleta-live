# Roleta em 3D no OBS

A fonte usa Three.js e WebGL 2 para a arena, a Pokébola, a roda e as miniaturas.
O texto fica no HTML para ser legível sobre a live e continuar disponível sem WebGL.
A câmera é ortográfica para manter a projeção dos cartões alinhada com o marcador.
O relógio da fase controla o movimento e o resultado continua vindo do sorteio.

## Consequências

- A textura padrão contém a cor e a altura dos 386 Pokémon. A fonte reutiliza
  até sete malhas, mesmo com centenas de participantes. Ao encerrar o sorteio, cancela
  o desenho, descarta as texturas e libera o contexto.
- As miniaturas padrão têm relevo frontal e rotação limitada. A Pokébola e a base são
  construídas por código.
- A coleção opcional de WebP usa uma textura de retratos com transparência e carrega
  uma folha de alta resolução por vez. O destaque usa até 16 quadros por ciclo, conforme
  o relógio. Durante o giro, a fonte antecipa o carregamento da folha do sorteado.
  A escolha usa a quantidade de sprites importados e preserva os rankings e o mural.
- Para importar os WebP locais, rode `npm run importar:champions -- "pasta"` antes do build.
- Para trocar a arte, substitua os PNGs de 64 × 64 em
  `src/renderer/public/pokemon/grande` e rode `node ferramentas/miniaturas.mjs`
  antes do build. Para manter as imagens do ranking, aponte apenas o conversor
  para outra pasta com a mesma numeração.
