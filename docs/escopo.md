# Escopo da primeira versão

Programa para Windows que o streamer usa durante a live para sortear prêmios entre os viewers da Twitch, mostrar a roleta no OBS, controlar o que falta entregar e exibir rankings.

Os termos usados aqui estão definidos no [glossário](../GLOSSARY.md).

## Como é um bloco

1. O streamer inicia o bloco no painel.
2. Escolhe o prêmio e abre um sorteio. O bot avisa no chat e a palavra-chave aparece no OBS.
3. Os viewers digitam a palavra-chave e entram na lista.
4. Quando o cronômetro acaba, ou antes, se quiser, o streamer gira a roleta.
5. O sorteado tem 30 segundos para falar no chat. Se falar, é capturado e vira vencedor. Se não falar, escapou, e o streamer gira de novo.
6. O streamer pode sortear outro vencedor com o mesmo prêmio ou encerrar o sorteio.
7. Marbles, corridas e outras disputas externas entram no mesmo bloco, informadas à mão.
8. No fim, o streamer encerra o bloco, abre a lista, envia os prêmios no jogo e marca cada vencedor como enviado.

## Regras

### Bloco

- Nenhum sorteio ou disputa externa é registrado sem um bloco.
- Vale sempre a data em que o bloco foi iniciado. Ela fica visível no painel, sem perguntas automáticas.
- Uma vitória esquecida pode ser adicionada a um bloco antigo.
- Só dá para encerrar o bloco depois de encerrar o sorteio. Um bloco encerrado não reabre, e um bloco sem vitórias não deixa rastro.
- Se o programa fechar no meio de um sorteio, ele continua de onde parou na próxima abertura. Quem já tinha sido sorteado ganha o prazo de resgate inteiro de novo.

### Prêmio

- Definido antes de abrir o sorteio: quantia em KK (aceita decimais), quantia em DD (número inteiro) ou prêmio especial em texto livre.
- Botões de atalho editáveis para os valores mais usados.
- Se o sorteio tiver mais de um vencedor, cada um recebe o prêmio inteiro.

### Entrada

- Palavra-chave editável, sem diferenciar maiúsculas de minúsculas. Entrada sempre grátis.
- Ela precisa ser a primeira palavra da mensagem. Em chat compartilhado, só contam as mensagens do chat do próprio canal.
- O cronômetro marca a hora do primeiro giro. Ele não fecha as entradas.
- A palavra-chave vale para todos até o sorteio ser encerrado. Quem entra durante um giro ou um resgate concorre a partir do giro seguinte.
- Quem escapou pode entrar de novo digitando a palavra-chave.
- Quem foi removido pelo streamer não volta àquele sorteio. Quem venceu também não, a não ser que a opção "quem vence continua no sorteio" esteja ligada: aí a pessoa volta sozinha para a lista e pode vencer de novo.

### Quem pode participar

| Opção | Padrão |
|---|---|
| Só seguidores do canal | Ligado |
| Tempo mínimo de follow | Sem mínimo |
| Só subs | Desligado |
| Impedir quem já venceu no bloco | Desligado |
| Quem vence continua no sorteio | Desligado |
| Dono do canal pode participar | Desligado |
| Moderadores podem participar | Ligado |

- Para "impedir quem já venceu no bloco", contam também as vitórias em disputas externas. Com ela ligada, quem vence nunca continua no sorteio.
- A conta do bot e a lista de bloqueados nunca participam. VIPs participam normalmente.
- O dono do canal, quando participa, não precisa seguir o próprio canal. As outras regras valem para ele, e os moderadores seguem todas.
- O painel mostra os participantes ao vivo, com a chance de cada um e botões para remover ou bloquear. Uma busca por nick acha quem entrou e quem não entrou, com o motivo.
- O painel também mostra quem foi barrado e por quê, inclusive bloqueados e o dono do canal. Quem passar a cumprir a regra entra digitando a palavra-chave de novo.

### Chance

- Multiplicador de sub de 1x a 10x, com padrão de 2x, igual para todos os tiers. Dá para mudar com o sorteio aberto, e durante um giro a mudança vale a partir do seguinte.
- A chance de cada um é o seu peso dividido pela soma dos pesos dos participantes naquele giro.
- O resultado é definido por sorteio aleatório seguro no momento do clique. A animação só revela.

### Resgate

