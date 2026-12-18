# Proposta de interface: UX, UI e acessibilidade

Estudo do estado atual da interface do **Bate!** e proposta para levá-lo além do MVP. O público considerado aqui é mais amplo que o descrito no `CLAUDE.md` (uma criança de 7 anos): **crianças típicas e atípicas, adultos de todas as idades e idosos**. Para todos eles, o jogo precisa ser acessível, divertido, desafiador e bonito.

- **Base analisada:** `main` no commit `c98e809`, em 18/12/2026. Nenhum arquivo do projeto foi alterado; este documento só descreve e propõe.
- **Como ler:** a seção 1 resume tudo. As seções 5 a 9 detalham, e a seção 10 organiza o trabalho em fases. Cada problema encontrado tem um código (ex.: **T6**), citado pelas propostas.
- Se a proposta for aceita, vale atualizar o "Público" do `CLAUDE.md`.

## Sumário

1. [Resumo](#1-resumo)
2. [Método e limites](#2-método-e-limites)
3. [Quem joga](#3-quem-joga)
4. [O que já funciona e deve ficar](#4-o-que-já-funciona-e-deve-ficar)
5. [Diagnóstico](#5-diagnóstico)
6. [Princípios de design](#6-princípios-de-design)
7. [Proposta de UX](#7-proposta-de-ux)
8. [Proposta de UI](#8-proposta-de-ui)
9. [Acessibilidade](#9-acessibilidade)
10. [Roteiro em fases](#10-roteiro-em-fases)
11. [Como validar](#11-como-validar)
12. Apêndices: [A. Medidas](#apêndice-a-medidas) · [B. Capturas](#apêndice-b-capturas) · [C. Referências](#apêndice-c-referências)

---

## 1. Resumo

**O que já é forte.** O comando chega por vários canais ao mesmo tempo: voz, palavra, ícone, cor e brilho na peça certa. Gesto incompleto, movimento e grito nunca causam erro. Há treino sem tempo nem erro, e o Passa! já dá ajuda por jogador. Começar a jogar custa um toque. É uma base mais acessível que a da maioria dos jogos casuais (seção 4).

**O que separa o MVP de um jogo pronto** são cinco lacunas:

1. **O ritmo só existe no som.** Não há batida visível, a contagem de entrada é só "Prepare-se…" e a aceleração é só um arpejo. Quem ouve pouco, ou joga sem som, perde metade do jogo.
2. **O jogo não comemora o acerto nem explica o erro.** O snapshot já tem `lastHit`, `hitId` e `bpm`, mas nenhuma tela os usa. Depois de um acerto, a área do comando apenas fica vazia. No fim de jogo, a peça certa não é mostrada.
3. **A dificuldade é igual para todos.** Velocidade, prazo, peças e "errou, acabou" são os mesmos para uma criança, um adulto e um idoso (a exceção é a Ajuda do Passa!). Quem não consegue fazer um gesto, como o Peteleco! em 250 ms ou sacudir o tablet, não tem alternativa.
4. **A navegação é frágil.** O Voltar do Android fecha o app. Não há pausa, o ✕ encerra a partida sem confirmar, ir para segundo plano faz perder por tempo, e a tela pode girar sozinha justamente nas ações de inclinar o tablet.
5. **O visual ainda é de protótipo.** Os emojis mudam de aparelho para aparelho, as peças seguem estilos diferentes, há textos de 11 a 13 px e pouco contraste em cards e botões. Há também dois defeitos visuais: a tela Gravar voz herda o estilo do "Novo recorde!" e a "bola" do Puxa! é desenhada como um oval esticado.

**As 12 mudanças de maior retorno**, na ordem sugerida (detalhes na seção 10):

| # | Mudança | Quem mais ganha | Esforço |
|---|---|---|---|
| 1 | Contagem 4-3-2-1 na tela, batida visível e aviso "Mais rápido!" | surdez, TDAH, quem joga sem som | P–M |
| 2 | Acerto comemorado: a peça pula, "+1", elogio curto | crianças, idosos | P |
| 3 | Erro que ensina: mostrar a peça certa e oferecer "Treinar esta peça" | crianças, deficiência intelectual, idosos | P |
| 4 | Pausa (botão e automática), Voltar do Android e saída com confirmação | todos | M |
| 5 | Orientação travada durante a partida e toques ignorados durante ação de sensor | todos, no modo Ação | P |
| 6 | Contraste ≥ 4,5:1 nos textos, texto de no mínimo 16 px, alvos de no mínimo 48 px | baixa visão, idosos | P |
| 7 | Corrigir os 2 defeitos visuais (Gravar voz e Puxa!) | todos | P |
| 8 | Primeira vez guiada: mão animada mostrando o gesto no 1º pedido de cada peça | novatos, não leitores, idosos | M |
| 9 | Perfis de jogador com ajudas e predefinições (Começando, Normal, Desafio) | atípicas, idosos, adultos | M–G |
| 10 | Escolher as peças, "modo um toque" e sensores trocados por toque | deficiência motora, idosos | M |
| 11 | Semântica para leitor de tela, teclado e acionador | tecnologias assistivas | P–M |
| 12 | Identidade visual própria: peças em SVG, ícones, fontes, temas Alto contraste e Calmo | todos | G |

Esforço, em estimativa grosseira: **P** até 1 dia; **M** de 2 a 5 dias; **G** mais de uma semana.

---

## 2. Método e limites

**Leitura do código.** Todas as telas, os componentes das peças, o `styles.css`, o `Runner`, o `Game`, o `AudioEngine` e o [modo-jogo.md](modo-jogo.md).

**Execução local.** O app rodou no servidor de desenvolvimento do Vite, só em `localhost`. Um script dirigiu o Chrome headless via CDP, como sugere o `CLAUDE.md`, com perfil novo e áudio mudo. O script jogou partidas de verdade:
- fez o gesto certo de cada comando (arco no Gira!, arrasto no Puxa!, toques no Martela!…);
- errou de propósito (peça errada, tempo esgotado);
- levou o Passa! com três jogadores até o pódio.

Os sensores de movimento foram emulados (`Emulation.setSensorOverrideEnabled`), para que os cartões de movimento aparecessem como no tablet.

**Tamanhos de tela testados:**

| Cenário | Viewport (px CSS) | DPR |
|---|---|---|
| Tab A9 deitado (principal) | 1005 × 600 | 4/3 |
| Tab A9 em pé | 600 × 1005 | 4/3 |
| Tab A9 com "Tamanho da tela" no máximo, ajuste comum entre idosos | 804 × 480 | 5/3 |
| Celular em pé e deitado | 412 × 915 e 915 × 412 | 2,625 |

> **Hipótese a confirmar:** o Tab A9 tem tela de 8,7" com 1340 × 800 px (≈ 179 ppi). Tablets Android dessa classe costumam ter largura mínima de 600 dp, o que dá DPR 4/3 e **1005 × 600 px CSS** com o tablet deitado. Não encontrei esse valor publicado. Para confirmar, abra `chrome://inspect` com o tablet no USB, ou mostre `innerWidth × innerHeight @ devicePixelRatio` na tela Sensores. Com essa hipótese, **1 px CSS ≈ 0,19 mm** no tablet. Se o DPR for 1, todas as medidas em milímetros deste documento ficam 25% menores.

**Medições:**
- tamanho de cada alvo de toque e de cada texto visível (`getBoundingClientRect`, `getComputedStyle`);
- contraste WCAG dos pares de cor do `styles.css`;
- árvore de acessibilidade (`Accessibility.getFullAXTree`);
- simulação de daltonismo, visão borrada e contraste reduzido (`Emulation.setEmulatedVisionDeficiency`).

**Referências:** WCAG 2.2, Game Accessibility Guidelines, Xbox Accessibility Guidelines, W3C COGA (deficiências cognitivas e de aprendizagem), W3C WAI sobre usuários idosos, guia de acessibilidade do Android e os cartazes *Dos and don'ts on designing for accessibility* do governo britânico. Os links estão no [apêndice C](#apêndice-c-referências).

**Limites:**
- **Sem o aparelho real.** No Linux, a fonte do sistema é Noto Sans (no Android, Roboto ou a fonte da Samsung) e os emojis são os do Google. **A Samsung desenha os próprios emojis**, então os ícones no tablet são diferentes dos capturados.
- **Sem ouvir o áudio**, porque o navegador estava mudo: o som foi avaliado pelo código.
- **Sem pessoas.** É um estudo de especialista (heurísticas, diretrizes, medições). As propostas precisam ser validadas com quem vai jogar (seção 11).

---

## 3. Quem joga

Cada pessoa é diferente. Os grupos abaixo servem para lembrar necessidades, não para rotular. Por isso a proposta aposta em **ajustes por perfil**, e não em uma "versão" do jogo para cada grupo.

| Quem | O que costuma pesar | O que o jogo precisa oferecer | Hoje |
|---|---|---|---|
| Criança típica (~7 anos) | lê devagar; quer ação imediata; se frustra com derrota rápida | comemoração, metas curtas, aprender jogando | bom começo; falta retorno de acerto e aprender dentro da partida |
| Criança autista (TEA) | sensibilidade a sons e luzes fortes; precisa de previsibilidade; transições bruscas incomodam; linguagem literal | perfil sensorial calmo, aviso antes das mudanças, ordem previsível, fim de jogo suave | buzina de erro áspera; peças novas em ordem sorteada; fim súbito |
| Criança com TDAH | impulsividade; atenção curta; precisa de retorno imediato | partidas curtas, retorno a cada acerto, tolerância a toque adiantado | tocar antes do comando encerra a partida ("Calma!") |
| Deficiência intelectual, síndrome de Down | processamento mais lento; motricidade fina; poucas opções por vez | prazo maior, menos peças, repetição, demonstração | prazo fixo fora do Passa!; 15 peças no Ação |
| Não leitores, dislexia | dependem de ícone, cor e voz | ícone igual à peça, instrução falada, a mesma forma de palavra em todo lugar | o ícone do comando é um emoji diferente da peça; as instruções do Aprender são só texto |
| Deficiência motora (paralisia cerebral, dispraxia, tremor) | gestos rápidos, precisos ou repetidos; segurar um tablet de ~330 g | alvos grandes, gesto simples alternativo, sensores trocados por toque, acionador externo | Peteleco! (≤ 250 ms), Martela! (2 toques em 0,8 s), Estoura! (3 toques) e sacudir o tablet não têm alternativa |
| Baixa visão, daltonismo (cerca de 1 em cada 12 homens) | texto pequeno, pouco contraste, cores parecidas | texto ≥ 16 px, contraste ≥ 4,5:1, forma e rótulo além da cor | rótulos de 12,8 px, dicas de 11,2 px; branco sobre laranja a 2,7:1 |
| Surdez, baixa audição | não ouve o comando nem a batida | ritmo visível, comando escrito (já existe), vibração quando houver | ritmo, contagem e aceleração só no som |
| Adultos | querem desafio e disputa justa com crianças | níveis difíceis, ajudas desligáveis, vantagem para os mais novos | teto de 140 BPM e brilho sempre ligado na peça pedida deixam o jogo fácil demais |
| Idosos | presbiopia; perda auditiva nos agudos; reação mais lenta; tremor; pouca familiaridade com deslizar e segurar; medo de "estragar" | texto grande, botões com rótulo, velocidade menor, gestos simples, confirmação antes de sair ou apagar | 🔧 sem rótulo; atraso do som em milissegundos; botões de 24 px de altura no Passa! |

---

## 4. O que já funciona e deve ficar

- **Comando redundante:** voz, palavra, ícone, cor e brilho na peça certa. É o que permite jogar sem ler, sem ouvir ou sem distinguir cores.
- **Erro só quando é erro.** Gesto incompleto, movimento, grito e toque em peça bloqueada são ignorados. Isso é raro em jogos e valioso para crianças pequenas e pessoas com tremor.
- **Prazo extra** para ações de sensor e recém-liberadas, e Ajuda por jogador no Passa!.
- **Treino sem tempo nem erro** (Aprender), com a voz do comando.
- **Retorno a cada etapa do gesto:** "2×" → "+1!", o balão que cresce, a barra do microfone, o taco que fica amarelo.
- **Um toque para jogar**, e "Jogar de novo" grande no fim.
- **Voz gravada pela família.** Ouvir a voz da mãe, do pai ou da avó é familiar e acolhedor, especialmente para crianças atípicas, e também resolve sotaque e vocabulário.
- **Posições fixas no modo Ação**, com o Bate! sempre no centro: boas para a memória espacial.
- **Sem flash de tela inteira** (o do Selfie! fica na peça), e as demonstrações dos cartões de sensor respeitam `prefers-reduced-motion`, menos a do Grita! (T15).
- **Passa! sem pressa:** o "Pronto!" não tem limite de tempo e ignora o toque de quem entrega o tablet.
- **Peças bloqueadas anunciadas como desativadas** ao leitor de tela: o `aria-disabled` do invólucro chega à peça.

---

## 5. Diagnóstico

Gravidade: **Alta** impede ou frustra muito algum grupo do público; **Média** atrapalha; **Baixa** é polimento.

### 5.1 Problemas transversais

| Cód. | Problema | Evidência | Gravidade |
|---|---|---|---|
| T1 | **Ritmo só no som.** A batida, a contagem de entrada e a aceleração não aparecem na tela. Os eventos `beat` até entram na fila visual, mas `flushVisual` só trata `command` e `pass`. | [runner.ts:260-285](../src/engine/runner.ts#L260-L285), [GameScreen.tsx:56](../src/screens/GameScreen.tsx#L56) | Alta |
| T2 | **Acerto sem retorno visual** além da animação da própria peça: o comando some e só o número muda. `lastHit`, `hitId` e `bpm` estão no snapshot, sem uso. | [runner.ts:50-57](../src/engine/runner.ts#L50-L57) | Alta |
| T3 | **Erro que não ensina.** O cartão diz "Ops! Era Gira!", mas não destaca a peça nem diz o que a pessoa fez (`fail.got` existe). O som de erro é uma "buzina" dente de serra (400 → 70 Hz, 0,7 s), áspera para quem é sensível a sons. | [GameScreen.tsx:144-163](../src/screens/GameScreen.tsx#L144-L163), [audio.ts:200-203](../src/engine/audio.ts#L200-L203) | Média |
| T4 | **Dificuldade igual para todos** fora do Passa!: começa em 85 BPM, a janela é de 3 batidas (2,1 s no início, 1,3 s no teto) e um erro encerra. | [game.ts:46-62](../src/engine/game.ts#L46-L62) | Alta |
| T5 | **Sem pausa.** O ✕ sai na hora, sem confirmar: perde a partida e, no Passa!, a do grupo inteiro. Não há tratamento de `visibilitychange`: se o app vai para segundo plano, a partida continua sem ninguém e, na volta, o mais provável é já ter acabado por tempo. | [GameScreen.tsx:43-45](../src/screens/GameScreen.tsx#L43-L45) | Alta |
| T6 | **O Voltar do Android fecha o app**, de qualquer tela: as telas são estado do React, sem entradas no histórico do navegador. | [App.tsx](../src/App.tsx) | Alta |
| T7 | **A tela pode girar no meio da jogada.** O manifest usa `orientation: 'any'` e a partida não trava a orientação. Virar o tablet "como volante" (Atende!) ou incliná-lo (Bebe!) pode disparar a rotação automática, e a grade passa de 5×3 para 3×5 debaixo dos dedos. | [vite.config.ts:30](../vite.config.ts#L30) | Alta |
| T8 | **Segurar o tablet pode causar erro.** Nas ações de sensor, a pessoa segura o tablet com as duas mãos. Se o polegar encostar numa peça de toque, é "peça errada". Em pé, o Selfie! fica no canto superior direito e o Canta! na borda direita, onde a mão segura. | [runner.ts:348-374](../src/engine/runner.ts#L348-L374), [game.ts:267-270](../src/engine/game.ts#L267-L270) | Média |
| T9 | **Pouco contraste.** Texto branco sobre o card Ação (laranja): 2,70:1; sobre o verde dos botões principais: 3,30:1; sobre o card Clássico: 3,68:1 ("🏆 23", a 90% de opacidade: 3,27:1). Bordas de botões secundários e o interruptor desligado: 1,83:1 contra o fundo. | [styles.css:36-44](../src/styles.css#L36-L44), [370-372](../src/styles.css#L370-L372), [849-856](../src/styles.css#L849-L856) | Média |
| T10 | **Texto pequeno.** Dicas dos cartões de sensor com 11,2 px (≈ 2,1 mm no tablet). Rótulos das peças no Ação, chips do Aprender e ▲▼ do Passa! com 12,8 px. Na simulação de visão borrada, ficam ilegíveis. | [styles.css:406-408](../src/styles.css#L406-L408), [440-442](../src/styles.css#L440-L442), [964-967](../src/styles.css#L964-L967) | Média (Alta para idosos) |
| T11 | **Cor fraca como identidade.** Entre as 15 cores há pares quase iguais: Bate!/Estoura! e Selfie!/Nina! (mesmo matiz), Puxa!/Grita! e Martela!/Serra! (1° de diferença), Gira!/Bebe! (9°). Com deuteranopia simulada, Bate!, Estoura!, Martela!, Tacada!, Serra! e Atende! viram tons de oliva. Peça bloqueada e opção escolhida (Passa!) são indicadas só por cor ou opacidade. No comando, palavra e ícone compensam. | [styles.css:240-248](../src/styles.css#L240-L248), [446-450](../src/styles.css#L446-L450), [621-689](../src/styles.css#L621-L689) | Baixa |
| T12 | **Emojis como ícones da interface.** Mudam de desenho por aparelho. Alguns são ambíguos: 🗣️ = Clássico; ⚡ = modo Ação **e** "sem ajuda"; 🔧 = configurações. Nas capturas, outros somem no fundo: 🗣️ azul no card azul, ⚡ amarelo no laranja. O ícone do comando (🔄, ⬇️) não se parece com a peça (disco listrado, alavanca). | [Menu.tsx:32-47](../src/screens/Menu.tsx#L32-L47), [actions.ts:9-26](../src/engine/actions.ts#L9-L26) | Média |
| T13 | **Semântica incompleta para tecnologia assistiva.** Gira!, Puxa!, Peteleco!, Tacada! e Limpa! são `div` com `aria-label`: o leitor de tela os vê como "genérico", não como controles. Som, Clássico/Ação, botões de ajuda e chips do Aprender não expõem estado. Comando, placar e fim de jogo não são anunciados (não há `aria-live`). As sobreposições não têm `role="dialog"`. O foco é o anel fino padrão do navegador, e peças bloqueadas continuam recebendo foco do teclado. | [Pieces.tsx:61](../src/components/Pieces.tsx#L61) e [96](../src/components/Pieces.tsx#L96), [TouchExtras.tsx:170](../src/components/TouchExtras.tsx#L170) e [214](../src/components/TouchExtras.tsx#L214), [PopScrub.tsx:160](../src/components/PopScrub.tsx#L160) | Média |
| T14 | **Layout frágil fora do tamanho ideal.** Com "Tamanho da tela" maior, as dicas transbordam dos cartões. No celular deitado, a última fileira do Ação fica cortada (`overflow: hidden`). No tablet, as peças do Ação ocupam cerca de metade da largura de cada coluna, e placar mais comando levam um terço da altura. O zoom está bloqueado (`user-scalable=no`). | [styles.css:195-203](../src/styles.css#L195-L203), [375-445](../src/styles.css#L375-L445), [index.html:5](../index.html#L5) | Média |
| T15 | **Animações.** `prefers-reduced-motion` só desliga a demonstração dos cartões de sensor, e nem todas: a regra do Grita! vem depois e tem a mesma especificidade, então a demonstração dele continua pulsando. O pulso do botão de gravar também fica de fora, e não há opção no app (crianças raramente usam a do sistema). | [styles.css:678-685](../src/styles.css#L678-L685), [904](../src/styles.css#L904) | Baixa |
| T16 | **Vibração como reforço.** O jogo vibra no acerto e no erro, mas muitos tablets não têm motor de vibração (confirmar no Tab A9). Não pode ser canal essencial. | [runner.ts:352](../src/engine/runner.ts#L352), [383](../src/engine/runner.ts#L383) | Baixa |

### 5.2 Por tela

**Menu**

| Cód. | Problema | Gravidade |
|---|---|---|
| M1 | Os cards não explicam a diferença entre Clássico e Ação. Numa instalação nova mostram "🏆 0", que não diz nada. | Média |
| M2 | 🔧 sem rótulo. O Aprender é um botão secundário, e nada sugere passar por ele na primeira vez. | Baixa |
| M3 | Não existe "quem está jogando": o recorde é um só por modo, dividido entre criança, adulto e avó. | Média |

**Configurações**

| Cód. | Problema | Gravidade |
|---|---|---|
| C1 | Mistura o que é do jogador (Som), calibração técnica ("Atraso do som: 0 ms", de −100 a 300) e diagnóstico de desenvolvedor (Sensores). Nada impede a criança de mexer. | Média |
| C2 | O som é só liga/desliga geral. O controle deslizante é o padrão do navegador, com polegar pequeno. | Baixa |

**Aprender**

| Cód. | Problema | Gravidade |
|---|---|---|
| A1 | Catálogo livre, sem ordem, progresso ou "próxima". A fileira de 15 chips não cabe na tela, não indica que rola e não separa os tipos de gesto (tocar, arrastar, mexer o tablet, voz). | Média |
| A2 | Nas peças de toque, só o texto explica o gesto; não há demonstração animada. Quem não lê depende do adulto. | Alta |
| A3 | Não há ponte para o jogo (um minidesafio), e o contador "✅ 0" não tem meta. | Baixa |

**Partida**

| Cód. | Problema | Gravidade |
|---|---|---|
| J1 | A contagem de entrada mostra "Prepare-se…" sem números. | Média |
| J2 | A peça pedida brilha (`.piece.active`). É uma ajuda importante, mas fixa: não dá para reforçá-la para quem precisa nem desligá-la para o adulto que quer desafio. | Média |
| J3 | O primeiro encontro com cada peça não ensina. Quem nunca passou pelo Aprender toca no disco do Gira!, nada acontece (gesto incompleto é ignorado) e perde por tempo sem entender por quê. | Alta |
| J4 | Dicas de gesto inconsistentes: Peteleco! tem ⇡, Martela! "2×", Estoura! "3×", mas Gira!, Puxa! e Tacada! não mostram direção. | Média |
| J5 | **Defeito no Puxa!** A "bola amarela" da instrução do Aprender é desenhada como um oval de 51 × 186 px que ocupa o trilho inteiro. O `.track` é flex com `align-items: stretch` (padrão), que estica a `.handle` e anula o `aspect-ratio: 1` ([styles.css:349-364](../src/styles.css#L349-L364)). | Média |
| J6 | O fim de jogo tem pouco contexto. Não mostra o recorde nem quanto faltou; "Menu" é um chip pequeno; não há atalho para treinar a peça que falhou; "0 pontos" em destaque desanima. | Média |

**Modo Ação**

| Cód. | Problema | Gravidade |
|---|---|---|
| X1 | A peça liberada não é apresentada: só deixa de estar apagada e já é pedida. | Média |
| X2 | A peça bloqueada é a própria peça a 25% de opacidade, sem cadeado nem meta. No começo são 12 peças apagadas disputando atenção. | Baixa |
| X3 | Peças pequenas para o espaço: Gira! com 84 px (≈ 16 mm), trilho do Puxa! com 38 px (≈ 7 mm), Martela! e Canta! com 71 px. As dicas dos cartões quebram em 3 linhas, e os emojis do Bebe! e do Serra! invadem a borda. | Média |
| X4 | O diálogo de permissão do microfone aparece ao iniciar o modo, sem explicação antes. | Baixa |
| X5 | Serra! pede para sacudir com força um tablet de ~330 g: risco de queda nas mãos de uma criança ou de um idoso. Grita! pode não caber em todo ambiente. Não dá para desligar nenhuma das duas. | Média |

**Passa!**

| Cód. | Problema | Gravidade |
|---|---|---|
| P1 | Com 4 jogadores, "Começar!" fica abaixo da dobra no tablet deitado. | Média |
| P2 | ▲▼ com 24 px de altura (≈ 4,5 mm). A ajuda tem só ícones (o `title` não aparece no toque), e a legenda está na ordem inversa dos botões (🐢 🐇 ⚡ na legenda, ⚡ 🐇 🐢 nos botões). | Média |
| P3 | Não é fácil descobrir que tocar no avatar troca o bicho. Sem perfis salvos, cada grupo novo redigita os nomes. | Baixa |
| P4 | Durante a partida, o número no alto é o total do grupo, mas fica ao lado do nome de quem joga, como se fosse dele. | Baixa |
| P5 | O "Pronto!" desativado (35% de opacidade, 2,6:1) parece quebrado, e não "quase pronto". | Baixa |
| P6 | A eliminação divide o cartão com a passagem. O pódio diz "🏆 Venceu" sem o nome de quem venceu. O recorde do modo é a soma de acertos, pouco intuitivo num jogo de eliminação. | Baixa |

**Gravar voz e Sensores**

| Cód. | Problema | Gravidade |
|---|---|---|
| G1 | **Defeito:** a classe `.record` serve ao "Novo recorde!" ([styles.css:844](../src/styles.css#L844)) e à tela Gravar voz ([styles.css:859](../src/styles.css#L859)). A tela inteira herda fonte de 1,8rem e cor amarela: o "← Voltar" fica gigante e amarelo, e o título sai desalinhado. | Média |
| G2 | O 🗑 apaga a gravação sem confirmar. São 16 linhas sem agrupamento, sem progresso ("3 de 16") e sem "gravar todas em sequência". | Média |
| S1 | O diagnóstico de sensores, uma tela técnica, fica a dois toques da criança. A lista de rótulos ainda traz ações removidas (penteia, chicoteia). | Baixa |

---

## 6. Princípios de design

Para orientar esta proposta e as decisões futuras:

1. **Todo evento em pelo menos dois sentidos.** Som e imagem, e vibração quando houver. Vale também para o ritmo.
2. **Calmo por padrão, intenso por escolha.** Brilhos, confete e buzina são opcionais; o padrão não assusta.
3. **Errar ensina, não pune.** Mostrar o que era, oferecer o treino, falar com gentileza.
4. **O jogo se ajusta à pessoa.** Velocidade, prazo, peças e gestos vêm do perfil, com predefinições para quem não quer configurar.
5. **Mostrar antes de dizer.** Demonstração animada na própria peça; texto e voz reforçam.
6. **Toque generoso, mundo estável.** Alvos grandes, peças sempre no mesmo lugar, nada gira nem se move sozinho.
7. **Identidade própria.** Um brinquedo original e coeso, sem imitar o visual do produto comercial que inspirou o jogo.

---

## 7. Proposta de UX

### 7.1 Mapa de telas

```
Primeira abertura ─► Quem vai jogar? (cria um perfil) ─► Primeira lição (Bate! Gira! Puxa!) ─► Partida

Início ─┬─ [perfil ativo ▾] ─► trocar ou criar perfil
        ├─ Clássico ─► Partida ─► Fim (Jogar de novo · Treinar a peça · Início)
        ├─ Ação ─► (1ª vez: explica o microfone) ─► Partida ─► Fim
        ├─ Passa! ─► escolher perfis e peças ─► Partida com passagens ─► Pódio
        ├─ Aprender ─► trilha de lições
        └─ ⚙ Ajustes
             ├─ Como <nome> joga (ajudas do perfil)
             └─ Área dos adultos (segure 3 s): som e ritmo, vozes, perfis, relatório, sensores
```

### 7.2 Aprender: de catálogo a trilha (A1–A3)

- **Lições agrupadas por tipo de gesto**, numa grade que cabe na tela, sem rolagem lateral:
  - Tocar: Bate!, Selfie!, Estoura!, Martela!, Canta!
  - Arrastar: Gira!, Puxa!, Peteleco!, Tacada!, Limpa!
  - Mexer o tablet: Bebe!, Nina!, Atende!, Serra!
  - Voz: Grita!
- **Cada lição tem:**
  - a miniatura da peça e a palavra;
  - a instrução **falada** ("🔊" lê a instrução, não só o comando);
  - a mão animada fazendo o gesto (7.3);
  - 3 acertos = ⭐, e o botão **Próxima ▶** acende.
- **Minidesafio** no fim de cada grupo: 5 comandos devagar (60 BPM), sem erro. É a ponte entre o treino e a partida.
- **Lições de sensor** com dica de segurança ("segure com as duas mãos", "faça sentado") e a opção "Não dá agora? Trocar por toque", que muda o perfil.
- **Estrelas salvas por perfil** e mostradas no Início ("⭐ 5 de 15").

### 7.3 Aprender jogando: primeira vez e peças novas (J3, J4, X1)

- **Mão animada na própria peça** no 1º pedido de cada peça para aquele perfil: o dedo faz o gesto em loop até a pessoa tentar. Ações novas já ganham +2 batidas (`NEW_ACTION_EXTRA_BEATS`); a proposta estende isso às 3 peças clássicas na primeira partida de um perfil novo.
- **Dicas de gesto permanentes e iguais em todas as peças:** ↻ no Gira!, ▼ no trilho do Puxa!, ← no Tacada!, ⇡ no Peteleco! (já existe), "2×" e "3×" (já existem), anel "segure" no Canta!.
- **Progresso do gesto em todas as peças:** um arco que enche até 40° no Gira!, o trilho que acende até 55 px no Puxa!. Quem faz "quase" entende que precisa de mais.
- **Peça nova no Ação:** ao ser liberada, a peça "acorda" (balança e acende) e mostra a mão animada uma vez. Uma faixa "Peça nova: Selfie!" fica na tela por um compasso.
- **Onde mexer:** detectar a peça nova pelo crescimento de `snap.pool`; guardar as "peças já vistas" no perfil; um componente `GestureHint` reaproveitado no Aprender.

### 7.4 Perfis e ajudas (T4, J2, M3, X5)

O `Player` de [players.ts](../src/engine/players.ts) já tem nome, cor, avatar e ajuda. A proposta é usá-lo como **perfil de jogador em todos os modos**, com recordes próprios. O Passa! passa a escolher perfis salvos, em vez de digitar nomes.

**Predefinições**, para ninguém precisar configurar dez opções. Os valores são um ponto de partida para testar:

| Ajuste | 🐢 Começando | 🐇 Normal (como hoje) | ⚡ Desafio |
|---|---|---|---|
| Velocidade inicial | 70 BPM | 85 BPM | 100 BPM |
| Aceleração | +5 a cada 10 acertos, teto 110 | +5 a cada 5, teto 140 | +5 a cada 5, teto 160 |
| Tempo para responder | +2 batidas | normal | normal |
| Erros | 3 vidas | 1 | 1 |
| Toque antes do comando | ignorado | erro | erro |
| Brilho na peça pedida | sempre | sempre | desligado |
| Peças | escolhidas | todas | todas, trocando de lugar a cada 20 pontos |

**Efeito para quem joga:** no Começando, o primeiro comando dá **cerca de 4,3 s** para responder (hoje são 2,1 s), e a velocidade sobe devagar. No Desafio, o primeiro comando dá 1,8 s, e o prazo pode chegar a 1,1 s.

**Ajustes finos**, em "Como <nome> joga":

| Ajuste | Opções | Quem ganha | Onde mexer |
|---|---|---|---|
| Velocidade inicial e teto | 60–120 BPM / 100–160 BPM | idosos, DI, adultos | `GameConfig.startBpm`, `maxBpm` |
| Aceleração | não acelera · devagar · normal | atípicas, idosos | `bpmStep`, `hitsPerStep` |
| Tempo para responder | normal · +1 · +2 batidas | todos | `setTurnExtraBeats` (já existe) |
| Erros | acaba · 3 vidas · sem fim (Tranquilo) | TEA, TDAH, crianças pequenas | reusar `handoff()`/`resume()` do Passa! |
| Toque antes do comando | erro · ignorado | TDAH, tremor | `Game.input`, ramo *early* |
| Brilho na peça pedida | sempre · só nas novas · nunca | não leitores; adultos | prop `active` das peças |
| Peças em jogo | lista com ícones (mínimo 3) | motora, idosos, ambientes | `pool` |
| Gestos | normais · um toque | motora, idosos | nova prop `simple` nas peças |
| Mexer o tablet | sim · trocar por toque | motora, segurança | `sensor=false` no `MotionCard` (já existe) |
| Ordem das peças novas | sorteada · sempre a mesma | TEA (previsibilidade) | `createUnlockOrder` |

**Vidas e modo Tranquilo.** O erro vira uma pausa curta ("Ops! Era Gira! ❤️❤️") que mostra a peça certa e recomeça com contagem, no mesmo BPM ou um degrau abaixo (dificuldade "elástica"). O Passa! já faz isso entre jogadores (`handoff` + `resume`), então o motor quase não muda.

**Modo um toque.** Cada peça aceita um toque simples como gesto completo: o Gira! gira sozinho, o balão estoura de uma vez. O desafio deixa de ser motor e fica só o de atenção, que é o centro do jogo. Efeito para a criança: todas as peças ficam tão fáceis de acionar quanto o Bate!.

### 7.5 Ritmo visível (T1, J1)

- **Contagem 4-3-2-1** grande no lugar do "Prepare-se…", um número por batida. Os eventos `beat` com `countin` já existem.
- **Batida visível:** 4 pontos (um compasso) que acendem a cada tempo, ou um anel que pulsa em volta do comando. Deve ser sutil (escala ≤ 1,05). Com animações reduzidas, viram pontos que só acendem, sem movimento.
- **"Mais rápido!"** numa faixa curta, com ícone, quando o BPM sobe (`snap.bpm` já muda), e um indicador de nível ("Velocidade 3").
- **Prazo visível (opcional, por perfil):** uma barra que esvazia sob o comando. Para algumas crianças, ver o relógio gera ansiedade; por isso fica desligado no Começando.
- **Onde mexer:**
  - tratar `beat` em `flushVisual`;
  - o evento `command` passa a levar o `deadline`;
  - a barra de prazo é animada com `requestAnimationFrame` e `audio.now`, fora do estado do React. Uma atualização do snapshot por batida é barata; uma por quadro não é.

### 7.6 Acerto, erro e fim (T2, T3, J6)

**Acerto**, usando `lastHit` e `hitId`:
- a peça pula e solta um brilho na cor dela; um "+1" voa da peça até o placar;
- a cada 5 acertos seguidos, um elogio curto e variado ("Boa!", "Isso!", "Uau!"), escrito e, se houver voz gravada, falado;
- a cada 10 pontos, confete curto (desligado no tema Calmo).

**Erro:**
- antes do cartão, 1 s com a peça certa pulsando ("Era esta!") e um ✕ discreto na peça tocada;
- um texto que explica: "Você girou. Era **Bate!**" (`fail.got` já existe). No *early*: "Espere ouvir o comando 👂";
- por padrão, um som de erro mais suave (um "plim" descendente). A buzina atual vira opção.

**Fim de partida:**

```
┌──────────────────────────────────────────────┐
│          Demorou! Era  [mini Gira] Gira!      │
│        (a peça Gira! pulsa ao fundo)          │
│                  14 pontos                    │
│          Seu recorde: 23 · faltaram 9         │
│   ┌──────────────────┐  ┌──────────────────┐  │
│   │ ▶ Jogar de novo  │  │ 🎓 Treinar Gira! │  │
│   └──────────────────┘  └──────────────────┘  │
│                 [ ⌂ Início ]                  │
└──────────────────────────────────────────────┘
```

- "Treinar Gira!" abre o Aprender já na peça que falhou: em um toque, o erro vira treino.
- Com recorde batido: a fanfarra (já existe) e um destaque. Sem recorde: mostrar o progresso, não o fracasso.
- O botão de saída também é grande (≥ 56 px), com ícone e texto.

### 7.7 Modo Ação: tabuleiro de encaixes (X2, X3)

- Cada posição da grade vira um **encaixe**: um quadrado arredondado, sempre do mesmo tamanho. A peça ocupa o encaixe inteiro, com o rótulo dentro, embaixo.
- **Bloqueada = encaixe vazio** com cadeado. Só a próxima a liberar mostra quanto falta ("🔒 faltam 4"). É menos ruído que 12 peças apagadas, e dá uma meta clara.
- **Tamanho calculado pelo espaço disponível** (`min(largura / 5, altura / 3)`). Com o tablet deitado, placar e comando dividem uma só faixa superior. No 1005 × 600, os encaixes passam de 84–113 px para cerca de 130 px.
- **Cuidado com as bordas:** manter as peças de arrastar a ≥ 32 px das laterais, onde começa o gesto de voltar do Android.

```
┌──────────────────────────────────────────────────────────────────────┐
│ [⏸ Pausar]   ● ● ○ ○    [mini Selfie] Selfie!     12    🔒 faltam 4  │
│  ╭───────╮  ╭───────╮  ╭───────╮  ╭───────╮  ╭───────╮               │
│  │ Gira! │  │ Puxa! │  │Selfie!│  │  🔒   │  │  🔒   │               │
│  ╰───────╯  ╰───────╯  ╰───────╯  ╰───────╯  ╰───────╯               │
│  ╭───────╮  ╭───────╮  ╭───────╮  ╭───────╮  ╭───────╮               │
│  │  🔒   │  │  🔒   │  │ BATE! │  │  🔒   │  │  🔒   │               │
│  ╰───────╯  ╰───────╯  ╰───────╯  ╰───────╯  ╰───────╯               │
│  ╭───────╮  ╭───────╮  ╭───────╮  ╭───────╮  ╭───────╮               │
│  │  🔒   │  │  🔒   │  │  🔒   │  │  🔒   │  │  🔒   │               │
│  ╰───────╯  ╰───────╯  ╰───────╯  ╰───────╯  ╰───────╯               │
└──────────────────────────────────────────────────────────────────────┘
```

### 7.8 Passa! (P1–P6)

- Escolha dos jogadores por **cartões de perfil**: toca-se para incluir, e a ordem é a dos toques. "＋ Novo jogador" abre a criação de perfil.
- **"Começar!" fixo no rodapé**, sempre visível.
- Reordenar arrastando o cartão, ou com ▲▼ de 48 px.
- A ajuda passa a se chamar **"Tempo extra"**, com rótulo escrito e na mesma ordem em todo lugar: 🐢 Bastante · 🐇 Um pouco · Nenhum. O ⚡ sai daqui para não se confundir com o modo Ação.
- **No alto da partida:** o chip de quem joga traz **os acertos dele**; o total do grupo fica separado; uma fileira de avatares mostra quem ainda está no jogo.
- O "Pronto!" se ativa com um anel que enche, em vez de parecer desligado.
- **Eliminação em dois tempos:** primeiro "🐼 Vovô saiu! 12 acertos" (o avatar acena); depois, "Vez de 🐸 Bia".
- **Pódio:** "🏆 **Ana venceu!**", com degraus (o 1º mais alto) e confete. O recorde aparece como "Recorde do grupo: 35 acertos", explicado.

### 7.9 Navegação, pausa e interrupções (T5–T8)

- **Voltar do Android:** cada tela empurra uma entrada no histórico (`history.pushState`), e `popstate` volta um nível. Na partida, o Voltar **pausa** e pergunta "Sair da partida?".
- **Pausa:** o ✕ atual vira um botão ⏸ grande, com rótulo. Ele abre a sobreposição "Pausado", com três botões:
  - **Continuar:** contagem de 4 e segue no mesmo BPM, reaproveitando `handoff`/`resume`;
  - **Recomeçar**;
  - **Sair**.
- **Pausa automática** em `visibilitychange` (notificação aberta, ligação, botão de início).
- **Orientação travada** durante a partida, com `screen.orientation.lock` na orientação atual (o app já entra em tela cheia), e liberada ao sair. Isso respeita o WCAG 1.3.4: a trava só vale enquanto virar o tablet faz parte do comando.
- **Durante uma ação de sensor, toques não causam erro.** É uma extensão da regra de ouro: quem segura o tablet com as duas mãos encosta na tela.

### 7.10 Som e voz (T3, C2)

- **Volumes separados:** Música (a batida) · Voz · Efeitos. Ajuda quem é sensível a sons e quem ouve pouco (voz alta, música baixa).
- **Som suave** (parte do perfil sensorial): sem a buzina de erro, fanfarra mais curta, volume geral menor e nenhum som repentino e alto.
- **Agudos:** o apito do Passa! (2,4–2,9 kHz) e o chimbal (7 kHz) estão nas faixas que mais se perdem com a idade. O apito ganha uma camada grave; a passagem já tem aviso visual.
- **Voz sintética** com velocidade ajustável. Hoje ela é fixa em 1,4×, rápida para idosos e para quem processa mais devagar.
- **Vozes da família em destaque.** A gravação deixa de ficar escondida nas configurações e vira um passo da Área dos adultos ("Grave sua voz para o jogo falar com a sua voz"), com duas novidades:
  - **gravação em sequência:** o app mostra a palavra, grava, toca e passa para a próxima;
  - **o nome de cada jogador**, para "Passa para Ana!".
- **Decisão em aberto para o dono:** incluir vozes padrão gravadas no app. Isso melhora muito a primeira experiência, porque a voz sintética chega atrasada. Em troca, muda o princípio atual de não ter arquivos de som.

### 7.11 Motivação e desafio

- **Recordes por perfil e modo.** "Faltam 3 para o seu recorde" aparece só quando a pessoa está perto.
- **Álbum de figurinhas** com marcos como "10 seguidos", "todas as peças liberadas", "jogou o Passa! com 4 pessoas" e "aprendeu as 15 peças". É uma coleção sem punição: nada de sequência diária que se perde.
- **Desafio para adultos:** a predefinição ⚡ (sem brilho, mais rápido, peças trocando de lugar) e o modo Beat, hoje oculto, como "Desafio dos sons" (o comando é só o som da peça).
- **Jogar junto:** os modos Revezamento, Cooperativo e Duelo ([modo-jogo.md](modo-jogo.md)) aproveitam os perfis, o pódio e os encaixes desta proposta. O Cooperativo é o mais indicado para misturar idades e para crianças que sofrem com eliminação.

### 7.12 Área dos adultos (C1, C2, G2, S1, X4)

- A entrada é por **"segure 3 s"**, com um anel de progresso. Isso evita mudanças acidentais sem excluir ninguém (uma pergunta de conta excluiria adultos com discalculia).
- **O que fica lá:**
  - perfis;
  - som: volumes, som suave, velocidade da voz;
  - **calibrar o ritmo por toque:** o app toca 8 batidas, a pessoa toca junto e o app calcula o atraso. Isso substitui o ajuste em milissegundos, que fica como ajuste fino;
  - gravar vozes;
  - relatório local (seção 11);
  - diagnóstico de sensores (a tela atual, para o desenvolvedor).
- **Pré-permissão do microfone:** na primeira vez no modo Ação, uma tela explica "O jogo vai pedir o microfone para o Grita!" antes do diálogo do Android.

### 7.13 Para depois: acionadores, jogar sem olhar e Libras

- **Acionador externo e teclado.** O jogo já aceita teclas para cada ação (`ACTIONS[a].key`), e acionadores Bluetooth costumam enviar teclas como Espaço e Enter. Basta escolher as teclas por perfil. Com o modo um toque e três acionadores, o Clássico fica jogável por quem não usa as mãos na tela.
- **Menus narrados:** tocar e segurar um botão fala o nome dele, com voz gravada ou sintética. Ajuda não leitores e pessoas com baixa visão.
- **Jogar sem olhar:** no Clássico, três zonas grandes (esquerda, centro, direita), com som de confirmação ao tocar em cada uma. Serve a pessoas cegas e com baixa visão severa. Com o TalkBack ligado, o Android intercepta os gestos, então ele precisa ficar pausado durante a partida.
- **Libras:** vídeos curtos com o sinal de cada comando, para crianças surdas que ainda não leem. Exige gravar 15 sinais com um falante de Libras e validar com a comunidade surda.

---

## 8. Proposta de UI

### 8.1 Direção de arte: brinquedo de encaixar

- **Conceito:** as peças são **brinquedos de plástico macio** encaixados num painel: contorno escuro grosso, duas tonalidades (luz em cima, sombra embaixo), um ponto de brilho e uma "base" que afunda ao toque, como o Bate! já faz. O tabuleiro é uma placa arredondada sobre o fundo roxo-noite.
- **Fundo calmo:** o roxo-noite atual, com um leve degradê radial atrás do comando. Sem padrões nem partículas contínuas, que competem pela atenção (TDAH, TEA).
- **O comando é o protagonista:** fonte arredondada e pesada, na cor da peça, com a **miniatura da própria peça** ao lado, e não um emoji.
- **Personagem (opcional, fase 3):** um personagem original e simples, como um tamborzinho com olhos. Ele "fala" o comando, balança no ritmo, comemora o acerto e se espanta no erro. Assim junta quatro funções: ritmo visível, sinal de que o jogo está falando, retorno emocional e personalidade. No tema Calmo, fica parado.

### 8.2 Cor

- **A base fica (é a marca):**
  - fundo `#1b1033`;
  - superfícies `#2a1a4d` e `#3b2a63`;
  - texto `#ffffff`;
  - texto secundário `#b9add6` (8,6:1).
- **Contorno de controles:** `#7a68a8` (3,7:1 sobre o fundo), no lugar de `#4a3a73` (1,8:1).
- **Texto sobre cor viva: tinta escura.** `#1b1033` dá 6,6:1 sobre o laranja, 5,4:1 sobre o verde e 4,9:1 sobre o azul. Sobre o roxo dá 4,4:1, bom só para texto grande. O chip de jogador do Passa! já usa tinta escura.
  - A alternativa é manter o texto branco e escurecer os fundos: azul `#1565c0` (5,8:1), laranja `#c45200` (4,6:1), roxo `#7b3fc4` (6,3:1), verde `#2e7d32` (5,1:1). Só que eles perdem contraste contra o fundo (≈ 3:1) e pedem um contorno claro.
- **Cores das ações num só lugar.** Hoje cada cor se repete em duas ou três regras (`.cmd-*`, a classe da peça, `.motion-*`). Uma variável por ação (`--c-bop`…), definida uma vez, permite trocar de tema.
- **Separar os pares críticos** (T11) por luminosidade e matiz, ocupando as faixas livres do círculo de cores (lima, anil, magenta). Validar com a simulação do Chrome DevTools (*Rendering › Emulate vision deficiencies*). Mesmo assim, **a cor nunca é a única pista**: forma, rótulo e desenho identificam a peça.
- **Paleta aprovada** (a do mockup). Todas as cores ficam acima de 3,5:1 contra o encaixe `#2a1a4d`.

  | Ação | Hoje | Proposta |
  |---|---|---|
  | Bate! | `#e53935` | `#f2403a` |
  | Gira! | `#1e88e5` | `#2a6ff5` |
  | Puxa! | `#ffc41a` | `#ffc41a` |
  | Selfie! | `#f06292` | `#ff5c9d` |
  | Estoura! | `#ef5350` | `#b685ff` |
  | Peteleco! | `#80cbc4` | `#2fd4c0` |
  | Martela! | `#bcaaa4` | `#8394ad` |
  | Canta! | `#ba68c8` | `#e357e0` |
  | Tacada! | `#66bb6a` | `#279443` |
  | Limpa! | `#4dd0e1` | `#8fe0ff` |
  | Bebe! | `#4fc3f7` | `#ff8a3d` |
  | Nina! | `#f48fb1` | `#cdb2ff` |
  | Atende! | `#aed581` | `#7ed957` |
  | Serra! | `#ff8a65` | `#ff9b8f` |
  | Grita! | `#ffd54f` | `#fff06a` |

  Distância entre as duas cores mais parecidas (ΔE em Lab; quanto maior, melhor), com daltonismo simulado:

  | Visão | Hoje | Proposta |
  |---|---|---|
  | comum | 11 | 27 |
  | deuteranopia | 4 | 10 |
  | tritanopia | 5 | 12 |
  | protanopia | 9 | 6 |

  Na protanopia, Selfie! e Martela! continuam parecidas; o desenho e o lugar no tabuleiro separam as duas.

### 8.3 Tipografia

- **Duas famílias empacotadas no app**, em woff2 só com o alfabeto latino (algumas dezenas de KB por peso; o Workbox as guarda para uso offline):
  - **interface:** uma fonte de alta legibilidade. Candidatas: Atkinson Hyperlegible (feita pelo Braille Institute para baixa visão) e Lexend;
  - **comando, placar e logo:** uma fonte arredondada e pesada. Candidatas: Fredoka, Baloo 2, Nunito Black;
  - todas têm licença livre (OFL). Para leitores iniciantes, testar com a criança formas simples de "a" e "g". A Andika, da SIL, foi feita para alfabetização.
- **Escala mínima no tablet:**

  | Uso | Tamanho |
  |---|---|
  | texto corrido | 16 px |
  | rótulo de peça | 18–20 px |
  | botão | 20–24 px |
  | título | 28–32 px |
  | placar | 48 px |
  | comando | 64–96 px |

  **Nada abaixo de 14 px.** Sempre em `rem`, para acompanhar o "Tamanho da fonte" do Android.
- **A palavra tem a mesma forma em todo lugar.** Hoje o comando diz "Gira!" e a peça diz "GIRA". Para quem está aprendendo a ler, a forma da palavra é a pista: use "Gira!" nos dois.

### 8.4 Ícones e ilustração

- **Ícones da interface em SVG**, com traço arredondado e um só estilo: modos, ajustes, pausa, voltar, som, cadeado, estrela, troféu, tempo extra. Os emojis ficam nos avatares, onde a variação entre aparelhos não atrapalha.
- **Ícone de cada ação = miniatura da peça.** Ele aparece no comando, no Aprender, na gravação de voz e na escolha de peças. Para quem não lê, a ligação entre o que aparece no alto e o que se toca embaixo fica direta.
- **Cartões de sensor:** trocar o texto miúdo por um **tablet desenhado fazendo o movimento** (inclinar, ninar, girar, serrar) em loop curto, mais a barra de progresso. Funciona sem ler.
- **Para crianças que usam comunicação alternativa (CAA):** um conjunto alternativo de ícones das ações no estilo dos pictogramas que elas já conhecem. O ARASAAC, por exemplo, usa licença CC BY-NC-SA, que exige atribuição e uso não comercial.

### 8.5 Peças

| Peça | Mudança visual |
|---|---|
| Bate! | manter; uma onda de luz ao acertar |
| Gira! | setas ↻ ao redor; arco de progresso até 40° |
| Puxa! | bola de verdade no topo do trilho (J5); chevrons ▼; o trilho acende até o ponto de disparo |
| Selfie! | manter (o flash só na lente) |
| Estoura! | manter o "3×"; balão em SVG, sem depender do emoji |
| Peteleco! | seta mais visível; rastro ao deslizar |
| Martela! | manter o "2×" e o "+1!" |
| Canta! | anel "segure" em volta do microfone (a barra atual é discreta) |
| Tacada! | seta ←; "Solte!" quando o taco fica amarelo |
| Limpa! | mão esfregando, enquanto a janela está suja |
| Bebe!, Nina!, Atende!, Serra! | tablet animado no lugar do texto; nada saindo da borda |
| Grita! | medidor de volume ao vivo ("mais alto!") |

Área de toque mínima das peças: **64 px (≈ 12 mm)**, e **96 px** nas de arrastar. Distância mínima entre peças: 8 px.

### 8.6 Componentes

| Componente | Especificação |
|---|---|
| Botão principal | altura ≥ 56 px; pílula; tinta escura sobre cor viva; ícone e texto |
| Botão secundário | preenchido (não só contorno); altura ≥ 48 px; contorno ≥ 3:1 |
| Botão de ícone | sempre com rótulo visível embaixo (⚙ Ajustes, ⏸ Pausar) |
| Seleção (Clássico/Ação, Tempo extra) | grupo segmentado com ✓ na opção escolhida, além da cor |
| Interruptor | `role="switch"`, com "Ligado/Desligado" escrito ao lado |
| Controle deslizante | polegar ≥ 32 px, com botões − e + para quem tem tremor |
| Cabeçalho de tela | [← Voltar], título centralizado e [ação], igual em todas as telas |
| Diálogo | `role="dialog"`, foco preso dentro, botões ≥ 56 px, fecha com o Voltar |
| Faixa de aviso | "Mais rápido!", "Peça nova!", "Pausado": dura um compasso e não pisca |
| Card de modo | ilustração, nome, uma linha ("3 peças", "15 peças, mexe o tablet", "2 a 4 pessoas") e recorde (oculto se for 0) |

### 8.7 Animação

- Durações: microrretorno 100–150 ms; acerto 200–300 ms; comemoração até 800 ms.
- Nunca piscar mais de 3 vezes por segundo (WCAG 2.3.1), nem no confete nem no brilho.
- Opção no app **Animações: normais · reduzidas**. Ela segue `prefers-reduced-motion` por padrão e cobre todas as animações que se repetem: as de hoje (demonstrações dos cartões, pulso do botão de gravar) e as novas (batida, anel do comando).

### 8.8 Temas

| Tema | Para quem | Como é |
|---|---|---|
| Padrão | todos | roxo-noite, cores vivas, brilhos |
| Alto contraste | baixa visão, idosos | fundo preto, contorno branco de 4 px nas peças, texto 25% maior, foco amarelo grosso |
| Calmo | TEA, sensibilidade sensorial, TDAH | cores menos saturadas, sem brilho nem confete, sons suaves, animações reduzidas |
| Claro (opcional) | quem prefere fundo claro, por exemplo ao sol | fundo creme, peças com contorno escuro |

### 8.9 Esboços

O **mockup aprovado** está no canvas [Novas peças do Bate!](https://claude.ai/artifact/RFyaq1X3cN4Pc4svBbdng5), privado do dono. Ele traz o modo Ação hoje e na proposta, o catálogo das 15 peças e os estados de uma peça.

**Início (deitado)**

```
┌──────────────────────────────────────────────────────────────────────┐
│ (🦊 Ana ▾)                                            [⚙ Ajustes]    │
│                               BATE!                                  │
│    ╭──────────────╮      ╭──────────────╮      ╭──────────────╮      │
│    │  [desenho]   │      │  [desenho]   │      │  [desenho]   │      │
│    │   Clássico   │      │     Ação     │      │    Passa!    │      │
│    │   3 peças    │      │   15 peças   │      │   2 a 4      │      │
│    │   🏆 23      │      │   🏆 41      │      │   pessoas    │      │
│    ╰──────────────╯      ╰──────────────╯      ╰──────────────╯      │
│              [ 🎓 Aprender  ⭐ 5/15 ]     [ 🏅 Figurinhas ]           │
└──────────────────────────────────────────────────────────────────────┘
```

**Partida no Clássico (deitado)**

```
┌──────────────────────────────────────────────────────────────────────┐
│ [⏸ Pausar]        ● ● ○ ○          12          🏆 23 · faltam 11     │
│                                                                      │
│                       [mini Gira]  Gira!                             │
│                      ▬▬▬▬▬▬▬▬▭▭▭▭  (prazo, opcional)                  │
│                                                                      │
│       ╭────────╮            ╭────────╮              ┃ ● ┃            │
│       │ BATE!  │            │ ↻    ↺ │              ┃ ▼ ┃            │
│       ╰────────╯            ╰────────╯              ┃ ▼ ┃            │
│         Bate!                 Gira!                  Puxa!           │
└──────────────────────────────────────────────────────────────────────┘
```

**Aprender (trilha)**

```
┌──────────────────────────────────────────────────────────────────────┐
│ [← Voltar]                  🎓 Aprender                  ⭐ 5 de 15   │
│ Tocar:           (Bate! ⭐) (Selfie! ⭐) (Estoura!) (Martela!) (Canta!)│
│ Arrastar:        (Gira! ⭐) (Puxa! ⭐) (Peteleco!) (Tacada!) (Limpa!)  │
│ Mexer o tablet:  (Bebe!) (Nina!) (Atende!) (Serra!)    Voz: (Grita!) │
│──────────────────────────────────────────────────────────────────────│
│          [mini Gira] Gira!   "Gire o disco como uma maçaneta" 🔊     │
│                       ╭────────╮                                     │
│                       │ ↻  👆  │   ← mão animada até a 1ª tentativa  │
│                       ╰────────╯                                     │
│                        ● ● ○  (3 acertos = ⭐)       [ Próxima ▶ ]   │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 9. Acessibilidade

### 9.1 WCAG 2.2 (nível AA)

Jogos de tempo real têm exceções no WCAG (tempo e gestos "essenciais"). Mesmo assim, seguir o espírito dos critérios é o que deixa o jogo jogável por mais gente.

| Critério | Hoje | Ação |
|---|---|---|
| 1.1.1 Conteúdo não textual | emojis são lidos pelo nome ("rosto falando"); peças de arrastar sem função acessível | nome e função em todas as peças; `aria-hidden` nos emojis decorativos |
| 1.3.1 Informações e relações | cabeçalhos ok; sobreposições sem semântica | `role="dialog"`, `aria-modal`, título |
| 1.3.4 Orientação | as duas orientações funcionam ✓ | travar só durante a partida (essencial no Ação) |
| 1.4.1 Uso de cor | comando com palavra e ícone ✓; opção escolhida e peça bloqueada só por cor ou opacidade ✗ | ✓ na opção escolhida; cadeado |
| 1.4.3 Contraste mínimo | falhas em cards e botões (T9) | tinta escura ou fundos mais escuros |
| 1.4.4 Redimensionar texto | zoom bloqueado; dicas transbordam com fonte maior | `rem` em tudo; zoom liberado fora da partida; testar a 200% |
| 1.4.11 Contraste não textual | contornos e interruptor desligado a 1,8:1 | contornos ≥ 3:1 |
| 2.1.1 Teclado | teclas para todas as ações ✓; telas navegáveis ✓ | assumir como recurso: acionadores (7.13) |
| 2.2.1 Tempo ajustável | exceção de tempo real; só o Passa! ajusta | perfis (7.4) |
| 2.3.1 Três flashes | ✓ | manter nas novas animações |
| 2.4.7 Foco visível | anel padrão, fino | `:focus-visible` com anel de 3–4 px |
| 2.5.1 Gestos de acionamento e 2.5.7 Movimentos de arrastar | Gira!, Puxa!, Tacada!, Peteleco! e Limpa! sem alternativa de um toque | modo um toque (opção do perfil) |
| 2.5.2 Cancelamento do acionamento | Bate! dispara ao encostar, o que é essencial para o tempo ✓ | manter (justificado) |
| 2.5.4 Acionamento por movimento | com sensor disponível, não há alternativa por toque | "trocar por toque" no perfil |
| 2.5.8 Tamanho do alvo (mínimo: 24 px) | ▲▼ do Passa! no limite | ≥ 48 px nos controles |
| 3.1.1 Idioma da página | `lang="pt-BR"` ✓ | — |
| 3.3.4 Prevenção de erros | apagar voz sem confirmar | confirmar ou permitir desfazer |
| 4.1.2 Nome, função, valor | 5 peças "genéricas"; estados de seleção não expostos | `role`, `aria-pressed`, `aria-checked` |
| 4.1.3 Mensagens de status | comando, placar e fim não são anunciados | `aria-live` (9.3) |

### 9.2 Diretrizes de acessibilidade em jogos

Comparação com os principais pontos das Game Accessibility Guidelines e das Xbox Accessibility Guidelines:

| Recomendação | Hoje | Proposta |
|---|---|---|
| Nenhuma informação essencial só por som | ritmo, contagem e aceleração só no som | 7.5 |
| Volumes separados para música, voz e efeitos | só liga/desliga | 7.10 |
| Velocidade do jogo ajustável | só a Ajuda do Passa! | 7.4 |
| Vários níveis de dificuldade | um | predefinições (7.4) |
| Controles simples, ou alternativa mais simples | gestos fixos | modo um toque |
| Alvos grandes e espaçados em telas de toque | bom no Clássico, apertado no Ação | 7.7 |
| Evitar segurar botões e toques repetidos | Canta! (350 ms), Martela! (2×), Estoura! (3×), Limpa! | modo um toque |
| Remapear controles, outros dispositivos | teclas fixas, só para testes | 7.13 |
| Tutorial e prática sem falhar | Aprender ✓ | trilha (7.2) |
| Linguagem simples | ✓ | manter |
| Pausar a qualquer momento | não | 7.9 |
| Guardar as configurações | ✓ (localStorage) | por perfil |
| Evitar flashes | ✓ | manter |

### 9.3 Leitor de tela e semântica

- **Peças:** `role="button"`, nome igual à palavra do comando e uma descrição do gesto (`aria-describedby`: "arraste em círculo"). Peça bloqueada: manter o `aria-disabled` e tirá-la da ordem de foco (`tabIndex={-1}`).
- **Comando:** uma região `aria-live="assertive"` com a palavra, atualizada no mesmo instante em que o comando aparece.
- **Placar:** `aria-live="polite"` a cada 5 pontos e no fim, para não falar demais.
- **Fim de jogo, passagem e pausa:** `role="dialog"`, com o foco no botão principal.
- **Estados:** `aria-pressed` em Clássico/Ação, Tempo extra e chips do Aprender; `role="switch"` com `aria-checked` no Som.
- **Foco:** `:focus-visible` com anel de 3–4 px numa cor de foco própria (amarelo), com 3:1 contra qualquer fundo.
- **Emojis decorativos** com `aria-hidden="true"` dentro de botões que já têm texto. Por exemplo, "🏆 23" vira "Recorde: 23" para o leitor de tela.
- **Com o TalkBack ligado,** o Android intercepta os toques para explorar a tela, e os gestos de jogo não chegam do mesmo jeito. O objetivo da semântica é tornar menus e ajustes navegáveis. A partida em si fica jogável por acionador ou teclado (7.13), ou com o TalkBack pausado.

---

## 10. Roteiro em fases

### Fase 1: correções e ganhos rápidos

Sem mudar as regras do jogo.

| # | Mudança | Resolve | Esforço | Onde mexer |
|---|---|---|---|---|
| 1.1 | Renomear a classe da tela Gravar voz (ex.: `.record-screen`) | G1 | P | [styles.css:859](../src/styles.css#L859), [RecordScreen.tsx:101](../src/screens/RecordScreen.tsx#L101) |
| 1.2 | Bola do Puxa!: `align-items: flex-start` no `.track` (ou `align-self` na `.handle`) | J5 | P | [styles.css:349-364](../src/styles.css#L349-L364) |
| 1.3 | Contraste: tinta escura nos cards e botões vivos; contornos `#7a68a8`; esconder "🏆 0" | T9, M1 | P | `styles.css`, [Menu.tsx](../src/screens/Menu.tsx) |
| 1.4 | Texto mínimo de 16 px; dicas que cabem nos cartões; a mesma forma de palavra no comando e na peça | T10, X3 | P | `styles.css`, [TouchExtras.tsx](../src/components/TouchExtras.tsx) |
| 1.5 | Contagem 4-3-2-1, "Mais rápido!" e retorno de acerto (`beat`, `bpm`, `lastHit`, `hitId`) | T1, T2, J1 | P–M | [runner.ts:260-285](../src/engine/runner.ts#L260-L285), [GameScreen.tsx](../src/screens/GameScreen.tsx) |
| 1.6 | Erro que ensina: peça certa em destaque, "Você girou. Era Bate!", botão "Treinar esta peça" | T3, J6 | P | [GameScreen.tsx:144-163](../src/screens/GameScreen.tsx#L144-L163), [TutorialScreen.tsx](../src/screens/TutorialScreen.tsx) (receber a ação inicial) |
| 1.7 | Toques ignorados enquanto uma ação de sensor está ativa | T8 | P | [runner.ts:348](../src/engine/runner.ts#L348) |
| 1.8 | Orientação travada durante a partida | T7 | P | `runner.start` / `runner.stop` |
| 1.9 | Pausa (botão, Voltar do Android, segundo plano) e saída com confirmação | T5, T6 | M | [App.tsx](../src/App.tsx), `runner` (reusar `handoff`/`resume`) |
| 1.10 | Semântica: `role` e nome nas peças, `aria-pressed`, `role="switch"`, `aria-live`, diálogos, `:focus-visible` | T13 | P–M | componentes das peças, [GameScreen.tsx](../src/screens/GameScreen.tsx), [SettingsModal.tsx](../src/components/SettingsModal.tsx) |
| 1.11 | Passa!: "Começar!" fixo; ▲▼ de 48 px; "Tempo extra" com rótulo e ordem coerente; "Ana venceu!" | P1, P2, P6 | P | [PassSetupScreen.tsx](../src/screens/PassSetupScreen.tsx), [GameScreen.tsx:116](../src/screens/GameScreen.tsx#L116) |
| 1.12 | Confirmar antes de apagar voz; Sensores fora do alcance da criança; rótulos atuais na lista de traços | G2, S1 | P | [RecordScreen.tsx:128](../src/screens/RecordScreen.tsx#L128), [SettingsModal.tsx:60](../src/components/SettingsModal.tsx#L60), [SensorsScreen.tsx:101](../src/screens/SensorsScreen.tsx#L101) |
| 1.13 | Cadeado na peça bloqueada; faixa "Peça nova!" ao liberar | X1, X2 | P | [GameScreen.tsx:69](../src/screens/GameScreen.tsx#L69), [styles.css:1019](../src/styles.css#L1019) |
| 1.14 | Levar a regra de `prefers-reduced-motion` para depois da do Grita! e incluir nela o pulso do botão de gravar | T15 | P | [styles.css:678-685](../src/styles.css#L678-L685), [904](../src/styles.css#L904) |

### Fase 2: o jogo se adapta à pessoa

| # | Mudança | Resolve | Esforço | Onde mexer |
|---|---|---|---|---|
| 2.1 | Perfis de jogador em todos os modos, com recordes próprios | M3, P3 | M | `players.ts`, `storage.ts`, Menu |
| 2.2 | Ajudas por perfil e predefinições Começando, Normal e Desafio | T4, J2 | M | `GameConfig` em `game.ts`; `runner.start` |
| 2.3 | Vidas e modo Tranquilo | T4 | M | `runner.handleFail` (reusar `handoff`/`resume`) |
| 2.4 | Escolher peças, modo um toque, sensores por toque, ordem fixa de liberação | T4, X5 | M | `pool`, props das peças, `MotionCard`, `createUnlockOrder` |
| 2.5 | Batida visível contínua e barra de prazo opcional | T1 | M | `runner.ts`; `game.ts` (`deadline` no evento) |
| 2.6 | Mão animada no 1º pedido de cada peça; setas e progresso em todas as peças | J3, J4 | M | componentes das peças; perfil (peças já vistas) |
| 2.7 | Aprender como trilha: grupos, estrelas, "Próxima", minidesafio, instrução falada | A1–A3 | M | `TutorialScreen.tsx` |
| 2.8 | Volumes separados, som suave, velocidade da voz sintética | T3 | M | `audio.ts` (três ganhos no lugar do `master` único) |
| 2.9 | Área dos adultos, calibração do atraso por toque, gravação em sequência, nomes falados | C1, C2, G2 | M | `SettingsModal.tsx`, `RecordScreen.tsx` |
| 2.10 | Pré-permissão do microfone | X4 | P | [runner.ts:140-146](../src/engine/runner.ts#L140-L146) |

### Fase 3: identidade e encanto

| # | Mudança | Resolve | Esforço | Onde mexer |
|---|---|---|---|---|
| 3.1 | Tokens de design (cor, tipo, espaço, raio) e cores das ações num só lugar | T11 | M | `:root` do `styles.css`; `actions.ts` |
| 3.2 | Fontes empacotadas e ícones SVG | T12 | M | `public/`; precache no `vite.config.ts` |
| 3.3 | Peças redesenhadas em SVG e tabuleiro de encaixes que usa o espaço | X3, T14 | G | componentes das peças; `styles.css` |
| 3.4 | Temas Alto contraste, Calmo e Claro (opcional); opção de animações reduzidas | T9, T15 | M | `styles.css` (classe de tema no `<html>`) |
| 3.5 | Comemorações, figurinhas e personagem opcional | motivação | G | novo |
| 3.6 | Revezamento, Cooperativo e Duelo com os novos componentes | — | G | [modo-jogo.md](modo-jogo.md) |
| 3.7 | Acionadores, menus narrados, jogar sem olhar, Libras | 7.13 | G | — |

Antes de mudar limiares e dificuldade, vale lembrar a regra do projeto: são estimativas até a validação no tablet. A cada mudança, anote o efeito para quem joga, como na seção 7.4.

---

## 11. Como validar

**No aparelho, antes de implementar:**
- confirmar o viewport e o DPR do Tab A9 (seção 2);
- verificar se o tablet vibra;
- ver se a rotação automática dispara no Atende! e no Bebe!;
- testar com a fonte do Android em 130% e 200% e com "Tamanho da tela" no máximo;
- passar o TalkBack nos menus.

**Testes com pessoas:**
- **Quem:** rodadas curtas, de 4 a 5 pessoas cada, o que já costuma revelar a maior parte dos problemas de uso: uma criança típica, uma criança atípica (com o responsável junto), um adulto e um idoso.
- **Tarefas:** "comece uma partida", "aprenda o Gira!", "jogue o Passa! com 3 pessoas", "deixe o jogo mais devagar", "pause o jogo".
- **O que observar:** hesitação; toques que não funcionam; erros por tipo; sinais de incômodo (tampar os ouvidos, desviar o olhar); vontade de jogar de novo.
- **Cuidados:** consentimento do responsável, sessões curtas, parar ao primeiro sinal de desconforto.

**Métricas locais, sem internet** (nada sai do aparelho):
- **O que registrar,** por perfil e por ação:
  - acertos;
  - erros por motivo (*early*, *wrong*, *timeout*);
  - tempo médio de reação (o evento `hit` já traz `reaction`);
  - uso das ajudas;
  - lições abandonadas.
- **Onde mostrar:** na Área dos adultos ("Martela! causa 40% dos erros por tempo"), com exportação em JSON como os traços de sensor.
- **Para que serve:** calibrar limiares e predefinições com dados reais da família.

**Regressão visual:** transformar o script CDP deste estudo numa ferramenta em `scripts/`, para tirar as mesmas capturas antes e depois de cada mudança.

---

## Apêndice A: medidas

Tab A9 deitado, na hipótese de 1 px CSS ≈ 0,19 mm.

### A.1 Alvos de toque

| Elemento | Tamanho (px CSS) | ≈ mm |
|---|---|---|
| Cards de modo | 180 × 180 | 34 |
| Bate! (Clássico) | 204 | 39 |
| Gira! (Clássico) | 156 | 30 |
| Trilho do Puxa! (Clássico) | 72 × 204 | 14 × 39 |
| Bate! (Ação) | 113 | 21 |
| Gira! (Ação) | 84 | 16 |
| Trilho do Puxa! (Ação) | 38 × 92 | 7 × 17 |
| Martela! e Canta! (Ação) | 71 | 13 |
| Cartões e áreas largas (Ação) | 97 × 71 | 18 × 13 |
| ✕ Sair | 49 × 42 | 9 × 8 |
| Ajuda e remover jogador (Passa!) | 42 × 42 | 8 |
| ▲▼ (Passa!) | 42 × 24 | 8 × 4,5 |
| Chips do Aprender | 60–87 × 77 | 11–16 × 15 |

### A.2 Texto

| Tamanho | Onde |
|---|---|
| 11,2 px | dicas dos cartões de sensor (Ação) |
| 12,8 px | rótulos das peças (Ação), chips do Aprender, ▲▼ do Passa! |
| 14,4 px | "3 peças" e "todas as peças" (Passa!) |
| 16 px | "← Voltar", "🔊 Ouvir comando", ordem dos jogadores |

### A.3 Contraste (WCAG)

| Par | Razão | Situação |
|---|---|---|
| branco / fundo `#1b1033` | 17,97 | ✓ |
| secundário `#b9add6` / fundo | 8,57 | ✓ |
| branco / card Ação `#f57c00` | 2,70 | ✗ abaixo de 3 até para texto grande |
| branco / botões verdes `#43a047` | 3,30 | só texto grande |
| branco / card Clássico `#1e88e5` | 3,68 | só texto grande |
| branco / card Passa! `#9b5de5` | 4,13 | só texto grande |
| tinta `#1b1033` / chip vermelho `#e71d36` | 3,96 | só texto grande |
| contorno `#4a3a73` / fundo | 1,83 | ✗ abaixo de 3 (componente) |
| cores dos comandos / fundo | 4,25 (Bate!) a 12,74 (Grita!) | ✓ texto grande |

### A.4 Tempo para responder

| Situação | Prazo |
|---|---|
| 85 BPM, 3 batidas (início) | 2,12 s |
| 85 BPM, ação de sensor (5 batidas) | 3,53 s |
| 110 BPM | 1,64 s |
| 140 BPM (teto) | 1,29 s |
| 140 BPM, janela mínima do Clássico (2,5 batidas) | 1,07 s |

## Apêndice B: capturas

As imagens ficaram fora do repositório: o pedido era um documento só. O método da seção 2 as refaz. Foram capturados:

- **Menu:** deitado, em pé, no celular, com tela ampliada e com foco de teclado.
- **Outras telas:**
  - Configurações;
  - Aprender (Bate!, Tacada!, Bebe!, Limpa!, e em pé);
  - Gravar voz;
  - Sensores;
  - configuração do Passa! com 2, 3 e 4 jogadores, e em pé.
- **Clássico:**
  - contagem, comando e logo após um acerto;
  - fim por tempo com recorde e fim por peça errada;
  - em pé e no celular.
- **Ação:**
  - contagem, comando, peça nova aos 10 pontos e fim;
  - todas as peças acesas;
  - em pé, no celular (deitado e em pé) e com tela ampliada.
- **Passa!:** vez inicial, jogando, passagem (com o "Pronto!" ainda desativado e já ativo), eliminação e pódio.
- **Simulações de visão,** sobre o tabuleiro do Ação: deuteranopia, protanopia, tritanopia, acromatopsia, visão borrada e contraste reduzido.

## Apêndice C: referências

- W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*: <https://www.w3.org/TR/WCAG22/>
- *Game Accessibility Guidelines*: <https://gameaccessibilityguidelines.com/>
- Microsoft, *Xbox Accessibility Guidelines*: <https://learn.microsoft.com/gaming/accessibility/guidelines>
- W3C, *Making Content Usable for People with Cognitive and Learning Disabilities* (COGA): <https://www.w3.org/TR/coga-usable/>
- W3C WAI, *Older Users and Web Accessibility*: <https://www.w3.org/WAI/older-users/>
- Android Developers, *Make apps more accessible* (alvos de 48 dp): <https://developer.android.com/guide/topics/ui/accessibility/apps>
- UK Home Office, *Dos and don'ts on designing for accessibility*: <https://accessibility.blog.gov.uk/2016/09/02/dos-and-donts-on-designing-for-accessibility/>
- Braille Institute, *Atkinson Hyperlegible*: <https://www.brailleinstitute.org/freefont/>
- SIL, *Andika*: <https://software.sil.org/andika/>
- ARASAAC, pictogramas para comunicação alternativa: <https://arasaac.org/>
