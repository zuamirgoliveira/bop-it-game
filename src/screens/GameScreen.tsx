import { useEffect, useState, useSyncExternalStore } from 'react';
import { ACTIONS, ALL_ACTIONS, Action } from '../engine/actions';
import { PassView, runner } from '../engine/runner';
import type { Player } from '../engine/players';
import { BopButton, PullLever, TwistKnob } from '../components/Pieces';
import {
  FlickPad, GolfClub, HammerNail, MotionCard, SelfieCamera, SingMic,
} from '../components/TouchExtras';
import { BalloonPop, ScrubWindow } from '../components/PopScrub';

const FAIL_TEXT = {
  wrong: 'Ops! Era',
  timeout: 'Demorou! Era',
  early: 'Calma! Espere o comando',
};

export function GameScreen({ onExit }: { onExit: () => void }) {
  const s = useSyncExternalStore(runner.subscribe, runner.getSnapshot);
  const input = (a: Action) => runner.input(a);

  // teclado (para testes no computador)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      for (const [a, def] of Object.entries(ACTIONS))
        if (def.key.includes(e.key.toLowerCase()) || def.key.includes(e.key) || def.key.includes(e.code)) {
          e.preventDefault();
          runner.input(a as Action);
          return;
        }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const cmd = s.command ? ACTIONS[s.command] : null;
  // ações de sensor: a instrução vai embaixo do comando; sem sensor, o cartão vira botão
  const sensorOk = s.command === 'shout' ? s.micAvailable : s.motionAvailable;
  const all = s.pieceSet === 'acao';
  const turn = s.pass?.players.find((p) => p.id === s.pass!.current);

  return (
    <main className="game">
      <header className="hud">
        <button className="chip" onClick={onExit} aria-label="Sair">
          ✕
        </button>
        {turn ? (
          <div className="turn" style={{ background: turn.color }}>
            {turn.avatar} {turn.name}
          </div>
        ) : null}
        <div className="score">{s.score}</div>
        {/* o lugar fica, para o placar não mudar de posição; "🏆 0" não aparece */}
        <div className="best">{s.best > 0 ? `🏆 ${s.best}` : ''}</div>
      </header>

      <div className="callout" key={s.commandId}>
        {s.status === 'countin' && <span className="ready">Prepare-se…</span>}
        {cmd && (
          <span className={`cmd cmd-${s.command}`}>
            <span className="cmd-icon">{cmd.icon}</span>
            {cmd.word}
          </span>
        )}
        {cmd?.hint && <span className="cmd-hint">{sensorOk ? cmd.hint : 'Toque no cartão!'}</span>}
      </div>

      <section className={`board ${all ? 'all' : ''}`}>
        {(all ? ALL_ACTIONS : s.pool).map((a) => {
          const p = { onAct: () => input(a), active: s.command === a };
          // modo Ação: peça ainda não liberada fica apagada e não reage ao toque
          const locked = all && !s.pool.includes(a);
          const piece = (() => {
          switch (a) {
            case 'twist':
              return <TwistKnob key={a} onTwist={p.onAct} active={p.active} />;
            case 'bop':
              return <BopButton key={a} onBop={p.onAct} active={p.active} />;
            case 'pull':
              return <PullLever key={a} onPull={p.onAct} active={p.active} />;
            case 'selfie':
              return <SelfieCamera key={a} {...p} />;
            case 'hammer':
              return <HammerNail key={a} {...p} />;
            case 'sing':
              return <SingMic key={a} {...p} />;
            case 'golf':
              return <GolfClub key={a} {...p} />;
            case 'pop':
              return <BalloonPop key={a} {...p} />;
            case 'scrub':
              return <ScrubWindow key={a} {...p} />;
            case 'flick':
              return <FlickPad key={a} {...p} />;
            case 'drink':
            case 'cradle':
            case 'answer':
            case 'saw':
              return (
                <MotionCard key={a} action={a} {...p} progress={s.motionProgress} sensor={s.motionAvailable} />
              );
            case 'shout':
              return <MotionCard key={a} action={a} {...p} progress={s.motionProgress} sensor={s.micAvailable} />;
          }
          })();
          return (
            <div key={a} className={`slot ${locked ? 'locked' : ''}`} aria-disabled={locked || undefined}>
              {piece}
            </div>
          );
        })}
      </section>

      {s.status === 'passing' && s.pass && <PassOverlay pass={s.pass} fail={s.fail} />}

      {s.status === 'over' && s.pass?.ranking && (
        <div className="overlay">
          <div className="card podium">
            <p className="fail">🏆 Venceu</p>
            {s.pass.ranking.map((id, i) => {
              const p = byId(s.pass!, id);
              return (
                <div key={id} className={`podium-row ${i === 0 ? 'first' : ''}`} style={{ borderColor: p.color }}>
                  <span className="podium-pos">{['🥇', '🥈', '🥉', '4º'][i]}</span>
                  <span className="podium-avatar">{p.avatar}</span>
                  <span className="podium-name">{p.name}</span>
                  <span className="podium-pts">
                    {s.pass!.duel ? `${s.pass!.wins[id]} rodadas · ` : ''}
                    {s.pass!.hits[id]} acertos
                  </span>
                </div>
              );
            })}
            {s.newRecord && <p className="new-record">🎉 Novo recorde: {s.score}!</p>}
            <div className="row">
              <button className="big" onClick={() => runner.restart()}>
                Jogar de novo
              </button>
              <button className="chip" onClick={onExit}>
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {s.status === 'over' && s.fail && !s.pass && (
        <div className="overlay">
          <div className="card">
            <p className="fail">
              {FAIL_TEXT[s.fail.reason]}
              {s.fail.reason !== 'early' && s.fail.expected && <strong> {ACTIONS[s.fail.expected].word}</strong>}
            </p>
            <p className="final">{s.score} pontos</p>
            {s.newRecord && <p className="new-record">🎉 Novo recorde!</p>}
            <div className="row">
              <button className="big" onClick={() => runner.restart()}>
                Jogar de novo
              </button>
              <button className="chip" onClick={onExit}>
                Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

const byId = (pass: PassView, id: string): Player => pass.players.find((p) => p.id === id)!;

/** Tela de passagem do Passa!: quem pega o tablet toca em "Pronto!". */
function PassOverlay({ pass, fail }: { pass: PassView; fail: { reason: keyof typeof FAIL_TEXT; expected?: Action } | null }) {
  const next = byId(pass, pass.current);
  const [ready, setReady] = useState(() => performance.now() >= pass.readyAt);
  useEffect(() => {
    const wait = pass.readyAt - performance.now();
    if (wait <= 0) return setReady(true);
    setReady(false);
    const id = window.setTimeout(() => setReady(true), wait);
    return () => clearTimeout(id);
  }, [pass.readyAt]);

  const loser = pass.loser ? byId(pass, pass.loser) : null;
  const winner = pass.winner ? byId(pass, pass.winner) : null;
  const failLine =
    fail && fail.reason !== 'early' && fail.expected ? `${FAIL_TEXT[fail.reason]} ${ACTIONS[fail.expected].word}` : fail ? FAIL_TEXT[fail.reason] : '';

  return (
    <div className="overlay pass-overlay">
      <div className="card pass-card" style={{ borderColor: next.color }}>
        {pass.reason === 'out' && loser && (
          <p className="pass-news">
            {failLine}
            <br />
            <strong>
              {loser.avatar} {loser.name} saiu!
            </strong>
          </p>
        )}
        {pass.reason === 'round' && loser && winner && (
          <>
            <p className="pass-news">
              {failLine}
              <br />
              <strong>
                Rodada de {winner.avatar} {winner.name}!
              </strong>
            </p>
            <p className="pass-score">
              {pass.players.map((p) => `${p.avatar} ${pass.wins[p.id]}`).join('  ×  ')}
            </p>
          </>
        )}
        <p className="pass-title">{pass.reason === 'pass' ? 'Passa para' : 'Vez de'}</p>
        <div className="pass-next" style={{ background: next.color }}>
          {next.avatar}
        </div>
        <p className="pass-name-big">{next.name}!</p>
        <button className="big pass-ready" disabled={!ready} onClick={() => runner.resume()}>
          Pronto!
        </button>
      </div>
    </div>
  );
}