- Prazo padrão de 30 segundos, configurável, contado a partir do momento em que a roleta para e o bot menciona o sorteado.
- Vale qualquer mensagem dele no chat depois desse momento. Mensagens enviadas durante o giro não contam.
- O painel mostra as mensagens do sorteado, o tempo restante e um botão para confirmar à mão, útil também se a conexão com o chat cair.
- Logo depois do prazo, o streamer ainda pode aceitar quem respondeu por pouco. O próximo giro encerra essa chance.
- Quem escapa não conta como vencedor. O próximo giro é sempre um clique do streamer.

### Disputa externa

- Tipo (marbles, corrida de carrinhos ou outro nome) e um ou mais vencedores, cada um com o seu prêmio.
- O campo de nick sugere quem está no chat ou já venceu antes, e confere se a conta existe na Twitch.
- Se um dos nicks não existir, nenhuma vitória daquela disputa é registrada até ele ser corrigido.
- Conta nos rankings e na lista como qualquer outra vitória. Não tem prazo de resgate.

### Entrega e correções

- Marcar "enviado" entrega tudo o que o vencedor tem pendente, em KK, DD e prêmios especiais, de todos os blocos.
- A entrega pode ser desfeita.
- Só uma vitória pendente pode ser editada ou anulada. Para mexer em uma já entregue, é preciso desfazer a entrega antes.
- Uma vitória anulada some do histórico e dos rankings.

## Telas do painel

- **Bloco:** controle do sorteio, participantes, resgate e disputas externas. A barra mostra quantos sorteios e vitórias o bloco já teve. Um sorteio conta a partir do primeiro giro, não importa quantos vencedores tenha. Os ajustes da roleta (tipo, tamanho, tempos, som e lista na tela) ficam nela antes e durante o sorteio.
- **Rodapé, em todas as telas:** endereço da roleta, que pode ficar escondido, e o botão que esconde ou mostra a roleta no OBS. O sorteio continua normalmente enquanto ela está escondida. Ao abrir, o programa sempre a mostra.
- **Lista:** nick, total pendente e o botão "enviado", em linhas baixas para caber muita gente. Os nomes com o que falta enviar podem ser copiados ou exportados em `.txt`, um por linha. Quem tem pendência antiga aparece mesmo sem ter vencido hoje. Cada linha abre o que a pessoa ganhou hoje, com o total e cada vitória, para corrigir ou anular. Blocos antigos podem ser consultados, e o programa abre a lista sozinho quando o bloco é encerrado.
- **Rankings:** tela cheia para mostrar na live, com pódio animado para os 3 primeiros e lista até o 10º. No painel aparece o mesmo quadro, em tamanho menor.
  - Critérios: KK, DD e número de vitórias. Empates dividem a posição.
  - Períodos: diário, semanal (segunda a domingo), mensal e all time, com navegação pelos anteriores que tiveram vitórias.
  - Cada vencedor aparece com o seu monstro, o mesmo da roleta.
  - Em tela cheia, os controles só aparecem quando o mouse se move. As setas do teclado trocam de período ou de página, e Esc sai.
  - Aba com o mural de especiais: vencedor, prêmio, data e origem.
  - Nunca mostra pendentes.
  - Podem ser zerados nas configurações, com confirmação. As vitórias não são apagadas: os rankings e o mural passam a contar só as novas, e dá para voltar atrás.
- **Histórico:** blocos por data com os seus vencedores, e busca por nick com tudo o que a pessoa já ganhou.
- **Configurações:** quem fala no chat e com quais textos, conta do canal e do bot, bloqueados, zerar os rankings, versão do programa e como pôr a roleta no OBS. Os atalhos de prêmio, as regras e os ajustes da roleta ficam na própria tela do bloco, que lembra os últimos usados.
- **Viewers:** todo mundo que já escreveu no chat com o programa aberto, venceu ou tem tokens, com busca por nick. A ficha de cada um mostra o sprite, se é sub, a primeira e a última vez que apareceu, os dias na live, os sorteios em que entrou, os que venceu, quantas vezes escapou, as disputas que venceu, o que ganhou e o que falta enviar. É nela que o streamer troca o sprite da pessoa, volta ao inicial ou corrige os tokens.
  - Um dia na live é um dia em que a pessoa escreveu no chat enquanto o programa o lia. O dia vira às 6h, para uma live que passa da meia-noite contar uma vez só.
  - Quem já tinha vencido antes dessa contagem começa com os dias em que venceu.
