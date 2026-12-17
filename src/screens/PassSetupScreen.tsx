import { useState } from 'react';
import type { PieceSet } from '../engine/runner';
import {
  AVATARS, HELP, Help, MAX_PLAYERS, MIN_PLAYERS, Player, loadPlayers, newPlayer, savePlayers,
} from '../engine/players';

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
          ← Voltar
        </button>
        <h2>👥 Passa!</h2>
        <span />
      </header>

      <section className="pass-sets" aria-label="Peças">
        <button className={`pass-set ${set === 'vox' ? 'on' : ''}`} onClick={() => setSet('vox')}>
          🗣️ Clássico <small>3 peças</small>
        </button>
        <button className={`pass-set ${set === 'acao' ? 'on' : ''}`} onClick={() => setSet('acao')}>
          ⚡ Ação <small>todas as peças</small>
        </button>
      </section>

      <ol className="pass-players">
        {players.map((p, i) => (
          <li key={p.id} className="pass-player" style={{ borderColor: p.color }}>
            <span className="pass-order">{i + 1}º</span>
            <button className="pass-avatar" style={{ background: p.color }} onClick={() => update(p.id, { avatar: nextAvatar(p) })}
              aria-label="Trocar bicho">
              {p.avatar}
            </button>
            <input
              className="pass-name"
              value={p.name}
              maxLength={12}
              onChange={(e) => update(p.id, { name: e.target.value })}
              aria-label={`Nome do jogador ${i + 1}`}
            />
            <div className="pass-help" role="group" aria-label="Ajuda">
              {(Object.keys(HELP) as Help[]).map((h) => (
                <button key={h} className={p.help === h ? 'on' : ''} onClick={() => update(p.id, { help: h })}
                  title={HELP[h].label}>
                  {HELP[h].icon}
                </button>
              ))}
            </div>
            <div className="pass-move">
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir">▲</button>
              <button onClick={() => move(i, 1)} disabled={i === players.length - 1} aria-label="Descer">▼</button>
            </div>
            {players.length > MIN_PLAYERS && (
              <button className="pass-remove" onClick={() => setPlayers((ps) => ps.filter((x) => x.id !== p.id))}
                aria-label="Remover">
                ✕
              </button>
            )}
          </li>
        ))}
      </ol>

      <p className="pass-legend">
        Ajuda: 🐢 muita (+2 batidas) · 🐇 pouca (+1) · ⚡ sem ajuda
      </p>

      <div className="row">
        {players.length < MAX_PLAYERS && (
          <button className="chip" onClick={() => setPlayers((ps) => [...ps, newPlayer(ps.length, ps)])}>
            ＋ Jogador
          </button>
        )}
        <button className="big" onClick={start}>
          Começar!
        </button>
      </div>
    </main>
  );
}
