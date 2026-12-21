// Capturas de tela da interface, para comparar antes e depois de cada mudança.
//
// Uso:  npm run capturas                     → faz o build e captura todos os cenários
//       node scripts/capturas.mjs menu acao  → só alguns cenários (precisa de dist/ pronto)
//       DIST=/outro/build node scripts/capturas.mjs acao → captura outro build no lugar de dist/
//       TEMA=claro node scripts/capturas.mjs → todos os cenários com um tema gravado (claro,
//         contraste, calmo), para revisar o tema na suíte inteira
// Saída: capturas/<data-hora>/*.png (fora do git).
//
// Sobe `vite preview` e um Chrome headless com perfil novo (o service worker de um perfil
// reaproveitado serviria a versão antiga). Simula toque e sensores pelo protocolo CDP.
// Requer Node 22 (WebSocket nativo) e o Google Chrome (ou CHROME=/caminho/do/navegador).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORTA_APP = 4179;
const DIST = process.env.DIST ?? 'dist';
const PORTA_CDP = 9339;
const URL_APP = `http://127.0.0.1:${PORTA_APP}/`;
// Galaxy Tab A9: 1340 × 800 px físicos; hipótese de DPR 4/3 (confirmar no aparelho).
const DEITADO = [1005, 600];
const EM_PE = [600, 1005];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Armazenamento limpo, mas já passado pelas boas-vindas (senão todo cenário abriria nelas),
// e com o tema de TEMA, se houver (os cenários que gravam configurações próprias o trocam).
const TEMA = process.env.TEMA;
const LIMPAR =
  "localStorage.clear(); localStorage.setItem('bopit.welcomed', 'true')" +
  (TEMA ? `; localStorage.setItem('bopit.settings', JSON.stringify({ theme: ${JSON.stringify(TEMA)} }))` : '');

// O "Jogar junto" está oculto no menu (decisão do dono, 20/12/2026): a chave bopit.junto o mostra
async function abrirJogarJunto(p) {
  await p.eval(`localStorage.setItem('bopit.junto', '1')`);
  await p.ir(URL_APP);
  await p.waitFor(`!!document.querySelector('.together-btn')`, 5000);
  await sleep(300);
}

// Seletores dos cenários: atualize aqui quando a interface mudar.
const SEL = {
  menu: '.menu',
  perfil: '.profile-chip',
  config: '.tool-btn',
  adultos: '.adult-entry',
  comoJoga: '.tune-me',
  gravar: 'texto=Gravar vozes',
  sensores: 'texto=Sensores',
  apagarBate: '[aria-label="Apagar a voz de Bate!"]',
  confirmar: '.confirm-card',
  aprender: '.learn-btn',
  classico: '.mode.vox',
  acao: '.mode.acao',
  passa: '.mode.passa',
  comando: '.callout .cmd',
  revela: '.slot.reveal',
  fim: '.overlay',
  treinar: 'texto=Treinar',
  comecar: 'texto=Começar',
  pronto: 'texto=Pronto',
  maisJogador: '.pass-add',
  podio: '.podium',
  pausar: 'texto=Pausar',
  continuar: 'texto=Continuar',
  sair: 'texto=Sair da partida',
  pausado: '.pause-card',
};
// Placar do time no Cooperativo, lido na página (o texto do placar traz "Pontos: " e o "+1").
const PONTOS = `+(/\\d+/.exec(document.querySelector('.coop-half.side-0 .score')?.textContent ?? '')?.[0] ?? -1)`;
// Onde fazer o gesto de cada ação.
const PECA = {
  bop: '.piece.bop', twist: '.piece.twist .knob', pull: '.piece.pull .handle', selfie: '.camera',
  hammer: '.nail-pad', sing: '.mic', golf: '.piece.golf .green', pop: '.balloon-pad', scrub: '.window',
  flick: '.flick-pad', drink: '.motion-drink .motion-card', cradle: '.motion-cradle .motion-card',
  answer: '.motion-answer .motion-card', saw: '.motion-saw .motion-card', shout: '.motion-shout .motion-card',
};

