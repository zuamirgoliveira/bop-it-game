# Correções pedidas pelo dono em 20/12/2026

Registro dos pontos levantados pelo dono depois de jogar a versão em produção: C1 a C4 no primeiro pedido, C5 a C7 no segundo (mesmo dia). Serve para retomar de onde parou, por qualquer pessoa ou sessão: cada ponto tem o que foi pedido, o que já se sabe, o que foi feito e o próximo passo.

**Regras:** as mesmas de [andamento-interface.md](andamento-interface.md) (branch `feat/interface-acessivel`; `npx tsc -b`, `npm test` e `npm run build` antes de cada commit; este arquivo atualizado no mesmo commit). O ponto 1 foi à `main` primeiro; os pontos 2 a 4 foram em seguida, também a pedido do dono (20/12/2026), antes da validação do C3 e do C4 no tablet. **C5 a C7:** na ordem de prioridade do dono; cada um vai à `main` (merge e push) assim que estiver resolvido e conferido (autorizado pelo dono em 20/12/2026).

**Como retomar:** ler a tabela, depois a seção do primeiro ponto que não está **feito**. `git log --oneline --grep="(C1)"` (C1 a C7) acha os commits de cada ponto.

| Ponto | O que é | Status |
|---|---|---|
| C1 | Ocultar o "Jogar junto" do menu, merge na `main` e push | feito |
| C2 | Figurinhas: inconsistência para quem já tinha placar; simular cada uma das 12 | feito (dono escolheu o "Primeiro recorde!") |
| C3 | Grita! com voz gravada: o som corta no meio e o comando seguinte fica sem som | correção candidata na `main`; falta validar no tablet |
| C4 | Passa! com 3 jogadores (um com Tempo extra Bastante): perde a sincronia quando o Grita! é liberado | investigado (mesma causa provável do C3); correção do C3 na `main`; falta validar no tablet |
| C5 | Ocultar o cartão Técnico (Sensores) da Área dos adultos | feito |
| C6 | Aprender em telas menores, em pé: as lições com mais texto empurram o "Ouvir" para fora da tela | feito; falta conferir no aparelho menor |
| C7 | Área dos adultos: "Apagar dados" (vozes, perfis, pontuação e figurinhas), com dupla checagem | feito |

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

**Feito:** figurinhas de antes do álbum (`pastStickers` em [album.ts](../src/engine/album.ts)): na primeira leitura do álbum, a conta ganha (e fica com elas coladas, sem aparecerem como novas no fim da partida) as que os dados guardados provam: Primeiro acerto (recorde maior que 0 num modo solo), Primeira estrela (uma ⭐), 10 e 25 seguidos (com até 3 vidas, um recorde de N tem uma sequência de pelo menos N/3: 30 e 75 pontos), Peça nova (10 no Ação), Todas liberadas (120 no Ação) e Sabe as 15. Ficam de fora as que nada guardado prova: Velocidade 5 (dependia da aceleração escolhida na época), Recorde batido, Desafio cumprido, Turma de 4 e Campeão. As que estão sendo ganhas agora não contam como "de antes" (`haveIds` com `now`): a estrela e a 15ª peça são gravadas antes da figurinha, e sem isso a "Primeira estrela" do Aprender deixava de aparecer como nova (a captura `album` pegou).

**Decisão do dono (20/12/2026), ponto 2:** a opção (b). A regra do "Recorde batido" fica (passar um recorde que já existia), e sem recorde anterior o fim diz **"Primeiro recorde!"** em vez de "Novo recorde!" (`snap.firstRecord`); nos modos de grupo, "Primeiro recorde do grupo" e "Primeiro recorde do time". A fanfarra e o confete ficam. Sem olhar, a voz também diz "Primeiro recorde!". As opções descartadas: (a) a 1ª partida dar a figurinha (fácil demais) e (c) deixar como estava.

Os pontos 2 a 4 foram à `main` e publicados em 20/12/2026, a pedido do dono.

