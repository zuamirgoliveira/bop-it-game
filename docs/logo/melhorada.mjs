// A logo original, melhorada (proposta de 20/12/2026): a palavra BATE!, com as sílabas em duas
// cores, e o ícone com o botão Bate! batido sobre a explosão amarela.
// uso (na raiz do projeto): node docs/logo/melhorada.mjs  →  escreve docs/logo/melhorada.html,
// que o Chrome sem cabeça fotografa em docs/logo/melhorada.png (ver proposta-logo.md).
import { readFileSync, writeFileSync } from 'node:fs';

const FONT = readFileSync('src/fonts/fredoka-latin-700.woff2').toString('base64');
// o ícone de antes (public/icon-v2.svg, até o commit 38409af)
const ICON_V2 =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 2 2"><rect x="-1" y="-1" width="2" height="2" rx="0.4" fill="#1b1033"/><polygon fill="#ffc41a" points="0.148,-0.979 0.269,-0.537 0.590,-0.598 0.533,-0.276 0.977,-0.162 0.593,0.090 0.751,0.376 0.427,0.421 0.456,0.879 0.098,0.592 -0.126,0.831 -0.269,0.537 -0.695,0.705 -0.533,0.276 -0.829,0.137 -0.593,-0.090 -0.885,-0.443 -0.427,-0.421 -0.387,-0.746 -0.098,-0.592"/><circle r="0.68" fill="#8e1c1a"/><circle r="0.6" fill="#e53935"/><circle cx="-0.2" cy="-0.22" r="0.22" fill="#ff6f66"/><rect x="-0.1" y="-0.5" width="0.2" height="0.6" rx="0.1" fill="#fff"/><circle cy="0.32" r="0.1" fill="#fff"/></svg>';

/** Os tokens de cada tema (styles.css): fundo, BA (--yellow), TE! (--c-bop) e contorno (--outline). */
const TEMAS = {
  padrao: { nome: 'Padrão', bg: '#1b1033', ba: '#ffc41a', te: '#f2403a', ol: '#1b1033', cor: '#c9bfe6' },
  claro: { nome: 'Claro', bg: '#faf5ea', ba: '#ffc41a', te: '#f2403a', ol: '#1b1033', cor: '#4a3a6b' },
  contraste: { nome: 'Alto contraste', bg: '#000000', ba: '#ffc41a', te: '#f2403a', ol: '#ffffff', cor: '#ffffff' },
  calmo: { nome: 'Calmo', bg: '#191625', ba: '#e9ca86', te: '#c96d63', ol: '#191625', cor: '#c9c3d9' },
};

/** Mistura em sRGB: k da cor, o resto de `to` (preto, por padrão). */
const mix = (hex, k, to = '#000000') => {
  const a = hex.match(/\w\w/g).map((h) => parseInt(h, 16));
  const b = to.match(/\w\w/g).map((h) => parseInt(h, 16));
  return '#' + a.map((v, i) => Math.round(v * k + b[i] * (1 - k)).toString(16).padStart(2, '0')).join('');
};

let uid = 0;
/**
 * A palavra: letras de brinquedo como as peças. O contorno (--outline), a base que afunda (a mesma
 * letra, 35% mais escura, 22 unidades abaixo, num corpo de 200) e o alto da letra mais claro.
 * O viewBox é a tinta medida no Chrome, com 8 de folga em cima e embaixo e 12 dos lados. Sem o
 * geometricPrecision, o Chrome desenha o texto uns 7% mais largo quando a palavra encolhe, e o ! sai do quadro.
 */
