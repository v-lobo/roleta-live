# Electron em vez de Tauri

O programa é feito em Electron com TypeScript em todas as partes. O Tauri geraria um instalador menor e usaria menos memória, mas colocaria Rust no núcleo de um projeto mantido por uma pessoa que trabalha com JavaScript. A leveza também pesa pouco na live: quem desenha a roleta é o navegador do OBS, nos dois casos.

## Consequences

- O instalador é grande, porque leva o Chromium junto.
- Se o PC do streamer sofrer com memória durante a live, esta é a primeira decisão a rever.