**Se o dono tiver visto outra inconsistência:** perguntar qual tela e quais dados (perfil, recordes); a simulação aceita qualquer conta inicial (`comPlacar`, `veterana`).

## C3. Voz gravada do Grita! cortada

**Pedido:** o Grita! tem voz gravada. Às vezes o som corta no meio, e o comando seguinte não toca o som dele: o jogador perde por não ter escutado o comando.

**Causa provável:** o microfone abria a cada Grita!, no instante em que a voz do comando soava (`armMic`, na fila visual), e fechava no acerto (`disarm`). No Android, abrir o microfone com cancelamento de eco põe o som no modo de chamada, e fechar o tira dele: o caminho do som troca, o que estava tocando corta (a voz do "Grita!") e o que vem logo depois pode não sair (a voz do comando seguinte, que cai na batida depois do acerto). É o mesmo fenômeno do risco já anotado no CLAUDE.md ("abrir o microfone pode baixar o volume da mídia"). Não dá para reproduzir fora do tablet: o Chrome de teste tem microfone falso.

**Feito (correção candidata, só na branch):** na partida, o microfone abre uma vez, na contagem do começo (no Passa!, na tela "Vez de…", sem música), e fica aberto até o fim, a pausa ou a saída (`MicMeter.hold`/`release` em [mic.ts](../src/engine/mic.ts); `holdMic` no runner); o Grita! só liga e desliga a medição do volume. Pausar (também ir para segundo plano) fecha; continuar reabre na contagem. No Aprender, nada muda: abre só enquanto a lição espera o grito. Testes em [mic.test.ts](../src/engine/mic.test.ts) (abre uma vez, fecha no fim, a pausa durante a abertura não deixa o microfone aberto).

**Efeito para quem joga:** o indicador de microfone do Android fica aceso durante toda a partida do Ação (nada é gravado: só o volume é medido). Se abrir o microfone baixar o volume, isso acontece na contagem do começo e fica igual a partida toda, em vez de oscilar a cada Grita!.

**Validar no tablet:** Ação (ou Passa! com as peças do Ação) com a voz do Grita! gravada, até o Grita! sair várias vezes: a voz não pode cortar, e o comando seguinte precisa soar. Conferir também o volume do jogo com o microfone aberto.

**Se não resolver:** testar sem cancelamento de eco (`echoCancellation: false` em `AUDIO`, mic.ts): é o que liga o modo de chamada no Android, mas sem ele a música do próprio jogo pode contar como grito (subir `SHOUT_RMS`). Outra saída: medir o microfone num `AudioContext` separado, para a fonte do microfone não entrar no grafo do jogo.

## C4. Passa! perde a sincronia quando o Grita! é liberado

**Pedido:** no Passa! com 3 jogadores, um com Tempo extra Bastante e dois sem ajuda, quando o Grita! foi liberado, as batidas e o tempo pareceram perder a sincronia.

**Simulação** ([passa-ritmo.test.ts](../src/engine/passa-ritmo.test.ts)): o Passa! do relato (Ana e Caio sem ajuda, Bia com Bastante, peças do Ação), em 5 sorteios, jogado até o Grita! ser liberado (aos 70 a 80 pontos) e mais 20 pontos, com 5 ou 6 passagens. Em tudo o que o runner agenda no áudio, a batida fica regular (o intervalo só encurta nas acelerações) e todo comando cai numa batida. **A lógica do jogo não perde a sincronia**, nem com o Tempo extra.

**Causa provável:** a mesma do C3. O Grita! é a única peça que abria o microfone no meio da música; a troca do caminho do som no Android (modo de chamada) corta o som e pode mudar o atraso de saída. O jogo julga o tempo pelo "agora ouvido" (`heardNow`: o relógio do áudio menos `outputLatency`, lido a cada vez): se o atraso real muda e o Chrome não informa direito, a batida que se ouve e o prazo que o jogo conta se desencontram. O Tempo extra da Bia não entra nisso.