- **Sprites:** importação dos sprites de uma pasta do streamer, a troca pelo chat e a lista dos que estão em uso.

O histórico segue a conta da Twitch, então quem troca de nick mantém as vitórias.

## Roleta no OBS

Uma fonte de navegador com fundo transparente, servida pelo próprio programa no mesmo PC. Ela se recarrega sozinha a cada sorteio novo e quando o programa abre de novo, então uma atualização não exige mexer no OBS.

1. **Aberto:** palavra-chave, prêmio, cronômetro, número de participantes e a última entrada.
2. **Giro:** faixa horizontal ou roda clássica, à escolha em cada sorteio. O app lembra a última, e dá para trocar entre um giro e outro. A partir de 60 participantes, o painel sugere a faixa.
3. **Captura:** o Pokémon do sorteado entra na Pokébola, que balança enquanto o prazo corre. O nome, a chance, o prêmio e o prazo ficam visíveis.
4. **Resultado:** o nome do vencedor pisca em uma fita por cima da tela, com confete, e dá lugar ao nick, prêmio e chance. Ou "escapou!".
5. **De volta à chamada:** depois de alguns segundos o resultado dá lugar à palavra-chave, que continua valendo. A roleta só some quando o sorteio é encerrado.

- O streamer escolhe por quantos segundos a roleta gira na velocidade máxima (1 a 60) e quantos leva desacelerando (2 a 30).
- Três tamanhos: pequena, grande e gigante. Só a roleta cresce, não o que fica ao lado. Nada é cortado: a roda maior aumenta o desenho, e em uma fonte de 1280 por 720 tudo diminui para caber. O painel diz a medida da fonte do OBS que evita isso. Na faixa, os cartões somem aos poucos ao chegar na borda.
- A lista de participantes pode aparecer ao lado, em ordem alfabética, e rola sozinha quando não cabe. O sorteado só sai dela depois que a roleta para.
- Os subs têm uma coroa depois do nick.
- Cada viewer recebe ao acaso o monstro 1, 4 ou 7 e fica com ele em todos os sorteios e nos rankings, até o streamer trocar. O monstro não muda a chance. Na roda, a fatia do sub é maior conforme o multiplicador.
- A roleta usa uma arena 3D com sprites animados: os 151 que vêm com o programa ou os importados. Sem WebGL 2, mantém os textos do sorteio e o resultado. Os rankings e o mural são em pixel art, no estilo Game Boy Advance, menos os sprites. O painel é mais limpo.
- Sons de entrada, giro, captura e fuga, com volume ajustável. São criados pelo próprio programa, então não há direitos de terceiros. No OBS eles tocam sempre. Um navegador comum só os libera depois de um clique na página, e a roleta avisa quando falta esse clique.
- Funciona a partir do Chromium 103, o navegador interno de versões do OBS anteriores à 31.
- Sorteio de teste com participantes falsos, que não grava nada nem fala no chat e funciona até sem conta conectada. Os sorteados falsos se revezam: um responde, o seguinte escapa.

## Sprites do streamer

- O streamer informa uma pasta com sprites em `.webp`, animados ou não, e clica em "Importar". O número no nome do arquivo identifica o monstro. As versões menores, para os rankings e o painel, são geradas a partir dele.
- Cada importação troca todos os sprites em uso. O programa guarda uma cópia, então a pasta pode ser mudada ou apagada depois.
- Os sprites antigos só saem quando todos os novos ficam prontos. Se um arquivo não abrir, nada muda, e o painel diz qual foi.
- Não dá para importar com um sorteio aberto, nem abrir um sorteio durante a importação, que leva de 1 a 2 minutos para 151 sprites.
- O limite é de 529 sprites.
- Se a coleção não tiver os monstros 1, 4 e 7, os três primeiros são os iniciais. Se não tiver o que foi escolhido para um viewer, ele volta ao inicial.

## Troca de sprite pelo chat

Começa desligada. Enquanto está assim, o programa ignora os comandos.

| Comando | Quem pode | O que faz |
|---|---|---|
| `!sprite 25` | Todos | Troca para o sprite 25 e gasta 1 token |
| `!sprite` | Todos | Diz quantos tokens a pessoa tem |
| `!token nick 3` | Streamer e moderadores | Dá 3 tokens para uma pessoa |
| `!tokenstodos 3` | Streamer e moderadores | Dá 3 tokens para todos |
| `!setartokens 3` | Streamer e moderadores | Deixa todos com 3 tokens, sem somar ao que tinham |