const CENARIOS = {
  async menu(p, foto) {
    await p.shot(foto('menu'));
    // a logo (3.8): a palavra em SVG, na Fredoka, com o "!" dentro do quadro (o viewBox acaba
    // em 552; na Fredoka, o "!" acaba em 537; numa fonte de reserva, passaria de 580)
    const logo = await p.eval(`(() => {
      const t = document.querySelector('.logo svg[aria-label="Bate!"] text.face');
      if (!t) return 'sem a logo em SVG';
      if (!document.fonts.check('700 20px Fredoka')) return 'a Fredoka não carregou';
      const fim = t.getEndPositionOfChar(t.getNumberOfChars() - 1).x;
      return fim <= 552 ? '' : 'o ! da logo passa do quadro (' + fim.toFixed(1) + ')';
    })()`);
    if (logo) throw new Error(logo);
  },
  // menu de quem já jogou: recordes salvos
  async recordes(p, foto) {
    await p.eval(`localStorage.setItem('bopit.best', JSON.stringify({ vox: 23, acao: 41, passa: 35 }))`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await sleep(300);
    await p.shot(foto('menu-recordes'));
  },
  async config(p, foto) {
    await p.tapSel(SEL.config);
    await sleep(300);
    await p.shot(foto('config'));
  },
  async gravar(p, foto) {
    // uma voz de mentira (silêncio) no Bate!, para testar o apagar
    await p.eval(`new Promise((res, rej) => { const r = indexedDB.open('bopit', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('voices');
      r.onerror = () => rej(r.error);
      r.onsuccess = () => { const t = r.result.transaction('voices', 'readwrite');
        t.objectStore('voices').put({ pcm: new Float32Array(4800), sampleRate: 48000 }, 'bop');
        t.oncomplete = () => { r.result.close(); res(true); }; t.onerror = () => rej(t.error); }; })`);
    // um perfil, para a seção dos nomes
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} }]))`);
    await abrirAdultos(p);
    await p.tapSel(SEL.gravar);
    await sleep(500);
    await p.shot(foto('gravar'));
    if (!(await p.eval(`document.querySelectorAll('.voice-row .voice-word .mini svg').length === 15 && !!document.querySelector('.voice-row.cmd-pass .icon')`)))
      throw new Error('a lista de gravação sem as miniaturas das peças ou sem o ícone do Passa!');
    if (!(await p.eval(`document.querySelector('.voice-row.voice-name')?.textContent.includes('Ana')`)))
      throw new Error('sem a linha do nome da Ana');
    await p.eval(`document.querySelector('.voice-row.voice-name').scrollIntoView({ block: 'center' })`);
    await sleep(200);
    await p.shot(foto('gravar-nomes'));
    await p.eval('scrollTo(0, 0)');
    const aberto = `!!document.querySelector(${JSON.stringify(SEL.confirmar)})`;
    // apagar pede confirmação; o Cancelar mantém a voz
    await p.tapSel(SEL.apagarBate);
    await p.waitFor(aberto, 2000);
    await sleep(200);
    await p.shot(foto('gravar-apagar'));
    await p.tapSel('texto=Cancelar');
    await p.waitFor(`!${aberto}`, 2000);
    // o Voltar do Android fecha a confirmação e fica na tela
    await p.tapSel(SEL.apagarBate);
    await p.waitFor(aberto, 2000);
    await p.eval('history.back()');
    await p.waitFor(`!${aberto}`, 2000);
    if (!(await p.eval(`!!document.querySelector('.record-screen')`))) throw new Error('o Voltar saiu da tela Gravar voz');
    // agora apaga de verdade
    await p.tapSel(SEL.apagarBate);
    await p.waitFor(aberto, 2000);
    await p.tapSel('texto=Apagar');
    await p.waitFor(`document.querySelector('.voice-row.cmd-bop .voice-status')?.textContent.includes('sem gravação')`, 3000);
    // em sequência: a palavra grande, gravar (o microfone falso do Chrome dá um bipe), ouvir, próxima
    await p.tapSel('texto=Gravar em sequência');
    await p.waitFor(`document.querySelector('.seq-step')?.textContent.startsWith('1 de 17')`, 2000);
    await sleep(200);
    await p.shot(foto('gravar-sequencia'));
    await p.tapSel('.seq-rec');
    await p.waitFor(`document.querySelector('.seq-tip')?.textContent.includes('Gravada')`, 8000);
    await sleep(200);
    await p.shot(foto('gravar-sequencia-gravada'));
    await p.tapSel('.seq-foot .big'); // Próxima
    await p.waitFor(`document.querySelector('.seq-step')?.textContent.startsWith('2 de 17')`, 2000);
    // pula até o fim: o último item é o nome da Ana
    for (let i = 2; i < 17; i++) await p.tapSel('.seq-foot .big');
    await p.waitFor(`document.querySelector('.seq-step')?.textContent.startsWith('17 de 17')`, 2000);
    if (!(await p.eval(`document.querySelector('.seq-word').textContent.includes('Ana')`))) throw new Error('o último item não é o nome da Ana');
    await sleep(200);
    await p.shot(foto('gravar-sequencia-nome'));
    // o Voltar sai da sequência e fica na lista, com o Bate! gravado
    await p.eval('history.back()');
    await p.waitFor(`!!document.querySelector('.record-intro')`, 2000);
    if (!(await p.eval(`document.querySelector('.voice-row.cmd-bop .voice-status').textContent.includes('gravada')`)))
      throw new Error('a gravação da sequência não ficou na lista');
    // o Voltar da gravação leva de volta à Área dos adultos
    await p.eval('history.back()');
    await p.waitFor(`!!document.querySelector('.adult')`, 2000);
  },
  // a Área dos adultos só abre segurando 3 s (um toque não abre); lá dentro, os Sensores, que
  // ficam ocultos sem a chave `bopit.tecnico`
  async sensores(p, foto) {
    await p.tapSel(SEL.config);
    await sleep(300);
    const r = await p.rect(SEL.adultos);
    const [x, y] = [r.x + r.w / 2, r.y + r.h / 2];
    await p.tap(x, y);
    await sleep(400);
    if (await p.eval(`!!document.querySelector('.adult')`)) throw new Error('um toque abriu a Área dos adultos');
    await p.toque('touchStart', [[x, y]]);
    await sleep(1500);
    await p.shot(foto('adultos-segurando'));
    await sleep(1800);
    await p.toque('touchEnd', []);
    await p.waitFor(`!!document.querySelector('.adult')`, 2000);
    await sleep(500); // o HoldButton descarta cliques por 400 ms depois de soltar
    await p.shot(foto('adultos'));
    if (await p.eval(`!!document.querySelector('.adult-tech')`)) throw new Error('o cartão Técnico aparece sem bopit.tecnico');
    // com a chave, o cartão volta
    await p.eval(`localStorage.setItem('bopit.tecnico', '1')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 5000);
    await sleep(300);
    await abrirAdultos(p);
    await p.tapSel(SEL.sensores);
    await p.waitFor(`!!document.querySelector('.sensors')`, 2000);
    await sleep(300);
    await p.shot(foto('sensores'));
    // o Voltar dos Sensores leva à Área dos adultos; o seguinte, ao menu
    await p.eval('history.back()');
    await p.waitFor(`!!document.querySelector('.adult')`, 2000);
    await p.eval('history.back()');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 2000);
  },
  // Apagar dados (C7): o cartão é o último da Área dos adultos; escolher (o Continuar só vale com
  // alguma escolha), confirmar segurando 3 s (um toque não apaga) e só sai o que foi escolhido.
  // Os nomes gravados saem com os perfis. O Voltar do Android fecha o diálogo
  async apagarDados(p, foto) {
    const banco = (corpo) => `new Promise((res, rej) => { const r = indexedDB.open('bopit', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('voices');
      r.onerror = () => rej(r.error);
      r.onsuccess = () => { const db = r.result; ${corpo} }; })`;
    const vozes = () => p.eval(banco(`const q = db.transaction('voices').objectStore('voices').getAllKeys();
      q.onsuccess = () => { db.close(); res(q.result.sort()); }; q.onerror = () => rej(q.error);`));
    await p.eval(banco(`const t = db.transaction('voices', 'readwrite'), st = t.objectStore('voices');
      st.put({ pcm: new Float32Array(4800), sampleRate: 48000 }, 'bop');
      st.put({ pcm: new Float32Array(4800), sampleRate: 48000 }, 'name:ana');
      t.oncomplete = () => { db.close(); res(true); }; t.onerror = () => rej(t.error);`));
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: { vox: 12 }, stickers: ['primeiro'], stars: ['bop'], learned: ['bop'] },
      { id: 'leo', name: 'Léo', avatar: '🦊', color: '#3a86ff', help: 'nenhuma', best: {} }]));
      localStorage.setItem('bopit.profile', 'ana');
      localStorage.setItem('bopit.best', JSON.stringify({ vox: 7, passa: 30 }));
      localStorage.setItem('bopit.stickers', JSON.stringify(['primeiro']))`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await sleep(300);
    await abrirAdultos(p);
    if (!(await p.eval(`[...document.querySelectorAll('.adult-card')].at(-1)?.classList.contains('adult-wipe')`)))
      throw new Error('o cartão Apagar dados não é o último da grade');
    const emPe = await p.eval('innerHeight > innerWidth');
    const topo = `(c) => c.getBoundingClientRect().top`;
    if (emPe && !(await p.eval(`(() => { const t = ${topo}; return t(document.querySelector('.adult-wipe')) === Math.max(...[...document.querySelectorAll('.adult-card')].map(t)); })()`)))
      throw new Error('em pé, o cartão Apagar dados não fica embaixo de todos');
    await p.eval(`document.querySelector('.adult-wipe').scrollIntoView({ block: 'center' })`);
    await sleep(200);
    await p.shot(foto('apagar-cartao'));
    const abrir = async () => {
      await p.tapSel('.adult-wipe .settings-item');
      await p.waitFor(`!!document.querySelector('.wipe-card')`, 2000);
      await sleep(200);
    };
    const titulo = (t) => `document.querySelector('#wipe-title')?.textContent.includes(${JSON.stringify(t)})`;
    const segurar = async () => {
      const r = await p.rect('.wipe-card .btn-danger');
      await p.toque('touchStart', [[r.x + r.w / 2, r.y + r.h / 2]]);
      await sleep(3300);
      await p.toque('touchEnd', []);
      await p.waitFor(titulo('Pronto'), 3000);
      await sleep(500); // o HoldButton descarta cliques por 400 ms depois de soltar
    };
    await abrir();
    const continuar = `document.querySelector('.wipe-card .btn-danger')`;
    if (!(await p.eval(`${continuar}.disabled`))) throw new Error('o Continuar vale sem nada escolhido');
    await p.tapSel('.wipe-opts button:nth-child(2)');
    await p.tapSel('.wipe-opts button:nth-child(3)');
    if ((await p.eval(`document.querySelectorAll('.wipe-opts [aria-checked="true"]').length`)) !== 2) throw new Error('as escolhas não ficaram marcadas');
    if (await p.eval(`${continuar}.disabled`)) throw new Error('o Continuar não valeu com duas escolhas');
    await p.shot(foto('apagar-escolher'));
    await cabeNaTela(p, '.wipe-card');
    await p.tapSel('.wipe-card .btn-danger');
    await p.waitFor(titulo('Tem certeza'), 2000);
    if ((await p.eval(`document.querySelectorAll('.wipe-list li').length`)) !== 2) throw new Error('a confirmação não lista as duas escolhas');
    await p.shot(foto('apagar-confirmar'));
    await cabeNaTela(p, '.wipe-card');
    // um toque no Apagar não apaga; o Voltar volta às escolhas, que ficam
    await p.tapSel('.wipe-card .btn-danger');
    await sleep(400);
    if ((await p.eval(`JSON.parse(localStorage.getItem('bopit.profiles')).length`)) !== 2) throw new Error('um toque no Apagar apagou');
    await p.tapSel('.wipe-card .btn2');
    await p.waitFor(titulo('Apagar dados'), 2000);
    if ((await p.eval(`document.querySelectorAll('.wipe-opts [aria-checked="true"]').length`)) !== 2) throw new Error('o Voltar perdeu as escolhas');
    await p.tapSel('.wipe-card .btn-danger');
    await p.waitFor(titulo('Tem certeza'), 2000);
    await segurar();
    await p.shot(foto('apagar-pronto'));
    const est = await p.eval(`({ perfis: JSON.parse(localStorage.getItem('bopit.profiles')), best: JSON.parse(localStorage.getItem('bopit.best')),
      figurinhas: JSON.parse(localStorage.getItem('bopit.stickers')), ativo: localStorage.getItem('bopit.profile') })`);
    if (est.perfis.length || Object.keys(est.best).length || est.figurinhas.length || est.ativo)
      throw new Error(`perfis e pontuação não saíram: ${JSON.stringify(est)}`);
    // as vozes não foram escolhidas: fica a do Bate!, e o nome da Ana sai com o perfil
    if (JSON.stringify(await vozes()) !== '["bop"]') throw new Error(`vozes depois de apagar os perfis: ${JSON.stringify(await vozes())}`);
    await p.tapSel('.wipe-card .big');
    await p.waitFor(`!document.querySelector('.wipe-card')`, 2000);
    if (!(await p.eval(`!!document.querySelector('.adult-empty')`))) throw new Error('a lista de perfis não foi relida');
    // o Voltar do Android fecha o diálogo, sem sair da Área dos adultos
    await abrir();
    await p.eval('history.back()');
    await p.waitFor(`!document.querySelector('.wipe-card')`, 2000);
    if (!(await p.eval(`!!document.querySelector('.adult')`))) throw new Error('o Voltar saiu da Área dos adultos');
    // só as vozes
    await abrir();
    await p.tapSel('.wipe-opts button:nth-child(1)');
    await p.tapSel('.wipe-card .btn-danger');
    await p.waitFor(titulo('Tem certeza'), 2000);
    await segurar();
    if ((await vozes()).length) throw new Error(`as vozes não saíram: ${JSON.stringify(await vozes())}`);
    await p.tapSel('.wipe-card .big');
    await p.waitFor(`!document.querySelector('.wipe-card')`, 2000);
  },
  // acertar o ritmo: 4 batidas para escutar, 8 para tocar junto; o atraso medido fica gravado
  async ritmoToque(p, foto) {
    await abrirAdultos(p);
    await p.tapSel('texto=Acertar o ritmo');
    await p.waitFor(`!!document.querySelector('.cal-card')`, 2000);
    await sleep(200);
    await p.shot(foto('ritmo-toque'));
    await p.tapSel('texto=Começar');
    await p.waitFor(`document.querySelector('.cal-count')?.textContent === '2'`, 5000);
    await p.shot(foto('ritmo-toque-escuta'));
    // "Agora!" aparece quando a primeira batida de tocar é ouvida: daí, um toque a cada batida
    await p.waitFor(`!!document.querySelector('.cal-now')`, 5000);
    const r = await p.rect('.cal-pad');
    const [x, y] = [r.x + r.w / 2, r.y + r.h / 2];
    const t0 = Date.now();
    for (let i = 0; i < 8; i++) {
      const falta = t0 + (i * 60000) / 90 - Date.now();
      if (falta > 0) await sleep(falta);
      await p.tap(x, y);
      if (i === 4) await p.shot(foto('ritmo-toque-tocando'));
    }
    await p.waitFor(`!!document.querySelector('.cal-result')`, 3000);
    await sleep(200);
    await p.shot(foto('ritmo-toque-resultado'));
    const ms = await p.eval(`Number(document.querySelector('.cal-value strong')?.textContent.match(/-?\\d+/)?.[0])`);
    if (!Number.isFinite(ms) || ms < -100 || ms > 300) throw new Error(`atraso medido: ${ms}`);
    await p.tapSel('texto=Usar este');
    await p.waitFor(`!document.querySelector('.cal-card')`, 2000);
    const salvo = await p.eval(`JSON.parse(localStorage.getItem('bopit.settings') || '{}').latencyMs`);
    if (salvo !== ms) throw new Error(`atraso gravado: ${salvo}; medido: ${ms}`);
    if (!(await p.eval(`document.querySelector('.adult').textContent.includes('atraso: ${ms} ms')`)))
      throw new Error('o ajuste fino não mostra o atraso medido');
    // sem tocar nada, não mede; o Voltar fecha o diálogo e fica na Área dos adultos
    await p.tapSel('texto=Acertar o ritmo');
    await p.waitFor(`!!document.querySelector('.cal-card')`, 2000);
    await p.tapSel('texto=Começar');
    await p.waitFor(`!!document.querySelector('.cal-result')`, 15000);
    if (!(await p.eval(`document.querySelector('.cal-result').textContent.includes('Não deu para medir')`)))
      throw new Error('sem toques, a calibração mediu algo');
    await p.eval('history.back()');
    await p.waitFor(`!document.querySelector('.cal-card') && !!document.querySelector('.adult')`, 2000);
  },
  // relatório local: a partida fica no perfil de quem jogou; frases, tabela, zerar
  async relatorio(p, foto) {
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} },
      { id: 'leo', name: 'Léo', avatar: '🦊', color: '#3a86ff', help: 'muita', best: {} }]));
      localStorage.setItem('bopit.profile', 'ana');
      localStorage.setItem('bopit.stats', JSON.stringify({ leo: { since: '2026-12-01', games: 4, helps: { tempoExtra: 4 },
        pieces: { bop: { hits: 9, timeout: 1, reactMs: 4500, reactN: 9 },
          twist: { hits: 5, wrong: 3, instead: { pull: 3 }, reactMs: 3500, reactN: 5 },
          hammer: { hits: 2, timeout: 2, reactMs: 1800, reactN: 2 }, saw: { timeout: 2 },
          golf: { hits: 3, reactMs: 5400, reactN: 3 } },
        lessons: { golf: { open: 3, done: 1 } } } }))`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    // uma partida da Ana: acerta o Bate! e erra o comando seguinte
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await jogar(p);
    await proximoComando(p);
    await errar(p);
    await p.waitFor(`!!document.querySelector('.end-card')`, 6000);
    const ana = await p.eval(`JSON.parse(localStorage.getItem('bopit.stats')).ana`);
    const erros = Object.values(ana?.pieces ?? {}).reduce((n, x) => n + x.early + x.wrong + x.timeout, 0);
    if (ana?.games !== 1 || ana.pieces.bop?.hits !== 1 || erros !== 1) throw new Error(`partida da Ana no relatório: ${JSON.stringify(ana)}`);
    await p.eval('history.back()'); // fim de jogo → menu
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    await abrirAdultos(p);
    await p.tapSel('texto=Relatório');
    await p.waitFor(`!!document.querySelector('.report-card')`, 2000);
    if (!(await p.eval(`document.querySelector('.report-summary')?.textContent.includes('1 partida')`)))
      throw new Error('o relatório não abriu na Ana, com 1 partida');
    await sleep(200);
    await p.shot(foto('relatorio-ana'));
    // Léo: as frases e a tabela
    await p.tapSel('[aria-labelledby="report-who"] button:nth-child(2)');
    await p.waitFor(`document.querySelector('.report-highlights')?.textContent.includes('Martela! causa 40% dos erros por tempo.')`, 2000);
    const frases = await p.eval(`[...document.querySelectorAll('.report-highlights li')].map((li) => li.textContent)`);
    for (const f of ['Quando o jogo pede Gira!, toca Puxa! (3 vezes).', 'Reação mais lenta: Tacada!, 1,8 s em média.', 'Lição deixada antes da ⭐: Tacada! (2 vezes).'])
      if (!frases.includes(f)) throw new Error(`falta a frase "${f}": ${JSON.stringify(frases)}`);
    if ((await p.eval(`document.querySelectorAll('.report-table tbody tr').length`)) !== 5) throw new Error('a tabela não tem as 5 peças do Léo');
    await sleep(200);
    await p.shot(foto('relatorio'));
    // zerar o do Léo (segurando): o da Ana fica. Deitado, o cartão rola até o rodapé
    await p.eval(`document.querySelector('.report-card .btn-danger').scrollIntoView({ block: 'center' })`);
    await sleep(200);
    const r = await p.rect('.report-card .btn-danger');
    await p.toque('touchStart', [[r.x + r.w / 2, r.y + r.h / 2]]);
    await sleep(2300);
    await p.toque('touchEnd', []);
    await p.waitFor(`!!document.querySelector('.report-empty')`, 2000);
    const resto = await p.eval(`Object.keys(JSON.parse(localStorage.getItem('bopit.stats')))`);
    if (resto.join() !== 'ana') throw new Error(`depois de zerar o Léo: ${resto}`);
    // o Voltar fecha o relatório e fica na Área dos adultos
    await sleep(500);
    await p.eval('history.back()');
    await p.waitFor(`!document.querySelector('.report-card') && !!document.querySelector('.adult')`, 2000);
  },
  // Área dos adultos: som e vozes, perfis (editar e criar sem trocar quem joga), sensores
  async adultos(p, foto) {
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'muita', best: {},
        tune: { startBpm: 70, maxBpm: 110, accel: 'devagar', earlyOk: true, glow: 'sempre', timeBar: false } },
      { id: 'vo', name: 'Vovó Lia', avatar: '🐧', color: '#8ac926', help: 'pouca', best: {} },
      { id: 'leo', name: 'Léo', avatar: '🦊', color: '#3a86ff', help: 'nenhuma', best: {},
        tune: { startBpm: 100, maxBpm: 160, accel: 'normal', earlyOk: false, glow: 'nunca' } }]));
      localStorage.setItem('bopit.profile', 'ana')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    // nos Ajustes, com perfil: "Como Ana joga" e a entrada da Área dos adultos
    await p.tapSel(SEL.config);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.comoJoga)})`, 2000);
    await sleep(200);
    await p.shot(foto('config-perfil'));
    await p.tapSel('[aria-label="Fechar"]');
    await p.waitFor(`!document.querySelector('.overlay')`, 2000);
    // o "Quem vai jogar?" só escolhe e cria: editar fica na Área dos adultos
    await p.tapSel(SEL.perfil);
    await p.waitFor(`!!document.querySelector('.profiles-card')`, 2000);
    if (await p.eval(`!!document.querySelector('.profiles-card [aria-label^="Editar"]')`)) throw new Error('o "Quem vai jogar?" ainda edita');
    await p.tapSel('[aria-label="Fechar"]');
    await p.waitFor(`!document.querySelector('.overlay')`, 2000);
    await abrirAdultos(p);
    await p.shot(foto('adultos'));
    await cabeNaTela(p, '.adult-card');
    // editar outro perfil (não o de quem joga)
    await p.tapSel('[aria-label="Editar Léo"]');
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await sleep(200);
    await p.shot(foto('adultos-editar'));
    // o Voltar fecha o editor e fica na Área dos adultos
    await p.eval('history.back()');
    await p.waitFor(`!document.querySelector('.profile-editor') && !!document.querySelector('.adult')`, 2000);
    // perfil novo: entra na lista, mas não troca quem joga
    await p.tapSel('texto=Novo perfil');
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await p.tapSel('.editor-name input');
    await p.eval(`document.querySelector('.editor-name input').select()`);
    await p.send('Input.insertText', { text: 'Bia' });
    await p.tapSel('.profile-editor .editor-foot .big');
    await p.waitFor(`!document.querySelector('.profile-editor') && document.querySelector('.adult-profiles').textContent.includes('Bia')`, 2000);
    if ((await p.eval(`localStorage.getItem('bopit.profile')`)) !== 'ana') throw new Error('o perfil novo da Área dos adultos trocou quem joga');
    // volumes por cima da tela; o Voltar fecha só o diálogo
    await p.tapSel('texto=Volumes e voz');
    await p.waitFor(`!!document.querySelector('.sound-card')`, 2000);
    await p.eval('history.back()');
    await p.waitFor(`!document.querySelector('.sound-card') && !!document.querySelector('.adult')`, 2000);
    // em pé: uma coluna, rolando se precisar
    await p.tela(EM_PE);
    await sleep(400);
    await p.shot(foto('adultos-em-pe'));
    await p.tapSel('texto=Voltar');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 2000);
    await sleep(300);
    if (await p.eval('!!history.state?.bate')) throw new Error('entrada do Voltar sobrou no histórico');
  },
  // Aprender como trilha: as 15 lições em grupos, sem rolar; 3 acertos = ⭐; Próxima ▶;
  // dica de segurança nas lições de sensor; ⭐ N de 15 no botão do menu
  async aprender(p, foto) {
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await sleep(500);
    await cabeNaTela(p, '.tut-chip, .tut-word, .tut-piece, .tut-foot');
    await p.shot(foto('aprender'));
    // a miniatura da peça (3.3, parte 3) em cada chip e no título da lição
    const minis = await p.eval(`[...document.querySelectorAll('.tut-chip')].filter((c) => c.querySelector('.mini svg path, .mini svg circle')).length`);
    if (minis !== 15) throw new Error(`miniatura em ${minis} de 15 chips`);
    if (!(await p.eval(`!!document.querySelector('.tut-word .mini.cmd-bop svg')`))) throw new Error('sem a miniatura no título da lição');
    for (let i = 0; i < 3; i++) {
      await p.tapSel(PECA.bop);
      await sleep(250);
    }
    await p.waitFor(`!!document.querySelector('.tut-done')`, 2000);
    if (!(await p.eval(`!!document.querySelector('.tut-chip.cmd-bop .tut-star')`))) throw new Error('sem a ⭐ no chip do Bate!');
    // relatório: a visita à lição e a ⭐ ficam registradas (sem perfil: chave '')
    const licao = await p.eval(`JSON.parse(localStorage.getItem('bopit.stats') || '{}')['']?.lessons?.bop`);
    if (licao?.open !== 1 || licao?.done !== 1) throw new Error(`lição do Bate! no relatório: ${JSON.stringify(licao)}`);
    if (!(await p.eval(`JSON.parse(localStorage.getItem('bopit.stars') || '[]').includes('bop')`)))
      throw new Error('a ⭐ não ficou guardada');
    await sleep(300);
    await p.shot(foto('aprender-estrela'));
    await p.tapSel('.tut-next');
    await p.waitFor(`!!document.querySelector('.tut-chip.cmd-twist.on')`, 2000);
    await p.tapSel('.tut-chip.cmd-drink');
    await p.waitFor(`!!document.querySelector('.tut-safety')`, 2000);
    await sleep(800);
    await cabeNaTela(p, '.tut-chip, .tut-word, .tut-safety, .tut-warn, .tut-piece, .tut-foot');
    await p.shot(foto('aprender-sensor'));
    await p.tapSel('texto=Voltar');
    await p.waitFor(`!!document.querySelector('.learn-stars')`, 3000);
    const menu = await p.eval(`document.querySelector('.learn-stars').textContent`);
    if (!menu.includes('1 de 15')) throw new Error(`estrelas no menu: "${menu}"`);
    await p.shot(foto('aprender-menu'));
  },
  // volumes separados, som suave e velocidade da voz: valem na hora e ficam guardados
  async som(p, foto) {
    await abrirAdultos(p);
    await p.tapSel('texto=Volumes e voz');
    await p.waitFor(`!!document.querySelector('.sound-card')`, 2000);
    await sleep(300);
    const rola = await p.eval(`(() => { const c = document.querySelector('.sound-card'); return c.scrollHeight > c.clientHeight + 1; })()`);
    if (rola) throw new Error('o diálogo de volumes rola');
    await p.tapSel('[aria-labelledby="sound-music"] button:nth-child(2)'); // Baixa
    await p.tapSel('[aria-labelledby="sound-soft"] button:nth-child(2)'); // Suave
    await p.tapSel('[aria-labelledby="sound-rate"] button:nth-child(1)'); // Devagar
    await p.tapSel('texto=Testar');
    await sleep(300);
    const s = await p.eval(`JSON.parse(localStorage.getItem('bopit.settings') || '{}')`);
    if (s.music !== 1 || s.soft !== true || s.voiceRate !== 'devagar') throw new Error(`configurações: ${JSON.stringify(s)}`);
    await p.shot(foto('som'));
    await p.tapSel('.sound-card .big');
    await p.waitFor(`!document.querySelector('.sound-card') && !!document.querySelector('.adult')`, 2000);
  },
  // primeira abertura: "Quem vai jogar?" e a primeira lição; quem já jogava não vê a tela
  async boasVindas(p, foto) {
    await p.eval('localStorage.clear()');
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector('.welcome')`, 3000);
    await sleep(300);
    await p.shot(foto('boas-vindas'));
    await p.tapSel('texto=Criar um perfil');
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await p.tapSel('.editor-name input');
    await p.eval(`document.querySelector('.editor-name input').select()`);
    await p.send('Input.insertText', { text: 'Bia' });
    await p.tapSel('texto=Pronto');
    await p.waitFor(`!!document.querySelector('.tut-chip.cmd-bop.on') && !document.querySelector('.profile-editor')`, 3000);
    const salvo = await p.eval(`({ ativo: localStorage.getItem('bopit.profile'), visto: localStorage.getItem('bopit.welcomed'),
      nome: JSON.parse(localStorage.getItem('bopit.profiles') || '[]')[0]?.name })`);
    if (salvo.nome !== 'Bia' || !salvo.ativo || !salvo.visto) throw new Error(`perfil das boas-vindas: ${JSON.stringify(salvo)}`);
    await sleep(500);
    await p.shot(foto('boas-vindas-licao'));
    await p.tapSel('texto=Voltar');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    await sleep(300);
    if (!(await p.eval(`document.querySelector(${JSON.stringify(SEL.perfil)}).textContent.includes('Bia')`)))
      throw new Error('o perfil das boas-vindas não ficou ativo');
    if (await p.eval('!!history.state?.bate')) throw new Error('entrada do Voltar sobrou no histórico');
    // de novo, sem perfil; e quem já jogava (alguma chave bopit.*) vai direto ao menu
    await p.eval('localStorage.clear()');
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector('.welcome')`, 3000);
    await p.tapSel('texto=Jogar sem perfil');
    await p.waitFor(`!!document.querySelector('.tut-chip.cmd-bop.on')`, 3000);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    await p.eval(`localStorage.clear(); localStorage.setItem('bopit.best', '{"vox":7}')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
  },
  // minidesafio no fim de cada grupo do Aprender: 5 seguidos a 60 BPM, sem recorde; erro = "Quase!"
  async desafio(p, foto) {
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await p.tapSel('.tut-chip.cmd-pull');
    await sleep(300);
    await p.tapSel('texto=Desafio');
    for (let i = 0; i < 5; i++) {
      await proximoComando(p);
      await sleep(150);
      if (i === 1) await p.shot(foto('desafio-classico'));
      if (!(await jogar(p))) throw new Error('comando sem gesto conhecido');
    }
    // o cartão espera o dedo sair (WIN_REVEAL_MS): o último acerto pode ser um Bate!, que vale ao
    // encostar, e o dedo, ao subir, tocaria o botão do cartão que estivesse ali
    if (await p.eval(`!!document.querySelector('.drill-card')`)) throw new Error('o cartão do desafio apareceu debaixo do dedo');
    await p.waitFor(`!!document.querySelector('.drill-card .drill-title')`, 3000);
    // comemorações (3.5): confete na vitória; o elogio dos 5 seguidos não vem no minidesafio
    if (!(await p.eval(`!!document.querySelector('.drill-title .cheer-confetti')`))) throw new Error('desafio cumprido sem confete');
    if (await p.eval(`!!document.querySelector('.callout .speedup.praise, .callout .praise-word')`)) throw new Error('elogio no minidesafio');
    const best = await p.eval(`localStorage.getItem('bopit.best')`);
    if (best && JSON.parse(best).vox) throw new Error(`o minidesafio virou recorde: ${best}`);
    await sleep(400);
    await p.shot(foto('desafio-vitoria'));
    await p.tapSel('texto=Continuar aprendendo');
    await p.waitFor(`!!document.querySelector('.tut-chip.cmd-selfie.on')`, 3000);
    // grupo Tocar: tabuleiro só com as 4 peças; um erro de propósito
    await p.tapSel('.tut-chip.cmd-sing');
    await sleep(300);
    await p.tapSel('texto=Desafio');
    await p.waitFor(`!!document.querySelector('.board.drill')`, 3000);
    await proximoComando(p);
    await sleep(150);
    await cabeNaTela(p, '.board.drill .piece');
    await p.shot(foto('desafio-tocar'));
    const pedido = await p.eval(`[...document.querySelector(${JSON.stringify(SEL.comando)}).classList].find((c) => c.startsWith('cmd-')).slice(4)`);
    if (pedido === 'selfie') {
      const r = await p.rect(PECA.hammer);
      for (let i = 0; i < 2; i++) {
        await p.tap(r.x + r.w / 2, r.y + r.h / 2);
        await sleep(110);
      }
    } else await p.tapSel(PECA.selfie);
    await p.waitFor(`!!document.querySelector('.drill-card .again')`, 4000);
    await sleep(300);
    await p.shot(foto('desafio-quase'));
    await p.tapSel('texto=Tentar de novo');
    await p.waitFor(`!document.querySelector('.drill-card')`, 2000);
    await p.tapSel(SEL.pausar);
    await p.tapSel('texto=Sair do desafio');
    await p.waitFor(`!!document.querySelector('.tut-chip.cmd-sing.on')`, 3000);
  },
  // Aprender com perfil: "Não dá agora? Trocar por toque" muda o perfil (sem mexer o tablet),
  // o cartão vira botão e a ⭐ fica no perfil
  async aprenderPerfil(p, foto) {
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'vo', name: 'Vó Lia', avatar: '🐢', color: '#2ec4b6', help: 'muita', best: {} }]));
      localStorage.setItem('bopit.profile', 'vo')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await p.tapSel('.tut-chip.cmd-saw');
    await p.waitFor(`!!document.querySelector('.tut-safety .chip')`, 2000);
    await sleep(500);
    await p.shot(foto('aprender-perfil-sensor'));
    await p.tapSel('.tut-safety .chip');
    await p.waitFor(`!!document.querySelector('.tut-note')`, 2000);
    const vo = await p.eval(`JSON.parse(localStorage.getItem('bopit.profiles')).find((x) => x.id === 'vo')`);
    if (vo.tune?.touchOnly !== true) throw new Error('o perfil não ficou "sem mexer o tablet"');
    if (!(await p.eval(`!!document.querySelector('.motion-card.tap')`))) throw new Error('o cartão não virou botão');
    for (let i = 0; i < 3; i++) {
      await p.tapSel(PECA.saw);
      await sleep(250);
    }
    await p.waitFor(`!!document.querySelector('.tut-done')`, 2000);
    const depois = await p.eval(`({ perfil: JSON.parse(localStorage.getItem('bopit.profiles')).find((x) => x.id === 'vo').stars,
      convidado: localStorage.getItem('bopit.stars') })`);
    if (!depois.perfil?.includes('saw') || depois.convidado) throw new Error(`⭐ fora do perfil: ${JSON.stringify(depois)}`);
    await sleep(300);
    await p.shot(foto('aprender-perfil-toque'));
  },
  async classico(p, foto) {
    await p.tapSel(SEL.classico);
    await sleep(700);
    await p.shot(foto('classico-contagem'));
    await proximoComando(p);
    await sleep(150);
    await p.shot(foto('classico-comando'));
    if (!(await p.eval(`(() => { const c = document.querySelector(${JSON.stringify(SEL.comando)});
      const k = [...c.classList].find((x) => x.startsWith('cmd-')); return !!c.querySelector('.mini.' + k + ' svg'); })()`)))
      throw new Error('o comando não tem a miniatura da peça pedida');
    await jogar(p);
    await sleep(200);
    await p.shot(foto('classico-acerto'));
    // o 5º acerto acelera
    for (let i = 0; i < 4; i++) {
      await proximoComando(p);
      await jogar(p);
    }
    await sleep(300);
    await p.shot(foto('classico-mais-rapido'));
    // sem tocar: perde por tempo; antes do cartão, a peça certa aparece ("Era esta!")
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.revela)})`, 15000);
    await sleep(300);
    await p.shot(foto('classico-revela'));
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.fim)})`, 5000);
    await sleep(500);
    await p.shot(foto('classico-fim'));
  },
  // pré-permissão do microfone: com o Android ainda por perguntar, o Ação explica antes;
  // o Voltar fecha a explicação, "Jogar sem microfone" nem pede o microfone e "Continuar"
  // pede; permitido, a explicação some. No Aprender, a lição do Grita! espera o toque.
  // A interface falsa do Chrome de teste diz sempre "permitido": a permissão é simulada na
  // página, como no Android ("perguntar" até o primeiro pedido aceito).
  async microfone(p, foto) {
    const estado = `navigator.permissions.query({ name: 'microphone' }).then((s) => s.state)`;
    const explicacao = `!!document.querySelector('.mic-intro')`;
    const menu = `!!document.querySelector(${JSON.stringify(SEL.menu)})`;
    const comando = `!!document.querySelector(${JSON.stringify(SEL.comando)})`;
    const sair = async () => {
      await p.tapSel(SEL.pausar);
      await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.pausado)})`, 3000);
      await p.tapSel(SEL.sair);
      await p.waitFor(menu, 3000);
      await sleep(300);
    };
    // a cada carregamento: permissão em "perguntar" e contagem dos pedidos (getUserMedia)
    await p.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.__mic = 0; (() => {
        const md = navigator.mediaDevices; if (!md) return;
        let state = 'prompt';
        const vistos = new Set();
        const consultar = navigator.permissions.query.bind(navigator.permissions);
        navigator.permissions.query = (d) => {
          if (d?.name !== 'microphone') return consultar(d);
          const st = new EventTarget();
          Object.defineProperty(st, 'state', { get: () => state });
          vistos.add(st);
          return Promise.resolve(st);
        };
        const pedir = md.getUserMedia.bind(md);
        md.getUserMedia = (c) => {
          window.__mic++;
          const r = pedir(c);
          r.then(() => { state = 'granted'; vistos.forEach((st) => st.dispatchEvent(new Event('change'))); }, () => {});
          return r;
        };
      })();`,
    });
    await p.ir(URL_APP);
    await p.waitFor(menu);
    const st = await p.eval(estado);
    if (st !== 'prompt') throw new Error(`a permissão não ficou em "perguntar" (${st})`);
    await sleep(300);
    await p.tapSel(SEL.acao);
    await p.waitFor(explicacao, 3000);
    await sleep(300);
    if (await p.eval(`!!document.querySelector('.board')`)) throw new Error('a partida começou antes da explicação');
    await cabeNaTela(p, '.mic-intro button');
    await p.shot(foto('microfone-explicacao'));
    await p.eval('history.back()'); // o Voltar do Android fecha a explicação
    await p.waitFor(`!(${explicacao})`, 2000);
    if (!(await p.eval(menu))) throw new Error('o Voltar na explicação saiu do menu');
    await sleep(300);
    await p.tapSel(SEL.acao);
    await p.waitFor(explicacao, 3000);
    await sleep(200);
    await p.tapSel('.mic-intro .btn2'); // Jogar sem microfone
    await p.waitFor(comando, 10000);
    await sleep(800);
    if (await p.eval('window.__mic')) throw new Error('pediu o microfone depois de "Jogar sem microfone"');
    await sair();
    // o Android ainda não perguntou: a explicação volta; "Continuar" pede o microfone
    await p.tapSel(SEL.acao);
    await p.waitFor(explicacao, 3000);
    await sleep(200);
    await p.tapSel('.mic-intro .big');
    await p.waitFor('window.__mic > 0', 5000);
    await p.waitFor(comando, 10000);
    // permitido no Android: de volta ao menu, o Ação começa direto
    if ((await p.eval(estado)) !== 'granted') throw new Error('o pedido aceito não mudou a permissão');
    await sair();
    await p.tapSel(SEL.acao);
    await p.waitFor(comando, 10000);
    if (await p.eval(explicacao)) throw new Error('a explicação apareceu com o microfone já permitido');
    await sair();
    // Aprender (página nova: "perguntar" de novo): a lição do Grita! só pede o microfone
    // no toque em "Usar o microfone"
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await p.tapSel('.tut-chip.cmd-shout');
    await p.waitFor(`!!document.querySelector('.tut-mic')`, 3000);
    await sleep(800);
    if (await p.eval('window.__mic')) throw new Error('a lição do Grita! pediu o microfone antes do toque');
    await cabeNaTela(p, '.tut-mic button');
    await p.shot(foto('microfone-aprender'));
    await p.tapSel('texto=Usar o microfone');
    await p.waitFor('window.__mic > 0', 5000);
    await p.waitFor(`!document.querySelector('.tut-mic')`, 2000);
  },
  async acao(p, foto) {
    await p.tapSel(SEL.acao);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.comando)})`, 10000);
    await sleep(150);
    await tabuleiroOk(p);
    await p.shot(foto('acao-comando'));
  },
  // peça errada no 1º comando (Bate!): revelação, cartão que explica e "Treinar"
  async erro(p, foto) {
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    const r = await p.rect(PECA.pull);
    const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
    await p.arrastar([[cx, cy], [cx, cy + 25], [cx, cy + 50], [cx, cy + 80]], 160);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.revela)})`, 3000);
    await sleep(300);
    await p.shot(foto('erro-revela'));
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.fim)})`, 5000);
    await sleep(400);
    await p.shot(foto('erro-cartao'));
    await p.tapSel(SEL.treinar);
    await sleep(700);
    await p.shot(foto('erro-treinar'));
  },
  // pausa pelo botão, continua, pausa pelo Voltar do Android e sai
  async pausa(p, foto) {
    const pausado = `!!document.querySelector(${JSON.stringify(SEL.pausado)})`;
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await p.tapSel(SEL.pausar);
    await p.waitFor(pausado, 3000);
    await sleep(200);
    await p.shot(foto('pausa'));
    await p.tapSel(SEL.continuar);
    await sleep(1200); // contagem no meio (cada número entra com animação: evitar a troca)
    await p.shot(foto('pausa-continua'));
    await proximoComando(p);
    await p.eval('history.back()'); // o Voltar do Android
    await p.waitFor(pausado, 3000);
    await sleep(200);
    await p.shot(foto('pausa-voltar'));
    await p.tapSel(SEL.sair);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    await sleep(300);
    // de volta ao menu, a entrada do Voltar saiu do histórico: o próximo Voltar fecha o app
    if (await p.eval('!!history.state?.bate')) throw new Error('entrada do Voltar sobrou no histórico');
    await p.shot(foto('pausa-saiu'));
  },
  // Passa! com 2 jogadores: vez, erro de propósito no 1º comando e passagem
  async passaJogo(p, foto) {
    // o que a voz do Android fala (sem nomes gravados, o jogo chama a vez com ela)
    await p.eval(`window.__falas = []; const fala = speechSynthesis.speak.bind(speechSynthesis);
      speechSynthesis.speak = (u) => { window.__falas.push(u.text); fala(u); }`);
    const vez = () => p.eval(`document.querySelector('.pass-name-big').textContent.replace('!', '').trim()`);
    await p.tapSel(SEL.passa);
    await sleep(400);
    await p.tapSel(SEL.comecar);
    await sleep(800);
    await p.shot(foto('passa-vez'));
    const primeiro = await vez();
    await p.waitFor(`window.__falas.includes(${JSON.stringify(`Vez de ${primeiro}`)})`, 3000);
    await p.tapSel(SEL.pronto);
    await proximoComando(p);
    const r = await p.rect(PECA.pull);
    const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
    await p.arrastar([[cx, cy], [cx, cy + 25], [cx, cy + 50], [cx, cy + 80]], 160);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.revela)})`, 3000);
    await sleep(300);
    await p.shot(foto('passa-revela'));
    await p.waitFor(`!!document.querySelector('.pass-overlay')`, 5000);
    await sleep(300);
    await p.shot(foto('passa-rodada'));
    // rodada nova: o jogo chama quem começa
    const segundo = await vez();
    await p.waitFor(`window.__falas.includes(${JSON.stringify(`Vez de ${segundo}`)})`, 3000);
  },
  // joga o Ação sozinho até liberar peças e aparecer um comando de sensor (lento: ~1 min)
  // Desafio (3.3, parte 4): aos 20 pontos as peças trocam de lugar, todas, e a faixa avisa
  async desafioTroca(p, foto) {
    const desafio = { startBpm: 100, maxBpm: 160, accel: 'normal', earlyOk: false, glow: 'nunca', errors: 'acaba', timeBar: true, shuffle: true };
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'leo', name: 'Léo', avatar: '🦊', color: '#2a6ff5',
      help: 'nenhuma', best: {}, tune: ${JSON.stringify(desafio)}, learned: ['bop', 'twist', 'pull'] }]));
      localStorage.setItem('bopit.profile', 'leo')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await sleep(300);
    await p.tapSel(SEL.classico);
    // onde está cada peça (o canto da peça, não do encaixe)
    const lugares = `JSON.stringify(Object.fromEntries([...document.querySelectorAll('.board > .slot[data-piece]')].map((s) => {
      const r = s.firstElementChild.getBoundingClientRect(); return [s.dataset.piece, [Math.round(r.x), Math.round(r.y)]]; })))`;
    let antes = null;
    for (let i = 0; i < 20; i++) {
      await proximoComando(p);
      await sleep(120);
      if (i === 19) antes = JSON.parse(await p.eval(lugares));
      // o 20º acerto chega com o dedo ainda na peça: nada troca de lugar até ele sair da tela
      if (!(await jogar(p, i < 19))) throw new Error('comando sem peça na tela');
    }
    await sleep(500);
    const pontos = await p.eval(`document.querySelector('.score')?.textContent ?? ''`);
    if (!pontos.includes('20')) throw new Error(`o 20º acerto não contou (placar: ${pontos})`);
    const segurando = JSON.parse(await p.eval(lugares));
    if (Object.keys(antes).some((a) => antes[a].join() !== segurando[a].join()) || (await p.eval(`!!document.querySelector('.speedup.moved')`)))
      throw new Error('as peças trocaram de lugar com o dedo na tela');
    await p.toque('touchEnd', []);
    await p.waitFor(`!!document.querySelector('.speedup.moved')`, 3000);
    await sleep(600); // cada peça desliza até o lugar novo (450 ms)
    const depois = JSON.parse(await p.eval(lugares));
    const paradas = Object.keys(antes).filter((a) => antes[a].join() === depois[a].join());
    if (paradas.length) throw new Error(`não trocaram de lugar: ${paradas.join(', ')}`);
    await cabeNaTela(p, '.piece, .callout');
    await p.shot(foto('desafio-troca'));
  },
  // Comemorações (3.5, parte 1): o elogio a cada 5 acertos seguidos (sozinho, ou com o "Mais
  // rápido!" quando chegam juntos), o confete a cada 10, "faltam 3" perto do recorde e "Novo
  // recorde!" quando o placar passa dele, com o troféu acompanhando o placar; no fim, o recorde
  // novo com confete. O tema Calmo e as animações reduzidas escondem o confete.
  async comemora(p, foto) {
    // aceleração devagar: o Clássico acelera a cada 10, então aos 5 o elogio vem sozinho
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'bia', name: 'Bia', avatar: '🐸', color: '#2ec4b6',
      help: 'nenhuma', best: { vox: 12 }, tune: { accel: 'devagar' }, learned: ['bop', 'twist', 'pull'] }]));
      localStorage.setItem('bopit.profile', 'bia')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await sleep(300);
    await p.tapSel(SEL.classico);
    const placar = `(() => { const s = document.querySelector('.score');
      return s ? Number([...s.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()) : -1; })()`;
    const texto = (sel) => p.eval(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
    const existe = (sel) => p.eval(`!!document.querySelector(${JSON.stringify(sel)})`);
    const falado = () => texto('.game > [aria-live="polite"]');
    for (let n = 1; n <= 13; n++) {
      await proximoComando(p);
      await sleep(120);
      if (!(await jogar(p))) throw new Error('comando sem peça na tela');
      await p.waitFor(`${placar} === ${n}`, 3000);
      await sleep(150);
      const faltam = await texto('.best .to-record');
      const esperado = { 9: 'faltam 3', 10: 'faltam 2', 11: 'falta 1' }[n] ?? '';
      if (faltam !== esperado) throw new Error(`com ${n} pontos e recorde 12, embaixo do troféu: "${faltam}" (devia ser "${esperado}")`);
      const confete = await existe('.score .cheer-confetti');
      if (confete !== (n === 10 || n === 13)) throw new Error(`confete ${confete ? 'com' : 'sem'} ${n} pontos`);
      const faixa = await texto('.callout .speedup');
      if (n === 5) {
        if (!(await existe('.callout .speedup.praise')) || !faixa.includes('Boa!')) throw new Error(`5 seguidos sem o elogio sozinho (faixa: "${faixa}")`);
        if (!(await falado()).includes('Boa!')) throw new Error('o leitor de tela não ouve o elogio');
        await cabeNaTela(p, '.callout .speedup, .best, .score');
        await p.shot(foto('comemora-elogio'));
      }
      if (n === 9 && !(await falado()).includes('Faltam 3 para o recorde')) throw new Error('o leitor de tela não ouve o "faltam 3"');
      if (n === 10) {
        // o segundo elogio e a aceleração chegam juntos: uma faixa só, a do "Mais rápido!"
        if (!faixa.includes('Isso!') || !faixa.includes('Mais rápido!')) throw new Error(`aos 10, faixa: "${faixa}"`);
        await cabeNaTela(p, '.callout .speedup, .best, .best .to-record, .score');
        await p.shot(foto('comemora-confete'));
        for (const cls of ['tema-calmo', 'anim-reduzidas']) {
          const d = await p.eval(`(() => { const h = document.documentElement; const tinha = h.classList.contains('${cls}');
            h.classList.add('${cls}'); const d = getComputedStyle(document.querySelector('.cheer-confetti')).display;
            if (!tinha) h.classList.remove('${cls}'); return d; })()`);
          if (d !== 'none') throw new Error(`o confete aparece com ${cls}`);
        }
      }
      if (n === 13) {
        if (!(await existe('.callout .speedup.record'))) throw new Error(`passou do recorde sem a faixa "Novo recorde!" (faixa: "${faixa}")`);
        if (!(await texto('.best.live')).includes('13')) throw new Error('o troféu não acompanhou o placar');
        if (!(await falado()).includes('Novo recorde!')) throw new Error('o leitor de tela não ouve o "Novo recorde!"');
        await cabeNaTela(p, '.callout .speedup, .best, .score');
        await p.shot(foto('comemora-recorde'));
      }
    }
    // erra de propósito: o cartão do fim comemora o recorde novo, com confete
    await proximoComando(p);
    await sleep(120);
    await errar(p);
    await p.waitFor(`!!document.querySelector('.end-card .new-record')`, 5000);
    if (!(await existe('.new-record .cheer-confetti'))) throw new Error('recorde novo sem confete no fim');
    await sleep(250);
    await p.shot(foto('comemora-fim'));
  },
  // Álbum de figurinhas (3.5, parte 3): vazio no começo, cada lugar com o como ganhar; uma
  // partida dá o "Primeiro acerto" e o "10 seguidos", que aparecem no fim, no menu e no álbum;
  // a primeira estrela no Aprender dá a "Primeira estrela", com o aviso no alto
  async album(p, foto) {
    const menu = `!!document.querySelector(${JSON.stringify(SEL.menu)})`;
    const texto = (sel) => p.eval(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'bia', name: 'Bia', avatar: '🐸', color: '#2ec4b6',
      help: 'nenhuma', best: {}, learned: ['bop', 'twist', 'pull'] }]));
      localStorage.setItem('bopit.profile', 'bia')`);
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    // álbum vazio: o botão sem número (o progresso aparece, o "0" não)
    if (await p.eval(`!!document.querySelector('.album-btn-count')`)) throw new Error('o álbum vazio mostra um número no menu');
    await cabeNaTela(p, '.mode, .learn-btn, .album-btn, .tool-btn');
    await p.shot(foto('album-menu'));
    await p.tapSel('.album-btn');
    await p.waitFor(`!!document.querySelector('.album-grid')`, 3000);
    await sleep(200);
    const vazio = await p.eval(`[document.querySelectorAll('.album-slot').length, document.querySelectorAll('.album-slot.got').length,
      document.querySelectorAll('.album-slot .album-how').length]`);
    if (vazio.join() !== '12,0,12') throw new Error(`álbum vazio (lugares, coladas, como ganhar): ${vazio}`);
    if (!(await texto('.album-count')).includes('0 de 12')) throw new Error(`contador: ${await texto('.album-count')}`);
    // cabe na tela; no Alto contraste (letras 25% maiores), a tela rola, e só a largura conta
    if (TEMA === 'contraste') await cabeNaLargura(p, '.album-slot, .hud');
    else await cabeNaTela(p, '.album-slot, .hud');
    await p.shot(foto('album-vazio'));
    // o Voltar do Android leva ao menu
    await p.eval('history.back()');
    await p.waitFor(menu, 3000);
    // uma partida: 10 acertos seguidos e um erro
    await p.tapSel(SEL.classico);
    for (let n = 0; n < 10; n++) {
      await proximoComando(p);
      await sleep(120);
      if (!(await jogar(p))) throw new Error('comando sem peça na tela');
    }
    await proximoComando(p);
    await sleep(120);
    await errar(p);
    await p.waitFor(`!!document.querySelector('.end-card .new-stickers')`, 5000);
    const novas = await p.eval(`[...document.querySelectorAll('.new-stickers li')].map((l) => l.textContent)`);
    if (novas.length !== 2 || !novas[0].includes('Primeiro acerto') || !novas[1].includes('10 seguidos'))
      throw new Error(`figurinhas novas no fim: ${novas.join(' | ')}`);
    await sleep(800); // as figurinhas entram girando
    // deitado, numa coluna à direita do resultado; em pé, embaixo dele
    const lugar = await p.eval(`(() => {
      const r = document.querySelector('.end-card #end-score').getBoundingClientRect();
      const f = document.querySelector('.end-card > .new-stickers').getBoundingClientRect();
      return innerWidth > innerHeight ? f.left >= r.right : f.top >= r.bottom;
    })()`);
    if (!lugar) throw new Error('as figurinhas novas não estão ao lado (deitado) ou embaixo (em pé) do resultado');
    await cabeNaTela(p, '.end-card');
    await p.shot(foto('album-fim'));
    await p.tapSel('texto=Início');
    await p.waitFor(menu, 3000);
    await sleep(200);
    if (!(await texto('.album-btn-count')).includes('2 de 12')) throw new Error(`menu: ${await texto('.album-btn')}`);
    await p.tapSel('.album-btn');
    await p.waitFor(`!!document.querySelector('.album-grid')`, 3000);
    await sleep(200);
    const tem = await p.eval(`[...document.querySelectorAll('.album-slot.got .album-name')].map((e) => e.textContent)`);
    if (tem.length !== 2) throw new Error(`coladas no álbum: ${tem.join(' | ')}`);
    await p.shot(foto('album-duas'));
    await p.eval('history.back()');
    await p.waitFor(menu, 3000);
    // Aprender: 3 acertos no Bate! dão a primeira estrela e a figurinha, com o aviso no alto
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await sleep(300);
    for (let i = 0; i < 3; i++) {
      await p.tapSel(PECA.bop);
      await sleep(250);
    }
    await p.waitFor(`!!document.querySelector('.sticker-toast')`, 3000);
    if (!(await texto('[role="status"] .sticker-toast')).includes('Primeira estrela')) throw new Error(`aviso: ${await texto('.sticker-toast')}`);
    await sleep(300);
    await cabeNaTela(p, '.sticker-toast');
    await p.shot(foto('album-estrela'));
  },
  // Tema e animações (3.4): o diálogo dos Ajustes vale na hora e fica gravado; no Alto
  // contraste, tudo maior, as telas principais continuam cabendo; o Aprender fica do tamanho
  // de sempre e cabe inteiro, em toda lição; com animações reduzidas, a mão fica parada
  async temas(p, foto) {
    const raiz = (cls) => p.eval(`document.documentElement.classList.contains('${cls}')`);
    const letra = () => p.eval(`getComputedStyle(document.documentElement).fontSize`);
    const menu = `!!document.querySelector(${JSON.stringify(SEL.menu)})`;
    // com perfil: nas lições de sensor aparece o "Trocar por toque" (a lição mais alta)
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} }]));
      localStorage.setItem('bopit.profile', 'ana')`);
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    await p.tapSel(SEL.config);
    await p.tapSel('texto=Tema e animações');
    await p.waitFor(`!!document.querySelector('.look-card')`, 2000);
    await sleep(200);
    await p.shot(foto('tema-dialogo'));
    // sem escolha, segue o Android (o Chrome de teste não pede menos animação)
    if (await raiz('anim-reduzidas')) throw new Error('animações reduzidas sem ninguém pedir');
    await p.tapSel('texto=Alto contraste');
    await p.tapSel('texto=Reduzidas');
    await sleep(200);
    if (!(await raiz('tema-contraste')) || !(await raiz('anim-reduzidas'))) throw new Error('o tema ou as animações não mudaram na hora');
    await cabeNaTela(p, '.look-card');
    await p.shot(foto('tema-contraste-dialogo'));
    await p.tapSel('.look-card .big');
    await p.waitFor(`!document.querySelector('.look-card')`, 2000);
    // gravado: volta na abertura do app
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    if (!(await raiz('tema-contraste')) || !(await raiz('anim-reduzidas'))) throw new Error('o tema não ficou gravado');
    if ((await letra()) !== '20px') throw new Error(`no Alto contraste, a letra base é ${await letra()} (devia ser 20px)`);
    await cabeNaTela(p, '.mode, .learn-btn, .album-btn, .tool-btn');
    await p.shot(foto('tema-contraste-menu'));
    // Clássico: ninguém aprendeu o Bate! ainda, então a mão aparece, parada
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await sleep(300);
    await cabeNaTela(p, '.piece, .callout, .top');
    const mao = await p.eval(`(() => { const h = document.querySelector('.gesture-hand .hand'); return h ? getComputedStyle(h).animationName : 'sem mão'; })()`);
    if (mao !== 'none') throw new Error(`com animações reduzidas, a mão anima (${mao})`);
    await p.shot(foto('tema-contraste-classico'));
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(menu, 3000);
    await p.tapSel(SEL.acao);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.comando)})`, 10000);
    await sleep(150);
    await tabuleiroOk(p);
    await p.shot(foto('tema-contraste-acao'));
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(menu, 3000);
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await sleep(500);
    if ((await letra()) !== '16px') throw new Error(`no Aprender, a letra base é ${await letra()} (devia ficar a de sempre)`);
    await cabeNaTela(p, '.tut-chip, .tut-word, .tut-piece, .tut-foot');
    await p.shot(foto('tema-contraste-aprender'));
    // cada lição cabe inteira; nas de sensor, com o "Trocar por toque" e, sem sensor (o Chrome
    // de teste), o aviso de que o cartão vira botão
    const licoes = await p.eval(`document.querySelectorAll('.tut-chip').length`);
    for (let i = 0; i < licoes; i++) {
      const r = await p.eval(`(() => { const b = document.querySelectorAll('.tut-chip')[${i}].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
      await p.tap(r[0], r[1]);
      await sleep(250);
      try {
        await cabeNaTela(p, '.tut-chip, .tut-word, .tut-piece, .tut-foot, .tut-safety, .tut-mic');
      } catch (e) {
        throw new Error(`lição ${i + 1} (${await p.eval(`document.querySelector('.tut-word')?.textContent`)}): ${e.message}`);
      }
    }
  },
  // Aprender em telas menores (C6): a lição nunca corta nem sobe para debaixo dos chips, e nada
  // sai pelos lados. No tablet (deitado e em pé, também com a barra do Chrome) e nos celulares
  // de 412 × 880 ou mais, as 15 lições cabem sem rolar; nos celulares menores, o palco rola até
  // o rodapé. Com as duas situações mais altas: perfil (o "Trocar por toque" nas lições de
  // sensor) e o microfone por perguntar (a explicação na lição do Grita!)
  async aprenderTelas(p, foto) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => { const q = navigator.permissions.query.bind(navigator.permissions);
        navigator.permissions.query = (d) => d?.name === 'microphone'
          ? Promise.resolve(Object.assign(new EventTarget(), { state: 'prompt' })) : q(d); })()`,
    });
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} }]));
      localStorage.setItem('bopit.profile', 'ana')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await sleep(300);
    // no aparelho (HTTPS), o sensor existe: o aviso "Sensor indisponível" é só do Chrome de teste
    await p.eval(`document.head.insertAdjacentHTML('beforeend', '<style>.tut-warn { display: none }</style>')`);
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    const cabem = [[1005, 600], [600, 1005], [600, 949], [534, 850], [412, 880]];
    const rolam = [[393, 800], [360, 740]];
    const fotos = { '600x949': 'Grita!', '393x800': 'Bebe!', '360x740': 'Gira!' };
    for (const t of [...cabem, ...rolam]) {
      const tam = `${t[0]}x${t[1]}`;
      await p.tela(t);
      await sleep(300);
      const n = await p.eval(`document.querySelectorAll('.tut-chip').length`);
      for (let i = 0; i < n; i++) {
        await p.eval(`document.querySelectorAll('.tut-chip')[${i}].click()`);
        await sleep(120);
        const m = await p.eval(`(() => {
          const r = (s) => document.querySelector(s).getBoundingClientRect();
          const st = document.querySelector('.tut-stage');
          const g = r('.tut-groups'), w = r('.tut-word'), palco = st.getBoundingClientRect();
          return { nome: document.querySelector('.tut-word').textContent.trim(),
            debaixo: palco.top >= g.bottom - 1 && w.top < g.bottom - 1,
            lados: document.documentElement.scrollWidth > innerWidth + 1,
            rola: st.scrollHeight - st.clientHeight };
        })()`);
        const erro = (o) => new Error(`${tam}, lição ${m.nome}: ${o}`);
        if (m.debaixo) throw erro('o título fica debaixo dos chips');
        if (m.lados) throw erro('a página sai pelos lados');
        if (cabem.includes(t) && m.rola > 0) throw erro(`não cabe: falta rolar ${m.rola} px`);
        if (m.rola > 0) {
          // rola até o fim: o rodapé (Ouvir, Próxima) aparece inteiro
          await p.eval(`document.querySelector('.tut-stage').scrollTop = 1e6`);
          await sleep(50);
          await cabeNaTela(p, '.tut-foot').catch((e) => { throw erro(`rolando até o fim, ${e.message}`); });
          await p.eval(`document.querySelector('.tut-stage').scrollTop = 0`);
        }
        if (fotos[tam] === m.nome) await p.shot(foto(`aprender-${tam}`));
      }
    }
  },
  // tema Calmo: cores menos saturadas, sem brilho, animações reduzidas e som suave, sem mexer
  // no que está gravado ("Normais" e som normal gravados de antes continuam lá)
  async calmo(p, foto) {
    const raiz = (cls) => p.eval(`document.documentElement.classList.contains('${cls}')`);
    const menu = `!!document.querySelector(${JSON.stringify(SEL.menu)})`;
    // a peça pedida tem um anel firme (o ::before de 4 px, ou a borda do encaixe no Ação), sem
    // filtro (o brilho) e sem sombra borrada
    const anel = async (sel, onde) => {
      const r = await p.eval(`(() => {
        const e = document.querySelector(${JSON.stringify(sel)});
        if (!e) return null;
        const c = getComputedStyle(e);
        const a = getComputedStyle(e, '::before');
        const borroes = [...c.boxShadow.matchAll(/rgba?\\([^)]*\\)\\s+(-?[\\d.]+)px\\s+(-?[\\d.]+)px\\s+([\\d.]+)px/g)].map((m) => Number(m[3]));
        return { filter: c.filter, sombras: borroes.length, borrao: Math.max(0, ...borroes), antes: a.content !== 'none' ? a.borderTopWidth : '' };
      })()`);
      if (!r) throw new Error(`${onde}: nenhuma peça pedida acesa`);
      const firme = r.antes === '4px' || r.sombras > 0;
      if (r.filter !== 'none' || r.borrao || !firme) throw new Error(`${onde}: a peça pedida brilha ou não tem anel (${JSON.stringify(r)})`);
    };
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} }]));
      localStorage.setItem('bopit.profile', 'ana');
      localStorage.setItem('bopit.settings', JSON.stringify({ motion: 'normais', soft: false }))`);
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    await p.tapSel(SEL.config);
    await p.tapSel('texto=Tema e animações');
    await p.waitFor(`!!document.querySelector('.look-card')`, 2000);
    await p.tapSel('texto=Calmo');
    await sleep(200);
    if (!(await raiz('tema-calmo')) || !(await raiz('anim-reduzidas'))) throw new Error('o Calmo não reduziu as animações');
    // as animações ficam em Reduzidas, travadas, e a explicação diz por quê
    const opcoes = await p.eval(`[...document.querySelectorAll('[aria-labelledby="look-motion"] button')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed') + ':' + b.getAttribute('aria-disabled')).join(' ')`);
    if (opcoes !== 'Normais:false:true Reduzidas:true:true') throw new Error(`animações no Calmo: ${opcoes}`);
    await p.tapSel('texto=Normais');
    await sleep(150);
    if (!(await raiz('anim-reduzidas'))) throw new Error('no Calmo, "Normais" ligou as animações');
    await cabeNaTela(p, '.look-card');
    await p.shot(foto('calmo-dialogo'));
    await p.tapSel('.look-card .big');
    await p.waitFor(`!document.querySelector('.look-card')`, 2000);
    // gravado: volta na abertura; o cartão do Ação perde o laranja vivo
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    if (!(await raiz('tema-calmo')) || !(await raiz('anim-reduzidas'))) throw new Error('o Calmo não ficou gravado');
    const cartao = await p.eval(`getComputedStyle(document.querySelector('.mode.acao')).backgroundColor`);
    if (cartao !== 'rgb(211, 145, 102)') throw new Error(`cartão do Ação no Calmo: ${cartao}`);
    await cabeNaTela(p, '.mode, .learn-btn, .tool-btn');
    await p.shot(foto('calmo-menu'));
    // Clássico: anel em vez de brilho, mão parada; no acerto, a peça só clareia
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await sleep(300);
    await anel('.piece.active', 'Clássico');
    const mao = await p.eval(`(() => { const h = document.querySelector('.gesture-hand .hand'); return h ? getComputedStyle(h).animationName : 'sem mão'; })()`);
    if (mao !== 'none') throw new Error(`no Calmo, a mão anima (${mao})`);
    // a cor do perfil (a pílula de quem joga) perde saturação como as peças
    const pilula = await p.eval(`getComputedStyle(document.querySelector('.turn')).backgroundColor`);
    const croma = Number(/oklch\([\d.]+ ([\d.]+)/.exec(pilula)?.[1] ?? 1);
    if (!(croma < 0.15)) throw new Error(`no Calmo, a cor do perfil continua viva (${pilula})`);
    await cabeNaTela(p, '.piece, .callout, .top');
    await p.shot(foto('calmo-classico'));
    await jogar(p);
    await sleep(100);
    const acerto = await p.eval(`(() => { const e = document.querySelector('.slot.hit-0 > .piece, .slot.hit-1 > .piece'); return e ? getComputedStyle(e).animationName : 'sem acerto'; })()`);
    if (!acerto.startsWith('hit-calm')) throw new Error(`no Calmo, o acerto usa ${acerto}`);
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(menu, 3000);
    // Ação: o encaixe da peça pedida ganha a borda na cor dela, sem brilho
    await p.tapSel(SEL.acao);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.comando)})`, 10000);
    await sleep(150);
    await tabuleiroOk(p);
    await anel('.board.all .piece.active', 'Ação');
    await p.shot(foto('calmo-acao'));
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(menu, 3000);
    // Aprender: a peça da lição também sem brilho
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await sleep(500);
    await anel('.tut-piece .piece.active', 'Aprender');
    await cabeNaTela(p, '.tut-chip, .tut-word, .tut-piece, .tut-foot');
    await p.shot(foto('calmo-aprender'));
    await p.tapSel('texto=Voltar');
    await p.waitFor(menu, 3000);
    // som: suave enquanto o Calmo valer, travado; a escolha gravada (normal) fica
    await abrirAdultos(p);
    await p.tapSel('texto=Volumes e voz');
    await p.waitFor(`!!document.querySelector('.sound-card')`, 2000);
    await sleep(300);
    const jeito = await p.eval(`[...document.querySelectorAll('[aria-labelledby="sound-soft"] button')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed') + ':' + b.getAttribute('aria-disabled')).join(' ')`);
    if (jeito !== 'Normal:false:true Suave:true:true') throw new Error(`jeito do som no Calmo: ${jeito}`);
    await p.tapSel('[aria-labelledby="sound-soft"] button:nth-child(1)'); // Normal: não muda nada
    await sleep(150);
    const s = await p.eval(`JSON.parse(localStorage.getItem('bopit.settings') || '{}')`);
    if (s.soft !== false || s.motion !== 'normais' || s.theme !== 'calmo') throw new Error(`configurações: ${JSON.stringify(s)}`);
    await cabeNaTela(p, '.sound-card');
    await p.shot(foto('calmo-som'));
    await p.tapSel('.sound-card .big');
    await p.waitFor(`!document.querySelector('.sound-card') && !!document.querySelector('.adult')`, 2000);
  },
  // tema Claro: fundo creme, o texto das ações escuro e o que era branco sobre o fundo escuro
  async claro(p, foto) {
    const raiz = (cls) => p.eval(`document.documentElement.classList.contains('${cls}')`);
    const menu = `!!document.querySelector(${JSON.stringify(SEL.menu)})`;
    const cor = (sel, prop) => p.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return e ? getComputedStyle(e)[${JSON.stringify(prop)}] : 'sem ${sel}'; })()`);
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} }]));
      localStorage.setItem('bopit.profile', 'ana')`);
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    await p.tapSel(SEL.config);
    await p.tapSel('texto=Tema e animações');
    await p.waitFor(`!!document.querySelector('.look-card')`, 2000);
    await p.tapSel('texto=Claro');
    await sleep(200);
    if (!(await raiz('tema-claro')) || (await raiz('anim-reduzidas'))) throw new Error('o Claro não ligou (ou reduziu as animações)');
    await cabeNaTela(p, '.look-card');
    await p.shot(foto('claro-dialogo'));
    await p.tapSel('.look-card .big');
    await p.waitFor(`!document.querySelector('.look-card')`, 2000);
    await p.ir(URL_APP);
    await p.waitFor(menu);
    await sleep(300);
    if (!(await raiz('tema-claro'))) throw new Error('o Claro não ficou gravado');
    const fundo = await cor('body', 'backgroundColor');
    if (fundo !== 'rgb(250, 245, 234)') throw new Error(`fundo no Claro: ${fundo}`);
    const barra = await p.eval(`document.querySelector('meta[name="theme-color"]').content`);
    if (barra !== '#faf5ea') throw new Error(`cor da barra do Android no Claro: ${barra}`);
    await cabeNaTela(p, '.mode, .learn-btn, .tool-btn');
    await p.shot(foto('claro-menu'));
    // Clássico: a palavra do comando no tom escuro do Bate! e as setas do Gira! escuras
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await sleep(300);
    const palavra = await cor('.callout .cmd-word, .callout .cmd', 'color');
    if (palavra !== 'rgb(185, 0, 0)') throw new Error(`comando Bate! no Claro: ${palavra}`);
    const setas = await cor('.twist-arrows', 'stroke');
    if (setas !== 'rgb(27, 16, 51)') throw new Error(`setas do Gira! no Claro: ${setas}`);
    await cabeNaTela(p, '.piece, .callout, .top');
    await p.shot(foto('claro-classico'));
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(menu, 3000);
    await p.tapSel(SEL.acao);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.comando)})`, 10000);
    await sleep(150);
    await tabuleiroOk(p);
    await p.shot(foto('claro-acao'));
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(menu, 3000);
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-groups')`, 3000);
    await sleep(500);
    await cabeNaTela(p, '.tut-chip, .tut-word, .tut-piece, .tut-foot');
    await p.shot(foto('claro-aprender'));
  },
  // muitas figurinhas de uma vez (quem já jogava, na primeira partida com o álbum): um perfil
  // que já sabe as 15 peças e tem recorde 1 no Ação faz 10 acertos e ganha 5 (Primeiro acerto,
  // Sabe as 15, Recorde batido, 10 seguidos e Peça nova). Deitado, na coluna, só os desenhos, em
  // duas colunas, com o nome para o leitor de tela; em pé, com os nomes; o cartão cabe na tela
  async albumMuitas(p, foto) {
    const todas = ['bop', 'twist', 'pull', 'selfie', 'pop', 'flick', 'hammer', 'sing', 'golf', 'scrub',
      'drink', 'cradle', 'answer', 'saw', 'shout'];
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([{ id: 'rui', name: 'Rui', avatar: '🦁', color: '#e63946',
      help: 'nenhuma', best: { acao: 1 }, learned: ${JSON.stringify(todas)} }]));
      localStorage.setItem('bopit.profile', 'rui')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.acao);
    for (let n = 0; n < 10; n++) {
      await proximoComando(p);
      await sleep(120);
      if (!(await jogar(p))) throw new Error('comando sem peça na tela');
    }
    await proximoComando(p);
    await sleep(120);
    await errar(p);
    await p.waitFor(`!!document.querySelector('.end-card .new-stickers')`, 5000);
    await sleep(900); // as figurinhas entram girando
    const r = JSON.parse(await p.eval(`JSON.stringify((() => {
      const box = document.querySelector('.end-card > .new-stickers');
      const nomes = [...box.querySelectorAll('.new-sticker-name')];
      return { muitas: box.classList.contains('many'), n: nomes.length,
        visiveis: nomes.filter((e) => e.getBoundingClientRect().width > 2).length,
        lidos: nomes.map((e) => e.textContent),
        colunas: new Set([...box.querySelectorAll('li')].map((l) => Math.round(l.getBoundingClientRect().left))).size };
    })())`));
    if (!r.muitas || r.n !== 5) throw new Error(`figurinhas novas: ${r.n} (${r.lidos.join(' | ')})`);
    if (!r.lidos.includes('Sabe as 15') || !r.lidos.includes('Peça nova')) throw new Error(`figurinhas novas: ${r.lidos.join(' | ')}`);
    const deitado = await p.eval('innerWidth > innerHeight');
    if (deitado && (r.visiveis !== 0 || r.colunas !== 2)) throw new Error(`deitado: ${r.visiveis} nomes à vista, ${r.colunas} colunas`);
    if (!deitado && r.visiveis !== 5) throw new Error(`em pé: só ${r.visiveis} nomes à vista`);
    await cabeNaTela(p, '.end-card');
    await p.shot(foto('album-muitas'));
  },
  async acaoLonga(p, foto) {
    await p.tapSel(SEL.acao);
    let liberou = false;
    for (let i = 0; i < 70; i++) {
      await proximoComando(p);
      await sleep(120);
      if (!liberou && i >= 10) {
        liberou = true;
        await p.shot(foto('acao-10-pontos'));
      }
      if (await p.eval(`!!document.querySelector('.cmd-hint')`)) {
        await tabuleiroOk(p);
        await p.shot(foto('acao-sensor'));
        return;
      }
      await jogar(p);
    }
    throw new Error('nenhum comando de sensor em 70 jogadas');
  },
  async passa(p, foto) {
    await p.tapSel(SEL.passa);
    await sleep(400);
    await p.shot(foto('passa-config'));
    // com 4 jogadores a lista rola, e o "Começar!" continua à vista
    await p.tapSel(SEL.maisJogador);
    await p.tapSel(SEL.maisJogador);
    await sleep(300);
    await p.shot(foto('passa-config-4'));
  },
  // Passa! com 4 jogadores: três erram e saem (o primeiro depois de um acerto); o pódio diz quem
  // venceu. Pódio (3.5, parte 2): os 3 primeiros em degraus (o 2º à esquerda, o 1º no meio e mais
  // alto, o 3º à direita), o confete saindo de quem venceu, o 4º numa linha embaixo e o recorde
  // novo do grupo; o leitor de tela lê na ordem da classificação
  async passaPodio(p, foto) {
    await p.tapSel(SEL.passa);
    await sleep(400);
    await p.tapSel(SEL.maisJogador);
    await p.tapSel(SEL.maisJogador);
    await p.tapSel(SEL.comecar);
    for (let i = 0; i < 3; i++) {
      await p.waitFor(`document.querySelector('.pass-ready')?.disabled === false`, 8000);
      // o cartão de quem saiu (com o erro e o nome) cabe na tela, também no Alto contraste
      if (i > 0) await cabeNaTela(p, '.pass-card');
      await p.tapSel(SEL.pronto);
      await proximoComando(p);
      // o primeiro acerta uma vez: o pódio vem com "Primeiro recorde do grupo", a linha mais comprida
      if (i === 0) {
        await jogar(p);
        await proximoComando(p);
      }
      await errar(p);
    }
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.podio)})`, 8000);
    await sleep(900); // os degraus sobem (até 0,7 s)
    const podio = JSON.parse(await p.eval(`JSON.stringify((() => {
      const degraus = [...document.querySelectorAll('.podium-step')].map((d) => {
        const b = d.querySelector('.podium-block').getBoundingClientRect();
        return { x: b.x, h: b.height, fundo: b.bottom, nome: d.querySelector('.podium-name').textContent };
      });
      return { degraus, resto: [...document.querySelectorAll('.podium-rest')].map((e) => e.textContent),
        confete: !!document.querySelector('.podium-step.p1 .podium-avatar .cheer-confetti') };
    })())`));
    const [d1, d2, d3] = podio.degraus;
    if (podio.degraus.length !== 3) throw new Error(`o pódio tem ${podio.degraus.length} degraus`);
    if (!(d2.x < d1.x && d1.x < d3.x)) throw new Error('os degraus não estão na ordem 2º, 1º, 3º');
    if (!(d1.h > d2.h && d2.h > d3.h)) throw new Error('o 1º degrau não é o mais alto (ou o 2º não passa do 3º)');
    if (Math.max(d1.fundo, d2.fundo, d3.fundo) - Math.min(d1.fundo, d2.fundo, d3.fundo) > 1) throw new Error('os degraus não se apoiam na mesma linha');
    if (!d1.nome.startsWith('1º lugar')) throw new Error(`o leitor de tela não lê o 1º lugar primeiro: ${d1.nome}`);
    if (podio.resto.length !== 1 || !podio.resto[0].includes('4º')) throw new Error(`4º lugar: ${podio.resto.join(' | ')}`);
    if (!podio.confete) throw new Error('quem venceu não ganhou confete');
    if (!(await p.eval(`!!document.querySelector('.podium .new-record')`))) throw new Error('sem o recorde novo do grupo');
    await cabeNaTela(p, '.podium');
    await p.shot(foto('passa-podio'));
  },
  // Revezamento (3.6, parte 1): cada um joga uma partida inteira, na sua vez. Entre as vezes, o
  // cartão com os pontos de quem acabou de jogar e "Vez de <nome>"; no fim, o pódio. Com 2, 2 e 1
  // pontos, os dois primeiros empatam: "Empate!", o mesmo degrau (o mais alto), a mesma medalha e
  // confete para os dois; o terceiro fica com o 3º lugar
  async revezamento(p, foto) {
    const pronto = `document.querySelector('.pass-ready')?.disabled === false`;
    // "Jogar junto" abre a escolha entre o Revezamento e o Cooperativo
    await abrirJogarJunto(p);
    await p.tapSel('.together-btn');
    await p.waitFor(`!!document.querySelector('.together-card')`, 3000);
    await sleep(300);
    await p.tapSel('texto=Revezamento');
    await p.waitFor(`document.querySelector('.pass-setup h2')?.textContent.includes('Revezamento')`, 3000);
    await sleep(300);
    await cabeNaTela(p, '.pass-intro');
    await p.shot(foto('revez-config'));
    // com o terceiro, a lista rola até ele (a frase do alto sai da vista, como a escolha das peças)
    await p.tapSel(SEL.maisJogador);
    await sleep(300);
    await p.tapSel(SEL.comecar);
    await p.waitFor(pronto, 8000);
    const comeco = await p.eval(`document.querySelector('.pass-card').textContent`);
    if (!comeco.includes('Vez de') || !comeco.includes('Jogador 1')) throw new Error(`cartão do começo: ${comeco}`);
    for (const [quem, pontos] of [['Jogador 1', 2], ['Jogador 2', 2], ['Jogador 3', 1]]) {
      await p.tapSel(SEL.pronto);
      for (let i = 0; i < pontos; i++) {
        await proximoComando(p);
        await jogar(p);
      }
      await proximoComando(p);
      const placar = await p.eval(`document.querySelector('.score').textContent`);
      if (!placar.includes(String(pontos))) throw new Error(`${quem}: placar ${placar}, esperado ${pontos}`);
      await errar(p);
      if (quem === 'Jogador 3') break;
      // o cartão da vez: os pontos de quem jogou e o próximo
      await p.waitFor(pronto, 8000);
      const vez = await p.eval(`({ noticia: document.getElementById('pass-news')?.textContent ?? '',
        nome: document.getElementById('pass-name').textContent })`);
      if (!vez.noticia.includes(`${quem} fez ${pontos} pontos`)) throw new Error(`cartão da vez: ${vez.noticia}`);
      if (quem === 'Jogador 1') {
        if (!vez.nome.includes('Jogador 2')) throw new Error(`a vez foi para ${vez.nome}`);
        await cabeNaTela(p, '.pass-card');
        await p.shot(foto('revez-vez'));
      }
    }
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.podio)})`, 8000);
    await sleep(900); // os degraus sobem
    const podio = JSON.parse(await p.eval(`JSON.stringify((() => {
      const degraus = [...document.querySelectorAll('.podium-step')].map((d) => {
        const b = d.querySelector('.podium-block').getBoundingClientRect();
        return { x: b.x, h: b.height, nome: d.querySelector('.podium-name').textContent,
          medalha: d.querySelector('.podium-medal').textContent, bloco: d.querySelector('.podium-block').textContent,
          confete: !!d.querySelector('.podium-avatar .cheer-confetti') };
      });
      return { degraus, titulo: document.querySelector('.podium-title').textContent,
        juntos: document.querySelector('.podium .end-best, .podium .new-record').textContent,
        figurinhas: document.querySelectorAll('.podium .new-stickers li').length,
        bichos: document.querySelectorAll('.podium .new-sticker-who > span').length };
    })())`));
    const [d1, d2, d3] = podio.degraus;
    if (podio.degraus.length !== 3) throw new Error(`o pódio tem ${podio.degraus.length} degraus`);
    if (!podio.titulo.includes('Empate!')) throw new Error(`título: ${podio.titulo}`);
    if (!(d2.x < d1.x && d1.x < d3.x)) throw new Error('os degraus não estão na ordem 2º, 1º, 3º');
    if (Math.abs(d1.h - d2.h) > 1 || !(d2.h > d3.h)) throw new Error('quem empatou no 1º não está no degrau mais alto');
    if (!d1.nome.startsWith('1º lugar') || !d2.nome.startsWith('1º lugar') || !d3.nome.startsWith('3º lugar'))
      throw new Error(`lugares lidos: ${podio.degraus.map((d) => d.nome).join(' | ')}`);
    if (d1.medalha !== '🥇' || d2.medalha !== '🥇' || d3.medalha !== '🥉')
      throw new Error(`medalhas: ${podio.degraus.map((d) => d.medalha).join(' ')}`);
    if (!d1.confete || !d2.confete || d3.confete) throw new Error('o confete não saiu (só) de quem empatou no 1º');
    if (!d1.bloco.includes('2 pontos') || !d3.bloco.includes('1 ponto')) throw new Error(`degraus: ${d1.bloco} | ${d3.bloco}`);
    if (!podio.juntos.includes('5 pontos')) throw new Error(`soma do grupo: ${podio.juntos}`);
    // a figurinha do primeiro acerto, de cada um: uma entrada, com os 3 bichos
    if (podio.figurinhas !== 1 || podio.bichos !== 3) throw new Error(`figurinhas no pódio: ${podio.figurinhas}, bichos: ${podio.bichos}`);
    await cabeNaTela(p, '.podium');
    await p.shot(foto('revez-podio'));
  },
  // Cooperativo (2 pessoas, o tablet deitado na mesa): a escolha do "Jogar junto", a tela dividida
  // (a metade de cima girada, 5 encaixes de cada lado), a vez de cada um, o toque na vez do outro
  // (não conta), o gesto na metade girada, a pausa, o erro do dono da vez e o fim do time, nas duas
  // metades (a de cima só para os olhos)
  async cooperativo(p, foto) {
    await abrirJogarJunto(p);
    await p.tapSel('.together-btn');
    await p.waitFor(`!!document.querySelector('.together-card')`, 3000);
    await sleep(300);
    await cabeNaTela(p, '.together-card');
    await p.shot(foto('jogar-junto'));
    await p.tapSel('texto=Cooperativo');
    await p.waitFor(`document.querySelector('.pass-setup h2')?.textContent.includes('Cooperativo')`, 3000);
    await sleep(300);
    const config = await p.eval(`({ jogadores: document.querySelectorAll('.pass-player').length,
      pecas: !!document.querySelector('.pass-sets'), novo: !!document.querySelector('.pass-add') })`);
    if (config.jogadores !== 2 || config.pecas || config.novo) throw new Error(`escolha do Cooperativo: ${JSON.stringify(config)}`);
    await cabeNaTela(p, '.pass-intro');
    await p.shot(foto('coop-config'));
    // trocar alguém: no Cooperativo, o ✕ aparece com a lista cheia, e o "Começar!" espera os 2 de novo
    await p.tapSel('.pass-player:nth-child(2) .pass-remove');
    await sleep(200);
    const um = await p.eval(`({ n: document.querySelectorAll('.pass-player').length,
      parado: document.querySelector('.pass-foot .big').disabled, novo: !!document.querySelector('.pass-add') })`);
    if (um.n !== 1 || !um.parado || !um.novo) throw new Error(`tirar um jogador do Cooperativo: ${JSON.stringify(um)}`);
    await p.tapSel(SEL.maisJogador);
    await sleep(200);
    if (await p.eval(`document.querySelector('.pass-foot .big').disabled || document.querySelectorAll('.pass-player').length !== 2`))
      throw new Error('o "Começar!" não voltou com os 2 jogadores');
    await p.tapSel(SEL.comecar);
    await p.waitFor(`!!document.querySelector('.game.coop')`, 5000);

    // 1º comando: sempre o Bate!, que é do lado de baixo (Jogador 1)
    await proximoComando(p);
    const tela = JSON.parse(await p.eval(`JSON.stringify((() => {
      const meia = (i) => document.querySelector('.coop-half.side-' + i);
      const lado = (i) => [...meia(i).querySelectorAll('.coop-board > .slot')].map((s) => ({
        peca: s.dataset.piece, livre: !s.classList.contains('locked') }));
      return { giro: [0, 1].map((i) => getComputedStyle(meia(i)).rotate), lados: [lado(0), lado(1)],
        cmd: [0, 1].map((i) => meia(i).querySelector('.callout .cmd')?.className ?? ''),
        vez: [0, 1].map((i) => meia(i).querySelector('.coop-wait')?.textContent ?? '') };
    })())`));
    if (tela.giro[0] !== 'none' || tela.giro[1] !== '180deg') throw new Error(`giro das metades: ${tela.giro.join(' | ')}`);
    const [baixo, cima] = tela.lados;
    const nomes = (l, livre) => l.filter((s) => livre === undefined || s.livre === livre).map((s) => s.peca).join(',');
    if (baixo.length !== 5 || cima.length !== 5) throw new Error(`encaixes: ${baixo.length} embaixo, ${cima.length} em cima`);
    if (nomes(baixo, true) !== 'bop,pull' || nomes(cima, true) !== 'twist')
      throw new Error(`peças liberadas: embaixo ${nomes(baixo, true)}, em cima ${nomes(cima, true)}`);
    const todas = new Set([...baixo, ...cima].map((s) => s.peca));
    if (todas.size !== 10 || ['drink', 'cradle', 'answer', 'saw', 'shout'].some((a) => todas.has(a)))
      throw new Error(`as peças do time não são as 10 de toque: ${[...todas].join(',')}`);
    if (!tela.cmd[0].includes('cmd-bop') || tela.cmd[1]) throw new Error(`comando nas metades: ${tela.cmd.join(' | ')}`);
    if (tela.vez[0] || !tela.vez[1].includes('Vez de') || !tela.vez[1].includes('Jogador 1'))
      throw new Error(`"Vez de" nas metades: ${tela.vez.join(' | ')}`);
    await coopTabuleiroOk(p);
    await cabeNaTela(p, '.coop-strip, .coop-wait');
    await p.shot(foto('coop-jogo'));
    await jogar(p);

    // 2º: o Gira!, do lado de cima. O Bate! (de baixo) na vez do outro não conta: um balão diz de quem é a vez
    await proximoComando(p);
    const vez2 = await p.eval(`document.querySelector('.coop-half.side-0 .coop-wait')?.textContent ?? ''`);
    if (!vez2.includes('Jogador 2')) throw new Error(`na metade de baixo, na vez do Gira!: ${vez2}`);
    await p.tapSel(PECA.bop);
    await sleep(150);
    const balao = await p.eval(`({ texto: document.querySelector('.slot-bop .coop-not-yours')?.textContent ?? '',
      erro: !!document.querySelector('.slot.reveal'), pontos: ${PONTOS} })`);
    if (!balao.texto.includes('Vez de Jogador 2') || balao.erro || balao.pontos !== 1)
      throw new Error(`toque na vez do outro: ${JSON.stringify(balao)}`);
    await cabeNaTela(p, '.coop-not-yours');
    await p.shot(foto('coop-vez-do-outro'));
    // o Gira! na metade girada (o gesto, espelhado, gira o disco no mesmo sentido)
    await jogar(p);
    await proximoComando(p);
    const pontos2 = await p.eval(`document.querySelector('.coop-half.side-1 .score').textContent`);
    if (!pontos2.includes('2')) throw new Error(`o Gira! da metade de cima não valeu: placar ${pontos2}`);
    // 3º: o Puxa!, embaixo
    await jogar(p);

    // a pausa, pela metade de cima, e a volta
    await sleep(200);
    await p.tapSel('.coop-half.side-1 .coop-pause');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.pausado)})`, 3000);
    await p.tapSel(SEL.continuar);

    // o erro de quem tinha que responder: a peça errada do próprio lado (com o Gira!, o único lá
    // em cima, deixa o tempo acabar). A frase com "Você" só na metade de quem errou
    await proximoComando(p);
    const pedida = await p.eval(`[...document.querySelector('.callout .cmd').classList].find((c) => c.startsWith('cmd-')).slice(4)`);
    if (pedida === 'bop') {
      const r = await p.rect(PECA.pull);
      const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
      await p.arrastar([[cx, cy], [cx, cy + 25], [cx, cy + 50], [cx, cy + 80]], 160);
    } else if (pedida === 'pull') await p.tapSel(PECA.bop);
    await p.waitFor(`!!document.querySelector('.coop-end')`, 12000);
    await sleep(600);
    await p.shot(foto('coop-fim'));
    const fim = JSON.parse(await p.eval(`JSON.stringify((() => {
      const meia = (i) => document.querySelector('.coop-end-half.side-' + i);
      return [0, 1].map((i) => ({ giro: getComputedStyle(meia(i)).rotate, oculta: meia(i).getAttribute('aria-hidden'),
        frase: meia(i).querySelector('.fail').textContent, texto: meia(i).textContent,
        tab: [...meia(i).querySelectorAll('button')].map((b) => b.tabIndex).join(','),
        figurinhas: meia(i).querySelectorAll('.new-stickers li').length,
        cabe: meia(i).scrollHeight <= meia(i).clientHeight + 1 && meia(i).scrollWidth <= meia(i).clientWidth + 1,
        bichos: meia(i).querySelectorAll('.new-sticker-who > span').length }));
    })())`));
    const dono = pedida === 'twist' ? 1 : 0;
    if (fim[0].giro !== 'none' || fim[1].giro !== '180deg') throw new Error(`giro do fim: ${fim[0].giro} | ${fim[1].giro}`);
    if (fim[0].oculta !== null || fim[1].oculta !== 'true') throw new Error('a cópia de cima do fim não está escondida do leitor de tela');
    if (fim[0].tab !== '0,0' || fim[1].tab !== '-1,-1') throw new Error(`botões do fim no Tab: ${fim[0].tab} | ${fim[1].tab}`);
    for (const f of fim) {
      if (!f.cabe) throw new Error('o fim do time não cabe na metade da tela');
      if (!f.texto.includes('3 pontos')) throw new Error(`placar do time no fim: ${f.texto}`);
      // o primeiro acerto de cada um: uma figurinha, com os 2 bichos
      if (f.figurinhas !== 1 || f.bichos !== 2) throw new Error(`figurinhas no fim: ${f.figurinhas}, bichos: ${f.bichos}`);
    }
    if (pedida === 'twist') {
      if (!fim.every((f) => f.frase.startsWith('Demorou!'))) throw new Error(`frases do tempo esgotado: ${fim.map((f) => f.frase).join(' | ')}`);
    } else if (!fim[dono].frase.startsWith('Você') || !fim[1 - dono].frase.startsWith('Era'))
      throw new Error(`frases do erro: ${fim.map((f) => f.frase).join(' | ')}`);
    await cabeNaTela(p, '.coop-end-half');
    // "Jogar de novo" (a cópia de baixo) recomeça o Cooperativo
    await p.tapSel('.coop-end-half.side-0 .big');
    await p.waitFor(`!document.querySelector('.coop-end') && !!document.querySelector('.game.coop')`, 4000);
  },
  // Cooperativo, partida longa (sob pedido, ~3 min): 76 acertos (a 10ª peça entra aos 70 e é pedida
  // logo depois); na metade girada, cada gesto (deslizar, arrastar, esfregar) precisa valer
  async coopLongo(p) {
    await abrirJogarJunto(p);
    await p.tapSel('.together-btn');
    await sleep(300);
    await p.tapSel('texto=Cooperativo');
    await sleep(400);
    await p.tapSel(SEL.comecar);
    await p.waitFor(`!!document.querySelector('.game.coop')`, 5000);
    const lados = [new Set(), new Set()];
    for (let n = 1; n <= 76; n++) {
      await proximoComando(p);
      const lado = await p.eval(`document.querySelector('.callout .cmd').closest('.coop-half').classList.contains('side-1') ? 1 : 0`);
      const acao = await jogar(p);
      lados[lado].add(acao);
      try {
        await p.waitFor(`${PONTOS} >= ${n}`, 6000);
      } catch {
        throw new Error(`o gesto de ${acao} (${lado ? 'metade de cima, girada' : 'metade de baixo'}) não valeu, no acerto ${n}`);
      }
    }
    console.log(`   embaixo: ${[...lados[0]].join(', ')} · em cima (girada): ${[...lados[1]].join(', ')}`);
  },
  // pódio do duelo (2 jogadores, melhor de 5; lento, ~1 min): dois degraus, com as rodadas
  // vencidas, e o texto cabe em cada degrau
  async passaDuelo(p, foto) {
    const podio = `!!document.querySelector(${JSON.stringify(SEL.podio)})`;
    await p.tapSel(SEL.passa);
    await sleep(400);
    await p.tapSel(SEL.comecar);
    for (let i = 0; i < 5; i++) {
      await p.waitFor(`document.querySelector('.pass-ready')?.disabled === false || ${podio}`, 10000);
      if (await p.eval(podio)) break;
      // o cartão da rodada (com o placar das rodadas) cabe na tela, também no Alto contraste
      if (i > 0) await cabeNaTela(p, '.pass-card');
      await p.tapSel(SEL.pronto);
      await proximoComando(p);
      await errar(p);
    }
    await p.waitFor(podio, 10000);
    await sleep(900); // os degraus sobem
    const n = await p.eval(`document.querySelectorAll('.podium-step').length`);
    if (n !== 2) throw new Error(`o pódio do duelo tem ${n} degraus`);
    const vencedor = await p.eval(`document.querySelector('.podium-step.p1 .podium-block').textContent`);
    if (!vencedor.includes('3 rodadas')) throw new Error(`no degrau de quem venceu: ${vencedor}`);
    if (!(await p.eval(`[...document.querySelectorAll('.podium-block')].every((b) => b.scrollHeight <= b.clientHeight + 1)`)))
      throw new Error('o texto não cabe no degrau');
    await cabeNaTela(p, '.podium');
    await p.shot(foto('passa-duelo'));
  },
  // perfis: escolher, criar (nome, bicho, tempo extra) e jogar com ele
  async perfis(p, foto) {
    await p.eval(LIMPAR);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.perfil);
    await p.waitFor(`!!document.querySelector('.profiles-card')`, 2000);
    await sleep(200);
    await p.shot(foto('perfis-escolher'));
    await p.tapSel('texto=Novo perfil');
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await p.tapSel('.editor-name input');
    await p.eval(`document.querySelector('.editor-name input').select()`);
    await p.send('Input.insertText', { text: 'Ana' });
    await p.tapSel('.avatar-grid button:nth-child(3)');
    await p.tapSel('.editor-how button:nth-of-type(1)'); // Começando
    await sleep(200);
    await p.shot(foto('perfis-novo'));
    await p.tapSel('texto=Pronto');
    await p.waitFor(`!document.querySelector('.profile-editor') && !document.querySelector('.profiles-card')`, 2000);
    await sleep(300);
    if (!(await p.eval(`document.querySelector(${JSON.stringify(SEL.perfil)}).textContent.includes('Ana')`)))
      throw new Error('o perfil novo não ficou ativo');
    if (await p.eval('!!history.state?.bate')) throw new Error('entrada do Voltar sobrou no histórico');
    await p.shot(foto('perfis-menu'));
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await p.shot(foto('perfis-partida'));
    // editar e apagar: o Apagar só funciona segurando
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    await p.tapSel(SEL.config);
    await p.tapSel(SEL.comoJoga);
    await p.waitFor(`!!document.querySelector('.profile-editor') && !document.querySelector('.settings-card')`, 2000);
    await sleep(200);
    await p.shot(foto('perfis-editar'));
    const r = await p.rect('texto=Apagar perfil');
    const [x, y] = [r.x + r.w / 2, r.y + r.h / 2];
    await p.tap(x, y);
    await sleep(300);
    if (!(await p.eval(`!!document.querySelector('.profile-editor')`))) throw new Error('um toque apagou o perfil');
    await p.toque('touchStart', [[x, y]]);
    await sleep(2300);
    await p.toque('touchEnd', []);
    await p.waitFor(`!document.querySelector('.profile-editor')`, 2000);
    if (await p.eval(`(localStorage.getItem('bopit.profiles') ?? '').includes('Ana')`)) throw new Error('o perfil não foi apagado');
    if (!(await p.eval(`document.querySelector(${JSON.stringify(SEL.perfil)}).textContent.includes('Quem joga')`)))
      throw new Error('o perfil apagado continuou ativo');
    await sleep(300);
    if (await p.eval('!!history.state?.bate')) throw new Error('entrada do Voltar sobrou no histórico');
  },
  // Passa!: os perfis salvos aparecem para entrar com um toque
  async passaPerfis(p, foto) {
    await p.eval(`localStorage.clear(); localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'muita', best: { vox: 12 } },
      { id: 'vo', name: 'Vovó Lia', avatar: '🐧', color: '#8ac926', help: 'pouca', best: {} },
      { id: 'leo', name: 'Léo', avatar: '🦊', color: '#3a86ff', help: 'nenhuma', best: {} }]))`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.passa);
    await sleep(400);
    await p.shot(foto('passa-perfis'));
    await p.tapSel('.pass-more-chip');
    await sleep(300);
    await p.shot(foto('passa-perfis-incluido'));
  },
  // "Como Ana joga": predefinição, ajustes finos, Voltar e o efeito na partida
  async ajustes(p, foto) {
    const semRolar = (sel) => p.eval(`(() => { const c = document.querySelector('${sel}'); return c.scrollHeight <= c.clientHeight + 1; })()`);
    const preset = (n) => `.editor-how button:nth-of-type(${n})`; // 1 Começando, 2 Normal, 3 Desafio, 4 ajustes finos
    const maisRapido = '[aria-labelledby="tune-start"] [aria-label="Mais rápido"]';
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {} },
      { id: 'leo', name: 'Léo', avatar: '🦊', color: '#3a86ff', help: 'nenhuma', best: {},
        tune: { startBpm: 100, maxBpm: 160, accel: 'normal', earlyOk: false, glow: 'nunca' } }]));
      localStorage.setItem('bopit.profile', 'ana')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.perfil);
    await p.waitFor(`!!document.querySelector('.profiles-card')`, 2000);
    await sleep(200);
    await p.shot(foto('ajustes-escolher'));
    await p.tapSel('[aria-label="Fechar"]');
    await p.waitFor(`!document.querySelector('.profiles-card')`, 2000);
    await p.tapSel(SEL.config);
    await p.tapSel(SEL.comoJoga);
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await p.tapSel(preset(1));
    await sleep(200);
    await p.shot(foto('ajustes-editor'));
    if (!(await semRolar('.profile-editor'))) throw new Error('o editor de perfil precisa rolar');
    await p.tapSel(preset(4));
    await p.waitFor(`!!document.querySelector('.tune-card')`, 2000);
    await sleep(200);
    await p.shot(foto('ajustes-finos'));
    if (!(await semRolar('.tune-card'))) throw new Error('os ajustes finos precisam rolar');
    // o Voltar fecha só os ajustes finos, sem gravar
    await p.tapSel(maisRapido);
    if ((await p.eval(`document.querySelector('[aria-labelledby="tune-start"] output').textContent`)) !== '75')
      throw new Error('o + da velocidade não mudou o valor');
    await p.eval('history.back()');
    await p.waitFor(`!document.querySelector('.tune-card') && !!document.querySelector('.profile-editor')`, 2000);
    if (!(await p.eval(`document.querySelector('.preset.on').textContent.includes('Começando')`)))
      throw new Error('o Voltar dos ajustes finos mudou o perfil');
    // de novo, com Pronto: começa em 75 e o brilho só nas peças novas
    await p.tapSel(preset(4));
    await p.waitFor(`!!document.querySelector('.tune-card')`, 2000);
    await p.tapSel(maisRapido);
    await p.tapSel('texto=Só nas novas');
    await p.tapSel('.tune-card .big');
    await p.waitFor(`!document.querySelector('.tune-card')`, 2000);
    await sleep(200);
    if (!(await p.eval(`document.querySelector('.preset.on').textContent.includes('Personalizado')`)))
      throw new Error('o ajuste fino não virou "Personalizado"');
    await p.shot(foto('ajustes-personalizado'));
    if (!(await semRolar('.profile-editor'))) throw new Error('com "Personalizado", o editor de perfil precisa rolar');
    await p.tapSel('.profile-editor .editor-foot .big');
    await p.waitFor(`!document.querySelector('.profile-editor')`, 2000);
    const ana = await p.eval(`JSON.parse(localStorage.getItem('bopit.profiles')).find((x) => x.id === 'ana')`);
    if (ana.help !== 'muita' || ana.tune?.startBpm !== 75 || ana.tune?.glow !== 'novas' || ana.tune?.earlyOk !== true)
      throw new Error(`perfil gravado errado: ${JSON.stringify(ana)}`);
    // no "Quem vai jogar?", Ana aparece como Personalizado
    await p.tapSel(SEL.perfil);
    await p.waitFor(`!!document.querySelector('.profiles-card')`, 2000);
    await sleep(200);
    await p.shot(foto('ajustes-lista'));
    await p.tapSel('[aria-label="Fechar"]');
    await p.waitFor(`!document.querySelector('.profiles-card')`, 2000);
    // na partida: a peça pedida brilha nos primeiros pedidos, e tocar antes da hora não conta
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    if (!(await p.eval(`!!document.querySelector('.piece.active')`))) throw new Error('a peça pedida não brilhou');
    await jogar(p);
    await p.tapSel(PECA.bop); // antes do próximo comando
    await proximoComando(p); // falha se a partida acabou
    await p.shot(foto('ajustes-partida'));
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    // Desafio (Léo): a peça pedida não brilha
    await p.eval(`localStorage.setItem('bopit.profile', 'leo')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await sleep(150);
    if (await p.eval(`!!document.querySelector('.piece.active')`)) throw new Error('no Desafio, a peça pedida brilhou');
    await p.shot(foto('ajustes-desafio'));
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    // em pé: o editor e os ajustes finos numa coluna
    await p.tela(EM_PE);
    await sleep(300);
    await p.tapSel(SEL.config);
    await p.tapSel(SEL.comoJoga);
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await sleep(200);
    await p.shot(foto('ajustes-editor-em-pe'));
    if (!(await semRolar('.profile-editor'))) throw new Error('em pé, o editor de perfil precisa rolar');
    await p.tapSel(preset(4));
    await p.waitFor(`!!document.querySelector('.tune-card')`, 2000);
    await sleep(200);
    await p.shot(foto('ajustes-finos-em-pe'));
    if (!(await semRolar('.tune-card'))) throw new Error('em pé, os ajustes finos precisam rolar');
  },
  // 3 vidas: o erro mostra a peça certa e a partida segue com contagem; sem fim: pausa se ninguém joga
  async vidas(p, foto) {
    const vidas = () => p.eval(`document.querySelector('.lives .sr-only')?.textContent`);
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'muita', best: { vox: 5 },
        tune: { startBpm: 70, maxBpm: 110, accel: 'devagar', earlyOk: true, glow: 'sempre', errors: 'vidas' } },
      { id: 'leo', name: 'Léo', avatar: '🦊', color: '#3a86ff', help: 'nenhuma', best: { vox: 9 },
        tune: { startBpm: 120, accel: 'nao', errors: 'sem-fim' } }]));
      localStorage.setItem('bopit.profile', 'ana')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    if ((await vidas()) !== 'Vidas: 3 de 3') throw new Error(`vidas no começo: ${await vidas()}`);
    await errar(p);
    await p.waitFor(`!!document.querySelector('.oops')`, 3000);
    await sleep(300);
    await p.shot(foto('vidas-ops'));
    if ((await vidas()) !== 'Vidas: 2 de 3') throw new Error(`depois de 1 erro: ${await vidas()}`);
    // a partida segue: contagem e comando novo, sem cartão de fim
    await p.waitFor(`!!document.querySelector('.callout .count')`, 5000);
    await proximoComando(p);
    await jogar(p);
    await sleep(250);
    await p.shot(foto('vidas-partida'));
    for (let i = 0; i < 2; i++) {
      await proximoComando(p).catch(() => {});
      await errar(p);
      await sleep(400);
    }
    await p.waitFor(`!!document.querySelector('.end-card')`, 8000);
    await sleep(300);
    await p.shot(foto('vidas-fim'));
    if ((await vidas()) !== 'Vidas: 0 de 3') throw new Error(`no fim: ${await vidas()}`);
    // sem fim (Léo): o tempo estoura 3 vezes seguidas e a partida pausa sozinha
    await p.eval(`localStorage.setItem('bopit.profile', 'leo')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.classico);
    await p.waitFor(`!!document.querySelector('.oops')`, 10000);
    await sleep(300);
    await p.shot(foto('semfim-ops'));
    if (await p.eval(`!!document.querySelector('.lives') || document.querySelector('.best').textContent.trim() !== ''`))
      throw new Error('sem fim não deve mostrar vidas nem recorde');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.pausado)})`, 30000);
    if (await p.eval(`!!document.querySelector('.end-card')`)) throw new Error('sem fim terminou a partida');
    await sleep(300);
    await p.shot(foto('semfim-pausa'));
    await p.tapSel(SEL.continuar);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.comando)})`, 8000);
  },
  // "Peças e gestos": um toque, cartões no lugar de mexer o tablet, peças desligadas no Ação
  async pecas(p, foto) {
    const semRolar = (sel) => p.eval(`(() => { const c = document.querySelector('${sel}'); return c.scrollHeight <= c.clientHeight + 1; })()`);
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'vo', name: 'Vovó Lia', avatar: '🐧', color: '#8ac926', help: 'pouca', best: {},
        tune: { oneTap: true, touchOnly: true, off: ['saw', 'shout', 'golf', 'scrub'], fixedOrder: true } }]));
      localStorage.setItem('bopit.profile', 'vo')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.config);
    await p.tapSel(SEL.comoJoga);
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await sleep(200);
    await p.shot(foto('pecas-editor'));
    if (!(await semRolar('.profile-editor'))) throw new Error('o editor de perfil precisa rolar');
    await p.tapSel('texto=Peças e gestos');
    await p.waitFor(`!!document.querySelector('.pieces-card')`, 2000);
    await sleep(200);
    await p.shot(foto('pecas-dialogo'));
    if (!(await semRolar('.pieces-card'))) throw new Error('"Peças e gestos" precisa rolar');
    await p.tapSel('.pieces-card .btn2'); // Cancelar
    await p.tapSel('.profile-editor .editor-foot .btn2');
    await p.waitFor(`!document.querySelector('.overlay')`, 2000);
    // Ação: 4 células vazias, cartões de sensor viram botões e um toque basta no Gira! e no Puxa!
    await p.tapSel(SEL.acao);
    await proximoComando(p);
    if ((await p.eval(`document.querySelectorAll('.piece-off').length`)) !== 4) throw new Error('as peças desligadas apareceram');
    // ordem fixa: a primeira peça a chegar é sempre a Selfie! (4ª célula da grade)
    if (!(await p.eval(`!!document.querySelectorAll('.board.all > .slot')[3].querySelector('.socket.next')`)))
      throw new Error('com a ordem fixa, a próxima peça não é a Selfie!');
    if ((await p.eval(`document.getElementById('gesto-twist').textContent`)) !== 'toque') throw new Error('a descrição do gesto não diz "toque"');
    for (let i = 0; i < 3; i++) {
      if (i) await proximoComando(p);
      const acao = await p.eval(`[...document.querySelector(${JSON.stringify(SEL.comando)}).classList].find((x) => x.startsWith('cmd-')).slice(4)`);
      // no modo um toque, a mão animada só toca, mesmo no Gira!
      if (acao === 'twist' && !(await p.eval(`!!document.querySelector('.knob-wrap .gesture-hand.hand-tap')`)))
        throw new Error('no modo um toque, a mão do Gira! não é a de tocar');
      await p.tapSel(PECA[acao]); // só um toque, mesmo no Gira! e no Puxa!
      await sleep(150);
    }
    if ((await p.eval(`document.querySelector('.score').textContent.match(/\\d+/)[0]`)) !== '3')
      throw new Error('um toque não valeu como gesto');
    await sleep(200);
    await p.shot(foto('pecas-acao'));
  },
  // teclas e acionadores: escolher no perfil (Trocar e a tecla), jogar o Clássico só com elas
  // (a escolhida vale até com o foco no Pausar ou noutra peça; a de sempre do Gira! sai dele) e
  // o clique sem toque (TalkBack, Acesso por interruptor), que faz o gesto inteiro do Gira!
  async acionadores(p, foto) {
    const falha = (msg) => {
      throw new Error(`acionadores: ${msg}`);
    };
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'teo', name: 'Téo', avatar: '🦊', color: '#ff9f1c', help: 'nenhuma', best: {} }]));
      localStorage.setItem('bopit.profile', 'teo')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.config);
    await p.tapSel(SEL.comoJoga);
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    await p.tapSel('texto=Peças e gestos');
    await p.waitFor(`!!document.querySelector('.pieces-card')`, 2000);
    await sleep(200);
    await p.shot(foto('acionadores-pecas'));
    if (!(await p.eval(`document.querySelector('.keys-entry').textContent.includes('As de sempre')`)))
      falha('o resumo não diz "As de sempre"');
    await p.tapSel('.keys-entry');
    await p.waitFor(`!!document.querySelector('.keys-card')`, 2000);
    await sleep(200);
    // o foco começa no Trocar do Bate!: um acionador apertado antes da hora não fecha o diálogo
    if (!(await p.eval(`document.activeElement === document.querySelector('.keys-row[data-action=bop] .keys-change')`)))
      falha('o foco não começou no Trocar do Bate!');
    await p.shot(foto('acionadores-dialogo'));
    await cabeNaTela(p, '.keys-card');
    const kbds = (a) =>
      p.eval(`[...document.querySelectorAll('.keys-row[data-action=${a}] kbd')].map((k) => k.textContent).join(',')`);
    if ((await kbds('bop')) !== 'Espaço' || (await kbds('twist')) !== 'A,D,Seta ←,Seta →')
      falha(`as de sempre: Bate! ${await kbds('bop')}, Gira! ${await kbds('twist')}`);
    const escolher = async (a, tecla) => {
      await p.tapSel(`.keys-row[data-action=${a}] .keys-change`);
      await p.waitFor(`!!document.querySelector('.keys-row[data-action=${a}].waiting')`, 1000);
      await p.tecla(tecla);
      await p.waitFor(`!document.querySelector('.keys-row.waiting')`, 1000).catch(() => falha(`a tecla não chegou ao ${a}`));
    };
    await escolher('bop', '1');
    await escolher('twist', '2');
    // o Espaço era do Bate! (que agora tem o 1); ao soltar, não clica de novo o Trocar em foco
    await p.eval(`document.querySelector('.keys-row[data-action=pull] .keys-change').focus()`);
    await escolher('pull', ' ');
    await sleep(200);
    if (await p.eval(`!!document.querySelector('.keys-row.waiting')`)) falha('o Espaço clicou de novo o Trocar');
    const got = [await kbds('bop'), await kbds('twist'), await kbds('pull')].join(' | ');
    if (got !== '1 | 2 | Espaço') falha(`teclas escolhidas: ${got}`);
    await p.shot(foto('acionadores-recebeu'));
    // o Esc cancela a espera sem mudar nada
    await p.tapSel('.keys-row[data-action=selfie] .keys-change');
    await p.tecla('Escape');
    await p.waitFor(`!document.querySelector('.keys-row.waiting')`, 1000).catch(() => falha('o Esc não cancelou'));
    if ((await kbds('selfie')) !== 'E') falha(`o Esc mudou a tecla da Selfie! (${await kbds('selfie')})`);
    await sleep(800); // a linha que recebeu a tecla apaga
    await p.shot(foto('acionadores-escolhidas'));
    await p.tapSel('.keys-card .big'); // Pronto
    await p.waitFor(`!document.querySelector('.keys-card')`, 2000);
    const resumo = await p.eval(`document.querySelector('.keys-entry').textContent`);
    if (!resumo.includes('Bate 1 · Gira 2 · Puxa Espaço')) falha(`resumo: ${resumo}`);
    await p.tapSel('.pieces-card .big'); // Pronto
    await p.waitFor(`!document.querySelector('.pieces-card')`, 2000);
    if (!(await p.eval(`document.querySelector('.profile-editor').textContent.includes('teclas próprias')`)))
      falha('o editor não resume "teclas próprias"');
    await p.tapSel('.profile-editor .editor-foot .big'); // Pronto do editor
    await p.waitFor(`!document.querySelector('.overlay')`, 2000);
    const salvo = await p.eval(`JSON.stringify(JSON.parse(localStorage.getItem('bopit.profiles'))[0].tune.keys)`);
    if (salvo !== '{"bop":"Digit1","twist":"Digit2","pull":"Space"}') falha(`gravado: ${salvo}`);

    await p.tapSel(SEL.classico);
    const pontos = `+(/Pontos: (\\d+)/.exec(document.querySelector('.score').textContent)?.[1] ?? -1)`;
    const comando = `[...document.querySelector(${JSON.stringify(SEL.comando)}).classList].find((x) => x.startsWith('cmd-')).slice(4)`;
    // 1º comando, Bate!: o acionador 1
    await proximoComando(p);
    await p.tecla('1');
    await p.waitFor(`${pontos} === 1`, 2000).catch(() => falha('o 1 não fez o Bate!'));
    // 2º, Gira!: a seta, que era dele, não conta mais; um toque sem girar também não
    await proximoComando(p);
    await p.tecla('ArrowLeft');
    const knob = await p.rect(PECA.twist);
    await p.tap(knob.x + knob.w / 2, knob.y + knob.h / 2);
    await sleep(800); // longe do toque: o clique a seguir não é dele
    if ((await p.eval(pontos)) !== 1 || (await p.eval(`!!document.querySelector('.slot.miss, .end-card')`)))
      falha('a seta ou o toque sem girar contou');
    // o clique sem toque (como o do TalkBack ou do Acesso por interruptor) faz o gesto inteiro
    await p.eval(`document.querySelector('.slot-twist [role=button]').click()`);
    await p.waitFor(`${pontos} === 2`, 2000).catch(() => falha('o clique sem toque não fez o Gira!'));
    // 3º, Puxa!: o Espaço escolhido vale com o foco no Pausar, e não pausa
    await proximoComando(p);
    await p.eval(`document.querySelector('.pause-btn').focus()`);
    await p.tecla(' ');
    await p.waitFor(`${pontos} === 3`, 2000).catch(() => falha('o Espaço com o foco no Pausar não fez o Puxa!'));
    await sleep(200);
    if (await p.eval(`!!document.querySelector(${JSON.stringify(SEL.pausado)})`)) falha('o Espaço pausou a partida');
    // mais 3, com o foco no Bate!: o Espaço do Puxa! vale como Puxa!, não como o Bate! em foco
    await p.eval(`document.querySelector('.slot-bop [role=button]').focus()`);
    const TECLA = { bop: '1', twist: '2', pull: ' ' };
    for (let i = 4; i <= 6; i++) {
      await proximoComando(p);
      const acao = await p.eval(comando);
      await p.tecla(TECLA[acao]);
      await p.waitFor(`${pontos} === ${i}`, 2000).catch(() => falha(`a tecla do ${acao} não contou`));
    }
    await p.shot(foto('acionadores-partida'));
    // a tecla de outra peça é erro; no cartão do fim, o 1 não recomeça (Espaço e Enter são do botão em foco)
    await proximoComando(p);
    await p.tecla((await p.eval(comando)) === 'bop' ? '2' : '1');
    await p.waitFor(`!!document.querySelector('.end-card')`, 4000).catch(() => falha('a tecla errada não encerrou'));
    await sleep(300);
    await p.tecla('1');
    await sleep(500);
    if (!(await p.eval(`!!document.querySelector('.end-card')`))) falha('o 1 recomeçou a partida no cartão do fim');
    await p.shot(foto('acionadores-fim'));
  },
  // menus narrados: segurar um botão fala o nome dele e não aperta; um toque normal aperta; as
  // peças não falam; o "segure 3 s" fala e continua enchendo; desligado, nada fala
  async narrar(p, foto) {
    const falha = (msg) => {
      throw new Error(`narrar: ${msg}`);
    };
    // a voz do Android, anotada em vez de falada (o Chrome de teste não tem voz)
    const escutar = () =>
      p.eval(`window.__falas = []; speechSynthesis.speak = (u) => __falas.push(u.text); speechSynthesis.cancel = () => {}; true`);
    const falas = () => p.eval(`window.__falas.join(' | ')`);
    const limpar = () => p.eval('window.__falas = []');
    await escutar();
    await p.tapSel(SEL.config);
    await p.waitFor(`!!document.querySelector('.settings-card')`, 2000);
    await p.tapSel('[aria-label="Narrar botões"]');
    await p.waitFor(`document.querySelector('[aria-label="Narrar botões"]').getAttribute('aria-checked') === 'true'`, 1000);
    if (!(await falas()).includes('Segure um botão')) falha(`ao ligar, falou "${await falas()}"`);
    await sleep(150);
    await p.shot(foto('narrar-ajustes'));
    await cabeNaTela(p, '.settings-card');
    // segurar o Som: "Som, ligado", e o som continua ligado
    await limpar();
    await p.tapSel('[aria-label="Som"]', 900);
    await sleep(300);
    if ((await falas()) !== 'Som, ligado') falha(`o Som falou "${await falas()}"`);
    if ((await p.eval(`document.querySelector('[aria-label="Som"]').getAttribute('aria-checked')`)) !== 'true')
      falha('segurar o Som desligou o som');
    // com o som desligado, não fala, e a explicação avisa
    await p.tapSel('[aria-label="Som"]');
    await p
      .waitFor(`document.getElementById('narrate-hint').textContent.includes('som desligado')`, 1000)
      .catch(() => falha('com o som desligado, a explicação não avisa'));
    await p.tapSel('[aria-label="Som"]');
    await p.waitFor(`document.querySelector('[aria-label="Som"]').getAttribute('aria-checked') === 'true'`, 1000);
    await p.tapSel('[aria-label="Fechar"]');
    await p.waitFor(`!document.querySelector('.overlay')`, 2000);
    // segurar o Aprender: fala, marca o botão enquanto o dedo está nele e não abre
    await limpar();
    const r = await p.rect(SEL.aprender);
    await p.tap(r.x + r.w / 2, r.y + r.h / 2, 900, false);
    if (!(await p.eval(`!!document.querySelector('${SEL.aprender}.narrated')`))) falha('o botão segurado não ficou marcado');
    await p.shot(foto('narrar-segurando'));
    await p.toque('touchEnd', []);
    await sleep(400);
    if (!(await falas()).startsWith('Aprender')) falha(`o Aprender falou "${await falas()}"`);
    if (!(await p.eval(`!!document.querySelector(${JSON.stringify(SEL.menu)})`))) falha('segurar abriu o Aprender');
    if (await p.eval(`!!document.querySelector('.narrated')`)) falha('a marca ficou depois de soltar');
    // antes do primeiro toque solto na página, o Chrome não deixa falar: segurar marca o botão, e a
    // fala sai ao soltar (o Chrome de teste finge que ninguém tocou ainda)
    await limpar();
    await p.eval(
      `Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: false, isActive: false }, configurable: true }); true`,
    );
    await p.tap(r.x + r.w / 2, r.y + r.h / 2, 900, false);
    if (!(await p.eval(`!!document.querySelector('${SEL.aprender}.narrated')`))) falha('no primeiro toque, o botão não ficou marcado');
    if (await falas()) falha(`no primeiro toque, falou antes de soltar: "${await falas()}"`);
    await p.toque('touchEnd', []);
    await sleep(400);
    await p.eval('delete navigator.userActivation; true');
    if (!(await falas()).startsWith('Aprender')) falha(`no primeiro toque, ao soltar falou "${await falas()}"`);
    if (!(await p.eval(`!!document.querySelector(${JSON.stringify(SEL.menu)})`))) falha('no primeiro toque, segurar abriu o Aprender');
    // um toque normal abre
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tutorial')`, 2000).catch(() => falha('o toque normal não abriu o Aprender'));
    await sleep(300);
    // no Aprender, o chip fala e não troca de lição; a peça não fala (segurar faz parte de gestos)
    await limpar();
    await p.tapSel('.tut-chip.cmd-twist', 900);
    await sleep(300);
    if (!(await falas()).startsWith('Gira!')) falha(`o chip falou "${await falas()}"`);
    if (await p.eval(`document.querySelector('.tut-chip.cmd-twist').classList.contains('on')`)) falha('segurar o chip trocou a lição');
    await limpar();
    await p.tapSel('.tut-piece .piece', 900);
    await sleep(300);
    if (await falas()) falha(`a peça falou "${await falas()}"`);
    await p.tapSel('texto=Voltar');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 2000);
    // o "segure 3 s" da Área dos adultos fala logo e abre nos 3 s, como sempre
    await limpar();
    await abrirAdultos(p);
    if (!(await falas()).startsWith('Área dos adultos')) falha(`a Área dos adultos falou "${await falas()}"`);
    await p.tapSel('texto=Voltar');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 2000);
    // desligado: segurar não fala
    await p.tapSel(SEL.config);
    await p.waitFor(`!!document.querySelector('.settings-card')`, 2000);
    await p.tapSel('[aria-label="Narrar botões"]');
    await p.waitFor(`document.querySelector('[aria-label="Narrar botões"]').getAttribute('aria-checked') === 'false'`, 1000);
    await limpar();
    await p.tapSel('texto=Tema e animações', 900);
    await sleep(300);
    if (await falas()) falha(`desligado, falou "${await falas()}"`);
    if (await p.eval(`!!document.querySelector('.narrated')`)) falha('desligado, marcou o botão');
  },
  // jogar sem olhar: no Clássico, três faixas de ponta a ponta (Bate!, Gira!, Puxa!), que na
  // contagem só fazem o som; um toque basta; o erro encerra com o fim falado e o "Jogar de novo"
  // no meio da tela, que recomeça
  async semOlhar(p, foto) {
    const falha = (msg) => {
      throw new Error(`semOlhar: ${msg}`);
    };
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'bia', name: 'Bia', avatar: '🐼', color: '#e71d36', help: 'nenhuma', best: {}, tune: { blind: true, oneTap: true } }]));
      localStorage.setItem('bopit.profile', 'bia')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    // no perfil: a terceira opção dos gestos, com a explicação
    await p.tapSel(SEL.config);
    await p.tapSel(SEL.comoJoga);
    await p.waitFor(`!!document.querySelector('.profile-editor')`, 2000);
    if (!(await p.eval(`document.querySelector('.profile-editor').textContent.includes('sem olhar')`)))
      falha('o resumo de "Peças e gestos" não diz "sem olhar"');
    await p.tapSel('texto=Peças e gestos');
    await p.waitFor(`!!document.querySelector('.pieces-card')`, 2000);
    await sleep(200);
    const escolhida = await p.eval(`document.querySelector('#pieces-tap + .tune-opts [aria-pressed=true]').textContent`);
    if (!escolhida.includes('Sem olhar')) falha(`gesto escolhido: ${escolhida}`);
    await p.shot(foto('olhar-pecas'));
    await p.tapSel('.pieces-card .btn2'); // Cancelar
    await p.tapSel('.profile-editor .editor-foot .btn2');
    await p.waitFor(`!document.querySelector('.overlay')`, 2000);
    // a voz do Android, anotada em vez de falada
    await p.eval(`window.__falas = []; speechSynthesis.speak = (u) => __falas.push(u.text); speechSynthesis.cancel = () => {}; true`);
    await p.tapSel(SEL.classico);
    await p.waitFor(`!!document.querySelector('.board.zones')`, 3000).catch(() => falha('o Clássico não virou faixas'));
    const faixas = await p.eval(`[...document.querySelectorAll('.board.zones .zone')].map((e) => {
      const b = e.getBoundingClientRect(); return { a: e.parentElement.dataset.piece, x: b.x, w: b.width, h: b.height }; })`);
    if (faixas.map((f) => f.a).join() !== 'bop,twist,pull') falha(`ordem das faixas: ${faixas.map((f) => f.a)}`);
    if (!(faixas[0].x < faixas[1].x && faixas[1].x < faixas[2].x)) falha('as faixas não vão da esquerda para a direita');
    if (faixas.some((f) => Math.abs(f.w - faixas[0].w) > 2)) falha('faixas de larguras diferentes');
    const altura = await p.eval('innerHeight');
    if (faixas.some((f) => f.h < altura * 0.5)) falha(`faixas baixas: ${faixas.map((f) => Math.round(f.h))} de ${altura}`);
    await cabeNaTela(p, '.board.zones .zone');
    const pontos = `+(/Pontos: (\\d+)/.exec(document.querySelector('.score').textContent)?.[1] ?? -1)`;
    const comando = `[...document.querySelector(${JSON.stringify(SEL.comando)}).classList].find((x) => x.startsWith('cmd-')).slice(4)`;
    const tocarFaixa = async (a) => {
      const r = await p.rect(`.board.zones .slot-${a} .zone`);
      await p.tap(r.x + r.w / 2, r.y + r.h * 0.7);
    };
    // na contagem, tocar uma faixa não conta (só o som da peça)
    await p.waitFor(`!!document.querySelector('.callout .count')`, 3000);
    await tocarFaixa('twist');
    await sleep(200);
    await p.shot(foto('olhar-contagem'));
    if ((await p.eval(pontos)) > 0 || (await p.eval(`!!document.querySelector('.slot.miss, .oops')`))) falha('o toque na contagem contou');
    // um toque na faixa certa
    for (let i = 1; i <= 3; i++) {
      await proximoComando(p);
      if (i === 1) {
        // a faixa pedida acende e engrossa a borda (a pista que não é só cor); as outras, não
        const bordas = await p.eval(`[...document.querySelectorAll('.board.zones .zone')].map((e) =>
          e.classList.contains('active') + ':' + getComputedStyle(e).borderTopWidth)`);
        if (!bordas.includes('true:8px') || bordas.filter((b) => b === 'false:4px').length !== 2) falha(`bordas das faixas: ${bordas}`);
      }
      await tocarFaixa(await p.eval(comando));
      await p.waitFor(`${pontos} === ${i}`, 2000).catch(() => falha(`o toque na faixa não contou (${i})`));
    }
    await p.shot(foto('olhar-partida'));
    // a pausa é falada, e o "Continuar" fica no meio da tela (o "Recomeçar" e o "Sair", embaixo)
    await p.eval('window.__falas = []');
    await p.tapSel(SEL.pausar);
    await p.waitFor(`!!document.querySelector('.pause-card.blind')`, 2000).catch(() => falha('a pausa não veio'));
    await sleep(300);
    const pausa = await p.eval(`window.__falas.join(' | ')`);
    if (pausa !== 'Pausado. Para continuar, toque no meio da tela.') falha(`a pausa falou "${pausa}"`);
    const meioPausa = await p.eval(`document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('button')?.textContent ?? ''`);
    if (!meioPausa.includes('Continuar')) falha(`na pausa, no meio da tela está "${meioPausa}"`);
    await cabeNaTela(p, '.pause-card');
    await p.shot(foto('olhar-pausa'));
    await p.tap((await p.eval('innerWidth')) / 2, altura / 2);
    await p.waitFor(`!document.querySelector('.pause-card')`, 2000).catch(() => falha('tocar no meio da tela não continuou'));
    if ((await p.eval(pontos)) !== 3) falha('a pausa mudou o placar');
    // a faixa errada encerra: o fim é falado, e o "Jogar de novo" fica no meio da tela
    await proximoComando(p);
    const certa = await p.eval(comando);
    await tocarFaixa(certa === 'bop' ? 'pull' : 'bop');
    await p.waitFor(`!!document.querySelector('.slot.reveal')`, 2000);
    await sleep(300);
    await p.shot(foto('olhar-erro'));
    await p.waitFor(`!!document.querySelector('.end-card.blind')`, 4000).catch(() => falha('o cartão do fim não veio'));
    await sleep(400);
    const fala = await p.eval(`window.__falas.join(' | ')`);
    // o perfil não tinha recorde: os 3 pontos são o primeiro recorde
    const fim = /(Você bateu|Você puxou)\. Era (Bate|Gira|Puxa)! 3 pontos\. Primeiro recorde! Para jogar de novo, toque no meio da tela\./;
    if (!fim.test(fala)) falha(`o fim falou "${fala}"`);
    const meio = await p.eval(`document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('button')?.textContent ?? ''`);
    if (!meio.includes('Jogar de novo')) falha(`no meio da tela está "${meio}"`);
    await p.shot(foto('olhar-fim'));
    await cabeNaTela(p, '.end-card');
    const w = await p.eval('innerWidth');
    await p.tap(w / 2, altura / 2);
    await p.waitFor(`!document.querySelector('.end-card') && !!document.querySelector('.board.zones')`, 3000).catch(() =>
      falha('tocar no meio da tela não recomeçou'),
    );
  },
  // ritmo visível: 4 pontos que acendem a cada batida; barra de prazo que esvazia (não no Começando)
  async ritmo(p, foto) {
    const aceso = `[...document.querySelectorAll('.beats span')].findIndex((x) => x.classList.contains('on'))`;
    // quanto resta na barra (escala horizontal da parte cheia); null sem barra
    const barra = `(() => { const b = document.querySelector('.time-bar.end > span'); if (!b) return null;
      const m = getComputedStyle(b).transform; return m === 'none' ? 1 : new DOMMatrix(m).a; })()`;
    await p.tapSel(SEL.classico);
    // na contagem, cada número acende um ponto, e o ponto aceso anda com a batida
    await p.waitFor(`!!document.querySelector('.callout .count') && ${aceso} >= 0`, 5000);
    await sleep(100);
    await p.shot(foto('ritmo-contagem'));
    const antes = await p.eval(aceso);
    await p.waitFor(`${aceso} !== ${antes}`, 1500);
    // com o comando, a barra aparece cheia e vai esvaziando
    await proximoComando(p);
    const cheia = await p.eval(barra);
    if (cheia === null) throw new Error('sem barra de prazo no Normal');
    await sleep(900);
    const depois = await p.eval(barra);
    if (!(depois < cheia - 0.1 && depois > 0)) throw new Error(`a barra não esvaziou: ${cheia} → ${depois}`);
    await p.shot(foto('ritmo-prazo'));
    // pausado: a música para e o ritmo sai da tela
    await p.tapSel(SEL.pausar);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.pausado)})`, 2000);
    if (await p.eval(`!!document.querySelector('.rhythm')`)) throw new Error('o ritmo ficou na tela com a partida pausada');
    await p.tapSel(SEL.sair);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    // Começando: só os pontos, sem a barra
    await p.eval(`localStorage.setItem('bopit.profiles', JSON.stringify([
      { id: 'ana', name: 'Ana', avatar: '🐼', color: '#e71d36', help: 'muita', best: {},
        tune: { startBpm: 70, maxBpm: 110, accel: 'devagar', earlyOk: true, glow: 'sempre', errors: 'vidas', timeBar: false } }]));
      localStorage.setItem('bopit.profile', 'ana')`);
    await p.ir(URL_APP);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
    await p.tapSel(SEL.classico);
    await proximoComando(p);
    await sleep(400);
    if ((await p.eval(barra)) !== null) throw new Error('o Começando mostrou a barra de prazo');
    if ((await p.eval(`document.querySelectorAll('.beats span').length`)) !== 4) throw new Error('sem os 4 pontos da batida');
    await p.shot(foto('ritmo-sem-barra'));
  },
  // mão animada na peça que a pessoa ainda não sabe, até ela tentar; progresso do Gira! e do Puxa!
  async maos(p, foto) {
    const mao = (sel) => p.eval(`!!document.querySelector('${sel} .gesture-hand')`);
    // pede um comando e espera ser o da peça `acao`, acertando as outras no caminho
    const ate = async (acao) => {
      for (let i = 0; i < 8; i++) {
        await proximoComando(p);
        const c = await p.eval(`[...document.querySelector(${JSON.stringify(SEL.comando)}).classList].find((x) => x.startsWith('cmd-')).slice(4)`);
        if (c === acao) return;
        await jogar(p);
      }
      throw new Error(`o comando ${acao} não veio`);
    };
    await p.tapSel(SEL.classico);
    await ate('bop');
    await sleep(500);
    if (!(await mao('.piece.bop'))) throw new Error('sem a mão no 1º Bate!');
    await p.shot(foto('maos-bate'));
    await jogar(p);
    // Gira!: a mão dá a volta no disco; ao encostar, some, e o anel mostra quanto falta
    await ate('twist');
    await sleep(700);
    if (!(await p.eval(`!!document.querySelector('.knob-wrap .gesture-hand.hand-circle')`))) throw new Error('sem a mão no 1º Gira!');
    await p.shot(foto('maos-gira'));
    const k = await p.rect(PECA.twist);
    const [kx, ky, raio] = [k.x + k.w / 2, k.y + k.h / 2, Math.min(k.w, k.h) * 0.35];
    const arco = (graus) => [kx + raio * Math.cos(((graus - 90) * Math.PI) / 180), ky + raio * Math.sin(((graus - 90) * Math.PI) / 180)];
    await p.toque('touchStart', [arco(0)]);
    for (let g = 4; g <= 20; g += 4) {
      await p.toque('touchMove', [arco(g)]);
      await sleep(25);
    }
    await sleep(150);
    if (await mao('.knob-wrap')) throw new Error('a mão do Gira! não sumiu ao encostar');
    if (!(await p.eval(`!!document.querySelector('.knob-wrap .ring-fill')`))) throw new Error('o anel do Gira! não encheu');
    await p.shot(foto('maos-gira-progresso'));
    for (let g = 24; g <= 72; g += 4) {
      await p.toque('touchMove', [arco(g)]);
      await sleep(25);
    }
    await p.toque('touchEnd', []);
    // Puxa!: o trilho acende atrás da bola enquanto ela desce
    await ate('pull');
    await sleep(400);
    if (!(await mao('.handle'))) throw new Error('sem a mão no 1º Puxa!');
    await p.shot(foto('maos-puxa'));
    const h = await p.rect(PECA.pull);
    const [hx, hy] = [h.x + h.w / 2, h.y + h.h / 2];
    await p.toque('touchStart', [[hx, hy]]);
    for (let d = 6; d <= 30; d += 6) {
      await p.toque('touchMove', [[hx, hy + d]]);
      await sleep(25);
    }
    await sleep(150);
    await p.shot(foto('maos-puxa-progresso'));
    for (let d = 36; d <= 80; d += 8) {
      await p.toque('touchMove', [[hx, hy + d]]);
      await sleep(25);
    }
    await p.toque('touchEnd', []);
    // as três acertadas ficam guardadas; o Bate! de novo vem sem a mão
    await p.waitFor(`(JSON.parse(localStorage.getItem('bopit.learned') || '[]')).length === 3`, 3000);
    await ate('bop');
    await sleep(300);
    if (await mao('.piece.bop')) throw new Error('a mão voltou numa peça que a pessoa já sabe');
    await p.tapSel(SEL.pausar);
    await p.tapSel(SEL.sair);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`, 3000);
    // Aprender: a mão mostra o gesto até a primeira tentativa
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-piece')`, 3000);
    await p.tapSel('.tut-chip.cmd-hammer');
    await sleep(500);
    if (!(await p.eval(`!!document.querySelector('.tut-piece .gesture-hand.hand-tap2')`))) throw new Error('sem a mão no Aprender');
    await p.shot(foto('maos-aprender'));
    await p.tapSel(PECA.hammer);
    await sleep(200);
    if (await p.eval(`!!document.querySelector('.tut-piece .gesture-hand')`)) throw new Error('a mão do Aprender não sumiu ao tocar');
  },
  // peças de toque no meio do gesto (no Aprender): cada etapa mostra que contou
  async toques(p, foto) {
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-piece')`, 3000);
    const licao = async (id) => {
      await p.tapSel(`.tut-chip.cmd-${id}`);
      await sleep(400);
    };
    const tem = (sel) => p.eval(`!!document.querySelector(${JSON.stringify(sel)})`);
    const texto = (sel) => p.eval(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
    // Martela!: no 1º toque o prego afunda, o martelo bate e a dica vira "+1!"
    await licao('hammer');
    await p.tapSel(PECA.hammer);
    await sleep(120);
    if ((await texto('.nail-pad .gesture-badge')) !== '+1!') throw new Error('o Martela! não contou o 1º toque');
    if (!(await tem('.nail-pad .hammer-hit'))) throw new Error('o martelo não apareceu');
    await p.shot(foto('toques-martela'));
    // Estoura!: o balão cresce a cada toque, e a dica diz quantos faltam
    await licao('pop');
    await p.tapSel(PECA.pop);
    await sleep(80);
    await p.tapSel(PECA.pop);
    await sleep(200);
    if ((await texto('.balloon-pad .gesture-badge')) !== '1!') throw new Error('o Estoura! não contou os toques');
    await p.shot(foto('toques-estoura'));
    // Canta!: enquanto o dedo segura, o anel enche
    await licao('sing');
    const m = await p.rect(PECA.sing);
    await p.toque('touchStart', [[m.x + m.w / 2, m.y + m.h / 2]]);
    await sleep(180);
    if (!(await tem('.mic.holding'))) throw new Error('o Canta! não percebeu o dedo segurando');
    await p.shot(foto('toques-canta'));
    await p.toque('touchEnd', []);
    // Tacada!: puxado o bastante, o taco fica amarelo e aparece "Solte!"
    await licao('golf');
    const g = await p.rect(PECA.golf);
    const [gx, gy] = [g.x + g.w / 2, g.y + g.h / 2];
    await p.toque('touchStart', [[gx, gy]]);
    for (let d = 10; d <= 80; d += 10) {
      await p.toque('touchMove', [[gx - d, gy]]);
      await sleep(25);
    }
    await sleep(120);
    if (!(await tem('.club.ready')) || !(await tem('.golf-release'))) throw new Error('a Tacada! não armou');
    await p.shot(foto('toques-tacada'));
    await p.toque('touchEnd', []);
    await sleep(400);
    // Limpa!: onde o dedo passa a sujeira some, a esponja sai e a barra enche
    await licao('scrub');
    const w = await p.rect(PECA.scrub);
    await p.toque('touchStart', [[w.x + w.w * 0.2, w.y + w.h * 0.3]]);
    for (let i = 1; i <= 6; i++) {
      await p.toque('touchMove', [[w.x + w.w * (0.2 + i * 0.1), w.y + w.h * 0.3]]);
      await sleep(25);
    }
    await p.toque('touchEnd', []);
    await sleep(150);
    if (await tem('.window .sponge')) throw new Error('a esponja do Limpa! não saiu ao esfregar');
    await p.shot(foto('toques-limpa'));
    // Peteleco!: no acerto, a bola sai disparada com um rastro
    await licao('flick');
    const f = await p.rect(PECA.flick);
    const [fx, fy] = [f.x + f.w / 2, f.y + f.h * 0.6];
    await p.toque('touchStart', [[fx, fy]]);
    for (let d = 15; d <= 60; d += 15) {
      await p.toque('touchMove', [[fx, fy - d]]);
      await sleep(16);
    }
    await p.toque('touchEnd', []);
    await sleep(90);
    if (!(await tem('.flick-trail'))) throw new Error('o Peteleco! não deixou rastro');
    await p.shot(foto('toques-peteleco'));
  },
  // cartões de sensor com o sensor funcionando (leituras simuladas, no Aprender): as setas
  // aparecem, o tablet animado fica dentro do cartão nos dois extremos do movimento, e a
  // barra aparece quando o gesto começa
  async cartoes(p, foto) {
    await p.tapSel(SEL.aprender);
    await p.waitFor(`!!document.querySelector('.tut-piece')`, 3000);
    // o Chrome sem tela não tem acelerômetro: leituras de um tablet parado, a cada 16 ms
    await p.eval(`window.__g = [0.3, 9.6, 1.2]; setInterval(() => { const [x, y, z] = window.__g;
      window.dispatchEvent(new DeviceMotionEvent('devicemotion', { interval: 16,
        accelerationIncludingGravity: { x, y, z }, acceleration: { x: 0, y: 0, z: 0 } })); }, 16)`);
    const DUR = { drink: 0.9, cradle: 0.8, answer: 0.9, saw: 0.25 };
    const nomes = { drink: 'bebe', cradle: 'nina', answer: 'atende', saw: 'serra' };
    for (const id of Object.keys(DUR)) {
      await p.tapSel(`.tut-chip.cmd-${id}`);
      await sleep(900); // o Aprender decide se há sensor 600 ms depois de armar
      if (!(await p.eval(`!!document.querySelector('.motion-card.moving:not(.tap) .mv-arrow, .motion-card.moving:not(.tap) .mv-lines')`)))
        throw new Error(`o cartão do ${id} não mostra o movimento com o sensor funcionando`);
      for (const atraso of [0, -DUR[id]]) {
        const fora = await p.eval(`(() => {
          const t = document.querySelector('.motion-card .mv-tablet'); // não o da miniatura no chip
          t.style.animationDelay = '${atraso}s';
          t.style.animationPlayState = 'paused';
          const c = document.querySelector('.motion-card').getBoundingClientRect();
          const b = t.getBoundingClientRect();
          return b.left < c.left - 1 || b.top < c.top - 1 || b.right > c.right + 1 || b.bottom > c.bottom + 1;
        })()`);
        if (fora) throw new Error(`o tablet do ${id} sai do cartão no movimento`);
      }
      await p.eval(`document.querySelector('.motion-card .mv-tablet').removeAttribute('style')`);
      await p.shot(foto(`cartoes-${nomes[id]}`));
    }
    // Bebe! inclinado 20° (metade dos 40°): a barra aparece pela metade
    await p.tapSel('.tut-chip.cmd-drink');
    await sleep(900);
    await p.eval(`window.__g = [0.3, 8.61, 4.41]`);
    await p.waitFor(`!!document.querySelector('.motion-card .motion-bar')`, 2000);
    await sleep(400);
    await p.shot(foto('cartoes-bebe-metade'));
  },
  // leitor de tela e teclado: papel, nome e gesto das peças, região viva do comando,
  // Enter faz o gesto inteiro, foco preso nos diálogos
  async teclado(p, foto) {
    const falha = (msg) => {
      throw new Error(`teclado: ${msg}`);
    };
    await p.tecla('Tab');
    await sleep(150);
    await p.shot(foto('teclado-foco'));
    await p.tapSel(SEL.classico);
    const pontos = `+(/Pontos: (\\d+)/.exec(document.querySelector('.score').textContent)?.[1] ?? -1)`;
    // as 3 primeiras são sempre Bate!, Gira! e Puxa!: todas pelo Enter, inclusive as de arrastar
    for (let i = 1; i <= 3; i++) {
      await proximoComando(p);
      const palavra = await p.eval(`document.querySelector('[aria-live=assertive]').textContent.trim()`);
      if (!palavra) falha('a região viva não anunciou o comando');
      if (i === 1) {
        await p.send('Accessibility.enable');
        const { nodes } = await p.send('Accessibility.getFullAXTree');
        const pecas = nodes
          .filter((n) => !n.ignored && n.role?.value === 'button' && /!$/.test(n.name?.value ?? ''))
          .map((n) => `${n.name.value} (${n.description?.value ?? 'sem descrição'})`);
        console.log('   peças:', pecas.join(', '));
        if (pecas.length !== 3 || pecas.some((x) => x.includes('sem descrição'))) falha('peças sem papel, nome ou gesto');
      }
      const ok = await p.eval(`(() => { const w = document.querySelector('[aria-live=assertive]').textContent.trim();
        const e = [...document.querySelectorAll('.board [role=button]')].find((b) => b.getAttribute('aria-label') === w);
        if (!e) return false; e.focus(); return true; })()`);
      if (!ok) falha(`peça "${palavra}" não encontrada`);
      await p.tecla('Enter');
      await p.waitFor(`${pontos} === ${i}`, 2000).catch(() => falha(`Enter em "${palavra}" não marcou ponto`));
    }
    // Espaço no Pausar abre a pausa (e não vira um Bate!)
    await p.eval(`document.querySelector('.pause-btn').focus()`);
    await p.tecla(' ');
    await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.pausado)})`, 2000);
    if (!(await p.eval(`document.activeElement.textContent.includes('Continuar')`))) falha('foco fora do Continuar');
    for (let i = 0; i < 5; i++) await p.tecla('Tab');
    if (!(await p.eval(`!!document.activeElement.closest('[role=dialog]')`))) falha('o Tab saiu do diálogo');
    await sleep(150);
    await p.shot(foto('teclado-pausa'));
    await p.eval(`document.querySelector('.pause-card .big').focus()`);
    await p.tecla('Enter');
    await p.waitFor(`!document.querySelector(${JSON.stringify(SEL.pausado)})`, 2000);
    // sem jogar, o próximo comando estoura o prazo: o fim abre com o foco em "Jogar de novo"
    await p.waitFor(`!!document.querySelector('.end-card')`, 15000);
    await sleep(300);
    const fim = await p.eval(`({ foco: document.activeElement.textContent.trim(),
      nome: document.getElementById(document.querySelector('.end-card').getAttribute('aria-labelledby')).textContent.trim() })`);
    console.log(`   fim: "${fim.nome}", foco em "${fim.foco}"`);
    if (!fim.foco.includes('Jogar de novo')) falha('foco fora do "Jogar de novo"');
    await p.shot(foto('teclado-fim'));
  },
};
// [cenário, tamanho da tela, sufixo do arquivo]
const ROTEIRO = [
  ['menu', DEITADO, ''], ['menu', EM_PE, '-em-pe'], ['recordes', DEITADO, ''], ['config', DEITADO, ''], ['gravar', DEITADO, ''],
  ['sensores', DEITADO, ''], ['adultos', DEITADO, ''], ['apagarDados', DEITADO, ''], ['apagarDados', EM_PE, '-em-pe'], ['ritmoToque', DEITADO, ''], ['ritmoToque', EM_PE, '-em-pe'],
  ['relatorio', DEITADO, ''], ['relatorio', EM_PE, '-em-pe'],
  ['aprender', DEITADO, ''], ['aprender', EM_PE, '-em-pe'], ['aprenderPerfil', DEITADO, ''], ['aprenderTelas', EM_PE, ''],
  ['desafio', DEITADO, ''], ['desafio', EM_PE, '-em-pe'], ['boasVindas', DEITADO, ''], ['boasVindas', EM_PE, '-em-pe'],
  ['som', DEITADO, ''], ['som', EM_PE, '-em-pe'],
  ['classico', DEITADO, ''], ['erro', DEITADO, ''], ['pausa', DEITADO, ''], ['acao', DEITADO, ''], ['acao', EM_PE, '-em-pe'],
  ['microfone', DEITADO, ''], ['microfone', EM_PE, '-em-pe'], ['passa', DEITADO, ''], ['passa', EM_PE, '-em-pe'], ['passaJogo', DEITADO, ''],
  ['passaPodio', DEITADO, ''], ['passaPodio', EM_PE, '-em-pe'], ['revezamento', DEITADO, ''], ['revezamento', EM_PE, '-em-pe'],
  ['cooperativo', DEITADO, ''], ['cooperativo', EM_PE, '-em-pe'],
  ['teclado', DEITADO, ''], ['acionadores', DEITADO, ''], ['acionadores', EM_PE, '-em-pe'], ['narrar', DEITADO, ''], ['narrar', EM_PE, '-em-pe'], ['semOlhar', DEITADO, ''], ['semOlhar', EM_PE, '-em-pe'], ['perfis', DEITADO, ''], ['passaPerfis', DEITADO, ''],
  ['ajustes', DEITADO, ''], ['vidas', DEITADO, ''], ['pecas', DEITADO, ''], ['pecas', EM_PE, '-em-pe'],
  ['ritmo', DEITADO, ''], ['ritmo', EM_PE, '-em-pe'], ['maos', DEITADO, ''], ['maos', EM_PE, '-em-pe'],
  ['toques', DEITADO, ''], ['toques', EM_PE, '-em-pe'], ['cartoes', DEITADO, ''], ['cartoes', EM_PE, '-em-pe'],
  ['desafioTroca', DEITADO, ''], ['desafioTroca', EM_PE, '-em-pe'],
  ['comemora', DEITADO, ''], ['comemora', EM_PE, '-em-pe'],
  ['album', DEITADO, ''], ['album', EM_PE, '-em-pe'],
  ['temas', DEITADO, ''], ['temas', EM_PE, '-em-pe'],
  ['calmo', DEITADO, ''], ['calmo', EM_PE, '-em-pe'],
  ['claro', DEITADO, ''], ['claro', EM_PE, '-em-pe'],
];

// Cenários lentos: só rodam quando pedidos pelo nome (ex.: node scripts/capturas.mjs acaoLonga).
const SOB_PEDIDO = [['acaoLonga', DEITADO, ''], ['coopLongo', DEITADO, ''], ['passaDuelo', DEITADO, ''], ['passaDuelo', EM_PE, '-em-pe'],
  ['albumMuitas', DEITADO, ''], ['albumMuitas', EM_PE, '-em-pe']];

// ---------- processos ----------
const filhos = [];
function subir(cmd, args, opts = {}) {
  const f = spawn(cmd, args, { stdio: 'ignore', detached: true, ...opts });
  filhos.push(f);
  return f;
}
function encerrar() {
  for (const f of filhos) {
    try {
      process.kill(-f.pid);
    } catch {}
  }
}
process.on('exit', encerrar);
process.on('SIGINT', () => process.exit(130));

async function esperarUrl(url, ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await sleep(200);
  }
  throw new Error(`não respondeu: ${url}`);
}

// ---------- driver CDP mínimo ----------
async function abrirPagina() {
  const t = await (await fetch(`http://127.0.0.1:${PORTA_CDP}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res, rej) => ((ws.onopen = res), (ws.onerror = rej)));
  let id = 0;
  const pendentes = new Map();
  const ouvintes = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id !== undefined) {
      const p = pendentes.get(m.id);
      pendentes.delete(m.id);
      if (p) m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
    } else (ouvintes.get(m.method) ?? []).forEach((f) => f(m.params));
  };
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      pendentes.set(++id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const on = (method, f) => ouvintes.set(method, [...(ouvintes.get(method) ?? []), f]);
  const erros = [];
  on('Runtime.exceptionThrown', (p) => erros.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));
  await send('Page.enable');
  await send('Runtime.enable');

  const p = {
    erros,
    send,
    async fechar() {
      await fetch(`http://127.0.0.1:${PORTA_CDP}/json/close/${t.id}`).catch(() => {});
      ws.close();
    },
    async tela([w, h]) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: w, height: h, deviceScaleFactor: 4 / 3, mobile: true,
        screenOrientation: w > h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 },
      });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      // sensores simulados: tablet parado, levemente inclinado (os cartões de movimento aparecem)
      // (numa segunda chamada, para trocar a orientação, os sensores já estão simulados)
      for (const type of ['accelerometer', 'linear-acceleration', 'gyroscope', 'gravity'])
        await send('Emulation.setSensorOverrideEnabled', { enabled: true, type }).catch(() => {});
      const g = { xyz: { x: 0.3, y: 9.6, z: 1.2 } };
      await send('Emulation.setSensorOverrideReadings', { type: 'accelerometer', reading: g });
      await send('Emulation.setSensorOverrideReadings', { type: 'gravity', reading: g });
    },
    async ir(url) {
      const carregou = new Promise((r) => on('Page.loadEventFired', r));
      await send('Page.navigate', { url });
      await carregou;
    },
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async waitFor(expr, ms = 10000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        if (await p.eval(expr).catch(() => false)) return;
        await sleep(40);
      }
      throw new Error(`tempo esgotado esperando: ${expr}`);
    },
    async shot(arquivo) {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(arquivo, Buffer.from(r.data, 'base64'));
      console.log('  ', arquivo);
    },
    // `sel` é um seletor CSS ou `texto=…` (o primeiro botão cujo texto contém aquilo)
    async rect(sel) {
      const busca = sel.startsWith('texto=')
        ? `[...document.querySelectorAll('button, [role=button]')].find((b) => b.textContent.includes(${JSON.stringify(sel.slice(6))}))`
        : `document.querySelector(${JSON.stringify(sel)})`;
      const r = await p.eval(`(() => { const e = ${busca}; if (!e) return null;
        const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`);
      if (!r) throw new Error(`elemento não encontrado: ${sel}`);
      return r;
    },
    // tecla de verdade (Tab, Enter, ' ', números, setas ou Esc), como um teclado ou acionador
    async tecla(key) {
      const k = /^\d$/.test(key)
        ? [`Digit${key}`, 48 + +key, key]
        : { Tab: ['Tab', 9, ''], Enter: ['Enter', 13, '\r'], ' ': ['Space', 32, ' '], Escape: ['Escape', 27, ''],
            ArrowLeft: ['ArrowLeft', 37, ''], ArrowDown: ['ArrowDown', 40, ''] }[key];
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: k[0], windowsVirtualKeyCode: k[1], text: k[2] || undefined });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: k[0], windowsVirtualKeyCode: k[1] });
    },
    toque: (type, pts) =>
      send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) }),
    // `soltar: false` deixa o dedo na tela (o cenário solta depois, com touchEnd)
    async tap(x, y, segura = 40, soltar = true) {
      await p.toque('touchStart', [[x, y]]);
      await sleep(segura);
      if (soltar) await p.toque('touchEnd', []);
    },
    async tapSel(sel, segura) {
      // escondido pela rolagem (fora da tela, ou cortado por uma lista que rola, como no Alto
      // contraste): rola até ele antes de tocar. Coberto por outra coisa à vista, não rola nada
      const busca = sel.startsWith('texto=')
        ? `[...document.querySelectorAll('button, [role=button]')].find((b) => b.textContent.includes(${JSON.stringify(sel.slice(6))}))`
        : `document.querySelector(${JSON.stringify(sel)})`;
      const rolou = await p.eval(`(() => { const e = ${busca}; if (!e) return false;
        const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        const h = x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight && document.elementFromPoint(x, y);
        if (h && (h === e || e.contains(h))) return false;
        const antes = b.y; e.scrollIntoView({ block: 'nearest' }); return e.getBoundingClientRect().y !== antes; })()`);
      if (rolou) await sleep(150);
      const r = await p.rect(sel);
      await p.tap(r.x + r.w / 2, r.y + r.h / 2, segura);
    },
    async arrastar(pts, ms = 250, soltar = true) {
      await p.toque('touchStart', [pts[0]]);
      for (const pt of pts.slice(1)) {
        await sleep(ms / (pts.length - 1));
        await p.toque('touchMove', [pt]);
      }
      await sleep(20);
      if (soltar) await p.toque('touchEnd', []);
    },
  };
  return p;
}