**Feito:** a correção do C3 também vale aqui (o microfone abre na tela "Vez de…", antes da música, e não troca mais no meio da partida).

**Validar no tablet:** o mesmo Passa! do relato, até o Grita! sair algumas vezes. **Se a sincronia ainda se perder:** gravar o `outputLatency` e o `baseLatency` do `AudioContext` ao longo da partida (por exemplo, na tela Sensores, junto com os traços) para ver se ele salta quando o microfone abre; se saltar, fixar o atraso do começo da partida em `heardNow`.

## C5. Ocultar o cartão Técnico

**Pedido:** na Área dos adultos, o cartão Técnico (a entrada dos Sensores) deve ficar oculto em produção: o dono nunca precisou dele, e ele pode confundir quem cuida do jogo.

**Feito:** o cartão só aparece com `localStorage.setItem('bopit.tecnico', '1')` e recarregar. A chave é lida por `flagOn` em [storage.ts](../src/engine/storage.ts), a mesma função do "Jogar junto" do C1 (`bopit.junto`). A tela Sensores continua no código, para gravar traços quando for calibrar os limiares. A captura `sensores` confere que o cartão não aparece sem a chave e que, com ela, leva aos Sensores.

## C6. Aprender cortado em telas menores

**Pedido:** no Tab A9 nada corta. Em telas menores, em pé, a tela Aprender corta embaixo: o botão "Ouvir" fica cerca de 50% fora da tela. Só o Aprender tem esse corte, e são as lições com mais texto de explicação que empurram o resto para baixo (o dono mandou uma imagem).

**Análise** (cenário `aprenderTelas` em [capturas.mjs](../scripts/capturas.mjs); com perfil, o que traz o "Trocar por toque" nas lições de sensor, e o microfone por perguntar, o que traz a explicação na lição do Grita!: as duas situações mais altas). A imagem do dono não chegou à sessão; o corte foi reproduzido pela medição. Três causas:
1. **A área da peça tinha altura fixa** (`min-height: 13rem`), e cada peça, um tamanho mínimo próprio: a peça nunca encolhia para dar lugar ao texto.
2. **O palco era centralizado sem `safe`**: quando não cabia, transbordava para os dois lados. Embaixo, o rodapé (Ouvir, Próxima) era cortado (`overflow: hidden` na tela); em cima, o título ia para debaixo dos chips.
3. **A trilha de lições em pé** ocupa 4 linhas de chips com nome (399 px) a partir de 534 px de largura e 5 linhas (uns 500 px) nos celulares.

Medido antes da correção: a 600 × 960 (tablet pequeno, ou o próprio tablet em pé com a barra do Chrome), o Grita! cortava 26 px (o "Ouvir" pela metade, como no relato) e o Bebe! encostava o título nos chips; a 534 × 850, as 5 lições de sensor cortavam de 27 a 77 px; em celulares (até 480 px de largura), as 15 lições quebravam (título por cima dos chips, rodapé fora). Até no tablet, a lição do Grita! com a explicação do microfone já cortava 3 px em pé (600 × 1005) e 6 px deitado.

**Feito** ([styles.css](../src/styles.css), bloco do Aprender):
- a peça fica com a altura que sobra: do tamanho de sempre quando cabe, menor quando falta (área mínima de 9rem; o trilho do Puxa! nunca abaixo de 7,5rem, para a linha tracejada caber). No tablet, os desenhos têm o mesmo tamanho de antes; a área da peça agora é a mesma em todas as lições, então o título não pula de lugar ao trocar de lição;
- em pé, com menos de 560 px de largura ou de 980 px de altura: trilha compacta (cada grupo numa linha, o nome à esquerda, as lições só com a miniatura, de 52 px; a palavra continua para o leitor de tela e aparece grande na lição), título um pouco menor e rodapé numa linha só. Até 419 px, o cabeçalho perde o ícone do título (a palavra quebrava);
- último recurso, numa tela baixa demais: o palco rola (`overflow-y: auto`, `touch-action: pan-y`; as peças continuam sem rolar) e nunca sobe para debaixo dos chips (`justify-content: safe center`).

