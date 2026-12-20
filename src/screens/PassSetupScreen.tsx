import { useRef, useState } from 'react';
import type { PieceSet } from '../engine/runner';
import {
  AVATARS, MAX_PLAYERS, MIN_PLAYERS, NAME_MAX, Player, activeProfile, loadProfiles, loadRoster, newProfile, saveRoster,
  upsertProfiles,
} from '../engine/players';
import { Emoji } from '../components/a11y';
import { Check, TempoExtra } from '../components/TempoExtra';
import { Icon } from '../components/Icon';
import { tint } from '../look';

const SET_KEY = 'bopit.passSet';
function loadSet(): PieceSet {
  try {
    return localStorage.getItem(SET_KEY) === 'acao' ? 'acao' : 'vox';
  } catch {
    return 'vox';
  }
}

/**
 * Quem jogou da última vez (no Cooperativo, os 2 primeiros). Na primeira, o perfil ativo e os
 * outros salvos; se ainda faltar gente, jogadores novos (viram perfis ao começar).
 */
function initialPlayers(max: number): Player[] {
  const list: Player[] = loadRoster().slice(0, max);
  const saved = loadProfiles();
  if (!list.length) {
    const me = activeProfile();
    for (const p of me ? [me, ...saved.filter((x) => x.id !== me.id)] : saved) {
      if (list.length >= MIN_PLAYERS) break;
      list.push(p);
    }
  }
  while (list.length < MIN_PLAYERS) list.push(newProfile([...saved, ...list]));
  return list;
}

/**
 * Passa!, Revezamento e Cooperativo: escolher as peças e quem vai jogar (a ordem da lista é a ordem
 * da vez; no Cooperativo, o 1º fica do lado de cá do tablet). Os jogadores são perfis: os salvos
 * entram com um toque, e os novos são salvos ao começar. As peças e a escalação ficam para a
 * próxima vez, nos três modos.
 */