/** Abre a Área dos adultos: nos Ajustes, segura a entrada por 3 s. */
async function abrirAdultos(p) {
  await p.tapSel(SEL.config);
  await sleep(300);
  const r = await p.rect(SEL.adultos);
  await p.toque('touchStart', [[r.x + r.w / 2, r.y + r.h / 2]]);
  await sleep(3300);
  await p.toque('touchEnd', []);
  await p.waitFor(`!!document.querySelector('.adult')`, 2000);
  await sleep(500); // o HoldButton descarta cliques por 400 ms depois de soltar
}

/** Falha se algum dos elementos sai dos lados da tela (telas que rolam na vertical). */
async function cabeNaLargura(p, sel) {
  const fora = await p.eval(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => {
    const b = e.getBoundingClientRect();
    return b.left < -1 || b.right > innerWidth + 1;
  }).map((e) => e.className)`);
  if (fora.length) throw new Error(`fora da tela, dos lados: ${fora.join(' | ')}`);
}

/** Falha se algum dos elementos sai da tela (ou fica cortado nela). */
async function cabeNaTela(p, sel) {
  const fora = await p.eval(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => {
    const b = e.getBoundingClientRect();
    return b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1;
  }).map((e) => e.className)`);
  if (fora.length) throw new Error(`fora da tela: ${fora.join(' | ')}`);
}

