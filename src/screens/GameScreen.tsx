import { ReactNode, RefObject, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ACTIONS, ALL_ACTIONS, Action, CLASSIC_POOL, UNLOCK_EVERY, isMotion } from '../engine/actions';
import { actionForKey, chosenAction } from '../engine/keys';
import { CoopView, FAIL_REVEAL_MS, Mode, PassView, Snapshot, StickerGain, runner } from '../engine/runner';
import { type Side, sideOf } from '../engine/coop';
import { afterGroup, groupById } from '../engine/lessons';
import { confettiAt, passedRecord, toRecord } from '../engine/cheer';
import { Player, activeProfile } from '../engine/players';
import { BopButton, PullLever, TwistKnob } from '../components/Pieces';
import {
  FlickPad, GolfClub, HammerNail, MotionCard, SelfieCamera, SingMic,
} from '../components/TouchExtras';
import { BalloonPop, ScrubWindow } from '../components/PopScrub';
import { Dialog } from '../components/Dialog';
import { Emoji, GestureDesc, OneTap, pieceA11y, useAssistedClick } from '../components/a11y';
import { Icon } from '../components/Icon';
import { PieceIcon } from '../components/PieceIcon';
import { reducedMotion, tint } from '../look';
import { NewStickers } from '../components/Sticker';
import { Flip } from '../components/flip';

type Fail = NonNullable<Snapshot['fail']>;

/** O que a pessoa fez, para explicar o erro: "Você girou. Era Bate!". */
const DID: Record<Action, string> = {
  bop: 'Você bateu.',
  twist: 'Você girou.',
  pull: 'Você puxou.',
  selfie: 'Você tirou selfie.',
  hammer: 'Você martelou.',
  sing: 'Você cantou.',
  golf: 'Você deu a tacada.',
  pop: 'Você estourou o balão.',
  scrub: 'Você limpou a janela.',
  flick: 'Você deu um peteleco.',
  drink: 'Você bebeu.',
  cradle: 'Você ninou.',
  answer: 'Você atendeu.',
  saw: 'Você serrou.',
  shout: 'Você gritou.',
};

/**
 * Frase do erro, que ensina em vez de só dizer que errou. `other`: no Cooperativo, na metade de
 * quem não errou, sem o "Você…" (e sem dizer quem foi: o modo não cria culpado).
 */
function FailLine({ fail, other = false }: { fail: Fail; other?: boolean }) {
  if (fail.reason === 'early' || !fail.expected)
    return (
      <>
        Calma! Espere ouvir o comando <Icon name="ouvido" />
      </>
    );
  const exp = ACTIONS[fail.expected];
  const before = fail.reason === 'wrong' && fail.got ? (other ? null : DID[fail.got]) : 'Demorou!';
  return (
    <>
      {before && `${before} `}Era{' '}
      <strong className={`cmd-${fail.expected}`}>
        <PieceIcon action={fail.expected} /> {exp.word}
      </strong>
    </>
  );
}

/** A frase do erro, para falar (jogar sem olhar). `short`: o erro que não encerra, antes da contagem. */
function failText(fail: Fail, short = false): string {
  if (fail.reason === 'early' || !fail.expected) return short ? 'Espere o comando.' : 'Calma! Espere ouvir o comando.';
  const era = `Era ${ACTIONS[fail.expected].word}`;
  if (short) return era;
  return `${fail.reason === 'wrong' && fail.got ? DID[fail.got] : 'Demorou!'} ${era}`;
}

