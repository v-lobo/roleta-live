# PokeRoleta

Programa para Windows que sorteia prêmios entre os viewers de uma live na Twitch, com a roleta aparecendo no OBS.

- [Escopo da primeira versão](docs/escopo.md)
- [Glossário](GLOSSARY.md)
- [Decisões](docs/adr)

## Desenvolvimento

Requer Node.js 22.12 ou mais novo.

```powershell
npm install
npm run dev        # abre o programa e recarrega a cada mudança
npm test           # testes das regras e da conexão com a Twitch
npm run test:app   # usa o programa inteiro com uma Twitch de mentira (requer o Edge)
npm run typecheck
```

`npm test` roda no Node que vem dentro do Electron, o mesmo que o programa usa.

`npm run test:app` usa a mesma porta do programa. Feche o PokeRoleta antes de rodar.

## Sprites WebP da roleta

Para usar uma pasta local de sprites frontais de Champions, com o programa fechado, rode

```powershell
npm run importar:champions -- "C:\caminho\generation-ix\champions"
npm run dev
```

Sem argumento, o importador lê `assets/champions`. Ele aceita nomes como `25.webp` e
`666-fancy.webp` e ignora subpastas. Só os arquivos convertidos em
`src/renderer/roleta/champions` são necessários para o build offline.
Sem essa coleção, a roleta usa as miniaturas originais. Rankings e mural mantêm os PNGs.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `src/nucleo` | Regras do sorteio, sem depender de Twitch, tela ou Electron |
| `src/main` | Programa: login e chat da Twitch, sorteio em andamento e servidor da roleta |
| `src/main/dados` | Banco de dados: blocos, vitórias, entregas e ajustes |
| `src/renderer/painel` | Painel do streamer |
| `src/renderer/roleta` | Página que o OBS mostra |
| `src/renderer/ranking` | Pódio e mural de especiais |
| `src/renderer/pixels` | Componentes em pixel art dos rankings e do mural |
| `src/renderer/roleta/miniaturas.png` | Cor e relevo dos Pokémon da roleta, gerados por `node ferramentas/miniaturas.mjs` |
| `src/renderer/public/pokemon` | Imagens dos Pokémon, baixadas por `ferramentas/baixar-pokemon.mjs` |
| `src/compartilhado` | Tipos e textos usados por mais de uma parte |
