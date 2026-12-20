# Modos para mais de um jogador

Este documento descreve os 4 modos multijogador planejados para o **Bate!** e como cada um seria implementado sobre o código atual.

| Modo | Aparelho | Ações | Dinâmica | Esforço |
|---|---|---|---|---|
| 🏁 Revezamento | um tablet, um jogador por vez | todas | partidas inteiras em sequência, compara pontuação | baixo |
| 🤝 Cooperativo | tablet deitado na mesa | só toque | time contra o jogo, cada um dono de algumas peças | baixo |
| 🔄 Passa! | tablet passado de mão em mão | todas | uma só partida, jogadores alternam ao ouvir "Passa!"; quem erra sai | médio |
| ⚔️ Duelo | tablet deitado na mesa | só toque | os dois respondem ao mesmo comando, o mais rápido pontua | alto |

**Situação (dezembro de 2026):** o Passa!, o Revezamento e o Cooperativo estão no jogo (o Revezamento ainda sem as 3 rodadas; as diferenças em relação a este documento estão registradas em [andamento-interface.md](andamento-interface.md), item 3.6); o Duelo segue só especificado, à espera da validação da tela dividida do Cooperativo no tablet. O `CLAUDE.md` descreve o que foi implementado.

**Ordem de implementação:** **Passa! primeiro** (decisão do dono do projeto: é o primeiro modo multijogador a ser lançado). Depois, a sugestão é Revezamento → Cooperativo → Duelo. Cada modo reaproveita o anterior, e o risco técnico cresce nessa ordem. O Duelo só depois de validar no tablet o tamanho das peças na tela dividida (o Cooperativo já testa isso).

---

## Base comum a todos os modos

### Jogadores

- Tela **"Quem vai jogar?"** antes de qualquer modo multijogador:
  - de 2 a 4 jogadores (o Duelo e o Cooperativo usam exatamente 2);
  - cada um com **nome**, **cor** e **avatar** (emoji): 🦁 🐸 🐼 🦊.
- Os últimos jogadores usados ficam salvos no `localStorage`, para não precisar digitar toda vez.
- Novo módulo `src/engine/players.ts`:

```ts
export interface Player {
  id: string;
  name: string;
  color: string;   // cor do jogador na tela
  avatar: string;  // emoji
  /** Vantagem para jogadores mais novos (prazo extra no Passa! e no Revezamento, atraso do adversário no Duelo). Na tela aparece como "Ajuda". */
  handicap: 'nenhum' | 'leve' | 'forte';
}
```

### Entrada no menu

- **🔄 Passa! tem card próprio na tela inicial**, ao lado de Clássico e Ação. O toque leva direto à escolha do conjunto de ações e à tela de jogadores.
- Os outros modos, quando existirem, entram por um botão **👥 Jogar junto** abaixo dos cards.
- Nos modos de um tablet só (Revezamento e Passa!), o jogador também escolhe o **conjunto de ações**: Clássico ou Ação. (O Beat está oculto até segunda revisão; se voltar, entra aqui também.)

### Placar e recordes

- Cada modo multijogador tem o seu recorde, salvo em `bopit.best` com chave própria (`revez`, `coop`, `passa`, `duelo`).
- Tela final comum: **pódio** com avatar, nome e pontos de cada jogador, e os botões "Jogar de novo" e "Menu".

### Restrição dos modos de mesa

No **Cooperativo** e no **Duelo** o tablet fica deitado na mesa e é tocado por duas pessoas ao mesmo tempo. Por isso esses modos **usam só ações de toque**. Movimento (Bebe!, Nina!, Atende!, Serra!) e microfone (Grita!) ficam de fora: mexer o tablet atrapalharia o outro jogador, e não haveria como saber quem gritou.

Ações de toque disponíveis (10): Bate!, Gira!, Puxa!, Selfie!, Estoura!, Peteleco!, Martela!, Canta!, Tacada!, Limpa!.

### Regras herdadas do modo solo

