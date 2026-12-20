/**
 * Comemorações da partida (proposta, 7.6 e 7.11): um elogio a cada 5 acertos seguidos, confete a
 * cada 10 pontos e o recorde, quando está perto e quando é batido. Funções puras: o runner marca
 * no snapshot o elogio e o recorde batido; o GameScreen decide o confete e o "faltam N".
 */

/** Acertos seguidos (sem erro no meio) para cada elogio. */
export const PRAISE_EVERY = 5;
/** Pontos para cada confete. */
export const CONFETTI_EVERY = 10;
/** O recorde está "perto" quando faltam até estes pontos... */
export const NEAR_RECORD = 3;
/** ...e só se ele já for deste tamanho (um recorde de 3 não vira aviso no começo da partida). */
export const NEAR_MIN_BEST = 5;

/** Elogios curtos, que servem para criança, adulto e idoso; giram nesta ordem, sem repetir em seguida. */
export const PRAISES = ['Boa!', 'Isso!', 'Uau!', 'Muito bem!', 'Demais!', 'Show!'] as const;

/** O elogio deste acerto (a cada `PRAISE_EVERY` seguidos), ou null. */
export function praiseFor(streak: number): string | null {
  if (streak <= 0 || streak % PRAISE_EVERY !== 0) return null;
  return PRAISES[(streak / PRAISE_EVERY - 1) % PRAISES.length];
}

/** Este placar ganha confete? */
export const confettiAt = (score: number): boolean => score > 0 && score % CONFETTI_EVERY === 0;

/** Quantos pontos faltam para o recorde quando ele está perto (1 a `NEAR_RECORD`); senão, null. */
export function toRecord(score: number, best: number): number | null {
  const left = best - score;
  return best >= NEAR_MIN_BEST && left >= 1 && left <= NEAR_RECORD ? left : null;
}

/** Este acerto passou o recorde? (o primeiro ponto acima dele; sem recorde anterior, não conta) */
export const passedRecord = (score: number, best: number): boolean => best > 0 && score === best + 1;
