# Correções pedidas pelo dono em 20/12/2026

Registro de 4 pontos levantados pelo dono depois de jogar a versão em produção. Serve para retomar de onde parou, por qualquer pessoa ou sessão: cada ponto tem o que foi pedido, o que já se sabe, o que foi feito e o próximo passo.

**Regras:** as mesmas de [andamento-interface.md](andamento-interface.md) (branch `feat/interface-acessivel`; `npx tsc -b`, `npm test` e `npm run build` antes de cada commit; este arquivo atualizado no mesmo commit). Só o ponto 1 tem autorização para ir à `main` agora; os outros esperam a validação do dono.

**Como retomar:** ler a tabela, depois a seção do primeiro ponto que não está **feito**. `git log --oneline --grep="(C1)"` (C1 a C4) acha os commits de cada ponto.

| Ponto | O que é | Status |
|---|---|---|
| C1 | Ocultar o "Jogar junto" do menu, merge na `main` e push | feito |
| C2 | Figurinhas: inconsistência para quem já tinha placar; simular cada uma das 12 | feito (falta o dono decidir o "Recorde batido" da 1ª partida) |
| C3 | Grita! com voz gravada: o som corta no meio e o comando seguinte fica sem som | pendente |
| C4 | Passa! com 3 jogadores (um com Tempo extra Bastante): perde a sincronia quando o Grita! é liberado | pendente |

## C1. Ocultar o "Jogar junto"

**Pedido:** o "Jogar junto" (Revezamento e Cooperativo) não devia estar liberado. Ocultar o botão, merge com a `main` e push (autorizado pelo dono em 20/12/2026).

**Feito:** o botão sai do menu. O código dos dois modos fica (motor, telas, testes). Para ver o botão (capturas ou teste no tablet), grave `localStorage.setItem('bopit.junto', '1')` e recarregue; as capturas `revezamento`, `cooperativo` e `coopLongo` fazem isso sozinhas (`abrirJogarJunto`). Conferido com `node scripts/capturas.mjs menu revezamento cooperativo`.

A `main` recebeu este commit e foi publicada em 20/12/2026, a pedido do dono (a versão anterior em produção era a `fff95d1`).

## C2. Figurinhas para quem já tinha placar

**Pedido:** a ideia das figurinhas foi aprovada, mas o dono viu uma inconsistência para quem já tinha dados no jogo (recordes, peças aprendidas). Não testou com uma conta zerada. Fazer simulações para cada uma das 12 figurinhas.

**Simulação** ([figurinhas.test.ts](../src/engine/figurinhas.test.ts), com o simulador [simula.ts](../src/engine/simula.ts)): o runner de verdade, com áudio falso, relógio controlado, armazenamento em memória e um robô que responde a cada comando. Cada figurinha é jogada numa conta zerada e numa com placar de antes do álbum. Roda em menos de 1 s (`npx vitest run src/engine/figurinhas.test.ts`).

**O que a simulação mostrou:** as regras de ganhar funcionam como foram escritas (primeiro acerto; 10 e 25 seguidos; Velocidade 5 aos 20 acertos no Clássico; Peça nova aos 10 e Todas liberadas aos 120 no Ação; Sabe as 15; Desafio cumprido; Turma de 4 e Campeão no Passa!). As inconsistências estavam nas regras:
1. **Conta com placar abria o álbum vazio**, mesmo com recorde de 41 no Ação, as 15 peças sabidas e 15 estrelas: o álbum só contava o que acontecesse depois dele. Para ganhar a "Primeira estrela", a pessoa precisava refazer uma lição; o "Recorde batido" exige passar o recorde antigo (41 no Ação é difícil).
2. **Conta zerada: a 1ª partida mostra "Novo recorde!" com fanfarra, mas não dá "Recorde batido"** (a regra é "passe o seu recorde", e antes não havia recorde). A figurinha só vem na 2ª partida, se passar a 1ª.

**Feito:** figurinhas de antes do álbum (`pastStickers` em [album.ts](../src/engine/album.ts)): na primeira leitura do álbum, a conta ganha (e fica com elas coladas, sem aparecerem como novas no fim da partida) as que os dados guardados provam: Primeiro acerto (recorde maior que 0 num modo solo), Primeira estrela (uma ⭐), 10 e 25 seguidos (com até 3 vidas, um recorde de N tem uma sequência de pelo menos N/3: 30 e 75 pontos), Peça nova (10 no Ação), Todas liberadas (120 no Ação) e Sabe as 15. Ficam de fora as que nada guardado prova: Velocidade 5 (dependia da aceleração escolhida na época), Recorde batido, Desafio cumprido, Turma de 4 e Campeão. Só na branch: espera a validação do dono.

**Decisão do dono (pendente):** o ponto 2. Opções: (a) a 1ª partida também dá "Recorde batido" (fica fácil: toda conta ganha duas figurinhas na 1ª partida); (b) manter a regra e, sem recorde anterior, o fim dizer "Primeiro recorde!" em vez de "Novo recorde!"; (c) deixar como está. Recomendação: (b). A simulação tem um teste que descreve o comportamento de hoje (`a 1ª partida de uma conta zerada diz "Novo recorde!"…`): mude-o junto.

**Se o dono tiver visto outra inconsistência:** perguntar qual tela e quais dados (perfil, recordes); a simulação aceita qualquer conta inicial (`comPlacar`, `veterana`).

## C3. Voz gravada do Grita! cortada

**Pedido:** o Grita! tem voz gravada. Às vezes o som corta no meio, e o comando seguinte não toca o som dele: o jogador perde por não ter escutado o comando.

## C4. Passa! perde a sincronia quando o Grita! é liberado

**Pedido:** no Passa! com 3 jogadores, um com Tempo extra Bastante e dois sem ajuda, quando o Grita! foi liberado, as batidas e o tempo pareceram perder a sincronia.