/** Ação: os 15 encaixes cabem na tela, têm o mesmo tamanho (pelo menos 96 px, o mínimo das
    peças de arrastar), ficam abaixo do cabeçalho, e cada peça, com o desenho e o rótulo,
    fica dentro do seu encaixe. As caixas são medidas sem as animações (offset*): a peça que
    balança ao ser liberada ou pula no acerto não conta como "fora". */
async function tabuleiroOk(p) {
  await cabeNaTela(p, '.board.all > .slot');
  const erro = await p.eval(`(() => {
    const slots = [...document.querySelectorAll('.board.all > .slot')];
    if (slots.length !== 15) return 'o tabuleiro tem ' + slots.length + ' encaixes';
    const topo = document.querySelector('.top').getBoundingClientRect().bottom;
    const r0 = slots[0].getBoundingClientRect();
    if (r0.width < 96) return 'encaixe pequeno: ' + Math.round(r0.width) + ' px';
    const dentro = (f, pai) => f.offsetLeft >= -1 && f.offsetTop >= -1 &&
      f.offsetLeft + f.offsetWidth <= pai.clientWidth + 1 && f.offsetTop + f.offsetHeight <= pai.clientHeight + 1;
    for (const s of slots) {
      const r = s.getBoundingClientRect();
      if (Math.abs(r.width - r0.width) > 1 || Math.abs(r.height - r0.height) > 1) return 'encaixes de tamanhos diferentes: ' + s.className;
      if (r.top < topo - 1) return 'encaixe embaixo do cabeçalho: ' + s.className;
      const peca = s.querySelector(':scope > .piece');
      if (!peca) continue;
      if (peca.offsetParent !== s || !dentro(peca, s)) return 'peça para fora do encaixe: ' + s.className;
      for (const f of peca.children)
        if (f instanceof HTMLElement && !f.matches('.sr-only, .gesture-hand') && !dentro(f, peca))
          return 'desenho ou rótulo para fora do encaixe: ' + s.className + ' > ' + f.className;
    }
    return '';
  })()`);
  if (erro) throw new Error(erro);
}