export function GameScreen({
  onExit,
  onTrain,
  onPlay,
}: {
  onExit: () => void;
  /** Abre o Aprender nesta peça. */
  onTrain: (a: Action) => void;
  /** Começa uma partida (do fim do minidesafio). Chamado dentro do toque. */
  onPlay: (m: Mode) => void;
}) {
  const s = useSyncExternalStore(runner.subscribe, runner.getSnapshot);
  const input = (a: Action) => runner.input(a);

  // teclado e acionadores (keys.ts). As teclas escolhidas no perfil de quem joga valem com o foco
  // em qualquer lugar fora de um diálogo, até no Pausar ou numa peça: quem joga com acionador não
  // escolhe onde está o foco. Pegas antes de todos (captura), o botão em foco nem as vê. As de
  // sempre (teclado do computador) deixam Espaço e Enter para o botão ou a peça em foco.
  useEffect(() => {
    const onChosen = (e: KeyboardEvent) => {
      const snap = runner.getSnapshot();
      const a = chosenAction(snap.keys, e);
      if (!a || (snap.status !== 'countin' && snap.status !== 'playing')) return;
      if ((e.target as Element | null)?.closest?.('[role="dialog"]')) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'keydown' && !e.repeat) runner.input(a);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      // Espaço e Enter num botão (Pausar, diálogos) acionam o botão, não o Bate!
      if ((e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).closest?.('button, input, select'))
        return;
      const a = actionForKey(runner.getSnapshot().keys, e);
      if (!a) return;
      e.preventDefault();
      runner.input(a);
    };
    window.addEventListener('keydown', onChosen, true);
    window.addEventListener('keyup', onChosen, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onChosen, true);
      window.removeEventListener('keyup', onChosen, true);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  // TalkBack (toque duplo) e Acesso por interruptor (seleção): o clique sem toque faz o gesto inteiro
  const assist = useAssistedClick();

  const cmd = s.command ? ACTIONS[s.command] : null;
  // avisos que ficam na tela por um compasso (4 batidas no BPM atual)
  const compasso = (4 * 60 * 1000) / s.bpm;
  const fast = useRecent(s.speedupId, compasso);
  // Ação: peça recém-liberada ("Peça nova!"), que também "acorda" na grade
  const fresh = useRecent(s.unlockId, compasso);
  const newId = fresh ? s.unlocked : null;
  // Desafio: as peças trocam de lugar quando os dedos saem da tela e deslizam até o lugar novo
  const shown = useShownLayout(s.layout, s.layoutId);
  const moved = useRecent(shown.id, compasso);
  const boardRef = useRef<HTMLElement>(null);
  useSlide(boardRef, shown.id, s.commandId);
  // pontos que faltam para liberar a próxima peça
  const left = UNLOCK_EVERY * (s.pool.length - CLASSIC_POOL.length + 1) - s.score;
  // retorno de acerto: a classe alterna a cada acerto para a animação recomeçar
  const hitOn = s.status === 'playing' && s.lastHit !== null;
  const hitCls = `hit-${s.hitId % 2}`;
  // erro: antes do cartão, a peça certa pulsa ("Era esta!") e a tocada ganha um ✕
  // (com vidas ou sem fim, `oops`: a partida segue depois da contagem)
  const failing = s.status === 'over' || s.status === 'passing' || s.status === 'oops' ? s.fail : null;
  const oops = s.status === 'oops' ? s.fail : null;
  const revealed = useAfter(failing, FAIL_REVEAL_MS);
  // minidesafio vencido: o cartão espera um instante, com os pontos acesos e a fanfarra. O último
  // acerto pode ter sido um Bate!, que vale ao encostar: o cartão aparecendo já debaixo do dedo
  // levaria o toque, quando o dedo sobe, para o botão que estiver ali ("Jogar Clássico")
  const wonShown = useAfter(s.status === 'over' && s.drill?.won ? s.drill : null, WIN_REVEAL_MS);
  // Passa!: durante a revelação, o chip mostra quem errou (o snapshot já aponta o próximo)
  const turnId = failing && !revealed && s.pass?.loser ? s.pass.loser : s.pass?.current;
  const turn = s.pass?.players.find((p) => p.id === turnId);
  // modos solo: o perfil de quem joga (o recorde do alto é dele); não muda durante a partida
  const [me] = useState(activeProfile);
  const chip = turn ?? (s.pass ? null : me);
  // mão animada na peça pedida que quem joga ainda não sabe, até a pessoa tentar (tocar numa peça)
  const [tried, setTried] = useState(-1);
  const showHand = s.demo && tried !== s.commandId;
  const failCls = (a: Action) =>
    !failing
      ? ''
      : `${failing.reason !== 'early' && failing.expected === a ? 'reveal' : ''} ${failing.got === a ? 'miss' : ''}`;
  // ações de sensor: a instrução vai embaixo do comando; sem sensor, o cartão vira botão
  const sensorOk = s.command === 'shout' ? s.micAvailable : s.motionAvailable;
  const all = s.pieceSet === 'acao';
  // minidesafio do Aprender: o grupo do Clássico usa o tabuleiro de sempre; os outros, o deles
  const drill = s.drill;
  const drillGroup = drill ? groupById(drill.group) : null;
  // comemorações (cheer.ts): o elogio a cada 5 seguidos e o recorde batido ficam um compasso
  const praised = useRecent(s.praiseId, compasso);
  const recorded = useRecent(s.recordId, compasso);
  // recorde no alto: só nos modos solo com recorde (no Passa! ele é do grupo; o sem fim não tem)
  const solo = !s.pass && !drill && !s.endless;
  const beyond = solo && s.best > 0 && s.score > s.best;
  const near = solo ? toRecord(s.score, s.best) : null;
  // confete a cada 10 pontos e quando o placar passa o recorde (nunca no minidesafio)
  const confetti = hitOn && !drill && (confettiAt(s.score) || (solo && passedRecord(s.score, s.best)));
  // Cooperativo: de que lado é a peça pedida; a peça tocada na vez do outro ganha um balão (não conta)
  const coop = s.coop;
  const cmdSide = coop && s.command ? sideOf(s.command, coop.sides) : null;
  // jogar sem olhar: no tabuleiro do Clássico, três faixas grandes, sempre na mesma ordem
  const zones = s.blind && !all && !coop && (!drill || drill.group === 'classico');
  // o fim da partida solo, com o cartão à vista
  const endShown = s.status === 'over' && !!s.fail && !s.pass && !drill && revealed;
  // sem olhar, o erro e o fim são falados: com o TalkBack pausado, ninguém lê a tela para a pessoa
  useEffect(() => {
    if (zones && oops) runner.audio?.say(`Ops! ${failText(oops, true)}`);
  }, [zones, oops]);
  useEffect(() => {
    if (!zones || !endShown || !s.fail) return;
    const score = s.score > 0 ? `${s.score} ${s.score === 1 ? 'ponto' : 'pontos'}.` : 'Tente de novo!';
    runner.audio?.say(
      `${failText(s.fail)} ${score}${s.newRecord ? (s.firstRecord ? ' Primeiro recorde!' : ' Novo recorde!') : ''} Para jogar de novo, toque no meio da tela.`,
    );
  }, [zones, endShown]);
  // a pausa também (o Pausar tocado sem querer, o app em segundo plano): na hora, se a tela está
  // à vista, e de novo ao voltar para o app
  const paused = s.status === 'paused';
  useEffect(() => {
    if (!zones || !paused) return;
    const say = () => {
      if (document.visibilityState === 'visible') runner.audio?.say('Pausado. Para continuar, toque no meio da tela.');
    };
    say();
    document.addEventListener('visibilitychange', say);
    return () => document.removeEventListener('visibilitychange', say);
  }, [zones, paused]);
  const notYours = useRecent(s.notYoursId, NOT_YOURS_MS) ? s.notYours : null;

  /** A peça responde a toque? O cartão de sensor só quando virou botão (sensor indisponível). */
  const tappable = (a: Action) => (a === 'shout' ? !s.micAvailable : isMotion(a) ? !s.motionAvailable : true);

  /** O encaixe de uma ação: a peça, o brilho da pedida, a mão animada e o retorno do acerto e do erro. */
  const slot = (a: Action, oneTap: boolean, extra?: ReactNode) => {
    // `active` é o brilho da peça pedida, que o perfil pode limitar ou desligar
    const p = { onAct: () => input(a), active: s.command === a && s.glow, demo: s.command === a && showHand };
    return (
      <div
        key={a}
        className={`slot slot-${a} ${fresh && s.unlocked === a ? 'woke' : ''} ${hitOn && s.lastHit === a ? hitCls : ''} ${failCls(a)}`}
        data-piece={a}
        onPointerDownCapture={(e) => {
          // a mão some quando quem responde tenta (no Cooperativo, o toque do outro lado não conta)
          if (cmdSide === null || sideOf(a, coop!.sides) === cmdSide) setTried(s.commandId);
          // modo um toque: encostar na peça já é o gesto inteiro (o gesto de verdade nem começa)
          if (!oneTap) return;
          e.stopPropagation();
          e.preventDefault();
          p.onAct();
        }}
        onClick={() => {
          // clique sem toque (TalkBack, Acesso por interruptor): o gesto inteiro. O cartão de
          // sensor só responde quando virou botão (sem o sensor), como no toque
          if (!assist.assisted() || !tappable(a)) return;
          if (cmdSide === null || sideOf(a, coop!.sides) === cmdSide) setTried(s.commandId);
          p.onAct();
        }}
      >
        {pieceFor(a, p, s.command === a ? s.motionProgress : 0, s)}
        {extra}
      </div>
    );
  };
  /**
   * Jogar sem olhar: uma faixa da altura da tela por peça (a ordem de sempre do Clássico). Encostar
   * já é o gesto; na contagem, faz só o som da peça, para a pessoa achar as faixas antes do 1º comando.
   */
  const zone = (a: Action) => {
    const act = () => {
      if (runner.getSnapshot().status === 'countin') runner.zoneSound(a);
      else input(a);
    };
    return (
      <div
        key={a}
        className={`slot slot-${a} ${hitOn && s.lastHit === a ? hitCls : ''} ${failCls(a)}`}
        data-piece={a}
        onClick={() => assist.assisted() && act()}
      >
        <div
          className={`piece zone cmd-${a} ${s.command === a && s.glow ? 'active' : ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            act();
          }}
          {...pieceA11y(a, act)}
        >
          <PieceIcon action={a} />
          <span className="label" aria-hidden="true">
            {ACTIONS[a].word}
          </span>
          <GestureDesc action={a} />
        </div>
      </div>
    );
  };

  /** Modo Ação: peça ainda não liberada é um encaixe vazio com cadeado. */
  const lockedSlot = (a: Action) => (
    <div key={a} className="slot locked" data-piece={a}>
      <LockedSocket next={a === s.nextPiece} left={left} />
    </div>
  );

  /**
   * A área do comando: a contagem, o comando, o ritmo e a faixa de avisos. No Cooperativo, cada
   * metade tem a sua: na de quem responde, o comando e a barra de prazo; na outra, "Vez de
   * <nome>" (`wait`), e o erro sem o "Você…" (`other`: não foi quem está deste lado).
   */
  const calloutBody = ({ bar, wait = null, other = false }: { bar: boolean; wait?: Player | null; other?: boolean }) => (
    <>
      {/* errou sem encerrar: o que aconteceu e quantas vidas restam, até a contagem */}
      {oops && (
        <span className="oops" key={`o${s.commandId}`}>
          <span className="oops-line">
            Ops! <FailLine fail={oops} other={other} />
          </span>
          <span className="oops-more">{s.lives ? <Hearts {...s.lives} /> : 'Vamos de novo!'}</span>
        </span>
      )}
      {/* contagem de entrada: um número por batida, no instante em que ela é ouvida */}
      {s.status === 'countin' &&
        (s.count > 0 ? (
          <span className="count" key={`n${s.count}`}>
            {s.count}
          </span>
        ) : (
          <span className="ready">Prepare-se…</span>
        ))}
      {cmd &&
        s.command &&
        (wait ? (
          <span className="coop-wait" key={`w${s.commandId}`} style={{ background: tint(wait.color) }}>
            Vez de <Emoji>{wait.avatar}</Emoji> {wait.name}
          </span>
        ) : (
          <span className={`cmd cmd-${s.command}`} key={s.commandId}>
            <PieceIcon action={s.command} />
            {cmd.word}
          </span>
        ))}
      {/* a batida (enquanto a música toca) e o prazo do comando, logo abaixo dele */}
      {(s.status === 'countin' || s.status === 'playing') && (
        <Rhythm beat={s.beat} command={s.command} commandId={s.commandId} bar={bar} />
      )}
      {cmd?.hint ? (
        <span className="cmd-hint">{sensorOk ? cmd.hint : 'Toque no cartão!'}</span>
      ) : newId ? (
        // no Ação, a peça nova e a aceleração chegam no mesmo acerto: uma faixa só
        <span className="speedup unlock" key={`u${s.unlockId}`}>
          <Icon name="novidade" /> Peça nova: <PieceIcon action={newId} /> {ACTIONS[newId].word}
          {moved && <small>· trocaram de lugar</small>}
          {fast && <small>· mais rápido</small>}
        </span>
      ) : moved ? (
        <span className="speedup moved" key={`m${shown.id}`}>
          <Icon name="trocar" /> As peças trocaram de lugar!
          {fast && <small>· mais rápido</small>}
        </span>
      ) : recorded ? (
        <span className="speedup record" key={`r${s.recordId}`}>
          <Icon name="trofeu" /> Novo recorde!
          {fast && <small>· mais rápido</small>}
        </span>
      ) : fast ? (
        // no Clássico, o elogio e a aceleração chegam juntos (a cada 5 acertos): uma faixa só
        <span className="speedup" key={`s${s.speedupId}`}>
          <Icon name="rapido" /> {praised && s.praise ? <b className="praise-word">{s.praise}</b> : null} Mais rápido!{' '}
          <small>Velocidade {s.level}</small>
        </span>
      ) : praised && s.praise ? (
        <span className="speedup praise" key={`p${s.praiseId}`}>
          <Icon name="estrela" /> {s.praise}
        </span>
      ) : null}
    </>
  );

  /** Vidas e placar (no minidesafio, um ponto por acerto até a meta), do lado direito do cabeçalho. */
  const scoreBlock = (
    <>
      {s.lives && <Lives {...s.lives} />}
      {drill ? (
        // minidesafio: um ponto por acerto, até a meta (sem pontuação nem recorde)
        <div className="drill-dots">
          <span className="sr-only">
            Desafio: {s.score} de {drill.goal}
          </span>
          {Array.from({ length: drill.goal }, (_, i) => (
            <span key={i} className={i < s.score ? 'on' : ''} aria-hidden="true" />
          ))}
        </div>
      ) : (
        <>
          <div className={`score ${hitOn ? `bump-${s.hitId % 2}` : ''}`}>
            <span className="sr-only">Pontos: </span>
            {s.score}
            {hitOn && (
              <span className={`plus-one cmd-${s.lastHit}`} key={s.hitId} aria-hidden="true">
                +1
              </span>
            )}
            {confetti && <Confetti key={`c${s.hitId}`} />}
          </div>
          {/* o lugar fica, para o placar não mudar de posição; "🏆 0" não aparece. Passou do
              recorde: o troféu acompanha o placar, em amarelo; perto dele, "faltam 3" embaixo */}
          <div className={`best ${beyond ? 'live' : ''}`}>
            {s.best > 0 && (
              <>
                <Icon name="trofeu" />
                <span className="sr-only">Recorde:</span> {beyond ? s.score : s.best}
              </>
            )}
            {near && (
              <small className="to-record" aria-hidden="true">
                {near === 1 ? 'falta 1' : `faltam ${near}`}
              </small>
            )}
          </div>
        </>
      )}
    </>
  );

  /** Leitor de tela: o comando na hora em que aparece (no Cooperativo, com a vez); o placar a cada 5 pontos. */
  const live = (
    <>
      <div className="sr-only" aria-live="assertive">
        {cmd && (
          <span key={s.commandId}>
            {cmd.word} {cmd.hint ? (sensorOk ? cmd.hint : 'Toque no cartão!') : ''}
            {coop && cmdSide !== null && `Vez de ${coop.players[cmdSide].name}.`}
          </span>
        )}
        {oops && (
          <span key={`o${s.commandId}`}>
            Ops! <FailLine fail={oops} /> {s.lives ? `Vidas: ${s.lives.left}.` : ''}
          </span>
        )}
      </div>
      <div className="sr-only" aria-live="polite">
        {s.status === 'playing' && s.score > 0 && s.score % 5 === 0 && <span key={s.score}>{s.score} pontos. </span>}
        {newId && <span key={`u${s.unlockId}`}>Peça nova: {ACTIONS[newId].word} </span>}
        {moved && <span key={`m${shown.id}`}>As peças trocaram de lugar! </span>}
        {recorded && <span key={`r${s.recordId}`}>Novo recorde! </span>}
        {praised && s.praise && !recorded && <span key={`p${s.praiseId}`}>{s.praise} </span>}
        {near === 3 && <span>Faltam 3 para o recorde. </span>}
        {fast && <span key={s.speedupId}>Mais rápido!</span>}
      </div>
    </>
  );

  const pauseCard = paused && (
    // sem olhar, como no fim, o "Continuar" ocupa o meio da tela (a voz diz onde tocar)
    <Dialog className={`pause-card ${zones ? 'blind' : ''}`} labelledBy="pause-title">
      <h2 id="pause-title">
        <Icon name="pausar" /> Pausado
      </h2>
      <button className="big" data-autofocus onClick={() => runner.continuePlay()}>
        <Icon name="jogar" /> Continuar
      </button>
      <button className="btn2" onClick={() => runner.restart()}>
        <Icon name="denovo" /> Recomeçar
      </button>
      <button className="btn2" onClick={onExit}>
        {drill ? (
          <>
            <Icon name="aprender" /> Sair do desafio
          </>
        ) : (
          <>
            <Icon name="inicio" /> Sair da partida
          </>
        )}
      </button>
    </Dialog>
  );

  /**
   * Cooperativo: a metade de cada um. A de cima (lado 1) fica girada 180°, de frente para quem
   * está do outro lado da mesa. Cada metade tem o seu cabeçalho, junto da divisa (Pausar, quem
   * joga ali, o comando ou "Vez de <nome>", o placar do time), e as 5 peças do dono, do lado de
   * quem joga. Um toque e a barra de prazo são os de cada um.
   */
  const coopHalf = (c: CoopView, side: Side) => {
    const owner = c.players[side];
    const mine = cmdSide === side;
    // o erro é de quem tinha que responder: o dono da peça pedida
    const erred = !oops?.expected || sideOf(oops.expected, c.sides) === side;
    return (
      <section key={side} className={`coop-half side-${side}`} aria-label={`Peças de ${owner.name}`}>
        <div className="coop-strip">
          <div className="hud-side left">
            <button className="btn2 pause-btn coop-pause" aria-label="Pausar" onClick={() => runner.pause()}>
              <Icon name="pausar" />
            </button>
            <div className="turn" style={{ background: tint(owner.color) }}>
              <Emoji>{owner.avatar}</Emoji> {owner.name}
            </div>
          </div>
          <div className="callout" aria-hidden="true">
            {calloutBody({
              bar: mine && c.timeBar[side],
              wait: cmdSide !== null && !mine ? c.players[cmdSide] : null,
              other: !erred,
            })}
          </div>
          <div className="hud-side right">{scoreBlock}</div>
        </div>
        <Flip.Provider value={side === 1}>
          <OneTap.Provider value={c.oneTap[side]}>
            <div className="board all coop-board">
              {c.sides[side].map((a) =>
                s.pool.includes(a)
                  ? slot(
                      a,
                      c.oneTap[side],
                      notYours === a && (
                        <span className="coop-not-yours" key={s.notYoursId} aria-hidden="true">
                          Vez de {c.players[side === 0 ? 1 : 0].name}!
                        </span>
                      ),
                    )
                  : lockedSlot(a),
              )}
            </div>
          </OneTap.Provider>
        </Flip.Provider>
      </section>
    );
  };

  if (coop)
    return (
      <main className="game coop" {...assist.track}>
        {coopHalf(coop, 0)}
        {coopHalf(coop, 1)}
        <div className="coop-divider" aria-hidden="true" />
        {live}
        {pauseCard}
        {s.status === 'over' && s.fail && revealed && (
          <CoopEnd
            coop={coop}
            fail={s.fail}
            score={s.score}
            best={s.best}
            newRecord={s.newRecord}
            firstRecord={s.firstRecord}
            stickers={s.stickers}
            onExit={onExit}
          />
        )}
      </main>
    );

  return (
    <main className="game" {...assist.track}>
      {/* cabeçalho da partida: deitado, uma faixa só (Pausar e quem joga | comando | vidas e
          placar), para sobrar altura para as peças; em pé, os lados em cima e o comando embaixo */}
      <header className="top">
        <div className="hud-side left">
          <button className="btn2 pause-btn" onClick={() => runner.pause()}>
            <Icon name="pausar" /> Pausar
          </button>
          {chip ? (
            <div className="turn" style={{ background: tint(chip.color) }}>
              <span className="sr-only">{turn ? 'Vez de ' : 'Jogando: '}</span>
              <Emoji>{chip.avatar}</Emoji> {chip.name}
            </div>
          ) : null}
        </div>
        <div className="callout" aria-hidden="true">
          {calloutBody({ bar: s.timeBar })}
        </div>
        <div className="hud-side right">{scoreBlock}</div>
      </header>

      {live}

      <OneTap.Provider value={s.oneTap}>
        {zones ? (
          <section ref={boardRef} className="board zones">
            {s.pool.map(zone)}
          </section>
        ) : (
          <section ref={boardRef} className={`board ${all ? 'all' : ''} ${drill && drill.group !== 'classico' ? 'drill' : ''}`}>
            {(shown.layout ?? (all ? ALL_ACTIONS : s.pool)).map((a) => {
              // peça desligada no perfil: a célula fica vazia (as outras não mudam de lugar)
              if (all && s.off.includes(a))
                return (
                  <div key={a} className="slot off" data-piece={a}>
                    <div className="piece-off" aria-hidden="true" />
                  </div>
                );
              if (all && !s.pool.includes(a)) return lockedSlot(a);
              return slot(a, s.oneTap);
            })}
          </section>
        )}
      </OneTap.Provider>

      {s.status === 'passing' && s.pass && (!failing || revealed) && <PassOverlay pass={s.pass} fail={s.fail} />}

      {pauseCard}

      {s.status === 'over' && drill && drillGroup && (drill.won ? wonShown : s.fail && revealed) && (
        <DrillEnd
          drill={drill}
          group={drillGroup}
          score={s.score}
          fail={s.fail}
          stickers={s.stickers}
          onTrain={onTrain}
          onPlay={onPlay}
        />
      )}

      {s.status === 'over' && s.pass?.ranking && revealed && (
        <Podium
          pass={s.pass}
          ranking={s.pass.ranking}
          score={s.score}
          best={s.best}
          newRecord={s.newRecord}
          firstRecord={s.firstRecord}
          stickers={s.stickers}
          onExit={onExit}
        />
      )}

      {endShown && s.fail && (
        // sem olhar, o cartão ocupa a tela e o "Jogar de novo", o meio dela (a voz diz onde tocar)
        <Dialog className={`end-card ${zones ? 'blind' : ''}`} labelledBy="end-title" describedBy="end-score end-stickers">
          {/* as partes (resultado, figurinhas, botões) só viram caixas deitado, com figurinhas */}
          <div className="card-part card-result">
            <p className="fail" id="end-title">
              <FailLine fail={s.fail} />
            </p>
            {/* mostrar o progresso, não o fracasso: sem "0 pontos" em destaque */}
            <div id="end-score">
              {s.score > 0 ? (
                <p className="final">
                  {s.score} {s.score === 1 ? 'ponto' : 'pontos'}
                </p>
              ) : (
                <p className="final again">Tente de novo!</p>
              )}
              {s.newRecord ? (
                <p className="new-record">
                  <Icon name="festa" /> {s.firstRecord ? 'Primeiro recorde!' : 'Novo recorde!'}
                  <Confetti />
                </p>
              ) : s.score > 0 && s.best === s.score ? (
                <p className="end-best">Igualou seu recorde!</p>
              ) : s.best > s.score ? (
                <p className="end-best">
                  Seu recorde: {s.best} · faltaram {s.best - s.score}
                </p>
              ) : null}
            </div>
          </div>
          {!zones && <NewStickers id="end-stickers" gains={s.stickers} />}
          <div className="card-part card-actions">
            <div className="row">
              <button className="big" data-autofocus onClick={() => runner.restart()}>
                <Icon name="jogar" /> Jogar de novo
              </button>
              {s.fail.reason !== 'early' && s.fail.expected && (
                <button className="btn2" onClick={() => onTrain(s.fail!.expected!)}>
                  <Icon name="aprender" /> Treinar {ACTIONS[s.fail.expected].word}
                </button>
              )}
            </div>
            <button className="btn2 end-home" onClick={onExit}>
              <Icon name="inicio" /> Início
            </button>
          </div>
          {/* sem olhar, as figurinhas vão para baixo dos botões: o meio da tela é do "Jogar de novo" */}
          {zones && <NewStickers id="end-stickers" gains={s.stickers} />}
        </Dialog>
      )}
    </main>
  );
}

/** Quanto tempo o balão "Vez de <nome>!" fica na peça tocada na vez do outro (Cooperativo). */
const NOT_YOURS_MS = 1200;

/** O que cada peça recebe do tabuleiro. */
type SlotPiece = { onAct: () => void; active: boolean; demo: boolean };

/** A peça de cada ação no tabuleiro; sem o sensor (ou o microfone), o cartão vira botão. */
function pieceFor(a: Action, p: SlotPiece, progress: number, s: Pick<Snapshot, 'motionAvailable' | 'micAvailable'>) {
  switch (a) {
    case 'twist':
      return <TwistKnob onTwist={p.onAct} active={p.active} demo={p.demo} />;
    case 'bop':
      return <BopButton onBop={p.onAct} active={p.active} demo={p.demo} />;
    case 'pull':
      return <PullLever onPull={p.onAct} active={p.active} demo={p.demo} />;
    case 'selfie':
      return <SelfieCamera {...p} />;
    case 'hammer':
      return <HammerNail {...p} />;
    case 'sing':
      return <SingMic {...p} />;
    case 'golf':
      return <GolfClub {...p} />;
    case 'pop':
      return <BalloonPop {...p} />;
    case 'scrub':
      return <ScrubWindow {...p} />;
    case 'flick':
      return <FlickPad {...p} />;
    case 'drink':
    case 'cradle':
    case 'answer':
    case 'saw':
      return <MotionCard action={a} {...p} progress={progress} sensor={s.motionAvailable} />;
    case 'shout':
      return <MotionCard action={a} {...p} progress={progress} sensor={s.micAvailable} />;
  }
}

/**
 * Fim do Cooperativo: o resultado do time duas vezes, uma em cada metade, de frente para cada um
 * (o tablet está deitado na mesa), com os botões nas duas. A cópia de cima é só para os olhos: o
 * leitor de tela e o teclado usam a de baixo.
 */
function CoopEnd({
  coop,
  fail,
  score,
  best,
  newRecord,
  firstRecord,
  stickers,
  onExit,
}: {
  coop: CoopView;
  fail: Fail;
  score: number;
  best: number;
  newRecord: boolean;
  firstRecord: boolean;
  stickers: StickerGain[];
  onExit: () => void;
}) {
  // o erro é de quem tinha que responder (o dono da peça pedida): a frase com "Você" é só para ele
  const erred = fail.expected ? sideOf(fail.expected, coop.sides) : null;
  const who = (id: string) => coop.players.find((p) => p.id === id)!;
  const panel = (side: Side) => {
    const copy = side === 1;
    const id = (name: string) => (copy ? undefined : name);
    const tab = copy ? -1 : undefined;
    return (
      <div className={`coop-end-half side-${side}`} aria-hidden={copy || undefined}>
        <div className="card-part card-result">
          <p className="fail" id={id('coop-end-title')}>
            <FailLine fail={fail} other={erred !== null && erred !== side} />
          </p>
          {/* mostrar o progresso, não o fracasso: sem "0 pontos" em destaque */}
          <div id={id('coop-end-score')}>
            {score > 0 ? (
              <p className="final">
                {score} {score === 1 ? 'ponto' : 'pontos'}
              </p>
            ) : (
              <p className="final again">Tentem de novo!</p>
            )}
            {newRecord ? (
              <p className="new-record">
                <Icon name="festa" /> {firstRecord ? 'Primeiro recorde do time!' : 'Novo recorde do time!'}
                <Confetti />
              </p>
            ) : score > 0 && best === score ? (
              <p className="end-best">Igualaram o recorde do time!</p>
            ) : best > score ? (
              <p className="end-best">
                Recorde do time: {best} · faltaram {best - score}
              </p>
            ) : null}
          </div>
        </div>
        <NewStickers id={id('coop-end-stickers')} gains={stickers} people={who} />
        <div className="card-part card-actions">
          <div className="row">
            <button className="big" data-autofocus={copy ? undefined : true} tabIndex={tab} onClick={() => runner.restart()}>
              <Icon name="jogar" /> Jogar de novo
            </button>
            <button className="btn2" tabIndex={tab} onClick={onExit}>
              <Icon name="inicio" /> Início
            </button>
          </div>
        </div>
      </div>
    );
  };
  return (
    <Dialog
      overlayClass="coop-end-overlay"
      className="coop-end"
      labelledBy="coop-end-title"
      describedBy="coop-end-score coop-end-stickers"
    >
      {panel(0)}
      {panel(1)}
    </Dialog>
  );
}

const byId = (pass: PassView, id: string): Player => pass.players.find((p) => p.id === id)!;

/**
 * Espera do cartão do minidesafio vencido. Passa do tempo do toque longo do Android (uns 0,5 s):
 * o toque de quem ainda segura a peça nessa hora não vira clique.
 */
const WIN_REVEAL_MS = 800;

/** Medalhas do pódio (emoji, como os bichos: o leitor de tela lê "1º lugar"). */
const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * Fim do Passa! e do Revezamento: os 3 primeiros em degraus (o 1º no meio, mais alto; o 2º à
 * esquerda; no duelo, só os dois degraus), com o confete saindo de quem venceu, e o 4º numa linha
 * embaixo. No código, a ordem é a da classificação (o leitor de tela lê do 1º ao último); o CSS põe
 * os degraus no lugar. No Revezamento, empate divide o lugar (`places`): a medalha e a altura do
 * degrau são as do lugar, o confete sai de todos os primeiros, e o título diz "Empate!".
 */
function Podium({
  pass,
  ranking,
  score,
  best,
  newRecord,
  firstRecord,
  stickers,
  onExit,
}: {
  pass: PassView;
  ranking: string[];
  score: number;
  best: number;
  newRecord: boolean;
  firstRecord: boolean;
  stickers: StickerGain[];
  onExit: () => void;
}) {
  // no Passa!, cada acerto conta; no Revezamento, os pontos da partida de cada um
  const unit = (n: number) => (pass.kind === 'revez' ? (n === 1 ? 'ponto' : 'pontos') : n === 1 ? 'acerto' : 'acertos');
  const hits = (id: string) => `${pass.hits[id]} ${unit(pass.hits[id])}`;
  /** Lugar de quem está na posição `i` da classificação (no empate, o mesmo de quem empatou). */
  const place = (id: string, i: number) => pass.places?.[id] ?? i + 1;
  const firsts = ranking.filter((id, i) => place(id, i) === 1).map((id) => byId(pass, id).name);
  return (
    <Dialog className="podium" labelledBy="podium-title" describedBy="podium-stickers">
      <div className="card-part card-result">
        <p className="podium-title" id="podium-title">
          {/* empate: os degraus mostram quem (a mesma altura e a mesma medalha); o título fica curto */}
          <Icon name="trofeu" /> {firsts.length > 1 ? 'Empate!' : `${firsts[0]} venceu!`}
        </p>
        <ol className="podium-steps">
          {ranking.slice(0, 3).map((id, i) => {
            const p = byId(pass, id);
            const n = place(id, i);
            return (
              <li key={id} className={`podium-step p${i + 1} lugar-${n}`}>
                <span className="podium-avatar" aria-hidden="true">
                  {p.avatar}
                  {n === 1 && <Confetti />}
                </span>
                <span className="podium-name">
                  <span className="sr-only">{n}º lugar: </span>
                  {p.name}
                </span>
                <span className="podium-block" style={{ background: tint(p.color) }}>
                  <span className="podium-medal" aria-hidden="true">
                    {MEDALS[n - 1]}
                  </span>
                  {pass.duel && (
                    <span>
                      {pass.wins[id]} {pass.wins[id] === 1 ? 'rodada' : 'rodadas'}
                    </span>
                  )}
                  <span>{hits(id)}</span>
                </span>
              </li>
            );
          })}
        </ol>
        {ranking.slice(3).map((id, i) => {
          const p = byId(pass, id);
          const n = place(id, i + 3);
          return (
            <p key={id} className="podium-rest">
              <span className="sr-only">{n}º lugar: </span>
              <span aria-hidden="true">{n}º</span> <Emoji>{p.avatar}</Emoji> {p.name} · {hits(id)}
            </p>
          );
        })}
        {/* o recorde do grupo é a soma de todos: dito por extenso */}
        {newRecord ? (
          <p className="new-record">
            <Icon name="festa" /> {firstRecord ? 'Primeiro' : 'Novo'} recorde do grupo: {score} {unit(score)}!
            <Confetti />
          </p>
        ) : (
          <p className="end-best">
            Juntos: {score} {unit(score)}
            {best > 0 && ` · recorde do grupo: ${best}`}
          </p>
        )}
      </div>
      <NewStickers id="podium-stickers" gains={stickers} people={(id) => byId(pass, id)} />
      <div className="card-part card-actions">
        <div className="row">
          <button className="big" data-autofocus onClick={() => runner.restart()}>
            <Icon name="jogar" /> Jogar de novo
          </button>
          <button className="btn2" onClick={onExit}>
            <Icon name="inicio" /> Início
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Fim do minidesafio. Venceu: depois do Clássico, o convite é jogar; depois dos outros
 * grupos, seguir a trilha. Errou: "Quase!", com tentar de novo ou treinar a peça.
 */
function DrillEnd({
  drill,
  group,
  score,
  fail,
  stickers,
  onTrain,
  onPlay,
}: {
  drill: NonNullable<Snapshot['drill']>;
  group: NonNullable<ReturnType<typeof groupById>>;
  score: number;
  fail: Fail | null;
  stickers: StickerGain[];
  onTrain: (a: Action) => void;
  onPlay: (m: Mode) => void;
}) {
  const next = afterGroup(group) ?? group.actions[0];
  if (drill.won) {
    const classic = group.id === 'classico';
    const learn = (
      <button className={classic ? 'btn2' : 'big'} data-autofocus={classic ? undefined : true} onClick={() => onTrain(next)}>
        <Icon name="aprender" /> Continuar aprendendo
      </button>
    );
    const play = (
      <button
        className={classic ? 'big' : 'btn2'}
        data-autofocus={classic ? true : undefined}
        onClick={() => onPlay(classic ? 'vox' : 'acao')}
      >
        <Icon name="jogar" /> Jogar {classic ? 'Clássico' : 'Ação'}
      </button>
    );
    return (
      <Dialog className="end-card drill-card" labelledBy="drill-title" describedBy="drill-sub drill-stickers">
        <div className="card-part card-result">
          <p className="drill-title" id="drill-title">
            <Icon name="desafio" /> Desafio cumprido!
            <Confetti />
          </p>
          <p className="end-best" id="drill-sub">
            {drill.goal} seguidos, sem errar.
          </p>
        </div>
        <NewStickers id="drill-stickers" gains={stickers} />
        <div className="card-part card-actions">
          <div className="row">
            {classic ? (
              <>
                {play}
                {learn}
              </>
            ) : (
              <>
                {learn}
                {play}
              </>
            )}
          </div>
        </div>
      </Dialog>
    );
  }
  const train = fail && fail.reason !== 'early' ? fail.expected : undefined;
  return (
    <Dialog className="end-card drill-card" labelledBy="drill-title" describedBy="drill-sub drill-stickers">
      <div className="card-part card-result">
        <p className="fail" id="drill-title">
          {fail && <FailLine fail={fail} />}
        </p>
        <div id="drill-sub">
          <p className="final again">Quase!</p>
          <p className="end-best">{score > 0 ? `Você fez ${score} de ${drill.goal}.` : `Faça ${drill.goal} seguidos.`}</p>
        </div>
      </div>
      <NewStickers id="drill-stickers" gains={stickers} />
      <div className="card-part card-actions">
        <div className="row">
          <button className="big" data-autofocus onClick={() => runner.restart()}>
            <Icon name="denovo" /> Tentar de novo
          </button>
          <button className="btn2" onClick={() => onTrain(train ?? group.actions[0])}>
            <Icon name="aprender" /> {train ? `Treinar ${ACTIONS[train].word}` : 'Voltar ao Aprender'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Ritmo visível: 4 pontos, um por tempo do compasso, que acendem quando a batida é ouvida.
 * Com a barra de prazo ligada no perfil, duas barras na cor do comando, uma de cada lado,
 * esvaziam em direção aos pontos até o fim do prazo. Elas são desenhadas a cada quadro
 * direto no DOM, lendo o relógio do áudio: o snapshot só muda uma vez por batida.
 */
function Rhythm({
  beat,
  command,
  commandId,
  bar,
}: {
  beat: number;
  command: Action | null;
  commandId: number;
  bar: boolean;
}) {
  const sides = useRef<HTMLSpanElement[]>([]);
  const show = bar && command !== null;
  useEffect(() => {
    if (!show) return;
    let raf = 0;
    const draw = () => {
      const t = `scaleX(${runner.deadlineLeft() ?? 0})`;
      for (const el of sides.current) el.style.transform = t;
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [show, commandId]);
  const side = (i: number) =>
    show && (
      <span className={`time-bar ${i ? 'end' : 'start'}`}>
        <span ref={(el) => void (el && (sides.current[i] = el))} />
      </span>
    );
  return (
    <span className={`rhythm ${command ? `cmd-${command}` : ''}`}>
      {side(0)}
      <span className="beats">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i === beat ? 'on' : ''} />
        ))}
      </span>
      {side(1)}
    </span>
  );
}

/** Corações: cheios para as vidas que restam, vazios para as perdidas. */
function Hearts({ left, max }: { left: number; max: number }) {
  return (
    <span className="hearts" aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <Icon key={i} name="coracao" filled={i < left} className={i < left ? '' : 'lost'} />
      ))}
    </span>
  );
}

/** Vidas no placar (ajuste "3 vidas"). */
function Lives({ left, max }: { left: number; max: number }) {
  return (
    <div className="lives">
      <span className="sr-only">
        Vidas: {left} de {max}
      </span>
      <Hearts left={left} max={max} />
    </div>
  );
}

/**
 * Encaixe de uma peça ainda bloqueada (Ação): vazio, com cadeado, sem disputar atenção.
 * Só a próxima a liberar diz quanto falta, uma meta clara.
 */
function LockedSocket({ next, left }: { next: boolean; left: number }) {
  const text = left === 1 ? 'falta 1' : `faltam ${left}`;
  return (
    <div
      className={`socket ${next ? 'next' : ''}`}
      role={next ? 'img' : undefined}
      aria-label={next ? `Próxima peça: ${text} ${left === 1 ? 'ponto' : 'pontos'}` : undefined}
      aria-hidden={next ? undefined : true}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="4.5" y="11" width="15" height="10" rx="2.5" fill="currentColor" />
      </svg>
      {next && (
        <span className="socket-left">
          {left === 1 ? 'falta' : 'faltam'}
          <strong>{left}</strong>
        </span>
      )}
    </div>
  );
}

/**
 * Tela de passagem: quem pega o tablet toca em "Pronto!". No Passa!, no meio da partida ou depois
 * de um erro; no Revezamento, no começo e entre as partidas (com os pontos de quem acabou de jogar).
 */
function PassOverlay({ pass, fail }: { pass: PassView; fail: Fail | null }) {
  const next = byId(pass, pass.current);
  const [ready, setReady] = useState(() => performance.now() >= pass.readyAt);
  useEffect(() => {
    const wait = pass.readyAt - performance.now();
    if (wait <= 0) return setReady(true);
    setReady(false);
    const id = window.setTimeout(() => setReady(true), wait);
    return () => clearTimeout(id);
  }, [pass.readyAt]);
  // o foco vai para o "Pronto!" quando ele libera (o leitor de tela anuncia o botão)
  const readyBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ready) readyBtn.current?.focus({ preventScroll: true });
  }, [ready]);

  const loser = pass.loser ? byId(pass, pass.loser) : null;
  const winner = pass.winner ? byId(pass, pass.winner) : null;
  const failLine = fail ? <FailLine fail={fail} /> : null;

  return (
    <Dialog
      overlayClass="pass-overlay"
      className="pass-card"
      style={{ borderColor: tint(next.color) }}
      labelledBy="pass-title pass-name"
      describedBy={pass.reason === 'pass' ? undefined : 'pass-news'}
    >
        {pass.reason === 'out' && loser && (
          <p className="pass-news" id="pass-news">
            {failLine}
            <br />
            <strong>
              <Emoji>{loser.avatar}</Emoji> {loser.name} saiu!
            </strong>
          </p>
        )}
        {pass.reason === 'turn' && loser && (
          <p className="pass-news" id="pass-news">
            {failLine}
            <br />
            <strong>
              <Emoji>{loser.avatar}</Emoji> {loser.name}{' '}
              {/* sem "0 pontos" em destaque, como no fim da partida solo */}
              {pass.hits[loser.id] > 0
                ? `fez ${pass.hits[loser.id]} ${pass.hits[loser.id] === 1 ? 'ponto' : 'pontos'}!`
                : 'vai melhor na próxima!'}
            </strong>
          </p>
        )}
        {pass.reason === 'round' && loser && winner && (
          <>
            <p className="pass-news" id="pass-news">
              {failLine}
              <br />
              <strong>
                Rodada de <Emoji>{winner.avatar}</Emoji> {winner.name}!
              </strong>
            </p>
            <p className="pass-score">
              <span className="sr-only">
                Placar: {pass.players.map((p) => `${p.name} ${pass.wins[p.id]}`).join(', ')}
              </span>
              <span aria-hidden="true">
                {pass.players.map((p) => `${p.avatar} ${pass.wins[p.id]}`).join('  ×  ')}
              </span>
            </p>
          </>
        )}
        <p className="pass-title" id="pass-title">
          {pass.reason === 'pass' ? 'Passa para' : 'Vez de'}
        </p>
        <div className="pass-next" style={{ background: tint(next.color) }} aria-hidden="true">
          {next.avatar}
        </div>
        <p className="pass-name-big" id="pass-name">
          {next.name}!
        </p>
        <button ref={readyBtn} className="big pass-ready" disabled={!ready} onClick={() => runner.resume()}>
          Pronto!
        </button>
    </Dialog>
  );
}

/**
 * Verdadeiro durante `ms` depois que `id` muda: avisos que duram um compasso.
 * O valor de `id` na montagem não acende (é de uma partida anterior). Só a troca de `id` acende:
 * quando o andamento muda (`ms` acompanha o BPM), o aviso de antes não volta.
 */
function useRecent(id: number, ms: number) {
  const first = useRef(id);
  const dur = useRef(ms);
  dur.current = ms;
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (id === first.current) return;
    setOn(true);
    const t = window.setTimeout(() => setOn(false), dur.current);
    return () => clearTimeout(t);
  }, [id]);
  return on;
}

/** Cores do confete: as de algumas peças (tokens, para seguir o tema). */
const CONFETTI_COLORS = ['var(--c-bop)', 'var(--c-twist)', 'var(--c-pull)', 'var(--c-selfie)'];

/**
 * Confete curto (menos de 1 s, sem piscar) que sai do centro do elemento pai, que precisa ter
 * `position: relative`. O tema Calmo e as animações reduzidas o escondem (styles.css).
 */
function Confetti() {
  return (
    <span className="cheer-confetti" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <i
          key={i}
          style={{
            ['--a' as string]: `${i * 22.5 + (i % 2) * 8}deg`,
            ['--d' as string]: `${2.4 + (i % 3) * 0.7}rem`,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          }}
        />
      ))}
    </span>
  );
}

/**
 * Desafio: a ordem do tabuleiro que está na tela. A troca de lugar só aparece quando nenhum dedo
 * está na tela: o acerto chega no meio do gesto, e a peça não pode fugir de baixo do dedo (mudar
 * a peça de lugar na página também cortaria o gesto, que só termina quando o dedo sai).
 */
function useShownLayout(layout: Action[] | null, id: number) {
  const [shown, setShown] = useState({ layout, id });
  const latest = useRef({ layout, id });
  const fingers = useRef(new Set<number>());
  useEffect(() => {
    const show = () => setShown((x) => (x.layout === latest.current.layout && x.id === latest.current.id ? x : latest.current));
    // o primeiro dedo de um toque novo zera a conta (um "soltar" perdido não trava a troca)
    const press = (e: PointerEvent) => {
      if (e.isPrimary) fingers.current.clear();
      fingers.current.add(e.pointerId);
    };
    const lift = (e: PointerEvent) => {
      fingers.current.delete(e.pointerId);
      if (!fingers.current.size) show();
    };
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('pointerup', lift, true);
    window.addEventListener('pointercancel', lift, true);
    return () => {
      window.removeEventListener('pointerdown', press, true);
      window.removeEventListener('pointerup', lift, true);
      window.removeEventListener('pointercancel', lift, true);
    };
  }, []);
  useEffect(() => {
    latest.current = { layout, id };
    if (!fingers.current.size) setShown(latest.current);
  }, [layout, id]);
  return shown;
}

/**
 * Desafio: quando as peças trocam de lugar (`layoutId` muda), cada uma desliza do lugar antigo
 * para o novo, e quem joga vê para onde ela foi; no Ação, as peças trocam de encaixe. As
 * posições são medidas a cada comando (entre um e outro o tabuleiro não muda). Com animações
 * reduzidas (Tema e animações, ou o ajuste do Android), a troca é na hora.
 */
function useSlide(board: RefObject<HTMLElement>, layoutId: number, commandId: number) {
  const seen = useRef({ id: layoutId, at: new Map<string, DOMRect>() });
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const moved = seen.current.id !== layoutId;
    const still = reducedMotion();
    const at = new Map<string, DOMRect>();
    for (const slot of el.querySelectorAll<HTMLElement>(':scope > .slot[data-piece]')) {
      const piece = slot.firstElementChild as HTMLElement | null;
      if (!piece) continue;
      const r = piece.getBoundingClientRect();
      const was = seen.current.at.get(slot.dataset.piece!);
      if (moved && was && !still && (was.left !== r.left || was.top !== r.top))
        piece.animate([{ translate: `${was.left - r.left}px ${was.top - r.top}px` }, { translate: '0 0' }], {
          duration: 450,
          easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
        });
      at.set(slot.dataset.piece!, r);
    }
    seen.current = { id: layoutId, at };
  }, [board, layoutId, commandId]);
}

/** Verdadeiro depois de `ms` desde que `key` apareceu (a revelação do erro terminou). */
function useAfter(key: object | null, ms: number) {
  const [done, setDone] = useState<object | null>(null);
  useEffect(() => {
    if (!key) return;
    const t = window.setTimeout(() => setDone(key), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return key !== null && done === key;
}
