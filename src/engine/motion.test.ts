import { describe, expect, it } from 'vitest';
import { AnswerDetector, CradleDetector, DrinkDetector, SawDetector, Vec, Detector } from './motion';
import { ShoutDetector } from './mic';

const rad = (d: number) => (d * Math.PI) / 180;
/** Tablet em pé (gravidade no -Y) inclinado para trás `d` graus (giro no eixo X). */
const pitch = (d: number): Vec => [0, -Math.cos(rad(d)), -Math.sin(rad(d))];
/** Tablet em pé girado `d` graus no plano da tela (giro no eixo Z). */
const roll = (d: number): Vec => [Math.sin(rad(d)), -Math.cos(rad(d)), 0];
const still: Vec = [0, 0, 0];

function play(det: Detector, frames: { grav: Vec; lin?: Vec }[], dt = 16) {
  let last = { progress: 0, done: false };
  frames.forEach((f, i) => {
    if (!last.done) last = det.feed({ t: i * dt, grav: f.grav, lin: f.lin ?? still });
  });
  return last;
}
const repeat = <T,>(x: T, n: number) => Array.from({ length: n }, () => x);

describe('Bebe!', () => {
  it('dispara ao inclinar ≥ 40° e segurar 200 ms', () => {
    const d = new DrinkDetector(pitch(0));
    expect(play(d, [...repeat({ grav: pitch(50) }, 20)]).done).toBe(true);
  });
  it('não dispara com tranco rápido', () => {
    const d = new DrinkDetector(pitch(0));
    expect(play(d, [...repeat({ grav: pitch(50) }, 5), ...repeat({ grav: pitch(0) }, 20)]).done).toBe(false);
  });
  it('não dispara com inclinação pequena', () => {
    expect(play(new DrinkDetector(pitch(0)), repeat({ grav: pitch(25) }, 40)).done).toBe(false);
  });
});

describe('Atende!', () => {
  it('dispara girando no plano da tela', () => {
    expect(play(new AnswerDetector(roll(0)), repeat({ grav: roll(60) }, 20)).done).toBe(true);
  });
  it('ignora inclinar para trás (isso é Bebe!)', () => {
    expect(play(new AnswerDetector(pitch(0)), repeat({ grav: pitch(60) }, 30)).done).toBe(false);
  });
});

describe('Nina!', () => {
  const hold = (d: number, n = 10) => repeat({ grav: roll(d) }, n);

  it('aceita base em m/s² (como vem do sensor), sem exigir vetor unitário', () => {
    const g = roll(0).map((v) => v * 9.81) as Vec;
    expect(play(new CradleDetector(g), [...hold(15), ...hold(-15), ...hold(15)]).done).toBe(true);
  });

  it('dispara com um vai e volta de um lado ao outro', () => {
    expect(play(new CradleDetector(roll(0)), [...hold(15), ...hold(-15), ...hold(15)]).done).toBe(true);
  });
  it('funciona balançando em volta de um centro torto', () => {
    // o comando soou com o tablet reto, mas ele balança entre 25° e 40°
    const r = play(new CradleDetector(roll(0)), [...hold(25), ...hold(40), ...hold(25), ...hold(40)]);
    expect(r.done).toBe(true);
  });
  it('uma inclinação só não basta', () => {
    const r = play(new CradleDetector(roll(0)), hold(30, 40));
    expect(r.done).toBe(false);
  });
  it('ida e volta parcial enche a barra pela metade', () => {
    const r = play(new CradleDetector(roll(0)), [...hold(20), ...hold(5)]);
    expect(r.done).toBe(false);
    expect(r.progress).toBeGreaterThanOrEqual(0.5);
  });
  it('ignora tremidinha da mão', () => {
    const shake = [...hold(3, 3), ...hold(-3, 3)];
    expect(play(new CradleDetector(roll(0)), repeat(shake, 20).flat()).done).toBe(false);
  });
});

describe('Grita!', () => {
  it('dispara com grito mantido por 150 ms', () => {
    const d = new ShoutDetector(0.1, 150);
    let r = d.feed(0, 0.2);
    r = d.feed(100, 0.25);
    expect(r.done).toBe(false);
    expect(d.feed(160, 0.2).done).toBe(true);
  });
  it('ignora estalo curto e fala normal', () => {
    const d = new ShoutDetector(0.1, 150);
    d.feed(0, 0.3);
    d.feed(50, 0.02); // estalo acabou
    expect(d.feed(300, 0.05).done).toBe(false);
  });
});

describe('Serra!', () => {
  const push = (a: number): { grav: Vec; lin: Vec } => ({ grav: pitch(0), lin: [a, 0, 0] });
  it('dispara com vai e vem forte', () => {
    const cycle = [...repeat(push(6), 8), ...repeat(push(-6), 8)];
    expect(play(new SawDetector(), [...cycle, ...cycle, ...cycle]).done).toBe(true);
  });
  it('ignora tremidinha fraca', () => {
    const cycle = [...repeat(push(2), 8), ...repeat(push(-2), 8)];
    expect(play(new SawDetector(), repeat(cycle, 6).flat()).done).toBe(false);
  });
  it('vai e vem lento demais não conta', () => {
    const slow = [...repeat(push(6), 60), ...repeat(push(-6), 60)];
    expect(play(new SawDetector(), [...slow, ...slow, ...slow]).done).toBe(false);
  });
});
