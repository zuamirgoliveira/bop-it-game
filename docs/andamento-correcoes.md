# Correções pedidas pelo dono em 20/12/2026

Registro de 4 pontos levantados pelo dono depois de jogar a versão em produção. Serve para retomar de onde parou, por qualquer pessoa ou sessão: cada ponto tem o que foi pedido, o que já se sabe, o que foi feito e o próximo passo.

**Regras:** as mesmas de [andamento-interface.md](andamento-interface.md) (branch `feat/interface-acessivel`; `npx tsc -b`, `npm test` e `npm run build` antes de cada commit; este arquivo atualizado no mesmo commit). Só o ponto 1 tem autorização para ir à `main` agora; os outros esperam a validação do dono.

**Como retomar:** ler a tabela, depois a seção do primeiro ponto que não está **feito**. `git log --oneline --grep="(C1)"` (C1 a C4) acha os commits de cada ponto.

| Ponto | O que é | Status |
|---|---|---|
| C1 | Ocultar o "Jogar junto" do menu, merge na `main` e push | feito |
| C2 | Figurinhas: inconsistência para quem já tinha placar; simular cada uma das 12 | pendente |
| C3 | Grita! com voz gravada: o som corta no meio e o comando seguinte fica sem som | pendente |
| C4 | Passa! com 3 jogadores (um com Tempo extra Bastante): perde a sincronia quando o Grita! é liberado | pendente |

## C1. Ocultar o "Jogar junto"

**Pedido:** o "Jogar junto" (Revezamento e Cooperativo) não devia estar liberado. Ocultar o botão, merge com a `main` e push (autorizado pelo dono em 20/12/2026).

**Feito:** o botão sai do menu. O código dos dois modos fica (motor, telas, testes). Para ver o botão (capturas ou teste no tablet), grave `localStorage.setItem('bopit.junto', '1')` e recarregue; as capturas `revezamento`, `cooperativo` e `coopLongo` fazem isso sozinhas (`abrirJogarJunto`). Conferido com `node scripts/capturas.mjs menu revezamento cooperativo`.

A `main` recebeu este commit e foi publicada em 20/12/2026, a pedido do dono (a versão anterior em produção era a `fff95d1`).

## C2. Figurinhas para quem já tinha placar

**Pedido:** a ideia das figurinhas foi aprovada, mas o dono viu uma inconsistência para quem já tinha dados no jogo (recordes, peças aprendidas). Não testou com uma conta zerada. Fazer simulações para cada uma das 12 figurinhas.

## C3. Voz gravada do Grita! cortada

**Pedido:** o Grita! tem voz gravada. Às vezes o som corta no meio, e o comando seguinte não toca o som dele: o jogador perde por não ter escutado o comando.

## C4. Passa! perde a sincronia quando o Grita! é liberado

**Pedido:** no Passa! com 3 jogadores, um com Tempo extra Bastante e dois sem ajuda, quando o Grita! foi liberado, as batidas e o tempo pareceram perder a sincronia.
