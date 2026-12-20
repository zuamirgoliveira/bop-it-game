/**
 * Simulação das 12 figurinhas com o runner de verdade (C2, docs/andamento-correcoes.md): para
 * cada uma, uma conta zerada e uma conta com placar de antes do álbum (recordes, peças
 * aprendidas, estrelas, sem figurinha nenhuma). O robô joga; o teste olha o álbum e o cartão do fim.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_ACTIONS } from './actions';
import { ate, memoria, prepara, robo, type Visao } from './simula';

vi.mock('./audio', async () => (await import('./simula')).audioMock());
vi.mock('./voices', async () => (await import('./simula')).voicesMock());

prepara();
const { Runner } = await import('./runner');
const { loadStickers } = await import('./album');
const { getBest } = await import('./storage');
type R = InstanceType<typeof Runner>;

const ANA = { id: 'ana', name: 'Ana', color: '#e71d36', avatar: '🐼', help: 'nenhuma' as const };

/** Conta com placar de antes do álbum, modesta: recorde de 8 no Clássico, as 3 peças clássicas com ⭐. */
function comPlacar() {
  const classicas = ['bop', 'twist', 'pull'];
  localStorage.setItem(
    'bopit.profiles',
    JSON.stringify([{ ...ANA, best: { vox: 8 }, learned: classicas, stars: classicas }]),
  );
  localStorage.setItem('bopit.profile', 'ana');
}
/** Conta veterana de antes do álbum: recordes de 23 (Clássico) e 41 (Ação), as 15 peças sabidas e com ⭐. */
function veterana() {
  localStorage.setItem(
    'bopit.profiles',
    JSON.stringify([{ ...ANA, best: { vox: 23, acao: 41 }, learned: ALL_ACTIONS, stars: ALL_ACTIONS }]),
  );
  localStorage.setItem('bopit.profile', 'ana');
}
/** Conta zerada, com perfil. */
function zerada() {
  localStorage.setItem('bopit.profiles', JSON.stringify([{ ...ANA, best: {} }]));
  localStorage.setItem('bopit.profile', 'ana');
}

const album = () => loadStickers('ana');
const doFim = (r: R) => r.getSnapshot().stickers.map((s) => s.id);

/** Joga uma partida solo até `n` acertos e erra de propósito no seguinte. */
async function partida(r: R, mode: 'vox' | 'acao', n: number) {
  await r.start(mode, { mic: false });
  const passo = robo(r as unknown as Parameters<typeof robo>[0], { erra: (s: Visao) => s.score >= n });
  await ate(() => r.getSnapshot().status === 'over', passo);
  expect(r.getSnapshot().score).toBe(n);
}

let r: R;
beforeEach(() => {
  (globalThis as Record<string, unknown>).localStorage = memoria();
  r = new Runner();
});
afterEach(() => r.stop());

describe.each([
  ['zerada', zerada],
  ['com placar', comPlacar],
])('conta %s', (nome, conta) => {
  it('Primeiro acerto: um acerto numa partida', async () => {
    conta();
    await partida(r, 'vox', 1);
    expect(album()).toContain('primeiro');
    // com placar, ela já estava colada (de antes do álbum): não aparece como nova no fim
    expect(doFim(r).includes('primeiro')).toBe(nome === 'zerada');
  });

  it('10 seguidos: com 9 não vem; com 10 vem', async () => {
    conta();
    await partida(r, 'vox', 9);
    expect(album()).not.toContain('seguidos10');
    await partida(r, 'vox', 10);
    expect(album()).toContain('seguidos10');
  });

  it('25 seguidos', async () => {
    conta();
    await partida(r, 'vox', 25);
    expect(album()).toContain('seguidos25');
  });

  it('Velocidade 5: no Clássico, aos 20 acertos (4 acelerações)', async () => {
    conta();
    await partida(r, 'vox', 19);
    expect(album()).not.toContain('velocidade5');
    await partida(r, 'vox', 20);
    expect(album()).toContain('velocidade5');
  });

  it('Peça nova: aos 10 pontos no Ação', async () => {
    conta();
    await partida(r, 'acao', 9);
    expect(album()).not.toContain('pecaNova');
    await partida(r, 'acao', 10);
    expect(album()).toContain('pecaNova');
  });

  it('Todas liberadas: aos 120 pontos no Ação', async () => {
    conta();
    await partida(r, 'acao', 119);
    expect(album()).not.toContain('todasPecas');
    await partida(r, 'acao', 120);
    expect(album()).toContain('todasPecas');
  });

  it('Desafio cumprido: 5 acertos no minidesafio', async () => {
    conta();
    await r.startDrill('classico', { mic: false });
    const passo = robo(r as unknown as Parameters<typeof robo>[0]);
    await ate(() => r.getSnapshot().drill?.won === true, passo);
    expect(album()).toContain('desafio');
  });

  it('Turma de 4 e Campeão: Passa! com 4 pessoas', async () => {
    conta();
    // no app, quem entra no Passa! vira perfil quando a partida começa
    const outros = ['bia', 'caio', 'duda'].map((id) => ({ ...ANA, id, name: id }));
    const salvos = JSON.parse(localStorage.getItem('bopit.profiles')!);
    localStorage.setItem('bopit.profiles', JSON.stringify([...salvos, ...outros.map((p) => ({ ...p, best: {} }))]));
    // cada um erra depois de 2 acertos na vez dele, menos a Ana, que nunca erra
    await r.startPass([ANA, ...outros], 'vox', { mic: false });
    const passo = robo(r as unknown as Parameters<typeof robo>[0], {
      erra: (s) => !!s.pass && s.pass.current !== 'ana' && (s.pass.hits[s.pass.current] ?? 0) >= 2,
    });
    await ate(() => r.getSnapshot().status === 'over', passo);
    for (const id of ['ana', 'bia', 'caio', 'duda']) expect(loadStickers(id)).toContain('turma');
    expect(album()).toContain('campeao');
    expect(loadStickers('bia')).not.toContain('campeao');
  });
});