**Resultado:** cabem sem rolar as 15 lições no tablet (deitado, em pé, em pé com a barra do Chrome: 600 × 949), a 534 × 850 e em celulares de 412 × 880. Em celulares de 384 a 480 px, só a lição do Grita! com a explicação do microfone rola (ela só aparece até a permissão ser dada); em celulares de 360 px, também rolam as de mexer o tablet. Nenhum corte: o que não cabe, rola.

**Fora do escopo:** celular deitado (por exemplo, 800 × 360): a trilha não cabe na altura, e o resto do jogo (o tabuleiro do Ação) também não foi pensado para essa tela.

**Validar no aparelho menor do relato:** as lições de mexer o tablet e a do Grita! em pé; o rodapé inteiro à vista.

## C7. Apagar dados

**Pedido:** na Área dos adultos, um botão por último na grade, "Deletar dados", com aviso de segurança e dupla checagem. A pessoa escolhe o que apagar, uma, duas ou as três opções: as vozes gravadas, os perfis, os dados de pontuação (o que apaga também todas as figurinhas ganhas).

**Análise (o que cada opção precisa levar junto):**
- **Vozes:** tudo no IndexedDB (`bopit`/`voices`: os 15 comandos, o "Passa!" e os nomes `name:<id>`). O áudio guarda as gravações na memória (`audio.voices`, `audio.names`), e o `ensureAudio` só as carrega uma vez: sem limpar a memória, o jogo seguiria usando as vozes apagadas até reabrir.
- **Perfis:** a lista não pode só sumir: sem `bopit.profiles`, `loadProfiles` refaz os perfis a partir de `bopit.players` (os jogadores do Passa! de antes dos perfis). Vão junto o perfil ativo, a escalação do Passa!, o relatório e o nome gravado de cada um (como já acontece ao apagar um perfil só).
- **Pontuação:** as figurinhas não podem só sumir: o álbum dá de novo, na primeira leitura, as que os dados provam (`pastStickers`, do C2: recordes, estrelas, peças aprendidas). Por isso a pontuação leva recordes (dos perfis, de quem joga sem perfil e do grupo), figurinhas, estrelas, peças aprendidas e o relatório. Os perfis ficam, com os ajustes.
- **Nunca:** as configurações do aparelho (`bopit.settings`: som, tema, atraso), as boas-vindas e as chaves ocultas (`bopit.junto`, `bopit.tecnico`).

**Feito:** [wipe.ts](../src/engine/wipe.ts) (regras, com 9 testes em [wipe.test.ts](../src/engine/wipe.test.ts)), [WipeDialog.tsx](../src/components/WipeDialog.tsx) e o cartão "Apagar dados" na [AdultScreen](../src/screens/AdultScreen.tsx). O nome na tela é "Apagar dados", como no resto do jogo ("Apagar perfil", "Apagar a voz"). Dupla checagem: (1) escolher as partes (caixas de marcar grandes; o Continuar só vale com uma escolhida); (2) "Tem certeza?", com a lista do que sai e "Não dá para desfazer", e o Apagar só vale segurando 3 s (`HoldButton`); o Voltar volta às escolhas. No fim, "Pronto" com o que saiu. O cartão é o último da grade: em pé, embaixo de todos; deitado, embaixo de Som e vozes (a coluna dos perfis cresce com eles e cortaria o cartão), e no código depois de todos (a ordem de leitura e do Tab). Captura `apagarDados` (deitado e em pé; também conferida com os temas Alto contraste e Claro).

**Validar no tablet:** apagar só as vozes (o jogo volta à voz do tablet sem reabrir) e, numa conta de teste, perfis e pontuação.
