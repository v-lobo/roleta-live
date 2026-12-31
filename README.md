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
npm run instalador # monta o instalador na pasta dist
```

`npm test` roda no Node que vem dentro do Electron, o mesmo que o programa usa.

`npm run test:app` usa a mesma porta do programa. Feche o PokeRoleta antes de rodar.

## Entregar uma versão nova

```powershell
npm version patch  # aumenta a versão e cria o commit e a tag
npm run instalador # monta dist/PokeRoleta-Instalador-….exe
git push --follow-tags
gh release create v1.0.1 dist/PokeRoleta-Instalador-1.0.1.exe --notes-file docs/instalar.md
```

Troque `1.0.1` pela versão nova. O instalador fica em [Releases](https://github.com/v-lobo/roleta-live/releases), que só abre para quem tem acesso a este repositório privado. Mande o arquivo direto ao streamer. Ele abre por cima da versão antiga, e os dados continuam. O texto de [docs/instalar.md](docs/instalar.md) explica a instalação para ele.

O programa também sabe se atualizar sozinho, mas isso está desligado: exigiria deixar os instaladores em um endereço público. Para ligar, preencha `publish` no `electron-builder.yml`.

Depois de mudar algo na instalação ou na atualização, rode `npm run test:instalador`. Ele instala neste PC um programa separado, "PokeRoleta Teste", atualiza-o sozinho e à mão e desinstala tudo no fim. Leva uns 5 minutos.

## Sprites da roleta

O streamer troca os sprites pela aba **Sprites** do programa, sem precisar de uma versão nova.

Os que vêm com o programa são 151. Para trocar essa coleção, feche o programa e rode

```powershell
npm run importar:originais -- "C:\caminho\monstros\grande"
npm run dev
```

O importador aceita nomes como `25.webp` e `25-raro.webp`, ignora subpastas e refaz a pasta
`src/renderer/public/monstros` inteira: a animação de cada sprite, os retratos do painel e a
duração dos ciclos. Guarde os originais fora do Git.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `src/nucleo` | Regras do sorteio, sem depender de Twitch, tela ou Electron |
| `src/main` | Programa: login e chat da Twitch, sorteio em andamento e servidor da roleta |
| `src/main/dados` | Banco de dados: blocos, vitórias, entregas, viewers e ajustes |
| `src/renderer/painel` | Painel do streamer |
| `src/renderer/roleta` | Página que o OBS mostra |
| `src/main/monstros.ts` | Importação dos sprites do streamer, guardados em `%APPDATA%\PokeRoleta\monstros` |
| `src/renderer/ranking` | Pódio e mural de especiais |
| `src/renderer/pixels` | Componentes em pixel art dos rankings e do mural |
| `src/renderer/public/monstros` | Sprites que vêm com o programa, gerados por `ferramentas/originais.mjs` |
| `src/compartilhado` | Tipos e textos usados por mais de uma parte |