describe('o que depende do que já havia', () => {
  it('Recorde batido, conta zerada: a 1ª partida não dá (não havia recorde); passar o da 1ª dá', async () => {
    zerada();
    await partida(r, 'vox', 3);
    expect(getBest('vox')).toBe(3);
    expect(album()).not.toContain('recorde');
    await partida(r, 'vox', 4);
    expect(album()).toContain('recorde');
  });

  it('Recorde batido, com placar: passar o 8 do Clássico dá', async () => {
    comPlacar();
    await partida(r, 'vox', 8);
    expect(album()).not.toContain('recorde');
    await partida(r, 'vox', 9);
    expect(album()).toContain('recorde');
  });

  it('Sabe as 15, conta zerada: só quando acertar a última das 15 (Ação até 120)', async () => {
    zerada();
    await partida(r, 'acao', 110);
    expect(album()).not.toContain('sabeTodas');
    await partida(r, 'acao', 121);
    expect(album()).toContain('sabeTodas');
  });

  it('a 1ª partida de uma conta zerada diz "Primeiro recorde!" e não dá "Recorde batido" (decisão do dono, 20/12/2026)', async () => {
    zerada();
    await partida(r, 'vox', 3);
    expect(r.getSnapshot()).toMatchObject({ newRecord: true, firstRecord: true });
    expect(album()).not.toContain('recorde');
    // a 2ª, passando os 3, já é "Novo recorde!" e dá a figurinha
    await partida(r, 'vox', 5);
    expect(r.getSnapshot()).toMatchObject({ newRecord: true, firstRecord: false });
    expect(album()).toContain('recorde');
  });
});

describe('figurinhas de antes do álbum (o que a conta já tinha)', () => {
  it('conta veterana: o álbum já abre com o que os dados provam', () => {
    veterana();
    // 41 no Ação: uma peça liberada; 41 com até 3 vidas: uma sequência de pelo menos 14
    expect(album()).toEqual(['primeiro', 'estrela', 'seguidos10', 'pecaNova', 'sabeTodas']);
  });

  it('ficam coladas: a conta guarda, e a partida não as mostra como novas', async () => {
    veterana();
    await partida(r, 'vox', 1);
    expect(doFim(r)).toEqual([]);
    const salvo = JSON.parse(localStorage.getItem('bopit.profiles')!)[0].stickers;
    expect(salvo).toEqual(expect.arrayContaining(['primeiro', 'estrela', 'seguidos10', 'pecaNova', 'sabeTodas']));
  });

  it('conta modesta: só o primeiro acerto e a estrela', () => {
    comPlacar();
    expect(album()).toEqual(['primeiro', 'estrela']);
  });

  it('quem joga sem perfil também (recordes gerais; o do Passa! é do grupo e não conta)', () => {
    localStorage.setItem('bopit.best', JSON.stringify({ passa: 90, acao: 120 }));
    expect(loadStickers('')).toEqual(['primeiro', 'seguidos10', 'pecaNova', 'seguidos25', 'todasPecas']);
  });

  it('conta zerada: nada', () => {
    zerada();
    expect(album()).toEqual([]);
  });

  it('a pessoa sem perfil tem o álbum dela', async () => {
    await partida(r, 'vox', 10);
    expect(loadStickers('')).toEqual(expect.arrayContaining(['primeiro', 'seguidos10']));
    expect(loadStickers('ana')).toEqual([]);
  });
});