/** Cooperativo: os 10 encaixes (5 em cada metade) cabem na tela, têm o mesmo tamanho (pelo menos
    96 px), e cada peça fica dentro do seu. As medidas de layout (offset*) não mudam com o giro. */
async function coopTabuleiroOk(p) {
  await cabeNaTela(p, '.coop-board > .slot');
  const erro = await p.eval(`(() => {
    const slots = [...document.querySelectorAll('.coop-board > .slot')];
    if (slots.length !== 10) return 'o tabuleiro do time tem ' + slots.length + ' encaixes';
    const r0 = slots[0].getBoundingClientRect();
    if (r0.width < 96) return 'encaixe pequeno: ' + Math.round(r0.width) + ' px';
    const dentro = (f, pai) => f.offsetLeft >= -1 && f.offsetTop >= -1 &&
      f.offsetLeft + f.offsetWidth <= pai.clientWidth + 1 && f.offsetTop + f.offsetHeight <= pai.clientHeight + 1;
    for (const s of slots) {
      const r = s.getBoundingClientRect();
      if (Math.abs(r.width - r0.width) > 1 || Math.abs(r.height - r0.height) > 1) return 'encaixes de tamanhos diferentes: ' + s.className;
      const peca = s.querySelector(':scope > .piece');
      if (!peca) continue;
      const medidas = (f, pai) => ' (' + [f.offsetLeft, f.offsetTop, f.offsetWidth, f.offsetHeight].join(',') + ' em ' + pai.clientWidth + '×' + pai.clientHeight + ')';
      if (peca.offsetParent !== s || !dentro(peca, s)) return 'peça para fora do encaixe: ' + s.className + medidas(peca, s);
      for (const f of peca.children)
        if (f instanceof HTMLElement && !f.matches('.sr-only, .gesture-hand') && !dentro(f, peca))
          return 'desenho ou rótulo para fora do encaixe: ' + s.className + ' > ' + f.className + medidas(f, peca);
    }
    return '';
  })()`);
  if (erro) throw new Error(erro);
}

