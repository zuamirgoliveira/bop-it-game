# Andamento da reforma da interface

Registro da implementação da [proposta de interface](proposta-interface.md). Serve para retomar o trabalho de onde parou, por qualquer pessoa ou sessão.

## Regras

- **Branch:** `feat/interface-acessivel`. Ela **só vai para a `main` depois da validação do dono**: o jogo está em produção, em lançamento controlado, e todo push na `main` publica.
- **Commits:** um por item (ou grupo pequeno de itens), sempre com o app funcionando: `npx tsc -b`, `npm test` e `npm run build` passando. A mensagem cita o código do item, por exemplo `feat: contagem 4-3-2-1 na tela (1.5)`.
- **Este arquivo** é atualizado no mesmo commit do item: status, decisões e próximo passo.
- Push só quando o dono pedir (push numa branch que não é a `main` não publica nada).

## Como retomar

1. `git switch feat/interface-acessivel` e `git log --oneline main..` para ver o que já foi feito.
2. Ler a seção [Próximo passo](#próximo-passo) e a tabela de itens abaixo.
3. Conferir se o último commit está saudável: `npx tsc -b && npm test && npm run build`.
4. Para achar o commit de um item: `git log --oneline --grep="(1.5)"`.
5. Capturas de tela para comparar antes e depois: `npm run capturas` (ou `node scripts/capturas.mjs menu acao` depois de um build). Saem em `capturas/<data-hora>/`, fora do git. As de referência, antes da reforma, foram tiradas do commit `fca4144`.

## Próximo passo

Item 2.9 em andamento: partes 1 (Área dos adultos) e 2 (acertar o ritmo por toque) feitas. Próximo: parte 3, gravação em sequência (o app mostra a palavra, grava, toca e passa para a próxima) e o nome de cada jogador, falado no Passa! ("Passa para Ana!"). Depois: parte 4 (relatório local, seção 11 da proposta, que a 7.12 põe na Área dos adultos).

## Itens

Status: **feito**, **em andamento**, **pendente**, **decisão do dono** (precisa de uma escolha sua), **fora do código** (depende de pessoas ou de gravações).

### 0. Preparação

| Item | O que é | Status |
|---|---|---|
| 0.1 | Branch, este arquivo, público ampliado no `CLAUDE.md`, paleta e mockup na proposta | feito |
| 0.2 | Script de capturas de tela em `scripts/` (Chrome headless, sem dependências) | feito |

### Fase 1: correções e ganhos rápidos

| Item | O que é | Status |
|---|---|---|
| 1.1 | Classe própria para a tela Gravar voz (colisão com `.record`) | feito |
| 1.2 | Bola do Puxa! redonda | feito |
| 1.3 | Contraste: tinta escura nos botões vivos, contornos mais visíveis, sem "🏆 0" | feito |
| 1.4 | Texto mínimo de 16 px; dicas que cabem; nome da peça igual ao comando | feito |
| 1.5 | Contagem 4-3-2-1, "Mais rápido!" e retorno de acerto | feito |
| 1.6 | Erro que ensina e botão "Treinar esta peça" | feito |
| 1.7 | Toques ignorados enquanto uma ação de sensor está ativa | feito |
| 1.8 | Orientação travada durante a partida | feito |
| 1.9 | Pausa (botão, Voltar do Android, segundo plano) e saída com confirmação | feito |
| 1.10 | Semântica para leitor de tela e teclado | feito |
| 1.11 | Passa!: "Começar!" fixo, ▲▼ maiores, "Tempo extra" com rótulo, nome no pódio | feito |
| 1.12 | Confirmar antes de apagar voz; Sensores longe da criança; rótulos atuais | feito |
| 1.13 | Cadeado na peça bloqueada e aviso "Peça nova!" | feito |
| 1.14 | `prefers-reduced-motion` cobrindo o Grita! e o botão de gravar | feito |

### Fase 2: o jogo se adapta à pessoa

| Item | O que é | Status |
|---|---|---|
| 2.1 | Perfis de jogador em todos os modos, com recordes próprios | feito |
| 2.2 | Ajudas por perfil e predefinições Começando, Normal e Desafio | feito |
| 2.3 | Vidas e modo Tranquilo | feito |
| 2.4 | Escolher peças, modo um toque, sensores por toque, ordem fixa | feito |
| 2.5 | Batida visível contínua e barra de prazo opcional | feito |
| 2.6 | Mão animada no 1º pedido de cada peça; setas e progresso em todas | feito |
| 2.7 | Aprender como trilha: grupos, estrelas, "Próxima", minidesafio, instrução falada | feito |
| 2.8 | Volumes separados, som suave, velocidade da voz sintética | feito |
| 2.9 | Área dos adultos, calibração do atraso por toque, gravação em sequência, nomes falados | em andamento (parte 2 de 4) |
| 2.10 | Pré-permissão do microfone | pendente |

### Fase 3: identidade e encanto

| Item | O que é | Status |
|---|---|---|
| 3.1 | Tokens de design e cores das ações num só lugar (paleta nova) | pendente |
| 3.2 | Fontes empacotadas e ícones SVG | pendente |
| 3.3 | Peças redesenhadas em SVG e tabuleiro de encaixes | pendente |
| 3.4 | Temas Alto contraste, Calmo e Claro; animações reduzidas | pendente |
| 3.5 | Comemorações, figurinhas e personagem opcional | pendente |
| 3.6 | Modos Revezamento, Cooperativo e Duelo | pendente |
| 3.7 | Acionadores, menus narrados, jogar sem olhar, Libras | pendente |

## Decisões tomadas no caminho

- 18/12/2026: a proposta e o mockup foram aprovados pelo dono; o trabalho segue a ordem das fases.
- 1.1: as duas classes mudaram de nome, `.new-record` (fim de jogo) e `.record-screen` (Gravar voz), para a colisão não voltar.
- 1.14: a regra de movimento reduzido fica no **fim** do `styles.css`. Toda animação nova que se repete entra nela.
- Capturas: cenário `gravar` novo; o script aceita `texto=…` como seletor (botão pelo texto).
- 1.3: variáveis `--ink` (tinta escura sobre cor viva) e `--line` (contorno de controles, `#7a68a8`). O card Passa! clareou de `#9b5de5` para `#a774ee`, para a tinta escura dar 5,5:1 também no texto pequeno. Os cards ganharam uma linha que explica o modo ("3 peças", "15 peças / mexe o tablet", "2 a 4 pessoas"); o recorde some enquanto for 0, no menu e no placar da partida.
- Capturas: cenário `recordes` (menu com recordes salvos). O script espera o Chrome fechar antes de apagar o perfil temporário.
- 1.4: a dica das ações de sensor ("Incline como um copo!") **saiu do cartão** e aparece embaixo do comando, em 20 px, quando a ação é pedida. No cartão não cabia texto legível (97 × 71 px no Ação). O cartão mostra o ícone e a barra; sem sensor, diz "Toque!" e o comando diz "Toque no cartão!". O rótulo de cada peça é `ACTIONS[a].word` ("Gira!"), sem caixa alta.
- Capturas: cenário lento `acaoLonga`, só sob pedido (`node scripts/capturas.mjs acaoLonga`). Ele joga o Ação sozinho, fotografa aos 10 pontos e no primeiro comando de sensor.
- 1.5: o evento `beat` ganhou `count` (4, 3, 2, 1 na contagem; 0 fora dela), e o runner passa a tratar as batidas da contagem em `flushVisual`. Snapshot novo: `count`, `level` (nível de velocidade) e `speedupId`. A área do comando tem duas linhas fixas: o comando em cima e, embaixo, a dica de sensor **ou** a faixa "Mais rápido!" (a dica tem prioridade). A faixa dura um compasso. No acerto, a peça dá um pulo com brilho, o placar pula e um "+1" na cor da peça sobe; com movimento reduzido, só brilho e esmaecer.
- No Ação, aos 10, 20, 30… pontos, a aceleração e a peça nova chegam juntas: resolvido no 1.13 (uma faixa só).
- 1.6: depois de um erro, por `FAIL_REVEAL_MS` (1,2 s), a peça certa pulsa com "Era esta!" e a tocada ganha um ✕ (classes `.slot.reveal` e `.slot.miss`, desenhadas com `::after`). Só depois vem o cartão; no Passa!, a passagem, e o "Pronto!" espera a revelação mais os 1,5 s de antes. O cartão explica ("Você puxou. Era 🔴 Bate!"; no *early*, "Calma! Espere ouvir o comando 👂"), troca "0 pontos" por "Tente de novo!", mostra o recorde e quanto faltou, e oferece "🎓 Treinar <peça>", que abre o Aprender já nela (`TutorialScreen` recebe `initial`). Botão secundário novo, `.btn2` (≥ 56 px). O som de erro mais suave fica para o 2.8.
- Capturas: cenários `erro` (peça errada, cartão e Treinar) e `passaJogo` (Passa! com erro e passagem).
- 1.7: regra em `touchIgnored` (actions.ts, com teste). Com o sensor funcionando, durante Bebe!, Nina!, Atende!, Serra! e Grita!, o toque numa peça é ignorado. Sem o sensor, o cartão vira botão e o toque volta a valer. O runner marca a origem: `input(ação, 'sensor')` vem do detector. **Efeito para quem joga:** segurar o tablet com as duas mãos e encostar numa peça não encerra mais a partida, o que ajuda criança pequena e idoso. A regra de ouro do `CLAUDE.md` foi atualizada.
- 1.8: `runner.lockOrientation()` trava na orientação exata do momento (`screen.orientation.type`, inclusive o lado) ao começar a partida e no treino de gestos de mexer o tablet. A tela volta a girar no fim da partida, ao sair e ao trocar para uma peça de toque no Aprender. O `App` pede a trava de novo depois que a tela cheia é concedida (no navegador, a trava exige tela cheia; no app instalado, não). **Falta validar no tablet:** o Chrome headless não gira a tela.
- 1.9: o ✕ que saía na hora virou "⏸ Pausar", que abre o diálogo Continuar / Recomeçar / Sair da partida; sair exige dois toques. Status `paused` no runner, por cima da partida ou da passagem (`pausedFrom`). A partida pausa sozinha em segundo plano e ao sair da tela cheia; o Continuar pede a tela cheia de novo. Para o Voltar do Android, o módulo `src/back.ts` (com testes) mantém **uma** entrada no histórico enquanto houver camadas: na partida, pausa ou continua; nas outras telas, volta ao menu; no diálogo de configurações, fecha.
- Capturas: cenário `pausa` (botão, Continuar, Voltar e Sair). O script confere que a entrada do Voltar sai do histórico.
- 1.10: `src/components/a11y.tsx` concentra a semântica das peças. `pieceA11y(ação, onAct, locked)` dá papel de botão, nome igual ao comando ("Gira!") e a descrição do gesto (`GESTURE`: "arraste em círculo"). **Enter e Espaço fazem o gesto inteiro**, o que também serve a acionadores que mandam teclas. Peça bloqueada sai da ordem de foco. `src/components/Dialog.tsx` é o diálogo único (fim de jogo, pausa, pódio, passagem, configurações): `role="dialog"`, foco no botão marcado com `data-autofocus`, Tab preso e foco devolvido ao fechar. Na passagem, o foco vai ao "Pronto!" quando ele libera. O comando é anunciado numa região `aria-live="assertive"` (com a dica, se for de sensor); o placar, a cada 5 pontos, e o "Mais rápido!", numa `polite`. A área visual do comando ficou `aria-hidden`, para não ler duas vezes. Estados: `aria-pressed` em Clássico/Ação, ajuda do Passa! e chips do Aprender; o Som é `role="switch"` e ganhou "Ligado/Desligado" escrito. Emojis ao lado de texto vão em `<Emoji>` (`aria-hidden`); "🏆 23" é lido "Recorde: 23". Foco visível: anel amarelo de 4 px (`--focus: #ffd23f`). No teclado do computador, Espaço/Enter num botão aciona o botão e não vira Bate!.
- **Fica para o 3.7 (acionadores):** o toque duplo do TalkBack e a seleção do Acesso por interruptor geram um clique, e as peças de arrastar não respondem a clique. Tratar sem testar no aparelho arrisca contar o gesto duas vezes (o Bate! dispara no *pointerdown*), o que no jogo vira erro.
- 1.11: na configuração do Passa!, só a lista rola e o "Começar!" fica num rodapé fixo. Cada jogador ocupa duas linhas: nome com ▲▼ e ✕ de 48 px lado a lado; embaixo, "Tempo extra" com 🐢 Bastante · 🐇 Um pouco · Nenhum, nessa ordem em todo lugar (`HELP_ORDER` em players.ts). O ⚡ saiu do "Nenhum", para não confundir com o modo Ação. A opção escolhida ganha um ✓ no canto, além da cor, também em Clássico/Ação. O pódio diz "🏆 Ana venceu!" e explica o recorde: "Juntos: 23 acertos · recorde do grupo: 35". Degraus e confete ficam para o 3.5.
- Capturas: cenários `passa` (agora também com 4 jogadores e em pé) e `passaPodio` (3 jogadores, dois erram, pódio).
- 1.12: apagar uma voz abre o diálogo "Apagar a voz de "Bate!"?", com o foco no Cancelar (o botão seguro) e o Voltar do Android cancelando. O Sensores ficou atrás de um `HoldButton` ("segure 2 s", com barra que enche; no teclado, segurar Enter). É o mesmo mecanismo que o 2.9 vai usar para a Área dos adultos. Os rótulos dos traços saem do catálogo (ações de movimento + "parado"): sumiram penteia, chicoteia, martela e tacada.
- Capturas: cenário `gravar` testa a confirmação com uma voz de mentira gravada no IndexedDB (Cancelar, Voltar e Apagar); cenário `sensores` confere que um toque não abre e que segurar abre.
- 1.13: no Ação, a peça bloqueada deixou de ser a própria peça apagada e virou um encaixe vazio com cadeado (`LockedSocket` no GameScreen). Só a próxima da fila tem borda tracejada e "faltam N". O runner informa `nextPiece` (pela ordem de liberação da partida), `unlocked` e `unlockId`. Ao liberar, a peça balança e acende por um compasso (com movimento reduzido, só acende), e a faixa branca "✨ Peça nova: 👆 Peteleco!" ocupa a 2ª linha do comando. **Decisão do item 1.5 resolvida:** no Ação, a aceleração vem no mesmo acerto da peça nova, então a faixa diz "· mais rápido" junto, em vez de uma esconder a outra. A dica de sensor continua com prioridade nessa linha. O leitor de tela ouve "Peça nova: Peteleco!". A prop `locked` das peças saiu (peça bloqueada não é mais desenhada).
- Capturas: cenário `teclado`. Lê a árvore de acessibilidade (papel, nome e gesto das peças), faz Bate!, Gira! e Puxa! só com Enter, abre a pausa com Espaço, confere o Tab preso no diálogo e o foco em "Jogar de novo" no fim.
- 2.1: perfil = jogador salvo (nome, bicho, cor, Tempo extra) com recordes próprios (`Profile` em players.ts). Chaves: `bopit.profiles` (lista) e `bopit.profile` (perfil ativo; vazio = sem perfil). No menu, um chip no canto ("🐼 Ana ▾" ou "👤 Quem joga? ▾") abre "Quem vai jogar?": escolher, criar e editar (✎). O editor tem nome, 16 bichos, 8 cores (com nome para o leitor de tela) e o Tempo extra; apagar fica dentro do editor, segurando 2 s. No placar da partida aparece quem joga.
  - **Recordes:** Clássico e Ação passam a ser do perfil ativo. Sem perfil, valem os recordes de antes (`bopit.best`), que **não** passam para o primeiro perfil criado: ninguém perde recorde na atualização, e o recorde de um não vira o de outro. O recorde do Passa! continua do grupo.
  - **Efeito para quem joga:** o Tempo extra do perfil passa a valer também no Clássico e no Ação. Um perfil com 🐢 Bastante ganha +2 batidas em todo comando (no começo, cerca de 3,5 s em vez de 2,1 s), o que ajuda criança pequena e idoso. Quem joga sem perfil não muda nada.
  - **Passa!:** "Quem mais joga?" mostra os perfis salvos fora da lista; um toque inclui. A lista começa pela escalação da última partida (`bopit.passRoster`) ou, na primeira vez, pelo perfil ativo e outros salvos. Jogador novo vira perfil quando a partida começa. Os jogadores antigos do Passa! (`bopit.players`) viram perfis na primeira abertura; a chave antiga fica intacta, então voltar para a versão da `main` não perde nada.
  - **Ficou para depois:** o "Quem vai jogar?" na primeira abertura vai com a primeira lição (feito no 2.7, parte 3). Editar e apagar perfis saem do seletor e vão para a Área dos adultos no 2.9.
  - `HoldButton` passou a engolir o clique de soltar o dedo depois de completar. Antes, esse clique caía no que surgia por baixo: no seletor, fechava o diálogo; no Sensores, apertaria um botão da tela nova. `useDialogLayer` (Dialog.tsx) virou o jeito padrão de abrir um diálogo com camada do Voltar.
- Capturas: cenários `perfis` (criar, jogar com o chip no placar, editar, um toque não apaga, segurar apaga) e `passaPerfis` (Passa! com perfis salvos).
- 2.2: os ajustes ficam em `Player.tune` (`src/engine/tuning.ts`; sem `tune` = Normal, e `tuningOf` corrige dado estragado): velocidade no começo (60–120), velocidade máxima (100–160), aceleração (não, devagar, normal), tocar antes da hora (é erro ou não conta) e brilho na peça pedida (sempre, só nas novas, nunca). O Tempo extra (`help`) faz parte da predefinição.
  - **Predefinições:** 🌱 Começando (70 → 110, acelera pela metade, Tempo extra Bastante, tocar antes não conta), 🙂 Normal (o jogo de sempre) e 🔥 Desafio (100 → 160, a peça pedida não brilha). Os ícones da proposta (🐢🐇⚡) mudaram: 🐢🐇 já são do Tempo extra e ⚡ é do modo Ação.
  - **Editor do perfil:** "Como Ana joga" com os três cartões e um quarto, "Ajustes finos", que vira "Personalizado" (escolhido) quando os valores não batem com nenhuma predefinição, com um resumo a partir da mais parecida ("Começando, mas começa em 75 · brilho só nas novas"). O Tempo extra saiu do editor e foi para os ajustes finos. Deitado, o editor tem duas colunas (quem é · como joga) e o Apagar divide a última linha com Cancelar e Pronto. A lista "Quem vai jogar?" mostra a predefinição de cada perfil.
  - **Ajustes finos** (`TuneDialog`): − e + grandes em vez de controle deslizante (melhor para tremor), e a velocidade traduzida em segundos: "Para responder: 4,3 s no começo · 2,7 s no máximo". O Voltar fecha só esse diálogo, sem gravar.
  - **Efeito para quem joga:** no Começando, o 1º comando dá cerca de 4,3 s (no Normal, 2,1 s), a velocidade sobe a cada 10 acertos (no Ação, 20) e para em 110, e tocar antes de ouvir o comando não encerra a partida: serve à criança pequena, a quem tem tremor e ao idoso. No Desafio, o 1º comando dá 1,8 s e o prazo chega a 1,1 s no teto (no Clássico, a janela ainda encolhe até cerca de 0,9 s); sem o brilho, a pessoa acha a peça pelo nome e pelo ícone: serve a adolescentes e adultos. Normal e "sem perfil" não mudam.
  - "Só nas novas" acende a peça nos 3 primeiros pedidos dela na partida. A janela que encolhe depois do teto (Clássico) só vale com aceleração normal.
  - **Passa!:** a velocidade é a do grupo, porque a música é uma só; de cada perfil valem, na vez da pessoa, o Tempo extra, o tocar antes da hora e o brilho. O recorde continua por perfil e modo, qualquer que seja o ajuste.
  - `active` das peças virou só o brilho: a barra do cartão de sensor segue o progresso mesmo com o brilho desligado.
  - **Ficam para os próximos itens:** vidas (2.3) e peças escolhidas ou trocando de lugar (2.4); entram nas predefinições quando existirem.
- Capturas: cenário `ajustes` (predefinição, ajustes finos, Voltar, "Personalizado", editor sem rolar deitado e em pé; na partida, brilho nos primeiros pedidos, toque antes da hora que não conta e Desafio sem brilho). O `perfis` passou a escolher o Começando no lugar do Tempo extra.
- 2.3: ajuste novo "Quando errar" (`Tuning.errors`): Acaba, ❤️ 3 vidas ou Sem fim (o modo Tranquilo). O Começando passou a ter 3 vidas.
  - **Erro que não encerra:** status `oops` no runner. A peça certa pulsa ("Era esta!", como no 1.6), a música para e o comando diz "Ops! Você puxou. Era 🔴 Bate!", com os corações embaixo (no sem fim, "Vamos de novo!"). Depois de `FAIL_REVEAL_MS` + `OOPS_MS` (2 s no total) vem a contagem 4-3-2-1 e a partida segue, com o mesmo placar. Reaproveita `handoff`/`resume` do Passa!.
  - **Dificuldade elástica:** a cada erro desses, a velocidade volta um degrau (5 BPM), sem ficar abaixo da do começo (`Game.slowDown`).
  - **Placar:** ❤️❤️🤍 ao lado dos pontos; o leitor de tela ouve "Vidas: 2 de 3" e, no erro, "Ops! … Vidas: 2.".
  - **Sem fim:** não grava recorde e não mostra 🏆 (a pontuação só cresceria com o tempo e não se compararia com as outras partidas do perfil). Se o tempo estourar 3 vezes seguidas sem nenhum acerto (`IDLE_PAUSE_MISSES`), a partida pausa sozinha, para a música não tocar para sempre com o tablet largado.
  - Com 3 vidas, o recorde é a partida inteira. A pausa funciona durante o "Ops!". No Passa!, o ajuste não vale: quem erra sai (ou perde a rodada), como antes.
  - **Efeito para quem joga:** com 3 vidas, a criança pode errar duas vezes sem perder a partida, e cada erro deixa o jogo um pouco mais lento: quem está com dificuldade ganha tempo, em vez de recomeçar do zero. O sem fim tira a frustração do "acabou" (crianças pequenas, TEA, TDAH). O som de erro ainda é a buzina de sempre: o som suave fica para o 2.8.
- Capturas: cenário `vidas` (3 erros com vidas até o cartão de fim; sem fim com 3 estouros de tempo até a pausa sozinha, e o Continuar). O diálogo de ajustes ganhou duas colunas no tablet deitado (Velocidade · Ajudas), para a linha nova caber sem rolar.
- 2.4: quatro adaptações novas no perfil (`Tuning`): um toque (`oneTap`), sem mexer o tablet (`touchOnly`), peças extras desligadas no Ação (`off`) e ordem fixa de liberação (`fixedOrder`). **Não fazem parte das predefinições:** escolher Começando, Normal ou Desafio não mexe nelas (`applyPreset`), e elas não tiram o perfil da predefinição (`presetOf` só compara os campos de dificuldade). São sobre o corpo e o lugar de quem joga, não sobre dificuldade.
  - **Onde fica:** cartão "✋ Peças e gestos" no editor, embaixo das cores (com resumo: "um toque · sem mexer o tablet · 8 de 12 peças extras · ordem fixa"), que abre o diálogo "Peças e gestos de Ana" (Gestos · Peças no Ação, em duas colunas deitado).
  - **Um toque:** no GameScreen, o invólucro `.slot` captura o toque antes da peça (`onPointerDownCapture`): encostar já é o gesto inteiro, e o gesto de verdade nem começa. Vale para as 15 peças sem mexer nelas; o leitor de tela ouve "toque" como gesto (contexto `OneTap` em a11y.tsx). O Aprender continua ensinando os gestos de verdade.
  - **Sem mexer o tablet:** o runner trata sensor e microfone como indisponíveis para essa pessoa (`sensorFlags`): os cartões de Bebe!, Nina!, Atende!, Serra! e Grita! viram botões, como num aparelho sem sensor, e o detector não é armado. Nos modos solo, os sensores nem ligam e o microfone nem é pedido.
  - **Peças desligadas (Ação):** não aparecem (a célula fica vazia e as outras não mudam de lugar) e não são pedidas. Bate!, Gira! e Puxa! ficam sempre. Com menos peças, todas chegam antes.
  - **Ordem fixa:** a da lista de níveis (fáceis → difíceis), igual em toda partida.
  - **Passa!:** um toque e sem mexer o tablet valem na vez de cada um; as peças e a ordem são as do grupo.
  - **Efeito para quem joga:** com um toque, toda peça fica tão fácil de acionar quanto o Bate!, e o desafio passa a ser só ouvir e achar a peça (dificuldade motora, idosos, crianças pequenas). Sem mexer o tablet, quem não pode ou não deve mexê-lo (tablet apoiado numa mesa ou na cadeira de rodas, tremor, segurança) joga o Ação com cartões. Desligar peças adapta o jogo ao lugar (sem o Grita! num lugar silencioso) e à pessoa. A ordem fixa dá previsibilidade (TEA).
  - **Fica para o 3.3:** "Desafio: peças trocando de lugar a cada 20 pontos" (proposta, 7.4). No tabuleiro clássico em pé, a posição de cada peça está presa à área da grade pela classe; trocar de lugar pede posições por índice, que entram com o tabuleiro de encaixes.
- Capturas: cenário `pecas`, deitado e em pé: editor e diálogo sem rolar; no Ação, peças desligadas fora, a ordem fixa (a próxima é a Selfie!) e três acertos com um toque só, inclusive no Gira! e no Puxa!. Para caber em pé, os cartões do editor ficaram um pouco mais baixos.
- 2.5: ritmo visível. A contagem 4-3-2-1 e o "Mais rápido!" vieram no 1.5; faltavam a batida contínua e o prazo.
  - **Batida:** 4 pontos embaixo do comando, um por tempo do compasso, que acendem quando a batida é ouvida (`snap.beat`: uma atualização do snapshot por batida). Ficam num lugar fixo, com ou sem comando na tela, e só aparecem enquanto a música toca: somem na pausa, na passagem do Passa! e no "Ops!". Na contagem, cada número acende um ponto, o que ensina a ligar os pontos à batida. Com movimento reduzido, o ponto só acende, sem crescer.
  - **Barra de prazo:** duas barras na cor do comando, uma de cada lado dos pontos, que esvaziam em direção ao centro até o fim do prazo. O evento `command` passou a levar o `deadline`, que já inclui o Tempo extra e os extras das ações de sensor e de peça nova. `runner.deadlineLeft()` diz quanto resta pelo relógio do áudio, e a barra é desenhada a cada quadro direto no DOM (`requestAnimationFrame`), fora do estado do React. A barra não pisca nem muda de cor no fim, para não afligir.
  - **Ajuste do perfil** (`Tuning.timeBar`): "Barra de tempo na partida" (Mostra / Não mostra), nos ajustes finos, embaixo do tempo para responder. Faz parte das predefinições: desligada no Começando, ligada no Normal e no Desafio, e por isso também para quem joga sem perfil. No Passa!, vale a de quem está com o tablet.
  - **Efeito para quem joga:** quem não ouve bem a música passa a ver o ritmo (lugar barulhento, deficiência auditiva, som desligado). Quem precisa de referência visual de tempo (TDAH, idosos) vê quanto falta para responder. Para algumas crianças, ver o tempo correr gera ansiedade: por isso o Começando não mostra a barra, e qualquer perfil pode desligá-la.
  - **Para validar:** a barra aparece para quem joga sem perfil, porque esse é o Normal. É a primeira mudança visível na partida de quem já joga hoje; se for melhor manter o jogo de sempre igual, basta trocar o padrão do Normal para desligado (`NORMAL_PRESET` em tuning.ts).
  - Ajustes finos: o tempo para responder cabe numa linha ("Para responder: de 4,3 s a 2,7 s"). Deitado, Cancelar e Pronto sobem para a coluna da direita (também em "Peças e gestos"), para a linha nova caber sem rolar. A área do comando ficou 1 rem mais alta, cerca de 16 px a menos para o tabuleiro.
- Capturas: cenário `ritmo`, deitado e em pé: o ponto aceso anda na contagem, a barra aparece com o comando e esvazia, some na pausa, e o Começando mostra só os pontos.
- 2.6: primeira vez com cada peça.
  - **Peças que a pessoa já sabe:** cada perfil guarda as peças que já acertou (`Profile.learned`; sem perfil, `bopit.learned`). A peça entra na lista no primeiro acerto, na partida ou no Aprender. Errar não conta.
  - **Mão animada** (`GestureHint`): quando a peça pedida ainda não está na lista, um 👆 faz o gesto em cima dela, em loop: toca (Bate!, Selfie!), toca 2 e 3 vezes (Martela!, Estoura!), segura (Canta!), dá a volta no disco (Gira!), puxa para baixo (Puxa!), puxa para a esquerda e solta (Tacada!), risca para cima (Peteleco!) e esfrega (Limpa!). Some quando a pessoa encosta numa peça. No modo um toque, e nos cartões de sensor que viraram botão, a mão só toca. Nas peças de mexer o tablet, quem mostra o movimento é o ícone do cartão, agora também com o brilho desligado. No Aprender, a mão aparece em cada peça escolhida, até a primeira tentativa. Com movimento reduzido, a mão fica parada no ponto do gesto.
  - **Prazo:** enquanto a peça não está na lista, o pedido dela ganha o prazo de peça nova (+2 batidas, `NEW_ACTION_EXTRA_BEATS`), o mesmo que a peça recém-liberada no Ação já ganhava (os dois não somam). A proposta pedia isso para as 3 peças clássicas na primeira partida; valer para toda peça ainda não acertada cobre também o Ação e o Passa!.
  - **Dicas fixas, iguais em todas:** ↻ no canto do Gira!, ▼ no trilho do Puxa!, ← no gramado do Tacada!, além do ⇡, do 2× e do 3× que já existiam (`.gesture-badge`, um estilo só). O Canta! trocou a barra que enchia por um anel tracejado em volta do microfone, que enche enquanto o dedo segura.
  - **Progresso do gesto:** no Gira!, um anel em volta do disco enche no sentido do giro até os 40°. No Puxa!, o trilho acende atrás da bola enquanto ela desce: dourado no caminho, amarelo quando chega nos 55 px. As outras peças já tinham (contagem, barra, taco que fica amarelo).
  - **Gira! medido no centro do disco:** o ângulo era medido em volta do centro da peça inteira, que inclui o rótulo embaixo (uns 18 px abaixo do centro do disco). Agora é em volta do centro do disco, e o cabo branco acompanha o dedo exatamente. O limite continua 40°. **Efeito para quem joga:** girar perto da borda de cima conta o ângulo de verdade (antes contava um pouco menos) e perto da borda de baixo, um pouco menos do que antes. Quem gira em volta do disco, como a mão mostra, sente o mesmo ou um pouco mais fácil.
  - **Efeito para quem joga:** quem nunca passou pelo Aprender vê o que fazer na primeira vez que a peça aparece, com um pouco mais de tempo, em vez de perder por tempo sem entender (criança pequena, quem não lê, idoso). As setas fixas e o progresso mostram a quem faz "quase" que precisa de mais. Para quem já joga hoje (sem perfil), a mão aparece uma vez em cada peça, até o primeiro acerto dela.
- Capturas: cenário `maos`, deitado e em pé: mão no 1º Bate!, Gira! e Puxa!, que some ao encostar; anel do Gira! e trilho do Puxa! pela metade; as três ficam guardadas e o Bate! seguinte vem sem a mão; no Aprender, a mão no Martela! até o toque. O `pecas` confere que, no modo um toque, a mão do Gira! só toca.
- 2.7, parte 1: o Aprender vira uma trilha.
  - **Lições em grupos, todas na tela:** as 15 lições aparecem de uma vez, sem a rolagem lateral de antes: numa coluna à esquerda com o tablet deitado, em cima com ele em pé. Grupos: Clássico (Bate!, Gira!, Puxa!), Tocar (Selfie!, Estoura!, Martela!, Canta!), Arrastar (Peteleco!, Tacada!, Limpa!), Mexer o tablet (Bebe!, Nina!, Atende!, Serra!) e Voz (Grita!).
  - **Decisão para validar:** a proposta (7.2) agrupa só pelo gesto, com o Bate! em Tocar e o Gira! e o Puxa! em Arrastar. Aqui as 3 peças do Clássico vêm primeiro, num grupo próprio: o mapa de telas (7.1) começa por uma lição com Bate!, Gira! e Puxa!, e é com elas que se começa a jogar. Assim, o minidesafio desse grupo (parte 2) vira um Clássico em miniatura. As peças extras continuam agrupadas pelo gesto.
  - **Estrelas:** 3 acertos na lição dão uma ⭐, com fanfarra. Três pontos mostram os acertos (●●○). O chip ganha a ⭐ e o "Próxima ▶" fica verde. As estrelas são do perfil (`Profile.stars`; sem perfil, `bopit.stars`) e aparecem no Aprender ("⭐ 1 de 15") e no botão do menu, este só depois da primeira. Repetir uma lição com ⭐ treina de novo, sem perder a estrela.
  - **Próxima ▶** segue a ordem da trilha e já toca o comando da lição seguinte. Antes da ⭐, o botão fica discreto, mas funciona: ninguém fica preso numa lição que não consegue fazer.
  - **🔊 Ouvir** lê a palavra e a instrução com a voz sintética (`AudioEngine.say`), e não só o comando. Ao escolher uma lição, o comando continua tocando com a voz gravada, se houver. Com o som desligado, não fala.
  - **Lições de sensor:** dica de segurança em amarelo ("Segure o tablet com as duas mãos", "Faça sentado e segure firme", "Grite perto do tablet, sem encostar a boca"). Com perfil ativo, "Não dá agora? Trocar por toque" liga o "sem mexer o tablet" do perfil, o mesmo ajuste de "Peças e gestos" (2.4): o cartão vira botão, aqui e na partida. Sem perfil, não há onde guardar a troca, e o botão não aparece. Para um perfil que já joga sem mexer o tablet, o cartão é botão desde o início, sem ligar sensor nem pedir o microfone.
  - **Efeito para quem joga:** a pessoa vê todas as lições, sabe quanto já fez e tem sempre um próximo passo. Quem não lê (criança pequena, idoso com pouca leitura ou visão) ouve a instrução inteira. Quem não pode mexer o tablet (tablet preso num suporte, tremor, cadeira de rodas, idoso com pouca firmeza) troca as lições de sensor por toque sem precisar de um adulto nos ajustes.
- Capturas: cenário `aprender`, deitado e em pé: as 15 lições e a lição cabem na tela; 3 toques no Bate! dão a ⭐, que fica guardada; "Próxima" leva ao Gira!; o Bebe! mostra a dica de segurança; o menu mostra "⭐ 1 de 15". Cenário `aprenderPerfil`: "Trocar por toque" muda o perfil, o cartão vira botão e a ⭐ fica no perfil.
- 2.7, parte 2: minidesafio no fim de cada grupo.
  - **Onde:** nos grupos com 2 peças ou mais (Clássico, Tocar, Arrastar, Mexer o tablet), o "Próxima ▶" da última lição vira "🏁 Desafio". O Voz (só o Grita!) não tem. Como o "Próxima", o botão fica verde depois da ⭐, mas funciona antes.
  - **Como é:** as peças do grupo, a 60 BPM, sem acelerar, até 5 acertos seguidos. Um erro encerra. O sorteio sai do saco desde o primeiro comando (`skipIntro`), sem repetir a ordem da trilha. Valem as ajudas de quem joga: Tempo extra, toque antes da hora, brilho, um toque, sem mexer o tablet, e a mão animada com prazo maior na peça que a pessoa ainda não acertou. Não há recorde nem vidas.
  - **Tabuleiro:** o grupo Clássico usa o tabuleiro do Clássico. Os outros mostram só as peças do grupo: numa linha com o tablet deitado, em 2 colunas em pé. No placar, 5 pontos acendem a cada acerto, no lugar da pontuação e do recorde.
  - **Fim:** quem vence vê "🏁 Desafio cumprido!", com fanfarra. Depois do Clássico, o convite principal é "▶ Jogar Clássico" (o fluxo 7.1 vai da primeira lição à partida), e "🎓 Continuar aprendendo" fica ao lado. Depois dos outros grupos, o principal é "Continuar aprendendo", que leva à primeira lição do grupo seguinte, e ao lado fica "▶ Jogar Ação". Quem erra vê a revelação de sempre ("Era esta!") e depois "Quase!", com "↺ Tentar de novo" e "🎓 Treinar <peça>". Na pausa, "Sair do desafio" volta ao Aprender, na última lição do grupo; no fim, o Voltar do Android faz o mesmo.
  - **Decisão para validar:** "sem erro" (proposta, 7.2) virou "5 seguidos, sem errar": um erro encerra e a pessoa tenta de novo. A outra leitura seria um desafio em que errar não conta.
  - **No código:** `startDrill(grupo)` no runner e `snap.drill`. O início das partidas solo foi para `begin`, usado por `start` e `startDrill`; o Clássico e o Ação continuam começando do mesmo jeito. Os grupos, a trilha e as constantes do minidesafio foram para `src/engine/lessons.ts`, com testes. `endPractice` não desliga mais os sensores se a partida já começou: o Aprender fecha logo depois de abrir o minidesafio, e o Mexer o tablet perderia o sensor.
  - **Efeito para quem joga:** é a ponte entre o treino sem tempo e a partida. Tem o ritmo e a voz do jogo, mas é devagar, curto e só com as peças que a pessoa acabou de aprender. Quem erra ouve "Quase!" e tenta de novo na hora, sem placar de derrota.
- Capturas: cenário `desafio`, deitado e em pé: do Puxa!, "Desafio" abre o Clássico em miniatura; 5 acertos dão "Desafio cumprido!" sem gravar recorde; "Continuar aprendendo" leva à Selfie!; no Tocar, só as 4 peças (em 2 colunas em pé); um erro mostra "Quase!"; "Tentar de novo" recomeça e "Sair do desafio" volta ao Canta!.
- 2.7, parte 3: boas-vindas na primeira abertura (o fluxo 7.1 da proposta).
  - **Quando:** só na primeira abertura, quando o aparelho não tem **nenhuma** chave `bopit.*` guardada (`isFirstOpen`). Quem já joga hoje tem pelo menos a lista de perfis, que o menu grava ao abrir, e vai direto ao menu, como sempre. A tela marca `bopit.welcomed` quando a pessoa escolhe.
  - **Tela:** o logo, "Olá! Vamos aprender a jogar?" e "Quem vai jogar?", com "🙂 Criar um perfil" (abre o editor de perfil de sempre; ao salvar, o perfil fica ativo) e "Jogar sem perfil". Uma linha explica para que serve o perfil.
  - **Depois:** os dois caminhos levam à primeira lição do Aprender, no Bate!. A trilha segue sozinha: Gira!, Puxa!, o desafio do Clássico e, ao vencer, "▶ Jogar Clássico". O "Voltar" da lição leva ao menu.
  - **Fechar o app nas boas-vindas**, sem escolher, não grava nada: elas aparecem de novo na próxima abertura. O Voltar do Android ali fecha o app, como no menu.
  - **Efeito para quem joga:** quem abre o jogo pela primeira vez (criança, idoso, quem nunca viu um Bop It!) é levado a aprender as 3 peças antes da primeira partida, em vez de cair numa partida que acaba no primeiro erro sem entender por quê. Quem já joga não percebe diferença.
  - **Capturas:** com o armazenamento vazio, o app abriria nas boas-vindas em todo cenário. O script de capturas agora limpa o armazenamento e grava `bopit.welcomed` antes de cada cenário (`LIMPAR`). Cenário `boasVindas`, deitado e em pé: cria o perfil "Bia", cai na lição do Bate!, volta ao menu com a Bia ativa e sem entrada sobrando no histórico; sem perfil, também cai na lição; e quem já tinha recorde vai direto ao menu.
- 2.8: som e voz (proposta, 7.10).
  - **Volumes separados** (🔧 → "Volumes e voz"): Música (a bateria e os bipes da contagem), Voz (os comandos, gravados ou do Android) e Efeitos (o som das peças, o erro, o apito e a comemoração). Cada um tem 4 níveis: desligado, baixo, médio e alto. A voz não desliga, porque dá os comandos; para silêncio total, existe o Som. O nível alto é o volume de antes, e é o padrão: quem já joga não ouve diferença até mexer. Tudo vale na hora, e "🔊 Testar" toca um compasso, a voz do Bate! e o efeito dele.
  - **Som suave:** volume geral menor (0,5 em vez de 0,8), um compressor que segura os picos, o erro vira um "bloop" grave e curto, a comemoração fica com 3 notas redondas em vez de 6 quadradas, e o "Mais rápido!" e os bipes da contagem ficam mais macios. É do aparelho, não do perfil, porque o som é de todos na sala. O tema Calmo (3.4) poderá ligá-lo junto.
  - **Erro no som normal: mudou para todos.** A buzina (ondas dente de serra e quadrada, de 400 a 70 Hz, 0,7 s) virou uma descida mais curta (0,45 s), sem a dente de serra, menos áspera (princípio 2: "o padrão não assusta"). **Para validar:** se a buzina de antes fizer falta no Normal, basta voltar o `fail` de audio.ts.
  - **Apito do Passa!** com uma camada grave (600–725 Hz) junto do trinado agudo (2,4–2,9 kHz), que é a faixa que mais se perde com a idade.
  - **Velocidade da voz do Android:** Devagar (0,9×), Normal (1,15×) e Rápida (1,4×, a de sempre). Vale para os comandos sem voz gravada; o 🔊 do Aprender lê a instrução em até 1× e mais devagar no Devagar. **Efeito:** com a voz devagar, a palavra demora mais para terminar e, na velocidade máxima do jogo, pode encostar na batida seguinte. O prazo para responder não muda.
  - **Correção:** o Aprender não respeitava o "Som desligado" quando nenhuma partida tinha começado antes, porque o áudio nascia com som. Agora `ensureAudio` aplica as configurações toda vez.
  - **Efeito para quem joga:** quem é sensível a sons (TEA, zumbido, irritação com barulho) baixa a música, desliga os efeitos ou usa o som suave. Quem ouve pouco deixa a voz alta e a música baixa, para entender o comando. Idosos e quem processa a fala mais devagar escolhem a voz devagar.
- Capturas: cenário `som`, deitado e em pé: o diálogo cabe sem rolar; Música baixa, som suave e voz devagar ficam guardados; "Testar" toca sem erro.
- 2.9, parte 1: Área dos adultos (proposta, 7.12).
  - **Ajustes (🔧) enxutos:** Som (liga e desliga), "⚙️ Como <nome> joga" (só com perfil; abre o editor do perfil de quem joga) e "🔒 Área dos adultos", que só abre segurando 3 s, com um anel que enche ao lado do "segure 3 s", além da barra de sempre. O botão do menu passou a se chamar "Ajustes" (era "Configurações").
  - **Área dos adultos** (tela nova, `AdultScreen`): Som e ritmo (Volumes e voz, Atraso do som), Perfis (tocar na linha edita; "＋ Novo perfil"), Vozes (Gravar vozes) e Técnico (Sensores, agora sem o "segure", porque a área inteira já é protegida). Deitada, em 2 colunas; em pé, em 1 coluna que rola se precisar.
  - **"Quem vai jogar?" só escolhe e cria:** o ✎ saiu dele. Editar e apagar qualquer perfil ficam na Área dos adultos; o perfil de quem joga, também no "Como <nome> joga". Perfil criado na Área dos adultos não troca quem joga; no "Quem vai jogar?", o perfil novo continua entrando para jogar.
  - **Voltar:** da gravação e dos Sensores, volta para a Área dos adultos (antes, para o menu); de lá, para o menu.
  - **Decisão para validar:** o "Como <nome> joga" fica fora da área protegida, como no fluxo da proposta (7.1): qualquer pessoa muda as ajudas do perfil de quem joga. O "Apagar perfil", dentro dele, continua pedindo "segure 2 s".
  - **Efeito para quem joga:** a criança não chega por acaso nos volumes, no atraso, na gravação nem nos sensores (3 s é muito para um toque sem querer e pouco para um adulto). O adulto acha tudo num lugar só, sem conta nem senha; uma pergunta de conta excluiria quem tem discalculia.
  - Capturas: `gravar` e `sensores` entram pela Área dos adultos (um toque não abre; segurando 3 s, abre; o Voltar volta para ela). Cenário novo `adultos`: Ajustes com perfil, seletor sem ✎, editar outro perfil, perfil novo sem trocar quem joga, Volumes fechando com o Voltar e a tela em pé. `perfis`, `ajustes` e `pecas` editam pelo "Como <nome> joga".
- 2.9, parte 2: acertar o ritmo por toque (proposta, 7.12).
  - **Como funciona** (Área dos adultos → "🎯 Acertar o ritmo"): o app toca 4 cliques agudos para escutar (a tela conta 4, 3, 2, 1) e 8 cliques para tocar junto no botão vermelho, a 90 BPM. Cada toque conta para o clique mais próximo, se estiver a menos de meia batida dele (333 ms); só o primeiro toque de cada clique vale. Com 5 toques válidos ou mais, a **mediana** da diferença vira o atraso, arredondada a 10 ms e entre −100 e 300 ms (os limites do controle). Mostra o valor medido e o de antes; "Usar este" grava, e "Tentar de novo" repete. Com menos de 5 toques, "Não deu para medir".
  - **A tela não marca o tempo:** as 8 bolinhas acendem meia batida depois de cada clique, para a pessoa tocar pelo som, que é o que se quer medir. Cada toque mostra um anel que abre no botão.
  - **Os cliques vão direto ao volume geral:** os volumes de música e de efeitos não os calam. Com o Som desligado, o diálogo avisa e oferece "Ligar o som".
  - **O ajuste em milissegundos continua** logo abaixo, agora chamado "Ajuste fino do atraso", e mostra o valor medido.
  - **Medida:** o toque é comparado com o clique pelo relógio do áudio, descontada a latência de saída que o Android informa (como no jogo, em `Runner.heardNow`). O atraso medido soma o que o Android não informa (fone ou caixa Bluetooth, por exemplo) e o tempo do toque na tela. Quem toca junto costuma adiantar um pouco (de 20 a 50 ms); a mediana não tira isso, então o valor pode sair um pouco menor que o atraso real, e até negativo.
  - **Efeito para quem joga:** o atraso é do aparelho, vale para todos os perfis. Com fone ou caixa Bluetooth, o som chega depois; sem acertar o ritmo, o comando aparece na tela antes de ser ouvido e o prazo fica mais curto do que parece. Com o atraso certo, o jogo julga pelo que a pessoa ouve. Sem Bluetooth, o valor deve ficar perto de 0 e nada muda.
  - **Validar no tablet:** medir com o alto-falante do Tab A9 e com um fone Bluetooth, e conferir se os pontos da batida (2.5) passam a acender junto com o som.
  - Capturas: cenário `ritmoToque`, deitado e em pé: escuta (4, 3, 2, 1), toques junto com as 8 batidas, valor gravado no ajuste fino; sem tocar, "Não deu para medir"; o Voltar fecha o diálogo e fica na Área dos adultos.

## Pendências que dependem do dono

- **Vozes padrão empacotadas** (proposta, 7.10): muda o princípio de não ter arquivos de som.
- **Validação no tablet** de cada fase antes de ir para a `main`. Pontos que só o aparelho confirma: a trava de orientação (1.8); o Voltar e a pausa ao trocar de app, no navegador e no app instalado (1.9); se os pontos da batida acendem junto com o som (2.5: dependem do ajuste de atraso, como o julgamento de cedo e tarde).
- **Testes com pessoas** do público (proposta, seção 11).
