import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTIONS, ALL_ACTIONS, Action, isMotion } from '../engine/actions';
import { runner } from '../engine/runner';
import { activeProfile, addLearned, addStar, loadLearned, loadStars, upsertProfiles } from '../engine/players';
import { type StickerId, award, stickerById } from '../engine/album';
import { tuningOf } from '../engine/tuning';
import { DRILL_HITS, LESSON_GROUPS, STAR_HITS, TRAIL, groupOf, hasDrill } from '../engine/lessons';
import { recordLesson } from '../engine/stats';
import { markMicAsked, micNeedsIntro } from '../engine/mic';
import { BopButton, PullLever, TwistKnob } from '../components/Pieces';
import {
  FlickPad, GolfClub, HammerNail, MotionCard, SelfieCamera, SingMic,
} from '../components/TouchExtras';
import { BalloonPop, ScrubWindow } from '../components/PopScrub';
import { PieceIcon } from '../components/PieceIcon';
import { Icon } from '../components/Icon';
import { StickerArt } from '../components/Sticker';
import { useAssistedClick } from '../components/a11y';

/** Quanto tempo o aviso "Figurinha nova" fica no alto da tela. */
const STICKER_TOAST_MS = 3500;

/** Como fazer cada ação, em linguagem de criança. */
const HOWTO: Record<Action, string> = {
  bop: 'Toque no botão vermelho.',
  twist: 'Coloque o dedo no disco azul e gire, como uma maçaneta.',
  pull: 'Segure a bola amarela e puxe para baixo.',
  selfie: 'Toque na câmera para tirar a foto.',
  hammer: 'Bata 2 vezes no prego, rapidinho.',
  flick: 'Dê um peteleco: deslize o dedo rápido para cima.',
  sing: 'Segure o microfone até o anel encher.',
  shout: 'Grite bem alto perto do tablet!',
  golf: 'Arraste o taco para a esquerda até ficar amarelo e solte.',
  pop: 'Toque 3 vezes no balão, rapidinho, até ele estourar!',
  scrub: 'Esfregue a janela suja com o dedo até aparecer o desenho.',
  drink: 'Segure o tablet e incline bastante, como quem bebe de um copo. Segure um pouquinho.',
  cradle: 'Balance o tablet de um lado para o outro, como quem nina um bebê.',
  answer: 'Gire o tablet de lado, como um volante, e segure.',
  saw: 'Sacuda o tablet para frente e para trás com força, como uma serra.',
};

/** Cuidado nas lições de mexer o tablet e de gritar. */
const SAFETY: Partial<Record<Action, string>> = {
  drink: 'Segure o tablet com as duas mãos.',
  cradle: 'Segure firme, com as duas mãos.',
  answer: 'Segure com as duas mãos, como um volante.',
  saw: 'Faça sentado e segure firme.',
  shout: 'Grite perto do tablet, sem encostar a boca.',
};

const usesSensor = (a: Action) => isMotion(a) || a === 'shout';