/** Espera um comando que ainda não foi visto (cada comando novo é um elemento novo). */
async function proximoComando(p) {
  const c = `document.querySelector(${JSON.stringify(SEL.comando)})`;
  const fim = `!!document.querySelector(${JSON.stringify(SEL.fim)})`;
  await p.waitFor(`(() => { const c = ${c}; return (!!c && !c.__visto) || ${fim}; })()`, 12000);
  if (await p.eval(fim)) throw new Error('a partida acabou antes do esperado');
  await p.eval(`${c}.__visto = true`);
}

/** Erra de propósito: toca o Bate! se pediram o Puxa!; senão, puxa a alavanca. */
async function errar(p) {
  const pull = await p.eval(`!!document.querySelector(${JSON.stringify(SEL.comando)})?.classList.contains('cmd-pull')`);
  if (pull) return p.tapSel(PECA.bop);
  const r = await p.rect(PECA.pull);
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  await p.arrastar([[cx, cy], [cx, cy + 25], [cx, cy + 50], [cx, cy + 80]], 160);
}

/** Faz o gesto certo para o comando que está na tela. */
/** Faz o gesto da peça pedida; com `soltar = false`, o dedo fica na tela no fim do gesto. */
async function jogar(p, soltar = true) {
  const acao = await p.eval(`(() => { const c = document.querySelector(${JSON.stringify(SEL.comando)});
    const k = c && [...c.classList].find((x) => x.startsWith('cmd-')); return k ? k.slice(4) : null; })()`);
  if (!acao || !PECA[acao]) return null;
  const r = await p.rect(PECA[acao]);
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  // Cooperativo: na metade de cima, girada 180°, o gesto é espelhado em volta do centro da peça
  const girada = await p.eval(`!!document.querySelector(${JSON.stringify(PECA[acao])}).closest('.coop-half.side-1')`);
  const arrastar = (pts, ms, solta) => p.arrastar(girada ? pts.map(([x, y]) => [2 * cx - x, 2 * cy - y]) : pts, ms, solta);
  if (acao === 'twist') {
    const raio = Math.min(r.w, r.h) * 0.35;
    const pts = [];
    for (let a = -90; a <= -10; a += 8) pts.push([cx + raio * Math.cos((a * Math.PI) / 180), cy + raio * Math.sin((a * Math.PI) / 180)]);
    await arrastar(pts, 200, soltar);
  } else if (acao === 'pull') await arrastar([[cx, cy], [cx, cy + 25], [cx, cy + 50], [cx, cy + 80]], 160, soltar);
  else if (acao === 'golf') await arrastar([[cx + 30, cy], [cx, cy], [cx - 30, cy], [cx - 60, cy]], 200);
  else if (acao === 'flick') await arrastar([[cx, cy + 25], [cx, cy], [cx, cy - 30]], 60);
  else if (acao === 'hammer' || acao === 'pop') {
    const n = acao === 'pop' ? 3 : 2;
    for (let i = 0; i < n; i++) {
      await p.tap(cx, cy, 40, soltar || i < n - 1);
      await sleep(110);
    }
  } else if (acao === 'sing') await p.tap(cx, cy, 450, soltar);
  else if (acao === 'scrub') {
    const pts = [];
    for (let i = 0; i < 7; i++) pts.push([r.x + 4, r.y + (r.h * (i + 0.5)) / 7], [r.x + r.w - 4, r.y + (r.h * (i + 0.5)) / 7]);
    await arrastar(pts, 500, soltar);
  } else await p.tap(cx, cy, 40, soltar);
  return acao;
}

