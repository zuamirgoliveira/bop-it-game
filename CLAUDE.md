# Bate! — jogo de ritmo e reflexo (PWA)

Versão digital, para uso pessoal, de um jogo no estilo **Bop It!**. O jogo dá um comando de voz (ou o som de uma peça) no ritmo de uma batida; o jogador precisa fazer a ação certa antes do prazo. O andamento acelera conforme os acertos, e o primeiro erro encerra a partida.

- **Público:** crianças típicas e atípicas, adultos de todas as idades e idosos. Textos curtos, ícones grandes, gestos tolerantes e ajustes por jogador (ver [docs/proposta-interface.md](docs/proposta-interface.md)).
- **Aparelho-alvo:** tablet **Samsung Galaxy Tab A9**, Android, Chrome. **Não há suporte a iOS** (decisão do dono do projeto: nada de contornos para Safari).
- **Idioma:** tudo em **português do Brasil**: interface, comentários do código, mensagens de commit.
- **Produção:** `https://bpit.raiamantasi.com.br` (VPS própria; ver [Deploy](#deploy)). Em **lançamento controlado**, já usado por várias pessoas: nada vai para a `main` sem validação do dono.
- **Correções de 20/12/2026** (C1–C4: Jogar junto oculto, figurinhas, voz do Grita!, sincronia do Passa!; C5–C7: Técnico oculto, Aprender em telas menores, apagar dados): [docs/andamento-correcoes.md](docs/andamento-correcoes.md). O C3 e o C4 ainda esperam a validação no tablet.
- **Reforma da interface em andamento** na branch `feat/interface-acessivel`. Próximo passo e como retomar: [docs/andamento-interface.md](docs/andamento-interface.md).

## Comandos

```bash
npm run dev       # servidor de desenvolvimento (--host: acessível na rede local)
npm test          # Vitest (motor, detectores, processamento de voz)
npm run build     # gera ícones + tsc + build do Vite com service worker
npm run preview   # serve o build em dist/
```

`npx tsc -b` verifica tipos de todo o `src/`, **incluindo os testes**.

Pela rede local (`http://`), toque e áudio funcionam, mas **sensores, microfone e instalação como PWA exigem HTTPS**. Para testá-los, use o domínio de produção.

## Stack

- **Vite 5 + React 18 + TypeScript** (strict), sem biblioteca de estado: o React lê o motor via `useSyncExternalStore`.
- **vite-plugin-pwa** (Workbox, `registerType: 'autoUpdate'`): o app funciona offline e é instalável.
- **Fontes empacotadas** em [src/fonts/](src/fonts/) (só o alfabeto latino, licença OFL): Atkinson Hyperlegible Next na interface (`--font-ui`) e Fredoka no comando, no placar, nos rótulos das peças e nos títulos grandes (`--font-display`). O Workbox guarda os `woff2` para o jogo abrir offline (`globPatterns` no [vite.config.ts](vite.config.ts)).
- **Web Audio API**: todo o áudio é **sintetizado em código**. Não há arquivos de som; a única exceção são as vozes gravadas pelo jogador.
- **Vitest** para testes do motor, que roda sem navegador.
- Sem CSS framework: um único [src/styles.css](src/styles.css). Os **tokens de design** ficam em `:root`: cores da base e da interface, uma cor por ação (`--c-<id>`), tipografia (`--fs-*`, nada abaixo de `--fs-min`, 14 px), espaço (`--sp-*`) e raio (`--r-*`). Código novo usa os tokens: os temas (`:root.tema-<id>`, ver [Interface](#interface)) trocam os valores, e cor escrita à mão não muda com eles.

## Estrutura

```
src/
  main.tsx, App.tsx        # entrada; App alterna as telas (welcome, menu, game, tutorial, album, adult, record, sensors)
  back.ts                  # botão Voltar do Android: camadas (telas, diálogos) no histórico
  look.ts                  # tema e animações: põe as classes no <html> (tema-<id>, anim-reduzidas); cor do perfil no tema (tint); testes em look.test.ts
  narrate.ts               # menus narrados: segurar um botão fala o nome dele e não aperta (Ajustes > Narrar botões); testes em narrate.test.ts
  engine/                  # motor do jogo — TypeScript puro, fora do ciclo do React
    actions.ts             # catálogo de ações, ordem de liberação, saco embaralhado, troca de lugar das peças
    game.ts                # máquina de estados rítmica (testável com relógio falso)
    runner.ts              # ponte motor ↔ áudio ↔ sensores ↔ React (singleton `runner`)
    audio.ts               # AudioEngine: bateria, efeitos de cada peça, voz
    motion.ts              # detectores de gesto por acelerômetro + MotionTracker
    mic.ts                 # Grita!: medidor de volume do microfone; pré-permissão (o Android ainda vai perguntar?)
    voices.ts              # gravações de voz (comandos, "Passa!", nomes dos perfis): processamento + IndexedDB
    storage.ts             # recordes e configurações no localStorage
    players.ts             # perfis (nome, cor, bicho, Tempo extra, recordes) e escalação do Passa!
    tuning.ts              # "Como <nome> joga": ajustes do perfil e predefinições Começando/Normal/Desafio
    session.ts             # PassSession (Passa!: vez, eliminação, melhor de 5) e RelaySession (Revezamento: vez, pontos, lugares)
    coop.ts                # Cooperativo: ordem só com peças de toque, os dois lados, o ritmo do mais calmo, o Tempo extra de cada um nas suas peças
    keys.ts                # teclas e acionadores: a tecla de cada peça no perfil (código físico), as de sempre e a peça de cada tecla
    lessons.ts             # trilha do Aprender: grupos de lições, estrelas e minidesafio
    calibrate.ts           # acertar o ritmo por toque: mediana dos toques → atraso (latencyMs)
    stats.ts               # relatório local: acertos, erros por motivo, reação, ajudas e lições, por perfil e peça
    wipe.ts                # apagar dados (Área dos adultos): vozes, perfis e pontuação, em qualquer combinação; testes em wipe.test.ts
    cheer.ts               # comemorações: elogio a cada 5 seguidos, confete a cada 10, perto do recorde, recorde batido
    album.ts               # álbum de figurinhas: as 12 (nome, como ganhar) e as regras de quando cada uma vem
    *.test.ts              # testes do motor
  components/
    Pieces.tsx             # Bate!, Gira!, Puxa! (peças clássicas, desenhadas em SVG)
    TouchExtras.tsx        # Selfie, Martela, Canta, Tacada, Peteleco (desenhadas em SVG) + MotionCard (cartão de sensor: o tablet desenhado faz o movimento; Grita!: megafone com medidor de volume)
    PopScrub.tsx           # Estoura! (balão) e Limpa! (janela com a sujeira num canvas), em SVG
    SettingsModal.tsx      # Ajustes 🔧: som, narrar botões, tema e animações, "Como <nome> joga" e a entrada da Área dos adultos (segure 3 s)
    SoundDialog.tsx        # volumes separados (música, voz, efeitos), som suave e velocidade da voz do Android
    LookDialog.tsx         # Tema e animações: tema (Padrão, Alto contraste, Calmo, Claro) e animações normais ou reduzidas
    CalibrateDialog.tsx    # acertar o ritmo: 4 cliques para escutar, 8 para tocar junto (Área dos adultos)
    ReportDialog.tsx       # relatório local: frases, tabela por peça, ajudas; exportar em JSON e zerar
    WipeDialog.tsx         # apagar dados: escolher (vozes, perfis, pontuação), confirmar segurando 3 s, pronto
    MicIntro.tsx           # pré-permissão: para que serve o microfone, antes do pedido do Android
    Dialog.tsx             # diálogo acessível: role, foco no botão principal, Tab preso
    HoldButton.tsx         # botão "segure N s" (barra e, com `ring`, anel): protege o que é de adulto ou técnico
    ProfilePicker.tsx      # "Quem vai jogar?": escolher e criar perfil (editar fica na Área dos adultos)
    ProfileEditor.tsx      # editor de perfil: nome, bicho, cor, como joga (predefinição); apagar segurando
    TuneDialog.tsx         # ajustes finos: velocidade, aceleração, Tempo extra, barra de tempo, toque antes da hora, brilho, troca de lugar, erros
    PiecesDialog.tsx       # peças e gestos: gestos normais, um toque ou sem olhar, sensores por toque, teclas e acionadores, peças do Ação e ordem de liberação
    KeysDialog.tsx         # Teclas e acionadores: Trocar e apertar o acionador (a linha acende e a peça faz o som dela)
    TuneParts.tsx          # controles dos diálogos de ajustes (Choice, que fica travada com `locked` quando outra escolha decide; Stepper)
    TempoExtra.tsx         # escolha do Tempo extra (🐢 Bastante · 🐇 Um pouco · Nenhum) e selo ✓
    a11y.tsx               # semântica das peças (pieceA11y, GESTURE) e Emoji decorativo
    Icon.tsx               # ícones da interface em SVG (desenhos do Lucide, ISC) e Glyph (ícone ou emoji de avatar)
    Logo.tsx               # o nome do jogo (menu e boas-vindas): BATE! em SVG, as sílabas em duas cores, letras com contorno e base como as peças
    GestureHint.tsx        # mão animada que faz o gesto da peça (peça que a pessoa ainda não sabe; Aprender)
    PieceIcon.tsx          # miniatura da peça: o ícone de cada ação (comando, Aprender, gravação, listas)
    Sticker.tsx            # figurinha do álbum (StickerArt) e o "Figurinha nova!" dos cartões do fim (NewStickers)
    TogetherDialog.tsx     # "Jogar junto": a escolha entre o Revezamento e o Cooperativo
    flip.ts                # Cooperativo: na metade girada, as peças com direção invertem a leitura do dedo (useFlip)
  screens/
    Menu.tsx               # tela inicial: chip de perfil, Clássico, Ação, Passa! + 🎓 Aprender (⭐ N de 15) + Figurinhas (N de 12) + 🔧 (o "Jogar junto" está oculto: só com `bopit.junto` = '1')
    PassSetupScreen.tsx    # Passa!, Revezamento e Cooperativo (`kind`): peças (Clássico/Ação; no Cooperativo, sem escolha) e jogadores (perfis salvos ou novos)
    GameScreen.tsx         # partida (HUD, comando, tabuleiro de peças, fim de jogo); sem olhar, as três faixas; no Cooperativo, a tela dividida e o fim do time (CoopEnd)
    TutorialScreen.tsx     # 🎓 Aprender: trilha de lições em grupos, ⭐ a cada 3 acertos, sem tempo nem erro
    AdultScreen.tsx        # Área dos adultos: som e vozes (volumes, ritmo, gravar), perfis e relatório, sensores (oculto: só com `bopit.tecnico` = '1') e, por último, apagar dados
    RecordScreen.tsx       # grava as vozes: comandos, "Passa!" e nomes dos perfis (em sequência ou um por um)
    WelcomeScreen.tsx      # boas-vindas na primeira abertura: "Quem vai jogar?" e a primeira lição
    SensorsScreen.tsx      # diagnóstico ao vivo dos sensores + gravação de traços JSON
    AlbumScreen.tsx        # álbum de figurinhas de quem joga: as que tem e, nas que faltam, como ganhar
src/fonts/                 # fontes empacotadas (woff2) e as licenças OFL; LEIAME.md diz de onde vieram
public/licencas.txt        # licenças de terceiros que vão com o app (ícones do Lucide e as duas fontes)
docs/modo-jogo.md          # especificação dos 4 modos multijogador (Passa!, Revezamento e Cooperativo já implementados)
docs/proposta-interface.md # estudo de UX, UI e acessibilidade e roteiro da reforma da interface
docs/andamento-interface.md # andamento da reforma: status de cada item e como retomar
docs/andamento-correcoes.md # as 4 correções pedidas em 20/12/2026: status de cada uma e como retomar
docs/migracao-dominio.md   # plano para trocar o domínio sem perder os dados de quem já joga (não executado)
docs/proposta-logo.md      # a logo: a original, melhorada (aprovada em 20/12/2026); desenhos em docs/logo/
scripts/make-icons.mjs     # gera os PNGs e o SVG do ícone (desenho procedural, sem dependências)
scripts/capturas.mjs       # capturas de tela de todas as telas pelo Chrome headless (npm run capturas)
scripts/galeria.config.ts  # build de teste com as 15 peças do Ação liberadas (npm run capturas:galeria)
icon.config.json           # versão do ícone, usada no nome dos arquivos (ver "Trocar o ícone")
public/icon-v3.svg         # ícone vetorial, escrito pelo make-icons.mjs (o mesmo desenho dos PNGs)
Dockerfile, nginx.conf     # imagem de produção (build Node → Nginx estático)
deploy/docker-compose.yml  # serviço na VPS, atrás do Traefik
.github/workflows/deploy.yml
```

## Arquitetura do motor

### Princípio: o relógio é o do áudio

Todo tempo do jogo é medido em **segundos de `AudioContext.currentTime`**, nunca com `setTimeout` ou `Date.now()`. Batidas, comandos e prazos são **agendados com antecedência** no relógio de áudio, o que mantém o ritmo estável mesmo se a interface engasgar.

```
           ┌──────────── Runner (a cada 25 ms) ────────────┐
           │ game.advance(agoraOuvido, agora + 120 ms)      │
 Game ───► │   eventos: beat / command / fail               │ ──► AudioEngine (agenda sons no tempo exato)
 (puro)    │ fila visual: libera o comando na tela          │ ──► snapshot ──► React (useSyncExternalStore)
           │   quando o som dele é ouvido                   │
           └────────────────────────────────────────────────┘
 toque / sensor / microfone ──► runner.input(ação) ──► game.input(ação, agoraOuvido)
```

- **"Agora ouvido"** (`Runner.heardNow`) = `audio.now − latência de saída − ajuste de atraso do usuário`. Comparar a entrada com esse tempo é o que torna justo o julgamento de "cedo/tarde". O ajuste (`latencyMs`) sai de "Acertar o ritmo" ([calibrate.ts](src/engine/calibrate.ts): a mediana da diferença entre os toques e 8 cliques, pelo mesmo relógio) ou do ajuste fino em milissegundos.
- O React **nunca** guarda estado do jogo: só lê `runner.getSnapshot()` (pontuação, comando atual, peças visíveis, progresso do gesto, etc.). O snapshot só é trocado em eventos discretos ou, no caso do progresso de gesto, a cada 5%.

### `Game` ([game.ts](src/engine/game.ts))

Máquina de estados `countin → playing → over`, sem dependência de navegador.

- `advance(now, horizon)`: agenda as batidas até `horizon`. Na batida certa, emite o próximo comando e o prazo `deadline = tempo + (windowBeats + extraBeats[ação]) × segundos por batida` (mais o Tempo extra da vez, o de ação nova e o de `extendNext`; o evento `command` leva o `deadline`, para a barra de prazo). Se `now > deadline`, a partida acaba por **timeout**.
- `input(action, t)`:
  - antes do comando ser ouvido → **early** (erro); com `setIgnoreEarly(true)` (ajuda do perfil), o toque é ignorado;
  - ação diferente da pedida → **wrong** (erro);
  - certa → acerto, `score++`; a cada `hitsPerStep` acertos, o BPM sobe.
- Toques durante a contagem inicial são ignorados.
- `KIDS_CONFIG`: 85 BPM → +5 a cada 5 acertos → teto de 140; janela de 3 batidas; contagem inicial de 4 batidas; ações de sensor ganham +2 batidas, e Limpa!/Grita! +1.
- `CLASSIC_CONFIG` (Clássico): igual, mas **depois do teto** a janela encolhe 0,1 batida a cada 5 acertos, até 2,5 (`minWindowBeats`/`windowStep`). O modo Ação mantém a janela fixa.
- **Ação recém-liberada:** os primeiros `NEW_ACTION_REQUESTS` (3) pedidos dela ganham +`NEW_ACTION_EXTRA_BEATS` (2) batidas de prazo. O mesmo extra vale para as peças que o jogador da vez ainda não sabe (`setLearning`), sem somar os dois.
- **Depois de um erro**, o `Game` fica `over`, mas pode seguir com `handoff()` + `resume(t)` (Passa!, vidas, sem fim). `slowDown()` volta um degrau de velocidade, sem ficar abaixo da do começo.
- `skipIntro` (minidesafio do Aprender): as peças já foram ensinadas, então o sorteio sai do saco desde o primeiro comando, sem pedir cada peça nova na ordem nem dar prazo de novidade.
- `extendNext(n)`: só o próximo comando ganha `n` batidas a mais (o runner usa quando as peças trocam de lugar).
- Toque numa ação **fora do conjunto em jogo** é ignorado (não é erro).

**Escolha do próximo comando** (`Game.pickAction`):
1. Uma ação **nova** no conjunto em jogo é pedida imediatamente (as 3 primeiras do jogo são sempre Bate!, Gira!, Puxa!). Ao liberar uma ação, o saco é reiniciado.
2. **Peso da novidade:** nos `BOOST_COMMANDS` (10) comandos seguintes, `BOOST_CHANCE` (30%) de pedir a ação nova **a mais**, sem tirá-la do saco.
3. Fora isso, **saco embaralhado** (`CommandBag` em [actions.ts](src/engine/actions.ts)): todas as ações em jogo saem uma vez antes de repetir, e nunca a mesma duas vezes seguidas.

O `Game` recebe um `rng` injetável: os testes usam um gerador determinístico.

### `Runner` ([runner.ts](src/engine/runner.ts))

Singleton exportado como `runner`. Responsabilidades:
- **`start(mode)`** — deve ser chamado **dentro do handler de toque** (política de autoplay). Desbloqueia o áudio, carrega as vozes gravadas, pede o *wake lock* e cria o `Game`. No modo Ação, liga o `MotionTracker`, pede a permissão do microfone e sorteia a ordem de liberação (`createUnlockOrder`). Com `{ mic: false }` ("Jogar sem microfone" na pré-permissão), o microfone nem é pedido e o Grita! vira botão; `startPass` e `startDrill` aceitam o mesmo, e `restart` repete a escolha.
- **Agendamento** (`tick` a cada 25 ms, com lookahead de 120 ms): repassa as batidas e os comandos ao `AudioEngine`. No modo **Beat**, o comando é o som da peça; nos outros, a voz.
- **Fila visual:** o comando só aparece na tela quando seu som é ouvido. Nesse momento, se for ação de sensor, **arma o detector** daquela ação. Cada batida ouvida atualiza `snap.count` (contagem 4-3-2-1) e `snap.beat` (tempo do compasso, 0–3: os 4 pontos embaixo do comando).
- **Barra de prazo:** `deadlineLeft()` diz quanto resta do prazo do comando na tela (1 → 0), pelo relógio do áudio. O GameScreen desenha a barra a cada quadro com `requestAnimationFrame`, direto no DOM: o snapshot nunca muda por quadro.
- **`input(action)`**: repassa ao `Game` e toca o efeito de confirmação. Em qualquer resultado (acerto ou erro), desarma os detectores.
- **Pausa** (`pause` / `continuePlay`): status `paused`, por cima da partida ou da passagem do Passa!. Reaproveita `handoff`/`resume`: a música para na hora, o comando em aberto é descartado e a volta tem contagem de 4 no mesmo BPM. Pausa sozinha quando o app vai para segundo plano (`visibilitychange`) ou sai da tela cheia.
- **Tela cheia e orientação** (`immersive`, `lockOrientation`): a partida trava a tela na orientação em que o tablet estava; no fim ou ao sair, ela volta a girar.
- **Treino** (`practice` / `stopPractice` / `endPractice`): usa os mesmos detectores na tela Aprender, sem `Game`. `endPractice` não desliga os sensores se uma partida já começou (o Aprender fecha logo depois de abrir o minidesafio).
- **Minidesafio** (`startDrill(grupo)`): as peças de um grupo do Aprender ([lessons.ts](src/engine/lessons.ts)), a 60 BPM (`DRILL_BPM`), até 5 acertos seguidos (`DRILL_HITS`). `snap.drill` diz o grupo, a meta e se venceu (`won`, status `over` sem `fail`). Um erro encerra; não há recorde nem vidas. Valem as ajudas de quem joga (`applyTurn`), e os sensores só ligam se o grupo usa. `start` e `startDrill` passam por `begin`, que prepara áudio, tela, ajudas e contagem; "Jogar de novo"/"Recomeçar" (`restart`) repete o minidesafio.
- **Peças que a pessoa já sabe** (`loadLearned`/`addLearned` em players.ts): a peça entra na lista no primeiro acerto, na partida ou no Aprender. Até lá, quando ela é pedida, `snap.demo` liga a mão animada (`GestureHint`) e o `Game` dá o prazo de peça nova. `applyTurn` carrega a lista de quem está com o tablet.
- **Erro que não encerra** (ajuste "Quando errar": 3 vidas ou sem fim, só nos modos solo): `loseLife` põe o status `oops` (a peça certa aparece, a música para, `slowDown`) e, depois de `FAIL_REVEAL_MS` + `OOPS_MS`, retoma com contagem. `snap.lives` alimenta os corações do placar; no sem fim (`snap.endless`) não há recorde, e 3 estouros de tempo seguidos (`IDLE_PAUSE_MISSES`) pausam a partida.
- **Ajustes de quem joga** ([tuning.ts](src/engine/tuning.ts)): nos modos solo, `start` monta o `Game` com `applyTuning(config do modo, tuningOf(perfil ativo))` (velocidade no começo e máxima; aceleração "devagar" dobra `hitsPerStep`, "não acelera" põe o teto no começo; a janela do Clássico só encolhe com aceleração normal). `applyTurn` aplica as ajudas de quem está com o tablet: Tempo extra, toque antes da hora, barra de prazo (`snap.timeBar`; desligada no Começando), brilho (`snap.glow`: a peça pedida acende sempre, só nos `NEW_ACTION_REQUESTS` primeiros pedidos dela, ou nunca), um toque (`snap.oneTap`), jogar sem olhar (`snap.blind`, que traz o um toque e desliga a troca de lugar), as teclas escolhidas (`snap.keys`; no Cooperativo, as dos dois, cada um nas peças do seu lado: `coopKeys`) e sem mexer o tablet (`touchOnly`: `sensorFlags()` diz que sensor e microfone não estão disponíveis, então os cartões viram botões; nos modos solo, os sensores nem ligam e o microfone nem é pedido). No Ação, as peças desligadas (`snap.off`) saem da ordem de liberação (`unlockOrderFor`), que pode ser fixa. No Passa!, a velocidade, as peças e a ordem são as do grupo; as ajudas mudam a cada vez. As predefinições só mexem nos campos de dificuldade (`applyPreset` mantém as adaptações).
- **Peças trocam de lugar** (`tune.shuffle`, que a predefinição Desafio liga): nos modos solo, a cada `SHUFFLE_EVERY` (20) pontos o runner sorteia outra ordem para o tabuleiro em `snap.layout` (`shuffleBoard` em actions.ts: toda peça sai do lugar; no Ação, o Bate! fica no centro), e `snap.layoutId` conta as trocas. O comando seguinte ganha +`SHUFFLE_EXTRA_BEATS` (1) batida (`extendNext`). Nunca no Passa! (o tablet passa de mão em mão), no minidesafio nem para quem joga sem olhar (a pessoa acha as faixas pelo lugar). No GameScreen, a troca só aparece quando nenhum dedo está na tela (`useShownLayout`: o acerto chega no meio do gesto, e a peça não pode fugir de baixo do dedo); as peças deslizam até o lugar novo (`useSlide`; na hora, com animações reduzidas) e a faixa "As peças trocaram de lugar!" fica um compasso.
- **Comemorações** ([cheer.ts](src/engine/cheer.ts), regras puras com testes): o runner conta os acertos seguidos em `snap.streak` (zera no erro e, no Passa!, a cada vez: o elogio é de quem está com o tablet). No acerto, marca o elogio (`praise` e `praiseId`, a cada `PRAISE_EVERY` (5) seguidos, menos no minidesafio, que acaba nos 5) e o recorde batido (`recordId`, quando o placar passa `snap.best` nos modos solo; nunca no Passa!, no sem fim nem no minidesafio). O GameScreen faz o resto: as faixas, o confete a cada `CONFETTI_EVERY` (10) pontos e o "faltam N" perto do recorde (`toRecord`). No fim, `newRecord` marca o recorde novo, e `firstRecord`, o primeiro (não havia recorde antes): o cartão diz "Primeiro recorde!" em vez de "Novo recorde!" (decisão do dono, 20/12/2026: a figurinha "Recorde batido" só vem quando se passa um recorde que já existia).
- **Figurinhas** ([album.ts](src/engine/album.ts), regras puras com testes): `give(ids, quem)` cola no álbum de quem está com o tablet (`learnerId`; no fim do Passa!, de cada jogador) as que a pessoa ainda não tem e põe as novas em `snap.stickers` (`{ who, id }`, zerado em `begin` e `startPass`). Momentos: no acerto, `hitStickers` (primeiro acerto, 10 e 25 seguidos, recorde batido, peça nova e todas liberadas no Ação solo, as 15 peças já acertadas); na aceleração, `speedStickers` (velocidade 5, só nos modos solo); no desafio vencido, `desafio`; no fim do Passa!, `passStickers` (a "Turma de 4" para todos, com 4 pessoas, e o "Campeão" para quem venceu). O Aprender chama `award` direto (a primeira estrela, as 15 peças). Contas de antes do álbum ganham, na primeira leitura, as figurinhas que os dados guardados provam (`pastStickers`), sem aparecerem como novas; as que estão sendo ganhas na hora (`award`) não contam como "de antes". Nada aparece no meio da partida: o GameScreen mostra as novas nos cartões do fim (`NewStickers`).

### Áudio ([audio.ts](src/engine/audio.ts))

`AudioEngine` sintetiza tudo com osciladores, ruído e envelopes, sempre com tempo absoluto. Três barramentos somam no volume geral: **música** (bateria e bipes da contagem), **voz** (gravações) e **efeitos** (peças, erro, apito, comemoração). `setMix` aplica os volumes (níveis 0–3; o 3 é o volume de antes), o som suave e a velocidade da voz sintética (`VOICE_RATE`; rápida = 1,4×, a de sempre). A voz sintética não passa pela Web Audio: o volume dela vai em `utterance.volume`. O **som suave** (escolhido em Volumes e voz ou trazido pelo tema Calmo: `soundMix`) baixa o volume geral, põe um compressor no caminho (só nesse modo: ele atrasa uns milissegundos) e troca o erro, a comemoração, o "Mais rápido!" e os bipes por versões redondas e curtas. `runner.applySound()` aplica as configurações, e `ensureAudio` sempre a chama.
- `beat()`: bumbo nos tempos 1 e 3, caixa nos 2 e 4, chimbal no contratempo; bipes na contagem inicial.
- `actionSfx(ação, t)`: um som característico por peça (baque, catraca, mola, obturador, balão…). Serve de comando no modo Beat e de confirmação no acerto.
- `fail` (descida curta; no som suave, um "bloop" grave), `speedup`, `fanfare` (recorde, desafio vencido), `pass` (apito com uma camada grave) e `preview` (amostra para ajustar os volumes).
- `voice(ação, t)`: usa a gravação do jogador (`voices[ação]`, um `AudioBuffer`, cravada no tempo). Sem gravação, cai na voz sintética do Android (`speechSynthesis`), que tem atraso.
- `say(texto)`: lê um texto com a voz sintética, fora do ritmo (o 🔊 do Aprender lê a instrução da lição).
- `callName(id, fala, t)`: chama o jogador no Passa! com o nome gravado (`names`) ou lê `fala` com a voz sintética, sem cortar o que ela ainda diz.
- `clicks(tempos, acentos)`: o metrônomo de "Acertar o ritmo", direto no volume geral (os volumes de música e efeitos não o calam); devolve como parar.

### Gestos por sensor ([motion.ts](src/engine/motion.ts)) e microfone ([mic.ts](src/engine/mic.ts))

- **Só acelerômetro** (`accelerationIncludingGravity`; `acceleration` quando o aparelho fornece). O Tab A9 também tem giroscópio, mas ele ainda não é usado.
- `MotionTracker` separa a gravidade com um filtro passa-baixa (τ = 0,1 s) e alimenta **apenas o detector armado**.
- Cada detector compara as leituras com a gravidade **no instante em que o comando soou** (`base`). Por isso funciona em qualquer orientação do tablet.

| Ação | Detector | Regra |
|---|---|---|
| Bebe! | `DrinkDetector` | inclinar ≥ 40° a partir da base e segurar 200 ms |
| Atende! | `AnswerDetector` | girar ≥ 40° no plano da tela (como volante) e segurar 200 ms; não funciona com o tablet deitado |
| Nina! | `CradleDetector` | 2 trocas de direção do balanço, cada uma voltando ≥ 10° do ponto mais alto; independe do centro |
| Serra! | `SawDetector` | 4 trocas de sentido com aceleração linear ≥ 3,5 m/s² em até 1,5 s |
| Grita! | `ShoutDetector` (`MicMeter`) | volume RMS ≥ 0,1 por 150 ms; na partida, o microfone abre na contagem do começo e fica aberto até o fim ou a pausa (`hold`/`release`), e o comando só liga a medição (`arm`): abrir e fechar a cada Grita! cortava o som no Android (C3); no Aprender, só enquanto a lição espera o grito |

**Regra de ouro: movimento e grito nunca causam erro.** Como só o detector da ação pedida fica armado, mexer o tablet sem querer não faz perder. Já um toque na peça errada é erro, **menos durante uma ação de sensor** com o sensor funcionando: quem segura o tablet com as duas mãos encosta na tela sem querer, e o toque é ignorado (`touchIgnored` em [actions.ts](src/engine/actions.ts); o runner distingue a entrada do detector, `input(ação, 'sensor')`, da do toque). Com o ajuste "sem mexer o tablet", o sensor conta como indisponível: o cartão vira botão e o toque vale.

Todos os limiares são constantes exportadas no topo dos arquivos, pensadas para recalibração com traços reais. A tela Sensores grava esses traços em JSON; o cartão Técnico, que leva a ela, fica oculto na Área dos adultos (decisão do dono, 20/12/2026): para vê-lo, `localStorage.setItem('bopit.tecnico', '1')` e recarregar (`flagOn` em storage.ts, a mesma chave do "Jogar junto").

### Vozes ([voices.ts](src/engine/voices.ts))

A gravação na tela [RecordScreen](src/screens/RecordScreen.tsx) captura **PCM cru** com `ScriptProcessorNode`. Não use `MediaRecorder`: decodificar o WebM/Opus dele falhou no aparelho. `processRecording` corta o silêncio inicial (deixando 5 ms de folga), limita a 1,2 s, normaliza para 0,95 e aplica um fade-out. O resultado fica no **IndexedDB** (banco `bopit`, store `voices`, chave = id da ação, `pass` ou `name:<id do perfil>`; o nome é apagado junto com o perfil). A gravação acaba sozinha uns 0,4 s depois que a pessoa para de falar (ou em 2 s). "Gravar em sequência" mostra uma palavra por vez: grava, toca e passa para a próxima.

### Persistência ([storage.ts](src/engine/storage.ts))

`localStorage`, com todo acesso em `try/catch`:
- `bopit.settings` (`muted`, `latencyMs`, os volumes `music`/`voice`/`sfx`, `soft`, `voiceRate`, `theme` (`padrao`, `contraste`, `calmo` ou `claro`) `motion` (`normais`, `reduzidas` ou `null`, que segue o Android) e `narrate` (menus narrados); o que faltar vale o de sempre). O tema, as animações e a narração são do aparelho, não do perfil;
- `bopit.profiles` (perfis, cada um com `best` por modo solo, `tune`, os ajustes (com `keys`, as teclas escolhidas para cada peça, e `blind`, jogar sem olhar; um perfil salvo antes de `shuffle` existir ganha a troca de lugar se os outros ajustes forem os do Desafio: `tuningOf`), `learned`, as peças que já acertou, `stars`, as lições do Aprender com ⭐, e `stickers`, as figurinhas do álbum; sem `tune` = Normal) e `bopit.profile` (id do perfil ativo; vazio = sem perfil), em [players.ts](src/engine/players.ts);
- `bopit.learned`, `bopit.stars` e `bopit.stickers`: peças que quem joga **sem perfil** já acertou, lições em que ganhou ⭐ e figurinhas do álbum dele;
- `bopit.best`: recordes de quem joga **sem perfil** (`vox`, `beat`, `acao`) e os recordes do grupo no Passa! (`passa`), no Revezamento (`revez`) e no Cooperativo (`coop`). `getBest`/`setBest` escolhem sozinhos entre o perfil ativo e esse registro (`GROUP_MODES`: os modos de grupo nunca vão para o perfil);
- `bopit.stats`: o relatório local ([stats.ts](src/engine/stats.ts)), por id de perfil ('' = sem perfil): por peça, acertos, reação e erros por motivo (antes da hora na peça tocada; peça errada e tempo na peça pedida); partidas e ajudas ligadas; visitas e ⭐ das lições. O runner registra acertos (`input`), erros (`handleFail`, de quem está com o tablet: `learnerId`) e partidas (`begin`, `startPass`); o Aprender, as lições;
- `bopit.micAsked`: a explicação do microfone já foi vista. Só vale sem a API de permissões; no Chrome, a explicação aparece enquanto a permissão estiver em "perguntar" (`micNeedsIntro`, `watchMicIntro` em [mic.ts](src/engine/mic.ts));
- `bopit.welcomed`: já passou pelas boas-vindas. A primeira abertura é quando não há **nenhuma** chave `bopit.*` (`isFirstOpen`, lido antes de o menu gravar a lista de perfis): quem já jogava não vê as boas-vindas;
- `bopit.passRoster` (ids da última escalação) e `bopit.passSet` (peças), os mesmos no Passa! e no Revezamento (o Cooperativo põe os 2 na frente da escalação, sem tirar os outros, e não grava as peças);
- `bopit.players`: jogadores do Passa! de antes dos perfis. Viram perfis na primeira leitura de `loadProfiles` e ficam intactos (voltar para uma versão antiga não perde nada).

**Apagar dados** ([wipe.ts](src/engine/wipe.ts), diálogo `WipeDialog`, o último cartão da Área dos adultos; pedido C7 em [andamento-correcoes.md](docs/andamento-correcoes.md)): três partes, em qualquer combinação. **Vozes:** o store `voices` inteiro (comandos, "Passa!" e nomes) e as gravações na memória do áudio (`runner.forgetVoices`). **Perfis:** a lista fica vazia (`[]`, não ausente: sem ela, `loadProfiles` refaria os jogadores de `bopit.players`, que também se esvazia), o perfil ativo, a escalação do Passa!, o relatório e os nomes gravados de cada perfil; quem joga sem perfil e os recordes do grupo ficam. **Pontuação:** recordes de todos (perfis, sem perfil e grupo), figurinhas, estrelas, peças aprendidas e o relatório; os perfis e os ajustes ficam. As estrelas e as peças aprendidas vão junto porque provam figurinhas de antes do álbum (`pastStickers`): se ficassem, o álbum voltaria com elas. As configurações do aparelho (`bopit.settings`, as boas-vindas, as chaves ocultas) nunca se apagam. Dado novo guardado por perfil ou de pontuação: entra em `wipeProfiles` ou `wipeScores`, com teste.

## Modos de jogo

| Modo (`Mode`) | Comando | Peças na tela | Sensores |
|---|---|---|---|
| Clássico (`vox`) | voz | Bate!, Gira!, Puxa! | não |
| Beat (`beat`) — **oculto no menu até segunda revisão** | som da peça | as mesmas 3 | não |
| Ação (`acao`) | voz | **todas as 15**, desde o início | movimento + microfone |
| Passa! (`passa`) | voz | conjunto escolhido (Clássico ou Ação) | se Ação |
| Revezamento (`revez`) | voz | conjunto escolhido (Clássico ou Ação) | se Ação |
| Cooperativo (`coop`) | voz | as 10 de toque, 5 de cada lado (tela dividida) | não |

No modo Ação, só as ações **liberadas** são pedidas: as 3 clássicas desde o início e mais uma a cada 10 pontos (`UNLOCK_EVERY`, `actionModePool`), acumulando até todas aos 120 pontos. A velocidade usa `ACTION_CONFIG`: +5 BPM a cada **10** acertos (teto aos 110 pontos), para crescer junto com as peças. Peças ainda não liberadas viram um **encaixe vazio com cadeado** (`LockedSocket`); só a próxima da fila mostra quanto falta ("faltam 4", `snap.nextPiece`). Ao liberar, a peça "acorda" (balança e acende) e a faixa "Peça nova!" fica um compasso (`snap.unlocked`/`unlockId`); como a aceleração vem no mesmo acerto, a faixa diz também "mais rápido". A ordem de liberação é sorteada a cada partida dentro de 3 níveis (`EXTRA_TIERS`: fáceis → médias → difíceis).

### Passa! (multijogador, um tablet)

Especificação em [docs/modo-jogo.md](docs/modo-jogo.md). Resumo da implementação:
- **`Game`** com `passEveryBeats: [24, 32]`: depois de N batidas de jogo (a contagem não conta), emite `pass` no próximo tempo 1 livre (`beatIndex % 4 === 0`) e pausa ali mesmo: a música para junto com a voz "Passa!" e o aviso na tela; o apito vem 0,45 s depois (`isPaused`, `pauseEnd`). **Sem a voz gravada**, a voz sintética do Android chega atrasada. `resume(t)` recomeça num compasso inteiro com contagem de 4, no mesmo BPM. `handoff()` pausa na hora (depois de um erro). `setTurnExtraBeats` soma a **ajuda** do jogador da vez ao prazo (nos modos solo, a do perfil ativo, em `runner.start`).
- **`PassSession`**: 3–4 jogadores = eliminação direta; 2 jogadores = melhor de 5 (`ROUNDS_TO_WIN`), a rodada seguinte começa com o outro jogador (nunca com quem errou) (rodada nova = `Game` novo, 85 BPM).
- **`Runner`**: `startPass(players, set)` (dentro do toque), `resume()` (botão "Pronto!", que só aceita toque `READY_DELAY_MS` depois e após o fim do compasso), `restart()`. Status `passing` com `snap.pass` (`PassView`). Sensores desarmados durante a passagem.
- **Tempo extra** (na tela; no código, `Help`/"ajuda"; no documento, "handicap"): 🐢 Bastante (+2 batidas), 🐇 Um pouco (+1), Nenhum (0), sempre nessa ordem (`HELP_ORDER`). É do perfil: vale na vez da pessoa no Passa! e em todos os comandos nos modos solo.
- **Voz "Passa!"**: chave `pass` no IndexedDB (`VoiceKey`); aparece na tela de gravação. Apito em `AudioEngine.pass`.
- **Nomes falados** (`AudioEngine.callName`, com a gravação do nome ou a voz sintética): depois do "Passa!" e do apito, o nome de quem recebe o tablet (`PassSession.next`); "Vez de <nome>" no começo e quando o cartão aparece depois de um erro. `startPass` carrega os nomes gravados dos jogadores (`loadNames`).
- **Jogadores são perfis:** a lista começa pela última escalação; "Quem mais joga?" inclui perfis salvos com um toque; jogador novo vira perfil quando a partida começa.
- Recorde `passa` = acertos somados da partida (do grupo, não do perfil).
- **Pódio** (`Podium` no GameScreen; o mesmo no Revezamento): os 3 primeiros em degraus, na cor de cada um, com a medalha e os acertos (no duelo, só dois degraus, com as rodadas vencidas); o 4º numa linha embaixo; o confete sai de quem venceu (e do recorde do grupo). No código, a ordem é a da classificação, para o leitor de tela; o CSS (`order`, pela posição `p1` a `p3`) põe o 2º à esquerda, o 1º no meio, mais alto, e o 3º à direita. A altura do degrau, a medalha e o confete seguem o lugar (`lugar-N`, de `PassView.places`; sem ele, a posição): no Revezamento, empate divide o lugar. Os degraus sobem do chão (o 3º, o 2º e por último o 1º), menos com animações reduzidas.

### Revezamento (multijogador, um tablet)

Especificação em [docs/modo-jogo.md](docs/modo-jogo.md), seção 1. Cada pessoa joga uma partida inteira, na sua vez (a ordem da lista), e o tablet só troca de mão entre as partidas. Entrada pelo "Jogar junto" do menu (`TogetherDialog`), que abre a PassSetupScreen com `kind="revez"`.
- **`RelaySession`** ([session.ts](src/engine/session.ts), com testes): `player` (de quem é a vez), `scores`, `finish(pontos)` → `next` (a vez passa) ou `match` (todos jogaram), `ranking()` (empate: quem jogou antes) e `places()` (empate divide o lugar: 5, 5 e 2 pontos → 1º, 1º e 3º).
- **`Runner`**: `startRelay(players, set, { mic })` (dentro do toque) põe o cartão "Vez de <nome>" (status `passing`, `snap.pass` com `kind: 'revez'`). O "Pronto!" (`resume` → `resumeRelay`) começa a vez pelo mesmo `begin` dos modos solo, com os ajustes do perfil de quem joga (`relayGame`: velocidade, aceleração, peças desligadas e ordem do Ação; `applyTurn`: as ajudas; e a troca de lugar), mas `errors: 'acaba'`: um erro encerra a vez. `handleRelayFail` guarda os pontos e mostra o cartão da vez (`reason: 'turn'`, com `loser` = quem acabou de jogar) ou, no fim, o pódio (`ranking`, `winner`, `places`). As figurinhas de todas as vezes se juntam em `snap.stickers` para o pódio; as do Passa! não vêm aqui.
- **Recorde** `revez` = pontos somados de todos (do grupo, como no Passa!); a vez não mostra recorde nem conta para o do perfil.
- Ainda não: as 3 rodadas somadas (opcional na especificação).

### Cooperativo (multijogador, um tablet deitado na mesa)

Especificação em [docs/modo-jogo.md](docs/modo-jogo.md), seção 2; as diferenças, em [andamento-interface.md](docs/andamento-interface.md) (3.6, parte 2). Duas pessoas, uma de cada lado da mesa, numa partida só: cada uma tem 5 peças, e só quem tem a peça pedida responde. Entrada pelo "Jogar junto" do menu, que abre a PassSetupScreen com `kind="coop"` (2 jogadores, sem a escolha das peças; o 1º fica do lado de baixo).
- **[coop.ts](src/engine/coop.ts)** (regras puras, com testes): `COOP_TIERS`/`createCoopOrder` (a ordem de liberação do Ação só com as 10 peças de toque), `coopSides` (os lados, alternando: o Bate! e o Puxa! do lado 0, o de baixo; o Gira! do lado 1, o de cima; depois, uma peça nova a cada 10 pontos, alternando, até 5 de cada lado aos 70), `sideOf`, `coopTuning` (o ritmo do mais calmo dos dois: velocidade no começo e máxima, aceleração; o "Quando errar" mais tolerante) e `coopExtraBeats` (o Tempo extra de cada um nas peças dele, somado ao `extraBeats` de sempre).
- **`Runner`**: `startCoop(players)` (dentro do toque) monta o `Game` do Ação com a ordem e o ritmo do time e passa pelo mesmo `begin` (sem sensores nem microfone, sem troca de lugar). `applyCoop`: tocar antes da hora não conta (`setIgnoreEarly`), a peça pedida sempre acende, o Tempo extra já está nas peças. `coopFocus` põe quem responde (o dono da peça pedida ou tocada) em `learnerId`/`learned`/`have`: acertos, peças aprendidas, mão animada, figurinhas e relatório são dessa pessoa. Toque numa peça do outro lado, na vez do outro, não conta: `snap.notYours`/`notYoursId` (o balão "Vez de <nome>!" na peça). `snap.coop` (`CoopView`) traz os dois, os lados e, de cada um, o um toque e a barra de prazo.
- **Recorde** `coop` = do time (como os dos modos de grupo, `GROUP_MODES`). O placar é um só: o troféu, o "faltam N" e o "Novo recorde!" no meio da partida valem; a figurinha "Recorde batido" não. As figurinhas de sequência e de velocidade vão para os dois; as outras, para quem acertou.
- **GameScreen:** `main.game.coop`, duas metades (`.coop-half.side-0` embaixo, `.side-1` em cima, girada 180°). Cada uma tem a sua faixa junto da divisa (`.coop-strip`: Pausar, só o ícone, e quem joga ali | o comando, na metade de quem responde, ou "Vez de <nome>" (`.coop-wait`), na outra | vidas e placar) e os 5 encaixes do dono (`.board.all.coop-board`: deitado, numa linha; em pé, 3 perto de quem joga e 2 perto da divisa; as primeiras peças no meio). O erro com "Você…" só na metade de quem errou (`FailLine` com `other`). As peças com direção leem o contexto `Flip` ([flip.ts](src/components/flip.ts)). O fim é o `CoopEnd`: o resultado do time duas vezes, um cartão em cada metade (a cópia de cima com `aria-hidden` e os botões fora do Tab).

O Duelo segue só especificado (espera a validação da tela dividida do Cooperativo no tablet).

## Catálogo de ações

Os ids internos em inglês seguem o Bop It! original; a palavra mostrada é em português.

| id | Comando | Tipo | Gesto |
|---|---|---|---|
| `bop` | Bate! | toque | tocar o botão vermelho (dispara no *pointerdown*) |
| `twist` | Gira! | toque | girar o disco ≥ 40° |
| `pull` | Puxa! | toque | arrastar a bola ≥ 55 px para baixo (até a linha tracejada) |
| `selfie` | Selfie! | toque | tocar a câmera |
| `pop` | Estoura! | toque | 3 toques no balão (≤ 1,2 s entre eles) |
| `flick` | Peteleco! | toque | deslizar ≥ 40 px para cima em ≤ 250 ms |
| `hammer` | Martela! | toque | 2 toques no prego (≤ 0,8 s entre eles) |
| `sing` | Canta! | toque | segurar o microfone 350 ms (o anel em volta enche) |
| `golf` | Tacada! | toque | puxar o taco ≥ 60 px para a esquerda e **soltar** (armado, o taco fica amarelo e aparece "Solte!") |
| `scrub` | Limpa! | toque | esfregar até limpar 60% da janela |
| `drink` | Bebe! | sensor | ver tabela de detectores |
| `cradle` | Nina! | sensor | idem |
| `answer` | Atende! | sensor | idem |
| `saw` | Serra! | sensor | idem |
| `shout` | Grita! | microfone | idem |

Gestos de toque **incompletos são ignorados** (não são erro), por exemplo um toque só no prego ou o taco solto antes de armar. Cada peça dá retorno visual **a cada parte do gesto**: dica "2×", "+1!", barra de progresso. Isso é essencial para a criança entender o que fazer.

### Como adicionar uma ação nova

1. **[actions.ts](src/engine/actions.ts):** acrescentar o id ao tipo `Action` e a entrada em `ACTIONS`, com `word`, `key` (a tecla de sempre, do teclado do computador; o perfil pode trocar, em keys.ts) e `hint` se for de sensor. Depois colocar o id num nível de `EXTRA_TIERS`. A grade da tela tem 15 posições; se passar disso, ajuste o layout `.board.all`.
2. **[audio.ts](src/engine/audio.ts):** criar um `case` em `actionSfx` com o som da peça.
3. **Componente da peça** em `components/`, com as props `{ onAct, active, demo }` (`active` é só o brilho da peça pedida, que o perfil pode desligar: não ligue lógica do gesto a ele; `demo` mostra a mão animada):
   - desenhe a peça em SVG (`viewBox="0 0 100 100"`, classe `toy`) como um brinquedo de plástico macio: contorno com a classe `o` (cor `--outline`, espessura `--ow`, a mesma em qualquer tamanho), corpo `f-c`, base que afunda `f-shade` ou `f-deep`, reflexo `gloss` e ponto de brilho `spark` (seção "peças em SVG" do `styles.css`). Detalhes escuros que não são contorno (a lente da câmera, os olhos) usam `--ink`: o `--outline` fica branco no Alto contraste. Nada de emoji dentro da peça;
   - exporte o desenho parado (o conteúdo do SVG, como `BOP_ART`, ou um componente com o estado do gesto e valores de repouso, como `TwistArt`) e ponha-o em `ART` no [PieceIcon.tsx](src/components/PieceIcon.tsx): é a **miniatura da peça**, o ícone da ação no comando, no Aprender, na gravação de vozes e nas listas (não há emoji de ação). Se a peça for feita de camadas em HTML, como o Puxa! e o Limpa!, desenhe também uma versão num SVG só (`PULL_MINI`, `SCRUB_MINI`);
   - use Pointer Events com `setPointerCapture` (o multitoque funciona sozinho);
   - se o gesto tem direção (arrastar, deslizar, esfregar), multiplique o deslocamento do dedo por `useFlip()` ([flip.ts](src/components/flip.ts)): na metade girada do Cooperativo, os toques chegam em coordenadas da tela;
   - dispare `onAct()` **uma vez** por gesto completo (o modo um toque não precisa de nada na peça: o invólucro `.slot` do GameScreen captura o toque antes do gesto);
   - dê retorno visual a cada etapa do gesto, e uma dica fixa: a direção desenhada na peça (as setas do Gira!, da Tacada! e do Peteleco!) ou a contagem numa plaquinha branca no canto (`.gesture-badge`: 2×, 3×, segure);
   - ponha `<GestureHint action={id} show={demo} />` no elemento do gesto (a ponta do dedo fica no centro dele; ajuste o ponto no CSS) e escolha o movimento da mão em `KIND` ([GestureHint.tsx](src/components/GestureHint.tsx));
   - no elemento do gesto, espalhe `{...pieceA11y(id, onAct)}` e ponha `<GestureDesc action={id} />`; escreva o gesto em `GESTURE` ([a11y.tsx](src/components/a11y.tsx)). Enter e Espaço fazem o gesto inteiro.
4. **Ligar a peça** no `switch` de [GameScreen.tsx](src/screens/GameScreen.tsx) **e** no de [TutorialScreen.tsx](src/screens/TutorialScreen.tsx). Na tela Aprender, escrever a instrução em `HOWTO` e, se for de sensor, a dica de segurança em `SAFETY`; pôr a ação num grupo de `LESSON_GROUPS` em [lessons.ts](src/engine/lessons.ts) (a grade do Aprender cabe na tela com até 4 lições por grupo).
5. **Se for de sensor:** criar o detector em `motion.ts` (ou `mic.ts`), registrá-lo em `createDetector` / `isMotion` e dar prazo extra em `KIDS_CONFIG.extraBeats`. A peça não ganha componente próprio: o desenho entra em `MOTION_ART` ([TouchExtras.tsx](src/components/TouchExtras.tsx)), o `MotionCard` que o GameScreen e o Aprender já usam (a miniatura usa o mesmo desenho). Desenhe o tablet (`<Tablet>`, com um desenho na tela) e as setas do movimento (`mv-arrow`, `mv-lines` ou `mv-track`, que somem quando o cartão vira botão), e anime o tablet em `.motion-<id> .moving .mv-tablet` no `styles.css` (com `transform-box: view-box`, a origem em px do `viewBox`), conferindo que ele não sai do quadro de 100 × 100 em nenhum ponto do movimento (o cenário `cartoes` das capturas confere os dois extremos).
6. **Estilos** em `styles.css`: a cor em `:root` (`--c-<id>`, com pelo menos 3:1 contra o encaixe `--bg2`), uma linha no bloco "cor de cada ação" (`.cmd-<id>, .<classe da peça> { --c: var(--c-<id>); color: var(--c-<id>-t, var(--c)); }`) e o tamanho do desenho dentro de `.board.all`, pelo encaixe (`--s`; o desenho fica em uns 74% dele, para sobrar lugar para o rótulo); confira as 15 juntas com `npm run capturas:galeria`. A cor ganha também a versão do tema Calmo, em `:root.tema-calmo` (a mesma luminosidade em OKLCH com 55% do croma: o contraste fica o mesmo), e a de texto do Claro, `--c-<id>-t` em `:root.tema-claro` (a luminosidade limitada a 0,48 em OKLCH: 4,5:1 no creme). Dentro da peça, use `var(--c)` e os tons tirados dela (`--c-shade` e `--c-deep` na base que afunda, `--c-light` no brilho), nunca a cor escrita à mão; as partes "de verdade" (vidro, madeira, grama) podem ter cor própria.
7. **Testes:** detectores ganham casos com movimentos simulados em `motion.test.ts`. Se mudar a ordem dos níveis, atualize as expectativas de `actionModePool` em `game.test.ts`.

## Interface

- **Fluxo das telas:** primeira abertura → WelcomeScreen ("Quem vai jogar?": criar um perfil ou jogar sem) → Aprender na primeira lição (Bate!); Menu → chip de perfil → "Quem vai jogar?" (escolher, criar); Menu → (Clássico | Ação; Beat oculto) → GameScreen (no Ação, se o Android ainda vai perguntar sobre o microfone, antes a explicação `MicIntro`, aberta pelo App: "Continuar" ou "Jogar sem microfone"; vale também para o Passa! com as peças do Ação e o "Jogar Ação" do fim do minidesafio); Menu → Passa! → PassSetupScreen → GameScreen (passagem e pódio são sobreposições); Menu → Jogar junto (`TogetherDialog`; **oculto no menu até o dono liberar**, decisão de 20/12/2026: aparece com `localStorage.setItem('bopit.junto', '1')`, `flagOn` em storage.ts) → Revezamento → PassSetupScreen (`kind="revez"`) → GameScreen (o cartão da vez e o pódio também são sobreposições; o microfone, como no Passa!) | Cooperativo → PassSetupScreen (`kind="coop"`) → GameScreen (a tela dividida; o fim do time também é uma sobreposição); Menu → 🎓 Aprender → 🏁 Desafio (na última lição de cada grupo) → GameScreen (minidesafio; no fim, de volta ao Aprender ou a uma partida); Menu → Figurinhas (o álbum, AlbumScreen, só de olhar); Menu → 🔧 Ajustes → Som (liga e desliga) | Narrar botões | Tema e animações | "Como <nome> joga" (editor do perfil de quem joga) | Área dos adultos (só segurando 3 s, `HoldButton`) → Volumes e voz, Acertar o ritmo, Ajuste fino do atraso, Gravar vozes (comandos e nomes), Perfis (editar, criar, apagar), Relatório, Sensores (o cartão Técnico, oculto até o dono liberar: aparece com `localStorage.setItem('bopit.tecnico', '1')`), Apagar dados (o último cartão; escolher, confirmar segurando 3 s). O fim de jogo leva ao Aprender já na peça que falhou ("Treinar").
- **Aprender** ([TutorialScreen.tsx](src/screens/TutorialScreen.tsx)): trilha de 15 lições em 5 grupos (`LESSON_GROUPS`: Clássico, Tocar, Arrastar, Mexer o tablet, Voz), todas na tela, sem rolagem. Cada lição tem a instrução escrita e falada (🔊), a mão animada até a primeira tentativa, 3 acertos = ⭐ (guardada no perfil) e "Próxima ▶"; na última lição de um grupo com 2 peças ou mais, "🏁 Desafio" (o minidesafio). Nas lições de sensor, uma dica de segurança e, com perfil, "Não dá agora? Trocar por toque", que liga o "sem mexer o tablet" do perfil. Na do Grita!, se o Android ainda vai perguntar, o microfone só é pedido no toque em "🎤 Usar o microfone". **Telas menores** (C6, [andamento-correcoes.md](docs/andamento-correcoes.md)): a peça fica com a altura que sobra (`.tut-piece`, um *container* de tamanho: cada peça usa o menor entre o tamanho de sempre e `--fit`, com no mínimo 9rem de área), então as lições com mais texto encolhem a peça em vez de empurrar o rodapé para fora. Em pé, com menos de 560 px de largura ou de 980 px de altura (celulares, tablets pequenos, o tablet com a barra do Chrome), a trilha fica compacta: cada grupo numa linha, com o nome à esquerda, e as lições só com a miniatura (a palavra fica para o leitor de tela), e o rodapé numa linha só. Último recurso, numa tela baixa demais: o palco (`.tut-stage`) rola, com `justify-content: safe center` (nada sobe para debaixo dos chips). Lição nova com mais texto: confira com o cenário `aprenderTelas`.
- **Voltar do Android** ([back.ts](src/back.ts)): cada tela fora do menu e cada diálogo abre uma camada (`openLayer`). Na partida, o Voltar pausa (e, pausada, continua); nas outras telas, volta ao menu (Gravar vozes e Sensores voltam à Área dos adultos: `PARENT` em App.tsx); num diálogo, fecha. Abra e feche camadas nos toques, nunca em efeitos (o StrictMode os repete).
- A área de jogo usa `touch-action: none` e `user-select: none`, para arrastar uma peça não rolar a página.
- **Leitor de tela e teclado:** cada peça é um botão com o nome do comando e o gesto como descrição; Enter e Espaço fazem o gesto inteiro. O clique sem toque na tela (o toque duplo do TalkBack, a seleção do Acesso por interruptor) também faz o gesto inteiro (`useAssistedClick` em a11y.tsx: o clique que chega logo depois de um toque de verdade é desse toque e não conta de novo), na partida e no Aprender; o cartão de sensor só quando virou botão.
- **Teclas e acionadores** ([keys.ts](src/engine/keys.ts), com testes; diálogo `KeysDialog`, em Peças e gestos do perfil): acionadores Bluetooth e teclados mandam teclas. Sem escolha, valem as de sempre (`ACTIONS[a].key`); a tecla escolhida para uma peça (guardada pelo código físico, `KeyboardEvent.code`) sai da peça que a tinha de sempre, e a peça com tecla escolhida perde as dela. Na partida, a escolhida vale com o foco em qualquer lugar fora de um diálogo, até no Pausar ou noutra peça (o GameScreen a pega na captura, antes do botão em foco, no `keydown` e no `keyup`); num diálogo (pausa, fim, passagem), Espaço e Enter são do botão em foco. As de sempre deixam Espaço e Enter para o botão ou a peça em foco, como antes. Tab e Esc não se escolhem. Com o Acesso por interruptor do Android ligado, ele fica com as teclas. O comando é anunciado numa região `aria-live` (a área visual do comando fica `aria-hidden`), e o placar a cada 5 pontos. Sobreposições usam `<Dialog>`, com `data-autofocus` no botão principal. Ícones da interface são SVG (`<Icon name="…" />` em [Icon.tsx](src/components/Icon.tsx), na cor do texto e escondidos do leitor de tela); emoji só nos bichos dos perfis e nas medalhas do pódio, sempre em `<Emoji>` ou escondido do leitor de tela. O ícone de cada ação é a miniatura da peça (`<PieceIcon action={id} />`: o desenho do tabuleiro, parado, que segue o tamanho do texto em volta), também escondida do leitor de tela, que lê a palavra ao lado. Dados que trazem um ou outro (opções de `Choice`, Tempo extra, predefinições) passam por `<Glyph>`. Foco visível: anel amarelo de 4 px (`--focus`).
- **Menus narrados** ([narrate.ts](src/narrate.ts); Ajustes > Narrar botões, do aparelho, sem segurar): segurar um botão por `NARRATE_HOLD_MS` (0,6 s) fala o nome dele (`nameOf`: o mesmo do leitor de tela, com o estado, como "Som, ligado") e marca o botão (`.narrated`); ao soltar, ele não é apertado (o clique é engolido na captura), e um toque normal aperta como sempre. Mexer o dedo antes da fala é rolagem. A fala é do `runner.narrate`: a voz do Android ou, num chip de peça (`data-say="acao:<id>"`), a gravação do comando; com o som desligado, nada. Antes do primeiro toque solto na página, o Chrome não deixa falar: a fala sai ao soltar o dedo. Ficam de fora as peças (`.board`, `.tut-piece`: segurar faz parte de gestos) e o que tem `data-no-narrate` (o botão de tocar junto em Acertar o ritmo); os "segure N s" falam e continuam enchendo. Botão novo que não deve falar ganha `data-no-narrate`.
- **Jogar sem olhar** (`tune.blind`, a terceira opção de "Gestos das peças" no perfil; para cegos e baixa visão severa): no tabuleiro do Clássico (solo, a vez de quem joga sem olhar no Passa! e no Revezamento, o minidesafio do grupo Clássico), três faixas da altura do tabuleiro, de ponta a ponta, sempre na ordem Bate!, Gira!, Puxa! (`zone` no GameScreen, `.board.zones`). Encostar já é o gesto; na contagem, a faixa só faz o som da peça (`runner.zoneSound`), para a pessoa achar as três antes do primeiro comando. A faixa pedida acende e engrossa a borda. O erro que não encerra ("Ops! Era Bate!"), a pausa e o fim (a frase do erro, os pontos, o recorde e "Para jogar de novo, toque no meio da tela") são falados com a voz do Android (`failText`); no fim e na pausa, o cartão ocupa a tela, e o botão principal ("Jogar de novo", "Continuar") preenche o meio dela (`.end-card.blind`, `.pause-card.blind`). Nas outras peças (Ação), vale o um toque. O TalkBack precisa ficar pausado na partida (ele pega os toques); com ele ligado, o toque duplo numa faixa vale (o clique sem toque). Ainda sem fala: o Aprender, a passagem do Passa!, o cartão da vez do Revezamento e o fim do minidesafio.
- **Faixa de avisos** (embaixo do comando, um compasso cada, por `useRecent`, que só acende quando o id muda): por ordem de prioridade, a dica de sensor, "Peça nova!", "As peças trocaram de lugar!" (as duas brancas, com "· mais rápido" quando a aceleração vem junto), "🏆 Novo recorde!" (branca), o "Mais rápido!" (amarela, com o elogio na frente quando chegam juntos: "Isso! Mais rápido!") e o elogio sozinho (amarela, com a estrela). O elogio não é falado: a voz cairia em cima do comando seguinte. O confete das comemorações (`<Confetti>` no GameScreen, `.cheer-confetti`) sai do centro do pai, que precisa de `position: relative` e `isolation: isolate` (o confete passa por trás do texto): o placar a cada 10 pontos e no recorde batido, o "Novo recorde!" do fim e o "Desafio cumprido!". Perto do recorde, "faltam 3" fica embaixo do troféu, sem empurrar o placar; passado o recorde, o troféu acompanha o placar, em amarelo (`.best.live`).
- **Cartões do fim** (partida solo, pódio do Passa! e do Revezamento, minidesafio; o fim do Cooperativo repete o resultado do time num cartão em cada metade, com letras um degrau menores): três partes, o resultado, as figurinhas novas (`NewStickers`, só quando há) e os botões. As partes (`.card-part`) não têm caixa própria (`display: contents`: os filhos ficam direto no cartão), a não ser deitado, com figurinhas: aí o cartão vira uma grade, com as figurinhas numa coluna à direita (com mais de 4, só os desenhos, em duas colunas), porque a altura já é toda do resultado e dos botões (no Alto contraste, o pódio usa 598 de 600 px). Coisa nova num cartão do fim entra numa das partes. Se um cartão não couber na altura, a sobreposição (`.overlay`) rola, com o alto do cartão à vista (`place-items: safe center`). O álbum (AlbumScreen) rola no Alto contraste; no Aprender, a figurinha nova é um aviso no alto (`.sticker-toast`), que não pega o toque. Deitado, no Alto contraste, o cartão da vez dos modos de grupo (o bicho e as folgas) e a linha do recorde no pódio encolhem para caber na altura (regra com `max-height: 700px` no bloco do tema). Nenhum cartão aparece debaixo do dedo no instante de um acerto: o Bate! vale ao encostar, e o dedo, ao subir, tocaria o botão que estivesse ali. O cartão do erro espera `FAIL_REVEAL_MS` (1,2 s), e o do minidesafio vencido, `WIN_REVEAL_MS` (0,8 s, no GameScreen).
- **Layout:** o cabeçalho da partida (`.top`) é, deitado, uma faixa só: Pausar e quem joga | comando | vidas e placar; em pé, os lados em cima e o comando embaixo. Com 3 peças, uma linha deitado; em pé, duas em cima e a primeira da lista embaixo, mais larga (o lugar segue a posição na lista, `p1` a `p3`, e não a peça: é o que deixa as peças trocarem de lugar no Desafio). No modo Ação, cada peça fica num **encaixe** (quadrado arredondado, todos do mesmo tamanho, o maior que cabe: `--s`, por *container query*), em grade **5×3 deitado / 3×5 em pé**, com o Bate! fixo na célula central (`.slot-bop`); as laterais ficam livres (2rem), onde começa o gesto de voltar do Android. A peça ocupa o encaixe inteiro (a área de toque é o encaixe, pelo menos 96 px), com o desenho no meio e o rótulo preso embaixo; a peça pedida acende o encaixe na cor dela. Peça desligada no perfil = célula vazia, sem encaixe (`.slot.off`).
- **Logo** ([Logo.tsx](src/components/Logo.tsx); [docs/proposta-logo.md](docs/proposta-logo.md)): BATE! em letra bastão, num SVG com a Fredoka. BA em `--yellow` e TE! em `--c-bop`: as sílabas em duas cores ajudam quem está se alfabetizando, e o amarelo, bem mais claro, as separa também sem cor. Contorno `--outline`, a base que afunda (a cor a 65%) e o alto mais claro, como as peças; o tema muda tudo pelos tokens. O `text-rendering: geometricPrecision` não pode sair: sem ele, o Chrome alarga o texto do SVG quando a palavra encolhe, e o "!" sai do quadro (o `viewBox` é a tinta medida na Fredoka).
- **Cores:** cada ação tem uma cor própria (`--c-<id>` em `:root`, a paleta aprovada na proposta, seção 8.2), usada no comando, na peça, no Aprender e nas listas pela classe `.cmd-<id>`. A cor nunca é a única pista: a palavra, o desenho e o lugar no tabuleiro identificam a peça.
- **Temas** ([look.ts](src/look.ts); diálogo Tema e animações, em Ajustes, sem segurar): `applyLook` põe `tema-<id>` no `<html>` (só nos temas que não são o padrão) antes do primeiro desenho, e o `:root.tema-<id>` do `styles.css` troca os tokens (`--bg`, `--fg`, `--outline`, `--sel`, `--socket-*`…); a `meta theme-color` segue o `--bg`. **Alto contraste:** fundo preto, contorno branco (4 px no Ação), encaixe com borda cinza, foco de 6 px e tudo 25% maior (`font-size: 125%` na raiz: o que está em `rem` cresce), menos no Aprender (classe `tela-aprender`, posta pelo App), que precisa caber inteiro sem rolar e fica só com as cores. **Calmo:** as cores com menos saturação (cada uma com a mesma luminosidade em OKLCH e 55% do croma, então os contrastes ficam os do Padrão); sem brilho: a peça pedida e o "Era esta!" ganham um anel firme (um `::before`: o `outline` é do foco do teclado), no Ação a borda do encaixe, o acerto só clareia, e saem a onda do Bate!, o flash da lente do Selfie!, o rastro aceso do Puxa!, o confete do Estoura! e o clarão do Limpa! (regras no fim do `styles.css`, depois das animações reduzidas). Traz as animações reduzidas e o som suave sem mudar o que está gravado (`isCalm` em `reducedMotion` e em `soundMix`); nos diálogos, essas duas opções ficam travadas (`Choice` com `locked`), com a explicação. A cor dos perfis (estilo inline) passa por `tint()`: a cor relativa `oklch(from …)` multiplica o croma por `--pc-k`, que só o Calmo define. Efeito novo que brilha, pisca ou solta confete ganha uma regra no bloco do Calmo (o confete das comemorações já tem: `.tema-calmo .cheer-confetti`, e some também com animações reduzidas). **Claro:** fundo creme (`color-scheme: light`), as peças com a cor viva e o contorno escuro de sempre, o foco roxo-escuro. O que contava com o fundo escuro virou token, que só o Claro troca: o texto na cor de cada ação (`--c-<id>-t`), o amarelo usado como texto e borda de "escolhido" (`--accent`, âmbar escuro no Claro), o branco desenhado sobre o fundo, como as setas e os anéis das peças, os pontos da batida e as barras (`--on-bg`), e os avisos (`--warn`, `--ok`). Os brilhos usam `var(--c)`, a cor viva, e não `currentColor`, que no Claro é a do texto. Traço novo sobre o fundo usa `--on-bg`, nunca `#fff`.
- **Animações:** as que se repetem param com a classe `anim-reduzidas` no `<html>` (bloco no fim do `styles.css`, para vencer as regras de animação). Ela vem do tema Calmo, da opção Animações (normais ou reduzidas) ou, sem escolha, do "remover animações" do Android (`prefers-reduced-motion`); no código, `reducedMotion()` (o deslizar da troca de lugar). Animação nova que se repete ganha uma regra nesse bloco. O flash do Selfie! é só na peça, nunca na tela inteira.

### Trocar o ícone

O Android só atualiza o ícone de um app já instalado quando o **manifest muda**. Por isso a versão do ícone entra no nome dos arquivos (`icon-v3-512.png`, `icon-v3.svg`…). Para um desenho novo:

1. altere o desenho em [scripts/make-icons.mjs](scripts/make-icons.mjs): ele pinta os PNGs ponto a ponto e escreve o SVG a partir das mesmas formas;
2. suba a versão em [icon.config.json](icon.config.json) (`v3` → `v4`) e renomeie o SVG com `git mv public/icon-v3.svg public/icon-v4.svg` (o build reescreve o conteúdo dele);
3. rode `npm run build`. O manifest, o `index.html` (marcador `%ICON_VERSION%`) e o service worker passam a usar a versão nova.

Os PNGs são gerados no build e **não vão para o git** (`public/icon-*.png` está no `.gitignore`). O SVG vai, porque o `npm run dev` o usa sem build.

## Testes

- `src/engine/*.test.ts`:
  - **Simulador do runner** ([simula.ts](src/engine/simula.ts)): o runner de verdade, com áudio falso que anota cada som agendado, relógio controlado, armazenamento em memória e um robô que responde aos comandos. Usado nas figurinhas ([figurinhas.test.ts](src/engine/figurinhas.test.ts)) e no ritmo do Passa! ([passa-ritmo.test.ts](src/engine/passa-ritmo.test.ts)). O `vi.mock` do áudio e das vozes fica em cada teste.
  - **`Game`:** é avançado em passos de 25 ms por um auxiliar `run()` que **para no primeiro comando ou erro**. Sem isso, o auxiliar "engole" os comandos seguintes.
  - **Sorteio:** testado com o RNG determinístico `seeded()`.
- **Detectores:** recebem sequências de vetores de gravidade sintéticos (`pitch(d)`, `roll(d)`).
- **Testar a interface sem o tablet:** dá para tirar prints com o Chrome headless via CDP. Rode `vite preview`, abra o Chrome com `--remote-debugging-port` e use `Input.dispatchTouchEvent` para simular gestos. Use um `--user-data-dir` **novo** a cada rodada, porque o service worker de um perfil reaproveitado serve a versão antiga do app. Com o armazenamento vazio, o app abre nas boas-vindas; para cair direto no menu, grave `bopit.welcomed` antes de carregar. O script [scripts/capturas.mjs](scripts/capturas.mjs) já faz tudo isso (`npm run capturas`) e confere que nada sai da tela (`cabeNaTela`) e que os 15 encaixes do Ação são iguais e contêm as peças (`tabuleiroOk`), e que o comando, os chips do Aprender e a lista de gravação mostram a miniatura da peça; o `menu` confere a logo em SVG (a Fredoka carregada e o "!" dentro do quadro); o `apagarDados` confere que o cartão é o último da Área dos adultos, que o Continuar só vale com alguma escolha, que um toque no Apagar não apaga (só segurando 3 s), que sai só o que foi escolhido (os perfis e a pontuação; a voz do Bate! fica, e o nome gravado sai com o perfil), que a lista de perfis é relida, que o Voltar do Android fecha o diálogo e que as vozes saem do IndexedDB; o `aprenderTelas` passa as 15 lições em 7 tamanhos de tela (com perfil e o microfone por perguntar, as situações mais altas) e confere que o título nunca fica debaixo dos chips, que nada sai pelos lados, que no tablet (também em pé com a barra do Chrome, 600 × 949) e em celulares de 412 × 880 tudo cabe sem rolar e que, nos menores, o palco rola até o rodapé; o cenário `toques` faz o meio do gesto de cada peça de toque no Aprender e confere o retorno; o `cartoes` simula leituras do acelerômetro na página (o Chrome de teste não tem sensor) para ver os cartões de sensor no modo sensor, confere que o tablet desenhado não sai do cartão e que a barra aparece quando o gesto começa; o `desafioTroca` joga 20 comandos no Desafio e confere que nada troca de lugar enquanto o dedo está na peça e que, quando ele sai, toda peça muda de lugar; o `temas` liga o Alto contraste e as animações reduzidas pelo diálogo e confere que valem depois de recarregar (letras 25% maiores no menu e normais no Aprender, mão parada) e que nada sai da tela no menu, no Clássico, no Ação e em cada uma das 15 lições; o `calmo` liga o tema com "Normais" e som normal gravados e confere que as animações e o som ficam travados em reduzidas e suave sem apagar o que estava gravado, o anel firme sem brilho no Clássico, no Ação e no Aprender, o acerto que só clareia e a cor do perfil com menos saturação; o `claro` confere o fundo creme (também na barra do Android), o comando no tom escuro da ação e as setas escuras do Gira!; o `comemora` joga o Clássico perto do recorde e confere o elogio, o confete (escondido no Calmo e com animações reduzidas), o "faltam N" e o "Novo recorde!"; o `passaPodio` confere os degraus do pódio com 4 jogadores, e o `passaDuelo` (sob pedido, lento), os do duelo; o `revezamento` joga 3 vezes (2, 2 e 1 pontos) e confere o cartão da vez e o pódio com empate no 1º lugar; o `cooperativo` passa pela escolha do "Jogar junto" e confere a tela dividida (a metade de cima girada, 5 encaixes de cada lado), o comando só na metade de quem responde, o toque na vez do outro (não conta, com o balão), o gesto na metade girada (o `jogar` espelha o gesto em volta do centro da peça), a pausa, o erro e o fim do time nas duas metades, e o `coopLongo` (sob pedido, uns 3 minutos) faz 76 acertos, até entrarem as 10 peças; o `acionadores` escolhe as teclas no perfil (o foco começa no Trocar do Bate!, o Espaço sai do Bate! para o Puxa!, o soltar dele não clica de novo, o Esc cancela), joga o Clássico só com elas (a seta de sempre do Gira! deixa de contar, a escolhida vale com o foco no Pausar ou no Bate!, sem pausar), confere que um toque sem girar não conta e que o clique sem toque faz o Gira!, e que no cartão do fim a tecla de uma peça não recomeça; o `narrar` liga os menus narrados (a voz do Android é anotada em vez de falada) e confere que segurar um botão fala o nome, marca o botão e não aperta (também antes do primeiro toque, quando a fala sai ao soltar), que um toque normal aperta, que as peças não falam, que o "segure 3 s" fala e abre e que, desligado, nada fala; o `semOlhar` confere a opção no perfil, as três faixas do Clássico (a ordem, as larguras iguais, a altura), a faixa pedida com a borda grossa, o toque na contagem que não conta, o acerto com um toque, a pausa falada com o "Continuar" no meio da tela, o erro, o fim falado e o "Jogar de novo" no meio da tela, que recomeça; o `album` confere o álbum vazio e o menu sem número, as figurinhas de uma partida no cartão do fim (ao lado do resultado, deitado; embaixo, em pé), o álbum com elas e o aviso do Aprender (no Alto contraste, o álbum rola, e só a largura conta), e o `albumMuitas` (sob pedido), 5 figurinhas de uma vez no cartão do fim. O `tapSel` rola até o elemento quando ele está escondido pela rolagem (um cartão ou uma lista que rola, como no Alto contraste). `TEMA=<id>` roda todos os cenários com um tema gravado (por exemplo, `TEMA=claro node scripts/capturas.mjs`), para revisar o tema na suíte inteira. `DIST=<pasta>` captura outro build; `npm run capturas:galeria` captura o Ação com todas as peças liberadas.

## Deploy

**Cada push na `main` faz deploy automático** ([deploy.yml](.github/workflows/deploy.yml)):
1. `npm ci && npm test`;
2. build da imagem `bop-it-game:latest` (Node → Nginx);
3. `docker save | gzip | ssh … docker load` na VPS;
4. cópia de `deploy/docker-compose.yml` para `/opt/docker/bop-it-game/` e `docker compose up -d`.

- **Secrets do GitHub:** `VPS_SSH_KEY`, `VPS_HOST`, `VPS_USER` (usuário `deploy`).
- **Na VPS:** Traefik v2.11 na rede Docker `web`, entrypoint `websecure`, certificado `le-dns` (Let's Encrypt via Cloudflare), domínio `bpit.raiamantasi.com.br` (com proxy laranja do Cloudflare). O container é limitado a 64 MB de RAM.
- **[nginx.conf](nginx.conf):**
  - envia `Permissions-Policy` liberando acelerômetro, giroscópio, microfone e wake lock;
  - serve `sw.js`, `index.html` e o manifest sem cache;
  - serve `/assets/` com cache imutável;
  - força o `Content-Type` do `manifest.webmanifest`, que o Nginx não conhece.
- **Atualização no aparelho:** depois de um deploy, o PWA precisa ser **reaberto duas vezes** para pegar a versão nova. Na primeira abertura o service worker baixa; na segunda, ela passa a valer.

## Convenções de trabalho

- **Commit e push só quando o dono do projeto pedir.** Como cada push na `main` vai direto para produção, peça confirmação antes. Mensagens de commit em português, no formato `feat:` / `fix:`.
- Antes de dar uma mudança por pronta: `npx tsc -b`, `npm test` e `npm run build`.
- Limiares de gesto e de dificuldade são **estimativas** até serem validadas no tablet. Ao mudá-los, explique ao dono o efeito para quem joga (criança, adulto, idoso).
- Mantenha os gestos **distintos entre si** e **tolerantes**: entre os jogadores há crianças pequenas, pessoas com deficiência e idosos.

## Riscos conhecidos e pendências

- Limiares de Bebe!, Atende!, Serra! e Grita! ainda não foram calibrados com traços reais do tablet.
- Abrir o microfone (Grita!) pode baixar o volume da mídia no Android por um instante. Desde o C3, ele abre na contagem do começo da partida (não no meio da música) e fica aberto até o fim: o indicador de microfone do Android fica aceso durante a partida do Ação.
- Atende! não é detectável com o tablet deitado, porque só o acelerômetro não mede esse giro. Usar o giroscópio resolveria.
- Vozes gravadas de ações removidas (Penteia!, Chicoteia!) continuam órfãs no IndexedDB, sem efeito no jogo.
- `npm audit` aponta vulnerabilidades em dependências de desenvolvimento; não foram tratadas.