export function TutorialScreen({
  onExit,
  onDrill,
  initial,
}: {
  onExit: () => void;
  /** Minidesafio do grupo (abre a partida). Chamado dentro do toque. */
  onDrill: (group: string) => void;
  initial?: Action;
}) {
  const [action, setAction] = useState<Action>(initial ?? TRAIL[0]);
  const [hits, setHits] = useState(0);
  const [progress, setProgress] = useState(0);
  const [sensor, setSensor] = useState(true);
  const [flash, setFlash] = useState(0);
  // a mão animada mostra o gesto até a primeira tentativa em cada peça
  const [tried, setTried] = useState(false);
  // perfil ativo: as estrelas são dele; "sem mexer o tablet" vale também aqui
  const [me, setMe] = useState(activeProfile);
  const myId = me?.id ?? '';
  const touchOnly = tuningOf(me).touchOnly;
  const [stars, setStars] = useState(() => new Set(loadStars(myId)));
  const [swapped, setSwapped] = useState(false);
  const current = useRef(action);
  const rearm = useRef<number>();
  const hitsRef = useRef(0);
  // pré-permissão: no Grita!, o pedido do Android só vem depois do toque em "Usar o
  // microfone", com a explicação (a ref lembra que a pessoa já tocou)
  const [micAsk, setMicAsk] = useState(false);
  const micGo = useRef(false);
  // álbum: aviso curto no alto quando a lição dá uma figurinha (a primeira estrela, as 15 peças)
  const [toast, setToast] = useState<{ ids: StickerId[]; n: number } | null>(null);
  const toastTimer = useRef<number>();
  const showStickers = (ids: StickerId[]) => {
    setToast((t) => ({ ids, n: (t?.n ?? 0) + 1 }));
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), STICKER_TOAST_MS);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const success = useCallback(
    (a: Action) => {
      if (a !== current.current) return;
      const audio = runner.audio;
      audio?.actionSfx(a, audio.now, 0.8);
      navigator.vibrate?.(40);
      // acertou aqui: na partida, a peça já não precisa da mão animada (para o perfil ativo)
      addLearned(myId, a);
      hitsRef.current++;
      setHits(hitsRef.current);
      if (hitsRef.current === STAR_HITS) {
        addStar(myId, a);
        recordLesson(myId, a, 'done');
        setStars((s) => new Set(s).add(a));
        audio?.fanfare(audio.now + 0.25);
      }
      // álbum: a primeira estrela e, quando a pessoa já acertou as 15 peças, "Sabe as 15"
      const fresh = award(myId, [
        ...(hitsRef.current === STAR_HITS ? (['estrela'] as const) : []),
        ...(loadLearned(myId).length >= ALL_ACTIONS.length ? (['sabeTodas'] as const) : []),
      ]);
      if (fresh.length) showStickers(fresh);
      setFlash((f) => f + 1);
      setProgress(1);
      // sensores: rearmar para poder repetir
      if (usesSensor(a) && !touchOnly) {
        clearTimeout(rearm.current);
        rearm.current = window.setTimeout(() => arm(a), 700);
      }
    },
    [myId, touchOnly],
  );

  const arm = useCallback(
    async (a: Action) => {
      setProgress(0);
      if (!usesSensor(a)) return;
      // quem joga sem mexer o tablet: o cartão vira botão, como na partida
      if (touchOnly) {
        setSensor(false);
        return;
      }
      if (a === 'shout' && !micGo.current && (await micNeedsIntro())) {
        if (current.current === 'shout') setMicAsk(true);
        return;
      }
      runner.practice(a, setProgress, () => success(a)).then(() => {
        // dá tempo de chegar a 1ª leitura do sensor antes de decidir se há sensor
        setTimeout(() => setSensor(a === 'shout' ? runner.micAvailable : runner.motionAvailable), 600);
      });
    },
    [success, touchOnly],
  );

  const select = async (a: Action) => {
    current.current = a;
    hitsRef.current = 0;
    setAction(a);
    setHits(0);
    setTried(false);
    setSensor(!touchOnly);
    setMicAsk(false);
    clearTimeout(rearm.current);
    runner.stopPractice();
    const audio = await runner.ensureAudio();
    audio.voice(a, audio.now + 0.05);
    arm(a);
  };

  /** Explicação lida: o pedido do Android vem agora, dentro do toque. */
  const allowMic = () => {
    markMicAsked();
    micGo.current = true;
    setMicAsk(false);
    void arm('shout');
  };

  /** "Não dá agora? Trocar por toque": muda o perfil (sem mexer o tablet), aqui e na partida. */
  const swapToTouch = () => {
    if (!me) return;
    const p = { ...me, tune: { ...tuningOf(me), touchOnly: true } };
    upsertProfiles([p]);
    setMe(p);
    setSwapped(true);
    setMicAsk(false);
    clearTimeout(rearm.current);
    runner.stopPractice();
    setSensor(false);
  };

  useEffect(
    () => () => {
      clearTimeout(rearm.current);
      runner.endPractice();
    },
    [],
  );

  // relatório: cada visita a uma lição (a ⭐ marca a visita concluída); a ref evita
  // contar duas vezes quando o StrictMode repete o efeito
  const visited = useRef<Action | null>(null);
  useEffect(() => {
    if (visited.current === action) return;
    visited.current = action;
    recordLesson(myId, action, 'open');
  }, [action, myId]);

  // veio do "Treinar" do fim de jogo: fala o comando, arma o sensor e mostra o chip
  // (só na montagem)
  useEffect(() => {
    if (!initial) return;
    select(initial);
    document.querySelector('.tut-chip.on')?.scrollIntoView({ block: 'nearest' });
  }, []);

  const p = { onAct: () => success(action), active: true, demo: !tried };
  // TalkBack e Acesso por interruptor: o clique sem toque faz o gesto inteiro (o cartão de sensor
  // só quando virou botão), como na partida
  const assist = useAssistedClick();
  const tappable = !(isMotion(action) || action === 'shout') || !sensor;
  const piece = (() => {
    switch (action) {
      case 'bop':
        return <BopButton onBop={p.onAct} active demo={p.demo} />;
      case 'twist':
        return <TwistKnob onTwist={p.onAct} active demo={p.demo} />;
      case 'pull':
        return <PullLever onPull={p.onAct} active demo={p.demo} />;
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
      default:
        return <MotionCard action={action} {...p} progress={progress} sensor={sensor} />;
    }
  })();

  const def = ACTIONS[action];
  const starred = stars.has(action);
  // no fim de cada grupo (com 2 peças ou mais), o passo seguinte da trilha é o minidesafio
  const group = groupOf(action);
  const drill = hasDrill(group) && group.actions.at(-1) === action;
  const next = TRAIL[TRAIL.indexOf(action) + 1];

  return (
    <main className="tutorial" {...assist.track}>
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Icon name="voltar" /> Voltar
        </button>
        <h2>
          <Icon name="aprender" /> Aprender
        </h2>
        <span className="tut-stars">
          <Icon name="estrela" filled />
          <span className="sr-only">Estrelas:</span> {stars.size} de {ALL_ACTIONS.length}
        </span>
      </header>

      <div className="tut-body">
        <nav className="tut-groups" aria-label="Lições">
          {LESSON_GROUPS.map((g) => (
            <section key={g.id} className="tut-group" aria-labelledby={`grupo-${g.id}`}>
              <h3 id={`grupo-${g.id}`}>{g.label}</h3>
              <div className="tut-group-chips">
                {g.actions.map((a) => (
                  <button
                    key={a}
                    className={`tut-chip cmd-${a} ${a === action ? 'on' : ''}`}
                    aria-pressed={a === action}
                    data-say={`acao:${a}`}
                    onClick={() => select(a)}
                  >
                    <PieceIcon action={a} />
                    <span className="tut-chip-word">{ACTIONS[a].word}</span>
                    {stars.has(a) && (
                      <span className="tut-star">
                        <Icon name="estrela" filled />
                        <span className="sr-only">(com estrela)</span>
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </nav>

        <section className="tut-stage" aria-labelledby="tut-word">
          <h3 id="tut-word" className={`tut-word cmd-${action}`} key={`w${flash}`}>
            <PieceIcon action={action} /> {def.word}
          </h3>
          <p className="tut-howto">{HOWTO[action]}</p>
          {usesSensor(action) &&
            (touchOnly ? (
              // perfil sem mexer o tablet: o cartão é um botão, aqui e no jogo
              <p className="tut-note">
                {swapped ? 'Pronto! Agora é só tocar no cartão, aqui e no jogo.' : 'Neste perfil, é só tocar no cartão.'}
              </p>
            ) : (
              <>
                <div className="tut-safety">
                  <span>
                    <Icon name="aviso" /> {SAFETY[action]}
                  </span>
                  {me && (
                    <button className="chip" onClick={swapToTouch}>
                      Não dá agora? Trocar por toque
                    </button>
                  )}
                </div>
                {micAsk && action === 'shout' ? (
                  <div className="tut-mic">
                    <p>
                      O jogo vai pedir o microfone: ele só escuta enquanto pede para gritar. Quando o Android
                      perguntar, toque em <strong>Permitir</strong>.
                    </p>
                    <button className="big" onClick={allowMic}>
                      <Icon name="microfone" /> Usar o microfone
                    </button>
                  </div>
                ) : (
                  !sensor && (
                    <p className="tut-warn">
                      {action === 'shout'
                        ? 'Microfone não permitido: no jogo este cartão vira um botão de toque.'
                        : 'Sensor de movimento indisponível: no jogo este cartão vira um botão de toque.'}
                    </p>
                  )
                )}
              </>
            ))}
          <div
            className="tut-piece"
            onPointerDownCapture={() => setTried(true)}
            onClick={() => {
              if (!assist.assisted() || !tappable) return;
              setTried(true);
              p.onAct();
            }}
          >
            {piece}
          </div>
          <div className="tut-foot">
            <button
              className="chip"
              onClick={async () => {
                const audio = await runner.ensureAudio();
                audio.say(`${def.word.replace('!', '')}. ${HOWTO[action]}`);
              }}
            >
              <Icon name="som" /> Ouvir
            </button>
            {/* 3 acertos = ⭐ (a lição que já tinha estrela continua treinando) */}
            <span className="tut-progress" aria-live="polite">
              {starred && hits >= STAR_HITS ? (
                <span className="tut-done">
                  <Icon name="estrela" filled /> Muito bem!
                </span>
              ) : (
                <>
                  <span className="sr-only">
                    {Math.min(hits, STAR_HITS)} de {STAR_HITS} acertos
                  </span>
                  {Array.from({ length: STAR_HITS }, (_, i) => (
                    <span key={i} className={`tut-dot ${i < hits ? 'on' : ''}`} aria-hidden="true" />
                  ))}
                  {starred && <Icon name="estrela" filled />}
                </>
              )}
            </span>
            {drill ? (
              <button className={starred ? 'big tut-next' : 'btn2 tut-next'} onClick={() => onDrill(group.id)}>
                <Icon name="desafio" /> Desafio
                <span className="sr-only">
                  {' '}
                  do grupo {group.label}: {DRILL_HITS} seguidos, devagar
                </span>
              </button>
            ) : (
              next && (
                <button className={starred ? 'big tut-next' : 'btn2 tut-next'} onClick={() => select(next)}>
                  Próxima <Icon name="seguir" />
                </button>
              )
            )}
          </div>
        </section>
      </div>
      {/* a região fica sempre na página, para o leitor de tela anunciar o aviso quando ele entra */}
      <div role="status">
        {toast && (
          <div className="sticker-toast" key={toast.n}>
            {toast.ids.map((id) => (
              <StickerArt key={id} id={id} />
            ))}
            <span>
              {toast.ids.length === 1 ? 'Figurinha nova: ' : 'Figurinhas novas: '}
              {toast.ids.map((id) => stickerById(id).name).join(', ')}
            </span>
          </div>
        )}
      </div>
    </main>
  );
}
