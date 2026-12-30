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
npm run instalador # monta o instalador em dist, sem publicar
```

`npm test` roda no Node que vem dentro do Electron, o mesmo que o programa usa.

`npm run test:app` usa a mesma porta do programa. Feche o PokeRoleta antes de rodar.

## Publicar uma versão

```powershell
npm version patch  # aumenta a versão e cria o commit e a tag
npm run publicar   # confere tudo, monta o instalador e publica
```

Os instaladores ficam em um repositório público, [`v-lobo/pokeroleta-instaladores`](https://github.com/v-lobo/pokeroleta-instaladores), e quem já tem o programa recebe a versão nova sozinho. O texto da página desse repositório é o de [docs/instalar.md](docs/instalar.md). O `publicar` só aceita o que está em um commit, para imagens locais não irem junto sem querer.

Depois de mudar algo na instalação ou na atualização, rode `npm run test:instalador`. Ele instala neste PC um programa separado, "PokeRoleta Teste", passa por duas atualizações com um servidor local e desinstala tudo no fim. Leva uns 5 minutos.

## Sprites WebP da roleta

A roleta já inclui 424 sprites animados de Champions e funciona sem internet.
Para trocar a coleção, feche o programa e rode

```powershell
npm run importar:champions -- "C:\caminho\generation-ix\champions"
npm run dev
```

Sem argumento, o importador lê `assets/champions`. Ele aceita nomes como `25.webp` e
`666-fancy.webp` e ignora subpastas. Guarde os originais fora do Git. O importador
atualiza os WebP em `src/renderer/public/assets/champions` e a duração e o número
de quadros em `src/renderer/roleta/ciclos.json`. Rankings e mural mantêm os PNGs.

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
| `src/renderer/public/assets/champions` | Retratos e animações da roleta, gerados por `ferramentas/champions.mjs` |
| `src/renderer/public/pokemon` | Imagens dos Pokémon, baixadas por `ferramentas/baixar-pokemon.mjs` |
| `src/compartilhado` | Tipos e textos usados por mais de uma parte |