- Peças ainda **não liberadas** ficam apagadas e o toque nelas é **ignorado** (não é erro).
- Ação recém-liberada ganha **+2 batidas** de prazo nos 3 primeiros pedidos.
- Velocidade: cada modo diz qual configuração usa (`CLASSIC_CONFIG`: +5 BPM a cada 5 acertos; `ACTION_CONFIG`: +5 BPM a cada 10).

---

## 1. 🏁 Revezamento

### Como se joga

1. O primeiro jogador joga **uma partida inteira**, exatamente como no modo solo escolhido (Clássico, Beat ou Ação).
2. Ao errar, aparece a tela **"Vez de 🐸 Pedro!"**, e o tablet vai para o próximo jogador.
3. Quando todos tiverem jogado, aparece o **pódio** com a pontuação de cada um.
4. Opcional: **melhor de 3 rodadas**, somando os pontos.
5. **Ritmo inicial por jogador:** cada um pode começar num BPM diferente (ex.: criança 85, adulto 110). Equilibra a disputa e encurta a partida do adulto, para a criança não esperar demais. Usa o campo `handicap` do jogador.

### Por que é bom

- É o modo mais simples de entender: "cada um joga a sua vez".
- Não há troca no meio do ritmo, então o tablet pesado não corre risco de cair.
- Funciona com qualquer ação, inclusive movimento e grito.

### Implementação

O motor (`Game`) **não muda**. Toda a lógica fica num controlador de sessão:

```ts
// src/engine/session.ts
export class RelaySession {
  players: Player[];
  current = 0;          // índice de quem joga agora
  rounds = 1;           // 1 ou 3
  round = 1;
  scores: Record<string, number[]>; // pontos de cada jogador por rodada

  /** Chamado pelo runner no fim de cada partida. */
  finishTurn(score: number): 'next-player' | 'next-round' | 'podium';
}
```

- O `Runner` ganha um campo opcional `session`. Em `handleFail`, em vez de mostrar o game over comum, ele chama `session.finishTurn(score)` e coloca no snapshot `status: 'handoff'` ou `status: 'podium'`.
- **Telas novas:**
  - `HandoffScreen`: avatar grande do próximo jogador e o botão **"Estou pronto!"**. O botão chama `runner.start(mode)` dentro do toque, o que mantém o áudio liberado.
  - `PodiumScreen`: ranking final.
- **Testes:** `RelaySession` com 2 a 4 jogadores e 1 ou 3 rodadas (ordem das vezes, soma, empates).

---

## 2. 🤝 Cooperativo

### Como se joga

1. O tablet fica **deitado na mesa**, com um jogador de cada lado. A tela se divide em duas metades, e **a metade de cima fica girada 180°**, de frente para quem está do outro lado.
2. **Cada jogador é dono de algumas peças.** Exemplo: Bate!, Puxa! e Selfie! do lado do Jogador 1; Gira!, Martela! e Tacada! do lado do Jogador 2.
3. O jogo dá **um comando por vez**, como no solo. Só quem tem aquela peça pode responder.
4. A pontuação é **do time**. O time perde se o tempo acaba ou se **o dono da vez** toca a peça errada.
   - Tocar uma peça própria **na vez do outro** não é erro: só não conta, e a peça mostra um retorno "não é a sua". Criança pequena antecipa, e o modo não deve criar culpado.
5. A cada 10 pontos entra **uma** peça nova, **alternando o lado** (até 5 por lado, as 10 ações de toque).

### Por que é bom

- Ninguém perde para o outro, o que é ótimo para criança pequena.
- Ensina atenção compartilhada: "essa é minha!", "essa é sua!".
- O comando aparece **nas duas metades**, com uma seta ou a cor do dono indicando de quem é a vez.

### Implementação

Também usa o **mesmo `Game`** do solo: há um comando ativo por vez e qualquer peça errada é erro. A novidade é só a **tela dividida**.

