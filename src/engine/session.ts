import type { Player } from './players';

/** Vitórias de rodada para ganhar a partida com 2 jogadores (melhor de 5). */
export const ROUNDS_TO_WIN = 3;

export type FailOutcome =
  /** 3–4 jogadores: quem errou saiu; o jogo segue com `next`. */
  | { kind: 'out'; out: Player; next: Player }
  /** 2 jogadores: rodada decidida; a próxima começa com o outro jogador (não com quem errou). */
  | { kind: 'round'; winner: Player; loser: Player; next: Player }
  /** Fim da partida. */
  | { kind: 'match'; winner: Player };

/**
 * Controlador do modo Passa! — TypeScript puro, sem relógio.
 * Guarda a ordem, quem está na vez, quem saiu, os acertos de cada um e,
 * com 2 jogadores, o placar de rodadas (melhor de 5).
 */
export class PassSession {
  /** Índice (em `players`) de quem está com o tablet. */
  current = 0;
  readonly out = new Set<string>();
  /** Ordem em que os jogadores saíram (3–4 jogadores). */
  private outOrder: string[] = [];
  readonly hits: Record<string, number> = {};
  readonly wins: Record<string, number> = {};
  round = 1;

  constructor(readonly players: Player[]) {
    for (const p of players) {
      this.hits[p.id] = 0;
      this.wins[p.id] = 0;
    }
  }

  get duel() {
    return this.players.length === 2;
  }

  get player(): Player {
    return this.players[this.current];
  }

  /** Total de acertos da partida (recorde do modo). */
  get total() {
    return Object.values(this.hits).reduce((a, b) => a + b, 0);
  }

  hit() {
    this.hits[this.player.id]++;
  }

  /** Próximo jogador ainda no jogo, sem mudar a vez. */
  private nextAlive(from = this.current): number {
    const n = this.players.length;
    for (let i = 1; i <= n; i++) {
      const j = (from + i) % n;
      if (!this.out.has(this.players[j].id)) return j;
    }
    return from;
  }

  /** Quem recebe o tablet no próximo "Passa!" (sem mudar a vez). */
  get next(): Player {
    return this.players[this.nextAlive()];
  }

  /** "Passa!": a vez vai para o próximo jogador ainda no jogo. */
  pass(): Player {
    this.current = this.nextAlive();
    return this.player;
  }

  /** O jogador da vez errou (peça errada ou tempo esgotado). */
  fail(): FailOutcome {
    const loser = this.player;
    if (this.duel) {
      const winner = this.players[this.nextAlive()];
      this.wins[winner.id]++;
      if (this.wins[winner.id] >= ROUNDS_TO_WIN) return { kind: 'match', winner };
      this.round++;
      // a próxima rodada começa com o próximo jogador, não com quem acabou de errar
      this.current = this.nextAlive();
      return { kind: 'round', winner, loser, next: this.player };
    }
    this.out.add(loser.id);
    this.outOrder.push(loser.id);
    const alive = this.players.filter((p) => !this.out.has(p.id));
    if (alive.length === 1) return { kind: 'match', winner: alive[0] };
    this.current = this.nextAlive();
    return { kind: 'out', out: loser, next: this.player };
  }

  /** Classificação final: vencedor; depois quem saiu por último primeiro (ou, com 2, por vitórias). */
  ranking(winner: Player): Player[] {
    const outRank = (p: Player) => this.outOrder.indexOf(p.id); // maior = saiu depois
    return [...this.players].sort((a, b) => {
      if (a.id === winner.id) return -1;
      if (b.id === winner.id) return 1;
      return this.wins[b.id] - this.wins[a.id] || outRank(b) - outRank(a) || this.hits[b.id] - this.hits[a.id];
    });
  }
}

/** O fim da vez de alguém no Revezamento. */
export type TurnOutcome =
  /** Ainda falta gente: a vez vai para `next` (`done` acabou de jogar). */
  | { kind: 'next'; done: Player; next: Player }
  /** Todos jogaram: fim da partida (a classificação vem de `ranking` e `places`). */
  | { kind: 'match'; done: Player };

/**
 * Controlador do Revezamento (modo-jogo.md, seção 1) — TypeScript puro, sem relógio.
 * Cada pessoa joga uma partida inteira, na sua vez, na ordem da lista; quando todos jogaram,
 * a classificação é pelos pontos de cada um. Não há eliminação no meio.
 */
export class RelaySession {
  /** Índice (em `players`) de quem está jogando. */
  current = 0;
  /** Pontos de cada um (0 até jogar). */
  readonly scores: Record<string, number> = {};

  constructor(readonly players: Player[]) {
    for (const p of players) this.scores[p.id] = 0;
  }

  get player(): Player {
    return this.players[this.current];
  }

  /** Pontos somados de todos (o recorde do modo é do grupo, como no Passa!). */
  get total() {
    return Object.values(this.scores).reduce((a, b) => a + b, 0);
  }

  /** A vez de quem está jogando acabou, com `score` pontos. */
  finish(score: number): TurnOutcome {
    const done = this.player;
    this.scores[done.id] = score;
    if (this.current >= this.players.length - 1) return { kind: 'match', done };
    this.current++;
    return { kind: 'next', done, next: this.player };
  }

  /** Classificação: mais pontos primeiro; no empate, quem jogou antes (a ordem da lista). */
  ranking(): Player[] {
    return [...this.players].sort((a, b) => this.scores[b.id] - this.scores[a.id]);
  }

  /** Lugar de cada um (1 = 1º). Empate divide o lugar: com 5, 5 e 2 pontos, 1º, 1º e 3º. */
  places(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const p of this.players) out[p.id] = 1 + this.players.filter((o) => this.scores[o.id] > this.scores[p.id]).length;
    return out;
  }
}