- Todos começam com zero. O streamer e os moderadores também gastam tokens para trocar.
- "Todos" são os viewers que o programa já conhece e quem está no chat na hora, mesmo sem ter escrito nada. Quem chegar depois começa com zero.
- Um pedido que não muda nada, como um sprite que não existe ou que a pessoa já usa, não gasta token.
- Cada troca e cada token dado são confirmados no chat, inclusive quando o streamer muda os tokens pela ficha do viewer. As respostas saem pela mesma conta que anuncia os sorteios. Pedidos recusados da mesma pessoa são respondidos no máximo a cada 30 segundos.
- Cada comando dá de 1 a 1.000 tokens, e uma pessoa pode ter até 9.999. O `!setartokens` vai de 0 a 1.000.

## Bot no chat

Mensagens editáveis, que podem ser desligadas: sorteio aberto, sorteado (com a chance e o prazo), capturado, escapou e sorteio encerrado. Ele não confirma cada entrada.

- As mensagens saem pela conta do streamer, até ele escolher um bot. Se o bot for desconectado ou o login dele expirar, a conta do streamer assume.
- A mesma conta e a mesma autorização valem para os anúncios e para as respostas da troca de sprites. Cada anúncio pode ser desligado à parte.
- Se uma mensagem não sair, o painel avisa e diz o motivo. O sorteio continua normalmente.
- O que o programa escreve no chat nunca conta como entrada nem como resgate, mesmo pela conta do streamer.
- Se o programa fechar durante um resgate, o sorteado é chamado de novo na reabertura.

## Contas da Twitch

| Conta | Para quê |
|---|---|
| Streamer | Ler o chat, conferir seguidores, listar quem está no chat e, sem um bot, escrever as mensagens |
| Bot (opcional) | Escrever as mensagens |

- O streamer escolhe por qual conta as mensagens saem: a do bot, que ele mesmo cria e conecta, ou a dele próprio.
- Nenhuma conta vem cadastrada no instalador.
- O login é por código: o programa mostra um código, e o streamer o autoriza no site da Twitch. Nenhuma senha passa pelo programa.
- Um login sem uso por 30 dias expira. O painel avisa antes de iniciar o bloco.

## Tecnologia

- Electron, com TypeScript em todas as partes e telas em React. Dados em SQLite, no PC do streamer.
- Instalador para Windows, sem exigir administrador.
- O instalador é enviado direto ao streamer, e cada versão nova também. Ele a abre por cima da antiga, e os dados continuam.
- A atualização automática está pronta, mas desligada, porque exigiria deixar os instaladores em um endereço público. Ligada, ela procura versões novas ao abrir e a cada 4 horas, avisa no painel e instala ao fechar o programa ou pelo botão "Atualizar agora". Com um bloco aberto, nada é baixado nem instalado.

Motivos registrados em [ADR 0001](adr/0001-app-local-no-pc-do-streamer.md) e [ADR 0002](adr/0002-electron-em-vez-de-tauri.md).

## Ordem de construção

Tudo abaixo faz parte da primeira versão.

1. **Caminho completo mínimo:** login, leitura do chat, um sorteio simples e o resultado aparecendo no OBS. Testa cedo as partes mais incertas.
2. **Regras do sorteio:** entrada, chance, giro, resgate e sorteio de teste, com testes automatizados.
3. **Vitórias:** blocos, lista, entrega, correções, disputas externas e a opção de impedir quem já venceu no bloco.
4. **Roleta final:** faixa, roda, captura, sons e mensagens do bot.
5. **Rankings, mural e histórico.**
6. **Instalador e atualização.**

## Fora da primeira versão

- Página pública, painel online ou uso por mais de um canal.
- Entrada paga ou qualquer uso de tokens que mude a chance.
- Entrada por usuários ativos ou por número aleatório.
- Chance diferente por tier de sub.
- Cadastro do nick do jogo.
- Backup automático.
- Exportar para planilha e importar vencedores antigos.

## Riscos aceitos

- **Sem backup:** se o PC for formatado sem copiar os dados, o histórico e os rankings se perdem.
- **Imagens dos Pokémon:** pertencem à The Pokémon Company. O programa não deve ser vendido, e as imagens devem ser fáceis de trocar.
- **Aviso do Windows:** sem uma assinatura paga, a primeira instalação mostra um alerta de segurança.