export function PassSetupScreen({
  kind,
  onStart,
  onExit,
}: {
  /**
   * `revez`: cada um joga uma partida inteira, na sua vez (o Revezamento). `coop`: 2 pessoas, uma
   * partida só, cada uma com as suas peças (o Cooperativo, só com as peças de toque: sem escolha).
   */
  kind: 'passa' | 'revez' | 'coop';
  onStart: (players: Player[], set: PieceSet) => void;
  onExit: () => void;
}) {
  const coop = kind === 'coop';
  const max = coop ? 2 : MAX_PLAYERS;
  const [players, setPlayers] = useState<Player[]>(() => initialPlayers(max));
  const [set, setSet] = useState<PieceSet>(loadSet);
  const [saved] = useState(loadProfiles);
  /** Perfis salvos que ainda não estão na lista. */
  const others = saved.filter((s) => !players.some((p) => p.id === s.id));
  const full = players.length >= max;
  // no Cooperativo, a lista já começa cheia: para trocar alguém por outro perfil, tira-se um da lista
  // (o "Começar!" espera ter os 2 de novo), como no Passa! com 4
  const ready = players.length >= MIN_PLAYERS;
  const removable = players.length > (coop ? 1 : MIN_PLAYERS);
  const list = useRef<HTMLOListElement>(null);
  /** Põe alguém no fim da lista e rola até ele, para se ver que entrou. */
  const add = (p: Player) => {
    setPlayers((ps) => [...ps, p]);
    requestAnimationFrame(() => list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }));
  };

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
    // os jogadores viram (ou atualizam) perfis, e a escalação fica para a próxima vez (no
    // Cooperativo, os 2 vão para a frente da lista, e quem mais jogava o Passa! continua nela)
    upsertProfiles(clean);
    const ids = clean.map((p) => p.id);
    saveRoster(coop ? [...ids, ...loadRoster().map((p) => p.id).filter((id) => !ids.includes(id))].slice(0, MAX_PLAYERS) : ids);
    if (!coop)
      try {
        localStorage.setItem(SET_KEY, set);
      } catch {
        /* sem armazenamento */
      }
    onStart(clean, coop ? 'acao' : set); // dentro do toque: libera o áudio
  };

  return (
    <main className="pass-setup">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Icon name="voltar" /> Voltar
        </button>
        <h2>
          <Icon name="grupo" /> {coop ? 'Cooperativo' : kind === 'revez' ? 'Revezamento' : 'Passa!'}
        </h2>
        <span />
      </header>

      {/* a lista rola; o "Começar!" fica sempre à vista no rodapé */}
      <div className="pass-body">
        {/* o Passa! já é conhecido (o brinquedo); os outros se explicam numa frase */}
        {kind === 'revez' && (
          <p className="pass-intro">Cada um joga uma partida inteira, na sua vez. No fim, quem fez mais pontos vence.</p>
        )}
        {coop && (
          <p className="pass-intro">
            O tablet fica deitado na mesa, entre os dois. Cada um cuida das suas peças, e o time joga junto. O 1º fica
            deste lado; o 2º, do outro.
          </p>
        )}
        {/* no Cooperativo, só as peças de toque (o tablet fica na mesa): não há o que escolher */}
        {!coop && (
          <section className="pass-sets" role="group" aria-label="Peças">
            <button className={`pass-set ${set === 'vox' ? 'on' : ''}`} aria-pressed={set === 'vox'} onClick={() => setSet('vox')}>
              {set === 'vox' && <Check />}
              <Icon name="classico" /> Clássico <small>3 peças</small>
            </button>
            <button className={`pass-set ${set === 'acao' ? 'on' : ''}`} aria-pressed={set === 'acao'} onClick={() => setSet('acao')}>
              {set === 'acao' && <Check />}
              <Icon name="acao" /> Ação <small>todas as peças</small>
            </button>
          </section>
        )}

        {/* perfis salvos: entram na lista com um toque, sem redigitar o nome */}
        {others.length > 0 && !full && (
          <section className="pass-more" aria-label="Outros jogadores salvos">
            <span className="pass-more-label">Quem mais joga?</span>
            {others.map((o) => (
              <button key={o.id} className="pass-more-chip" style={{ borderColor: tint(o.color) }} onClick={() => add(o)}>
                <Emoji>{o.avatar}</Emoji> {o.name}
              </button>
            ))}
          </section>
        )}

        <ol className="pass-players" ref={list}>
          {players.map((p, i) => (
            <li key={p.id} className="pass-player" style={{ borderColor: tint(p.color) }}>
              <div className="pass-row">
                <span className="pass-order">{i + 1}º</span>
                <button className="pass-avatar" style={{ background: tint(p.color) }} onClick={() => update(p.id, { avatar: nextAvatar(p) })}
                  aria-label={`Trocar o bicho de ${p.name}`}>
                  {p.avatar}
                </button>
                <input
                  className="pass-name"
                  value={p.name}
                  maxLength={NAME_MAX}
                  onChange={(e) => update(p.id, { name: e.target.value })}
                  aria-label={`Nome do jogador ${i + 1}`}
                />
                <div className="pass-move">
                  <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${p.name}`}>▲</button>
                  <button onClick={() => move(i, 1)} disabled={i === players.length - 1} aria-label={`Descer ${p.name}`}>▼</button>
                </div>
                {removable && (
                  <button className="pass-remove" onClick={() => setPlayers((ps) => ps.filter((x) => x.id !== p.id))}
                    aria-label={`Remover ${p.name}`}>
                    <Icon name="fechar" />
                  </button>
                )}
              </div>
              <TempoExtra value={p.help} who={p.name} onChange={(help) => update(p.id, { help })} />
            </li>
          ))}
        </ol>


        <p className="pass-legend">
          Tempo extra dá mais batidas para cada comando: <Icon name="tartaruga" /> Bastante, +2 · <Icon name="coelho" /> Um pouco, +1
        </p>
      </div>

      <footer className="pass-foot">
        {!full && (
          <button className="chip pass-add" onClick={() => add(newProfile([...saved, ...players]))}>
            <Icon name="mais" /> Novo jogador
          </button>
        )}
        <button className="big" onClick={start} disabled={!ready}>
          Começar!
        </button>
      </footer>
    </main>
  );
}
