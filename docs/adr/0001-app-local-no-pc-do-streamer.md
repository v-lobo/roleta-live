# App local no PC do streamer, sem servidor

O app roda inteiro no PC do streamer, que é o único operador, e nada fica acessível pela internet. Uma versão online facilitaria atualizações, backup e uma página pública de rankings, mas exigiria manter um servidor ligado, e a página pública foi descartada: o streamer mostra os rankings na própria live.

## Considered Options

- **App online com login da Twitch**: rejeitado. O ganho principal era a página pública, que não é necessária.
- **App local com página pública à parte**: rejeitado pelo mesmo motivo.

## Consequences

- O histórico existe só naquele PC. A primeira versão não tem backup automático: se o PC for formatado sem copiar os dados, os rankings se perdem. Risco aceito.
- Cada correção precisa chegar ao PC do streamer como uma atualização do programa.
- O app não pode guardar o segredo de cliente da Twitch, então o login usa um fluxo de cliente público.