// ---------- execução ----------
const pedidos = process.argv.slice(2);
const roteiro = pedidos.length ? [...ROTEIRO, ...SOB_PEDIDO].filter(([c]) => pedidos.includes(c)) : ROTEIRO;
if (!roteiro.length) {
  console.error(`Cenários: ${Object.keys(CENARIOS).join(', ')}`);
  process.exit(1);
}
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('Faça o build antes (npm run build) ou use npm run capturas.');
  process.exit(1);
}
const carimbo = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
const pasta = join('capturas', carimbo);
mkdirSync(pasta, { recursive: true });
const perfil = mkdtempSync(join(tmpdir(), 'bate-capturas-'));

subir('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(PORTA_APP), '--strictPort', '--host', '127.0.0.1']);
const chrome = subir(process.env.CHROME ?? 'google-chrome', [
  '--headless=new', `--remote-debugging-port=${PORTA_CDP}`, `--user-data-dir=${perfil}`, '--mute-audio',
  '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank',
]);
let falhas = 0;
try {
  await esperarUrl(URL_APP);
  await esperarUrl(`http://127.0.0.1:${PORTA_CDP}/json/version`);
  for (const [nome, tam, sufixo] of roteiro) {
    console.log(`${nome}${sufixo}`);
    const p = await abrirPagina();
    try {
      await p.tela(tam);
      await p.ir(URL_APP);
      await p.eval(LIMPAR);
      await p.ir(URL_APP);
      await p.waitFor(`!!document.querySelector(${JSON.stringify(SEL.menu)})`);
      await sleep(300);
      await CENARIOS[nome](p, (arq) => join(pasta, `${arq}${sufixo}.png`));
      if (p.erros.length) console.log('   erros na página:', p.erros.join(' | '));
    } catch (e) {
      falhas++;
      console.log('   falhou:', e.message);
    } finally {
      await p.fechar();
    }
  }
} finally {
  encerrar();
  // o Chrome ainda grava no perfil enquanto fecha: espera ele sair antes de apagar
  if (chrome.exitCode === null && chrome.signalCode === null)
    await Promise.race([new Promise((r) => chrome.once('exit', r)), sleep(5000)]);
  try {
    rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (e) {
    console.log(`   aviso: não consegui apagar o perfil temporário ${perfil} (${e.code})`);
  }
}
console.log(`\nCapturas em ${pasta}${falhas ? ` (${falhas} cenário(s) com falha)` : ''}`);
process.exit(falhas ? 1 : 0);
