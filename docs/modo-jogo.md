# Modos para mais de um jogador

Este documento descreve os 4 modos multijogador planejados para o **Bate!** e como cada um seria implementado sobre o código atual.

| Modo | Aparelho | Ações | Dinâmica | Esforço |
|---|---|---|---|---|
| 🏁 Revezamento | um tablet, um jogador por vez | todas | partidas inteiras em sequência, compara pontuação | baixo |
| 🤝 Cooperativo | tablet deitado na mesa | só toque | time contra o jogo, cada um dono de algumas peças | baixo |
| 🔄 Passa! | tablet passado de mão em mão | todas | uma só partida, jogadores alternam ao ouvir "Passa!" | médio |
| ⚔️ Duelo | tablet deitado na mesa | só toque | os dois respondem ao mesmo comando, o mais rápido pontua | alto |

**Ordem sugerida de implementação:** Revezamento → Cooperativo → Passa! → Duelo. Cada modo reaproveita o anterior, e o risco técnico cresce nessa ordem.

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
  /** Vantagem para jogadores mais novos (usada no Duelo). */
  handicap: 'nenhum' | 'leve' | 'forte';
}
```

### Entrada no menu

- Na tela inicial, um botão **👥 Jogar junto** abaixo dos modos solo. Ele abre a escolha entre os 4 modos e, em seguida, a tela de jogadores.
- Nos modos de um tablet só (Revezamento e Passa!), o jogador também escolhe o **conjunto de ações**: Clássico, Beat ou Ação.

### Placar e recordes

- Cada modo multijogador tem o seu recorde, salvo em `bopit.best` com chave própria (`revez`, `coop`, `passa`, `duelo`).
- Tela final comum: **pódio** com avatar, nome e pontos de cada jogador, e os botões "Jogar de novo" e "Menu".

### Restrição dos modos de mesa

No **Cooperativo** e no **Duelo** o tablet fica deitado na mesa e é tocado por duas pessoas ao mesmo tempo. Por isso esses modos **usam só ações de toque**. Movimento (Bebe!, Nina!, Atende!, Serra!) e microfone (Grita!) ficam de fora: mexer o tablet atrapalharia o outro jogador, e não haveria como saber quem gritou.

Ações de toque disponíveis: Bate!, Gira!, Puxa!, Selfie!, Martela!, Peteleco!, Canta!, Tacada!, Penteia!, Chicoteia!.

---

## 1. 🏁 Revezamento

### Como se joga

1. O primeiro jogador joga **uma partida inteira**, exatamente como no modo solo escolhido (Clássico, Beat ou Ação).
2. Ao errar, aparece a tela **"Vez de 🐸 Pedro!"**, e o tablet vai para o próximo jogador.
3. Quando todos tiverem jogado, aparece o **pódio** com a pontuação de cada um.
4. Opcional: **melhor de 3 rodadas**, somando os pontos.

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
4. A pontuação é **do time**. Se alguém toca numa peça errada (inclusive uma das suas) ou se o tempo acaba, **o time perde**.
5. A cada 10 pontos, cada lado ganha uma peça nova, como no modo Ação.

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
- **Sem sensores nem microfone:** o `MotionTracker` e o `MicMeter` nunca são ligados neste modo.
- **Testes:** `assignOwners` (equilíbrio e nenhuma peça repetida) e uma partida simulada com o pool cooperativo.

---

## 3. 🔄 Passa! (fiel ao brinquedo)

### Como se joga

1. Uma única partida, com **um tablet passado de mão em mão**.
2. De tempos em tempos o jogo diz **"Passa!"** (apito curto e voz). A batida **pausa**, e a tela mostra **"Passa para 🦊 Ana!"**.
3. Quem recebe o tablet toca em **"Pronto!"**. Há uma contagem curta de 4 batidas, e a partida continua **no mesmo ritmo** em que estava.
4. **Quem erra é eliminado** e o tablet passa adiante. Vence **o último que sobrar**.
   - Variante para 2 jogadores: errou, o outro ganha 1 ponto e o jogo recomeça; vence quem fizer 5 pontos primeiro.
5. Frequência do "Passa!": a cada **5 a 8 acertos** (sorteado), para ninguém prever o momento.

### Por que é bom

- É o modo social do Bop It original.
- Funciona com **todas** as ações, inclusive movimento e grito.
- Ninguém fica muito tempo parado, porque o tablet circula.

### Implementação

Este modo exige mudanças no motor:

- **Novo evento `pass` no `Game`:** depois de N acertos, em vez de sortear uma ação, o jogo emite `{ type: 'pass', time, to: playerId }` no lugar do próximo comando.
- **Pausa e retomada no `Game`:**

```ts
pause(): void;            // para de agendar batidas; o prazo do comando é cancelado
resume(t: number): void;  // reinicia em t com nova contagem de entrada, mantendo o BPM
```

- **Controlador `PassSession`:**
  - guarda a ordem dos jogadores, quem está ativo e quem foi eliminado;
  - decide o próximo N (5 a 8);
  - em `fail`, elimina o jogador da vez e passa o tablet; com 1 jogador restante, vai para o pódio.
- **Runner:**
  - ao receber `pass`, toca o apito e a voz, chama `game.pause()` e coloca `status: 'passing'` no snapshot;
  - o botão "Pronto!" chama `runner.resume()`, que chama `game.resume(audio.now + 0.15)`;
  - **os sensores ficam desarmados durante a passagem**, para o movimento de entregar o tablet não ser lido como gesto.
- **Voz:** "Passa!" entra na lista da tela de gravação, para o seu filho gravar também.
- **Testes:**
  - `pause`/`resume` mantém o BPM e não dispara estouro de tempo durante a pausa;
  - o evento `pass` aparece depois de N acertos;
  - a eliminação percorre a lista de jogadores na ordem certa.

---

## 4. ⚔️ Duelo (tela dividida, os dois ao mesmo tempo)

### Como se joga

1. O tablet fica **deitado na mesa**, com um jogador de cada lado. A tela se divide em duas metades **espelhadas**: **cada jogador tem o seu próprio conjunto completo de peças**.
2. Os dois ouvem **o mesmo comando ao mesmo tempo**.
3. **Quem fizer certo primeiro ganha o ponto.** A peça brilha na cor dele, e o placar e um som de vitória confirmam.
4. **Peça errada dá ponto para o adversário.** Se o tempo acabar e ninguém acertar, ninguém pontua.
5. Vence quem fizer **10 pontos** primeiro. O ritmo acelera a cada 5 pontos somados.
6. Peças por jogador: começa com **3** (Bate!, Gira!, Puxa!) e chega a **5** com o tempo, porque não cabem mais com a tela dividida ao meio.

### Handicap (pai × filho)

Cada jogador escolhe o nível na tela de jogadores:

| Nível | Efeito |
|---|---|
| Nenhum | regras normais |
| Leve | o acerto do adversário só conta **250 ms** depois do comando |
| Forte | o acerto do adversário só conta **500 ms** depois do comando, e peça errada desse jogador não dá ponto ao adversário |

Na prática, o adulto escolhe "nenhum" e dá "forte" à criança. A vantagem é invisível na tela, então a criança sente que ganhou de verdade.

### Por que é bom

- Os dois jogam **o tempo todo**, sem espera.
- É o modo mais competitivo e o que mais aproveita o tablet grande.
- O handicap deixa a disputa justa entre idades diferentes.

### Implementação

É o modo mais trabalhoso, porque o `Game` atual pressupõe **um único jogador por comando**.

- **Nova classe `DuelGame`** (`src/engine/duel.ts`), com o mesmo relógio e as mesmas batidas do `Game`, mas outra regra de resposta:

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
- **Áudio no Passa!:** a pausa precisa soar natural. Cortar a batida de repente pode parecer erro, então o ideal é terminar o compasso antes de pausar.
- **Nomes falados:** "Passa para Ana!" exigiria voz sintetizada, com o atraso já conhecido da voz do Android. Uma alternativa é gravar o nome de cada jogador na tela de jogadores, reaproveitando a gravação de voz.