function palavra(t, largura) {
  const id = `w${uid++}`;
  const sombra = (c) => mix(c, 0.65);
  const txt = (y, a, b, contorno = true) =>
    `<text text-rendering="geometricPrecision" x="18" y="${y}" font-family="Fredoka" font-weight="700" font-size="200"${contorno ? ` stroke="${t.ol}" stroke-width="18" stroke-linejoin="round" paint-order="stroke"` : ''}><tspan fill="${a}">BA</tspan><tspan fill="${b}">TE!</tspan></text>`;
  const grad = (sufixo, c, k) =>
    `<linearGradient id="${id}${sufixo}" gradientUnits="userSpaceOnUse" x1="0" y1="62" x2="0" y2="200"><stop offset="0" stop-color="${mix(c, k, '#ffffff')}"/><stop offset=".38" stop-color="${c}"/></linearGradient>`;
  return `<svg width="${largura}" height="${Math.round((largura * 198) / 549)}" viewBox="3 44 549 198" role="img" aria-label="Bate!">
  <defs>${grad('a', t.ba, 0.6)}${grad('t', t.te, 0.78)}</defs>
  ${txt(222, sombra(t.ba), sombra(t.te))}${txt(211, sombra(t.ba), sombra(t.te), false)}${txt(200, `url(#${id}a)`, `url(#${id}t)`)}
</svg>`;
}

/** A palavra de hoje, como no menu (no tablet deitado: 112 px de letra e 6 px de sombra). */
const palavraHoje = (fs) => {
  const sh = Math.round((fs * 6) / 112);
  return `<p class="hoje" style="font-size:${fs}px;text-shadow:0 ${sh}px 0 #b88d13">BA<span style="text-shadow:0 ${sh}px 0 #892220">TE!</span></p>`;
};

/** A explosão: 12 pontas de tamanhos e ângulos diferentes (graus a partir do alto, raio num quadro de 512). */
const PONTAS = [[-4, 246], [24, 198], [50, 238], [80, 208], [108, 246], [140, 192], [166, 234], [196, 214], [226, 246], [256, 198], [284, 240], [318, 206]];
const VALES = [138, 132, 140, 128, 136, 132, 140, 128, 138, 132, 140, 130];
function explosao(k = 1, giro = 0, kv = 1) {
  const pts = [];
  const P = (g, r) => {
    const a = ((g + giro - 90) * Math.PI) / 180;
    pts.push(`${(256 + r * k * Math.cos(a)).toFixed(1)},${(256 + r * k * Math.sin(a)).toFixed(1)}`);
  };
  PONTAS.forEach(([g, r], i) => {
    P(g, r);
    let h = PONTAS[(i + 1) % PONTAS.length][0];
    if (h < g) h += 360;
    P((g + h) / 2, VALES[i] * kv);
  });
  return pts.join(' ');
}

/**
 * O ícone: a peça Bate! do jogo (BOP_ART, em Pieces.tsx), 3 vezes maior, com o botão afundado
 * (4 unidades acima do centro da base; solto, são 10), sobre a explosão amarela com o miolo laranja.
 * Só círculos, um arco e polígonos: o gerador de PNG (scripts/make-icons.mjs) desenha sem dependências.
 */
function icone(z, { exclamacao = false } = {}) {
  const s = 3;
  const X = (x) => (256 + (x - 50) * s).toFixed(1);
  const Y = (y) => (262 + (y - 52) * s).toFixed(1);
  const capY = 51;
  const brilho = exclamacao
    ? `<g fill="#fff"><rect x="${X(45.5)}" y="${Y(capY - 25)}" width="27" height="72" rx="13.5"/><circle cx="${X(50)}" cy="${Y(capY + 10)}" r="15"/></g>`
    : `<path d="M${X(22)} ${Y(capY - 3)} A87 87 0 0 1 ${X(60)} ${Y(capY - 31)}" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" opacity=".45"/><circle cx="${X(31.5)}" cy="${Y(capY - 19.5)}" r="15" fill="#fff" opacity=".9"/>`;
  return `<svg width="${z}" height="${z}" viewBox="0 0 512 512" role="img" aria-label="Ícone do Bate!">
  <rect width="512" height="512" fill="#1b1033"/>
  <polygon fill="#ffc41a" points="${explosao()}"/><polygon fill="#ff8a1f" points="${explosao(0.8, 16, 0.86)}"/>
  <circle cx="256" cy="271" r="123" fill="${mix('#f2403a', 0.65)}" stroke="#1b1033" stroke-width="12"/>
  <circle cx="256" cy="${Y(capY)}" r="111" fill="#f2403a" stroke="#1b1033" stroke-width="12"/>${brilho}
</svg>`;
}
const iconeHoje = (z) => ICON_V2.replace('<svg ', `<svg width="${z}" height="${z}" role="img" aria-label="Ícone de hoje" `);

/** Simulações: tons de cinza (pela luminância) e daltonismo verde-vermelho (deuteranopia, Machado 2009). */
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const srgb = (c) => ((c = Math.min(1, Math.max(0, c))) <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const conv = (hex, f) =>
  '#' + f(hex.match(/\w\w/g).map((h) => lin(parseInt(h, 16) / 255))).map((c) => Math.round(srgb(c) * 255).toString(16).padStart(2, '0')).join('');
const CINZA = (v) => Array(3).fill(0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]);
const M = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]];
const DEUT = (v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const sim = (t, f, nome, cor) => ({ nome, cor, bg: conv(t.bg, f), ba: conv(t.ba, f), te: conv(t.te, f), ol: conv(t.ol, f) });

const tamanhos = (f) => [96, 48, 32].map((z) => f(z)).join('');
const mascaras = (f) =>
  ['50%', '28%'].map((r) => `<div class="mask" style="border-radius:${r}">${f(60)}</div>`).join('');
const temas = [
  ...Object.values(TEMAS),
  sim(TEMAS.padrao, CINZA, 'Sem cor (tons de cinza)', '#cfcfcf'),
  sim(TEMAS.padrao, DEUT, 'Daltonismo (simulação)', '#d6d0c0'),
];

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Bate!: a logo original, melhorada</title>
<style>
@font-face { font-family: Fredoka; font-weight: 700; src: url(data:font/woff2;base64,${FONT}) format('woff2'); }
body { margin: 0; background: #120a24; color: #fff; font: 18px/1.4 system-ui, sans-serif; padding: 40px; width: 1200px; }
h2 { font: 700 30px Fredoka, sans-serif; margin: 0 0 16px; }
.par { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 40px; }
.card { background: #1b1033; border-radius: 24px; padding: 28px; display: flex; flex-direction: column; align-items: center; gap: 24px; }
.rot { align-self: flex-start; margin: 0; font-weight: 700; color: #c9bfe6; }
.hoje { margin: 0; font: 700 150px/1.1 Fredoka, sans-serif; letter-spacing: -0.03em; color: #ffc41a; }
.hoje span { color: #e53935; }
.icones { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-bottom: 40px; }
.linha { display: flex; align-items: flex-end; gap: 16px; }
.mask { width: 80px; height: 80px; overflow: hidden; background: #1b1033; display: grid; place-items: center; }
.temas { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
svg { display: block; }
</style></head><body>
<h2>Hoje e a proposta</h2>
<div class="par">
  <div class="card"><p class="rot">Hoje</p>${palavraHoje(150)}${iconeHoje(160)}</div>
  <div class="card"><p class="rot" style="color:#ffc41a">Proposta</p>${palavra(TEMAS.padrao, 420)}${icone(160)}</div>
</div>
<h2>O ícone: 192, 96, 48 e 32 px e nas máscaras do Android</h2>
<div class="icones">
  ${[['Hoje', iconeHoje], ['Proposta', (z) => icone(z)], ['Opção: com o ! no botão', (z) => icone(z, { exclamacao: true })]]
    .map(([r, f]) => `<div class="card"><p class="rot">${r}</p>${f(192)}<div class="linha">${tamanhos(f)}</div><div class="linha">${mascaras(f)}</div></div>`)
    .join('')}
</div>
<h2>A palavra nos temas</h2>
<div class="temas">
  ${temas.map((t) => `<div class="card" style="background:${t.bg}${t.bg === '#000000' ? ';box-shadow:inset 0 0 0 2px #5a5470' : ''}"><p class="rot" style="color:${t.cor}">${t.nome}</p>${palavra(t, 300)}</div>`).join('')}
</div>
</body></html>
`;
writeFileSync('docs/logo/melhorada.html', html);
console.log('docs/logo/melhorada.html');
