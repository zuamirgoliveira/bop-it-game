import { useState } from 'react';
import type { PieceSet } from '../engine/runner';
import {
  AVATARS, HELP, HELP_ORDER, MAX_PLAYERS, MIN_PLAYERS, Player, loadPlayers, newPlayer, savePlayers,
} from '../engine/players';
import { Emoji } from '../components/a11y';

const SET_KEY = 'bopit.passSet';
function loadSet(): PieceSet {
  try {
    return localStorage.getItem(SET_KEY) === 'acao' ? 'acao' : 'vox';
  } catch {
    return 'vox';
  }
}

/** Passa!: escolher as peças e quem vai jogar (a ordem da lista é a ordem da vez). */
export function PassSetupScreen({
  onStart,
  onExit,
}: {
  onStart: (players: Player[], set: PieceSet) => void;
  onExit: () => void;
}) {
  const [players, setPlayers] = useState<Player[]>(loadPlayers);
  const [set, setSet] = useState<PieceSet>(loadSet);

  const update = (id: string, p: Partial<Player>) =>
    setPlayers((ps) => ps.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const nextAvatar = (pl: Player) => {
    const free = AVATARS.filter((a) => a === pl.avatar || !players.some((o) => o.avatar === a));
    return free[(free.indexOf(pl.avatar) + 1) % free.length];
  };

  const move = (i: number, d: -1 | 1) =>
    setPlayers((ps) => {
      const j = i + d;
      if (j < 0 || j >= ps.length) return ps;
      const c = [...ps];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const start = () => {
    const clean = players.map((p, i) => ({ ...p, name: p.name.trim() || `Jogador ${i + 1}` }));
    savePlayers(clean);
    try {
      localStorage.setItem(SET_KEY, set);
    } catch {
      /* sem armazenamento */
    }
    onStart(clean, set); // dentro do toque: libera o áudio
  };

  return (
    <main className="pass-setup">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Emoji>←</Emoji> Voltar
        </button>
        <h2>
          <Emoji>👥</Emoji> Passa!
        </h2>
        <span />
      </header>

      {/* a lista rola; o "Começar!" fica sempre à vista no rodapé */}
      <div className="pass-body">
        <section className="pass-sets" role="group" aria-label="Peças">
          <button className={`pass-set ${set === 'vox' ? 'on' : ''}`} aria-pressed={set === 'vox'} onClick={() => setSet('vox')}>
            {set === 'vox' && <Check />}
            <Emoji>🗣️</Emoji> Clássico <small>3 peças</small>
          </button>
          <button className={`pass-set ${set === 'acao' ? 'on' : ''}`} aria-pressed={set === 'acao'} onClick={() => setSet('acao')}>
            {set === 'acao' && <Check />}
            <Emoji>⚡</Emoji> Ação <small>todas as peças</small>
          </button>
        </section>

        <ol className="pass-players">
          {players.map((p, i) => (
            <li key={p.id} className="pass-player" style={{ borderColor: p.color }}>
              <div className="pass-row">
                <span className="pass-order">{i + 1}º</span>
                <button className="pass-avatar" style={{ background: p.color }} onClick={() => update(p.id, { avatar: nextAvatar(p) })}
                  aria-label={`Trocar o bicho de ${p.name}`}>
                  {p.avatar}
                </button>
                <input
                  className="pass-name"
                  value={p.name}
                  maxLength={12}
                  onChange={(e) => update(p.id, { name: e.target.value })}
                  aria-label={`Nome do jogador ${i + 1}`}
                />
                <div className="pass-move">
                  <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${p.name}`}>▲</button>
                  <button onClick={() => move(i, 1)} disabled={i === players.length - 1} aria-label={`Descer ${p.name}`}>▼</button>
                </div>
                {players.length > MIN_PLAYERS && (
                  <button className="pass-remove" onClick={() => setPlayers((ps) => ps.filter((x) => x.id !== p.id))}
                    aria-label={`Remover ${p.name}`}>
                    ✕
                  </button>
                )}
              </div>
              <div className="pass-help" role="group" aria-label={`Tempo extra de ${p.name}`}>
                <span className="pass-help-label" aria-hidden="true">
                  Tempo extra
                </span>
                <div className="pass-help-opts">
                  {HELP_ORDER.map((h) => (
                    <button key={h} className={p.help === h ? 'on' : ''} aria-pressed={p.help === h}
                      onClick={() => update(p.id, { help: h })}>
                      {p.help === h && <Check />}
                      {HELP[h].icon && <Emoji>{HELP[h].icon}</Emoji>} {HELP[h].label}
                    </button>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <p className="pass-legend">
          Tempo extra dá mais batidas para cada comando: <Emoji>🐢</Emoji> Bastante, +2 · <Emoji>🐇</Emoji> Um pouco, +1
        </p>
      </div>

      <footer className="pass-foot">
        {players.length < MAX_PLAYERS && (
          <button className="chip pass-add" onClick={() => setPlayers((ps) => [...ps, newPlayer(ps.length, ps)])}>
            <Emoji>＋</Emoji> Jogador
          </button>
        )}
        <button className="big" onClick={start}>
          Começar!
        </button>
      </footer>
    </main>
  );
}

/** Marca da opção escolhida: além da cor, um ✓ (quem não distingue cores também vê). */
function Check() {
  return (
    <span className="check" aria-hidden="true">
      ✓
    </span>
  );
}
