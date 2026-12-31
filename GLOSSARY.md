# Roleta Live

Gerenciamento dos sorteios feitos na live de um único canal da Twitch: da entrada dos viewers pelo chat até a entrega dos prêmios e os rankings.

## Linguagem

### Sorteio

**Operador**:
Quem conduz o bloco e entrega os prêmios. É o próprio streamer.
_Evitar_: Admin, moderador, usuário

**Bloco**:
O período de uma live dedicado a premiar viewers, com início e encerramento marcados pelo operador. Pertence inteiro à data em que começou, mesmo que passe da meia-noite.
_Evitar_: Sessão, dia de live, evento

**Sorteio**:
Uma rodada dentro de um bloco, com uma palavra-chave e um prêmio, da qual saem um ou mais vencedores, um por vez.
_Evitar_: Giveaway, raffle, rifa

**Sorteio de teste**:
Um sorteio com participantes falsos, para o operador ensaiar e ajustar o OBS. Não vale prêmio nem gera vitória.
_Evitar_: Simulação, ensaio, demonstração

**Disputa externa**:
Uma competição dentro do bloco que acontece fora da roleta, como marbles ou corrida de carrinhos, com vencedores informados pelo operador. Não tem resgate.
_Evitar_: Sorteio externo, sorteio por fora, minigame

**Palavra-chave**:
O texto que o viewer digita no chat para entrar em um sorteio. Vale desde a abertura até o encerramento do sorteio, inclusive entre um giro e outro.
_Evitar_: Comando, ticket, senha

**Participante**:
Um viewer que está concorrendo em um sorteio. Entra sempre de graça e nunca aparece mais de uma vez ao mesmo tempo.
_Evitar_: Inscrito (confunde com sub), jogador

**Giro**:
Uma rodada da roleta que escolhe um sorteado entre os participantes daquele momento. Quem entra durante um giro ou um resgate concorre a partir do giro seguinte.
_Evitar_: Rodada, spin, sorteio

**Roda** e **Faixa**:
Os dois formatos da roleta. Na roda, cada participante tem uma fatia do tamanho da sua chance. Na faixa, os participantes passam em cartões por um marcador.
_Evitar_: Roleta clássica, roleta horizontal

**Monstro**:
O personagem que representa um viewer na roleta e nos rankings. Cada viewer recebe ao acaso um dos monstros iniciais e fica com ele até o operador trocar ou ele mesmo gastar um token. Não muda a chance.
_Evitar_: Avatar, mascote, Pokémon (que também pode ser um prêmio especial)

**Sprite**:
A imagem de um monstro. O operador pode trocar os sprites do programa pelos de uma pasta dele.
_Evitar_: Skin, figura

**Token**:
O que um viewer gasta para trocar de sprite pelo chat, um por troca. Todos começam com zero, e só o operador e os moderadores dão tokens. Não muda a chance.
_Evitar_: Ponto, moeda (que é a do jogo), ficha

**Sub**:
Um viewer com inscrição paga ativa no canal, de qualquer tier.
_Evitar_: Inscrito, assinante, membro

**Multiplicador de sub**:
Quantas vezes a chance de um sub é maior que a de um participante comum no mesmo sorteio.
_Evitar_: Sorte, bônus, tickets extras

**Barrado**:
Quem digitou a palavra-chave mas não cumpre uma regra daquele sorteio, como seguir o canal. Pode tentar de novo quando passar a cumprir.
_Evitar_: Bloqueado, recusado

**Bloqueado**:
Uma conta que nunca pode participar de sorteios.
_Evitar_: Banido (é o termo da Twitch para quem não pode usar o chat)

### Resultado

**Sorteado**:
O participante em quem a roleta parou e que ainda não resgatou o prêmio.
_Evitar_: Vencedor, ganhador

**Resgate**:
A confirmação de que o sorteado está presente, feita por uma mensagem dele no chat dentro do prazo ou manualmente pelo operador.
_Evitar_: Claim, confirmação, entrega

**Escapou**:
O desfecho do sorteado que não resgatou no prazo. Ele deixa de ser participante, mas pode voltar ao mesmo sorteio digitando a palavra-chave de novo.
_Evitar_: Perdeu, eliminado, expirado

**Vencedor**:
Um viewer que tem uma vitória. Um sorteado só vira vencedor depois do resgate.
_Evitar_: Sorteado, ganhador

**Vitória**:
O registro de que um viewer ganhou um prêmio em um sorteio ou em uma disputa externa. Um mesmo viewer pode ter várias no mesmo bloco.
_Evitar_: Win, premiação

**Anulação**:
A remoção definitiva de uma vitória registrada por engano, como se ela nunca tivesse existido.
_Evitar_: Cancelamento, estorno

### Prêmio

**Prêmio**:
O que o vencedor recebe por uma vitória: uma quantia em uma moeda ou um prêmio especial.
_Evitar_: Recompensa, drop

**Moeda**:
Uma das duas moedas do jogo usadas em prêmios: KK, que aceita decimais, ou DD, sempre inteira. As duas nunca são convertidas entre si nem somadas.
_Evitar_: Pontos, dinheiro

**Prêmio especial**:
Um item ou Pokémon dado como prêmio. Conta como vitória, mas não tem valor em moeda.
_Evitar_: Prêmio extra, raridade

**Pendente**:
O que um vencedor ainda tem a receber, somando as vitórias de todos os blocos desde a última entrega.
_Evitar_: Atrasado, em aberto, saldo

**Entrega**:
O envio ao vencedor, dentro do jogo e de uma só vez, de tudo o que ele tem pendente.
_Evitar_: Resgate, pagamento

### Ranking

**Ranking**:
A classificação dos vencedores em um período (diário, semanal, mensal ou all time) por um único critério: total em KK, total em DD ou número de vitórias. Os períodos seguem o calendário, pela data do bloco, com a semana de segunda a domingo.
_Evitar_: Leaderboard, placar

**Mural de especiais**:
A lista das vitórias com prêmio especial, da mais recente para a mais antiga. Não é um ranking, porque prêmios especiais não se comparam, mas é zerado junto com eles.
_Evitar_: Ranking de especiais, ranking extra