- **Distribuição das peças:** `coopPool(score)` devolve as ações liberadas, e uma função `assignOwners(pool)` reparte entre os dois jogadores, alternando para equilibrar.
- **Componente `SplitBoard`:**
  - duas metades, com `transform: rotate(180deg)` na de cima;
  - cada metade renderiza só as peças do seu dono;
  - o *callout* (palavra do comando) aparece nas duas, na cor do dono e com a seta "👉 sua vez" do lado certo.
- **Multitoque:** as peças já usam Pointer Events com `setPointerCapture`, então dois dedos em peças diferentes funcionam ao mesmo tempo. Basta garantir `touch-action: none` em toda a tela dividida.
- **Peças com direção na metade girada:** Gira! e Tacada! dependem do sentido do gesto. Com `rotate(180deg)` no contêiner, os eventos chegam em coordenadas de tela; os componentes precisam converter para o referencial da peça (testar no tablet).
- **Sem sensores nem microfone:** o `MotionTracker` e o `MicMeter` nunca são ligados neste modo.
- **Testes:** `assignOwners` (equilíbrio e nenhuma peça repetida) e uma partida simulada com o pool cooperativo.

---

## 3. 🔄 Passa! (fiel ao brinquedo)

### Como se joga

1. Uma única partida, com **um tablet passado de mão em mão**, de 2 a 4 jogadores, na ordem da tela de jogadores.
2. Depois de **24 a 32 batidas de jogo** (sorteado a cada vez, para ninguém prever; a contagem de entrada não conta), o jogo diz **"Passa!"**: apito curto e voz, sempre no **tempo 1 de um compasso**.
   - É **por tempo, não por acertos**: a vez dura parecido a partida inteira (~17–23 s a 85 BPM). Quando a música acelera, cabem mais acertos na vez, em vez de ela encolher; quem responde mais devagar faz menos acertos, mas fica o mesmo tempo com o tablet.
3. A música **para no próprio tempo 1**, junto com a voz, e a tela mostra **"Passa para 🦊 Ana!"**, com o avatar grande na cor dela.
4. Quem recebe o tablet toca em **"Pronto!"**. Há uma contagem de 4 batidas, e a partida continua **no mesmo BPM** em que estava.
5. **Eliminação direta:** quem erra sai, e o tablet vai para o próximo jogador que ainda está no jogo. Vence **o último que sobrar**.
   - **Com 2 jogadores**, um erro decide a rodada. A partida é **melhor de 5** (vence quem ganhar 3 rodadas). Cada rodada recomeça em 85 BPM, e a próxima começa com **o outro jogador**, não com quem acabou de errar.

### Regras de detalhe

| Situação | O que acontece |
|---|---|
| Toque durante a tela de passagem ou a contagem | ignorado |
| Movimento do tablet durante a passagem | ignorado (detectores desarmados) |
| Erro de quem acabou de receber, ainda na contagem | impossível: toques na contagem são ignorados |
| Ação liberada no modo Ação | conta pela **pontuação total** do grupo; quem estiver na vez recebe a ação nova, com o prazo extra de ação nova |
| Pontuação individual | cada jogador soma os acertos feitos na sua vez (aparece no pódio) |
| Recorde do modo (`passa`) | a pontuação total da partida |

### Equilíbrio criança × adulto: prazo maior por jogador

O **BPM é o mesmo para todos**, no espírito do brinquedo: a música não muda de andamento a cada passagem. O que muda é o **prazo** na vez de cada um, conforme o `handicap` escolhido na tela de jogadores:

| Handicap | Prazo extra em todos os comandos da sua vez |
|---|---|
| Nenhum | 0 |
| Leve | +1 batida |
| Forte | +2 batidas |

Exemplo a 120 BPM: janela normal de 1,5 s; com "forte", 2,5 s. Esse prazo soma com os que já existem (ação de sensor, ação nova).

### "Pronto!" com toque simples

- O botão ocupa boa parte da tela e é um toque só.
- Para evitar que o toque de quem **entrega** o tablet já recomece o jogo, o botão só fica ativo **0,8 s** depois que a tela de passagem aparece. Antes disso, ele aparece apagado.
- Não há limite de tempo para tocar em "Pronto!": a passagem pode demorar o quanto for preciso.

### Por que é bom

- É o modo social do Bop It original.
- Funciona com **todas** as ações, inclusive movimento e grito.
- Ninguém fica muito tempo parado, porque o tablet circula (uma vez dura uns 17 a 23 s no começo).

### Implementação

Este modo exige mudanças no motor:

- **Novo evento `pass` no `Game`:** depois de N batidas de jogo (`passEveryBeats`), em vez de sortear uma ação, o jogo emite `{ type: 'pass', time }`, alinhado ao próximo tempo 1 do compasso (`beatIndex % 4 === 0`).
- **Pausa e retomada no `Game`:**

```ts
pause(): void;            // para de agendar batidas; não há comando pendente nem prazo correndo
resume(t: number): void;  // reinicia em t com contagem de 4 batidas, mantendo o BPM
/** Prazo extra do jogador da vez (handicap), somado ao de cada comando. */
setTurnExtraBeats(beats: number): void;
```

- **Controlador `PassSession`** (`src/engine/session.ts`, junto do `RelaySession`):
  - ordem dos jogadores, quem está na vez e quem foi eliminado;
  - (o sorteio das 24 a 32 batidas fica no `Game`, com o `rng` injetável);
  - pontuação individual por vez;
  - em `fail`: elimina quem errou; se sobrar 1, fim da rodada. Com 2 jogadores, conta a rodada no melhor de 5 e recomeça com um `Game` novo.
- **Runner:**
  - ao receber `pass`, toca o apito e a voz, desarma sensores e microfone, chama `game.pause()` e põe `status: 'passing'` (com o próximo jogador) no snapshot;
  - "Pronto!" chama `runner.resume()`, que aplica o handicap do jogador (`setTurnExtraBeats`) e chama `game.resume(audio.now + 0.15)` dentro do toque;
  - em erro, mostra **"🐸 Pedro saiu!"** e, se o jogo continua, já vai para a tela de passagem do próximo.
- **Telas:** `PassScreen` (passagem, com o botão "Pronto!") e o `PodiumScreen` comum.
- **Voz:** "Passa!" entra na lista da tela de gravação. O nome do próximo jogador aparece **escrito e com o avatar**; nome falado só se for gravado na tela de jogadores (a voz sintética do Android atrasa).
- **Testes:**
  - o evento `pass` sai depois de 24 a 32 batidas de jogo, num tempo 1;
  - `pause`/`resume` mantém o BPM e não estoura prazo durante a pausa;
  - o handicap da vez soma batidas ao prazo e é trocado a cada passagem;
  - a eliminação pula quem já saiu e termina com 1 jogador;
  - com 2 jogadores, o melhor de 5 termina em 3 vitórias.

---

## 4. ⚔️ Duelo (tela dividida, os dois ao mesmo tempo)

### Como se joga

1. O tablet fica **deitado na mesa**, com um jogador de cada lado. A tela se divide em duas metades **espelhadas**: **cada jogador tem o seu próprio conjunto completo de peças**.
2. Os dois ouvem **o mesmo comando ao mesmo tempo**.
3. **Quem fizer certo primeiro ganha o ponto.** A peça brilha na cor dele, e o placar e um som de vitória confirmam.
4. **Peça errada dá ponto para o adversário.** Se o tempo acabar e ninguém acertar, ninguém pontua.
5. Vence quem fizer **10 pontos** primeiro. O ritmo acelera a cada 5 pontos somados.
6. Peças por jogador: até **5**, só de **toque simples** (Bate!, Selfie!, Martela!, Estoura!, Canta!). Gestos de arrastar (Gira!, Puxa!, Tacada!, Limpa!) ficam de fora: pioram com peças pequenas na metade da tela.

### Handicap (pai × filho)

Cada jogador escolhe o nível na tela de jogadores:

| Nível | Efeito |
|---|---|
| Nenhum | regras normais |
| Leve | o acerto do adversário só conta **400 ms** depois do comando |
| Forte | o acerto do adversário só conta **800 ms** depois do comando, e peça errada desse jogador não dá ponto ao adversário |

Na prática, o adulto escolhe "nenhum" e dá "forte" à criança. A vantagem é invisível na tela, então a criança sente que ganhou de verdade.

**Por que valores altos:** um adulto reage a um comando falado em ~0,4–0,5 s; uma criança de 7 anos, escolhendo entre peças, em ~0,9–1,2 s (estimativas). Com só 500 ms de vantagem o adulto ainda venceria quase sempre.

**Em aberto — handicap adaptativo ("elástico"):** em vez de fixo, a vantagem cresce enquanto um lado perde por muito e encolhe quando o placar empata. Decidir depois de testar o fixo.

### Por que é bom

- Os dois jogam **o tempo todo**, sem espera.
- É o modo mais competitivo e o que mais aproveita o tablet grande.
- O handicap deixa a disputa justa entre idades diferentes.

### Implementação

É o modo mais trabalhoso, porque o `Game` atual pressupõe **um único jogador por comando**.

- **Nova classe `DuelGame`** (`src/engine/duel.ts`), com o mesmo relógio e as mesmas batidas do `Game`, mas outra regra de resposta. Vale extrair do `Game` a parte comum (agendar batidas e comandos) para não duplicar o relógio:

```ts
input(player: 0 | 1, action: Action, t: number): DuelEvent[];
// certo e dentro da janela do handicap → { type: 'point', player }
// errado → { type: 'point', player: outro } (salvo handicap forte)
// depois de um ponto, o comando é encerrado e respostas atrasadas são ignoradas
```

  - Estouro de tempo não encerra o jogo: gera `{ type: 'nopoint' }` e segue para o próximo comando.
  - O fim é por placar (10 pontos), não por erro.
- **Empate no mesmo instante:** os toques chegam em ordem pelo `timeStamp` do evento, e o primeiro processado vence. Na prática a diferença de milissegundos já decide.
- **Componente `DuelBoard`:**
  - duas metades espelhadas (a de cima girada 180°), **cada uma com as mesmas peças**;
  - as peças recebem `onAct={() => runner.duelInput(player, action)}`;
  - placar no centro, na divisa entre as metades, legível dos dois lados.
- **Multitoque:** como no Cooperativo, cada peça captura o seu próprio ponteiro, então os dois jogadores tocam ao mesmo tempo sem interferir.
- **Ponto vencido:** som e animação breve (cerca de 0,5 batida) antes do próximo comando, para ficar claro quem pontuou.
- **Testes de `DuelGame`:**
  - primeiro acerto pontua e o segundo é ignorado;
  - peça errada dá ponto ao adversário;
  - o handicap atrasa a validação do acerto do adversário;
  - estouro de tempo não pontua;
  - a partida termina aos 10 pontos.

---

## Riscos e pontos em aberto

- **Tamanho das peças na tela dividida:** com metade da tela, as peças ficam menores. É preciso testar no Tab A9 se continuam fáceis de acertar para uma criança, em especial as de arrastar (Gira!, Puxa!, Tacada!).
- **Toque com a palma da mão:** com o tablet na mesa, a mão apoiada pode encostar numa peça. Talvez seja preciso uma margem morta ao redor da divisa entre as metades.
- **Áudio no Passa!:** a música para no tempo 1, junto com a voz e o aviso (tocar o resto do compasso com o aviso já na tela pareceu fora de sincronia). Sem a voz "Passa!" gravada, a voz sintética atrasa: gravar resolve.
- **Nomes falados:** "Passa para Ana!" exigiria voz sintetizada, com o atraso já conhecido da voz do Android. Uma alternativa é gravar o nome de cada jogador na tela de jogadores, reaproveitando a gravação de voz.
