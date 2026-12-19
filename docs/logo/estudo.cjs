// Estudo da nova logo (pausado; ver docs/proposta-logo.md). Desenha em SVG as três direções
// (A: botão no "!", recomendada; B: primeiro comando; C: três peças), os ícones e a direção A
// nos quatro temas. As letras são texto na Fredoka 700, a fonte do comando; as posições foram
// medidas no Chrome (corpo 200: B 0, a 127,8, t 245,2, e 337).
//
// node docs/logo/estudo.cjs   → escreve docs/logo/estudo.html, a página com tudo junto.
// Para ver com a fonte certa, abra por um servidor (npm run dev → /docs/logo/estudo.html):
// aberto direto do disco, o Chrome bloqueia a fonte.
const fs = require('fs');
const path = require('path');

const r = (n) => +n.toFixed(1);
/** escurece uma cor (#rrggbb) multiplicando por k */
const mix = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const TXT = 'font-family="Fredoka" font-weight="700" font-size="200" stroke-linejoin="round" paint-order="stroke"';
const PO = 'stroke-linejoin="round" paint-order="stroke"';

/** letras de brinquedo: [letra, x, cor]; base que afunda `depth`; contorno o/ow */
function toy(items, { o, ow, depth = 14 }) {
  let s = `<g ${TXT} stroke="${o}" stroke-width="${ow}">`;
  for (const [ch, x, c] of items) s += `<text x="${r(x)}" y="${depth}" fill="${mix(c, 0.65)}">${ch}</text><text x="${r(x)}" y="0" fill="${c}">${ch}</text>`;
  return s + '</g>';
}
/** haste afilada do "!": larga em cima (wt), estreita embaixo (wb), pontas redondas */
function taper(x, top, h, wt, wb) {
  const rt = wt / 2, rb = wb / 2, yb = top + h - rb, yt = top + rt;
  return `M${r(x - rt)} ${r(yt)}A${r(rt)} ${r(rt)} 0 0 1 ${r(x + rt)} ${r(yt)}L${r(x + rb)} ${r(yb)}A${r(rb)} ${r(rb)} 0 0 1 ${r(x - rb)} ${r(yb)}Z`;
}
/** botão do Bate!, como a peça: tampa de raio rr em (cx, cy), base que afunda `sink`, reflexo e brilho */
function btn(cx, cy, rr, c, o, ow, sink) {
  const k = rr / 37;
  return `<g stroke="${o}" stroke-width="${ow}" ${PO}><circle cx="${r(cx)}" cy="${r(cy + sink)}" r="${r(rr * 1.1)}" fill="${mix(c, 0.62)}"/><circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rr)}" fill="${c}"/></g>` +
    `<path d="M${r(cx - 27 * k)} ${r(cy - 2 * k)}A${r(28 * k)} ${r(28 * k)} 0 0 1 ${r(cx + 8 * k)} ${r(cy - 30 * k)}" fill="none" stroke="#fff" stroke-width="${r(5.5 * k)}" stroke-linecap="round" opacity=".5"/>` +
    `<circle cx="${r(cx - 17 * k)}" cy="${r(cy - 19 * k)}" r="${r(5.5 * k)}" fill="#fff" opacity=".95"/>`;
}
/** o "!" da direção A: haste afilada + o botão como ponto, base na linha y = 0 */
function bang(x, { y, red, o, ow }) {
  return `<g stroke="${o}" stroke-width="${ow}" ${PO}><path d="${taper(x, -130, 76, 44, 30)}" fill="${mix(y, 0.65)}"/><path d="${taper(x, -142, 76, 44, 30)}" fill="${y}"/></g>` + btn(x, -28, 28, red, o, ow, 11);
}

/** cores de cada tema (as dos tokens do styles.css) */
const TEMAS = {
  padrao: { nome: 'Padrão', bg: '#1b1033', y: '#ffc41a', red: '#f2403a', blue: '#2a6ff5', o: '#1b1033', ow: 16 },
  contraste: { nome: 'Alto contraste', bg: '#000000', y: '#ffc41a', red: '#f2403a', blue: '#2a6ff5', o: '#ffffff', ow: 16 },
  calmo: { nome: 'Calmo', bg: '#191625', y: '#e9ca86', red: '#c96d63', blue: '#5379bf', o: '#191625', ow: 16 },
  claro: { nome: 'Claro', bg: '#faf5ea', y: '#ffc41a', red: '#f2403a', blue: '#2a6ff5', o: '#1b1033', ow: 16 },
};
const X = [0, 127.8, 245.2, 337.0];
/** as palavras e o quadro (viewBox) de cada uma */
const wordA = (t) => toy([['B', X[0], t.y], ['a', X[1], t.y], ['t', X[2], t.y], ['e', X[3], t.y]], t) + bang(494, t);
const wordB = (t) => `<rect x="-226" y="-168" width="184" height="184" rx="40" fill="#130a26"/>` + btn(-134, -86, 56, t.red, t.o, t.ow, 20) +
  toy([['B', X[0], t.red], ['a', X[1], t.red], ['t', X[2], t.red], ['e', X[3], t.red], ['!', 456, t.red]], t);
const wordC = (t) => toy([['B', X[0], t.red], ['a', X[1], t.blue], ['t', X[2], t.y], ['e', X[3], t.red], ['!', 456, t.blue]], t);
const VIEW = { A: '-6 -154 543 184', B: '-230 -172 742 202', C: '-6 -151 518 181' };

// ícones no quadro 100 × 100 (no maskable, o desenho vai a 75%, como no make-icons.mjs)
const BG = '#1b1033';
const P = TEMAS.padrao;
const iconHoje = `<rect width="100" height="100" fill="${BG}"/><g transform="translate(50 50) scale(47.5)"><polygon fill="#ffc41a" points=".148,-.979 .269,-.537 .59,-.598 .533,-.276 .977,-.162 .593,.09 .751,.376 .427,.421 .456,.879 .098,.592 -.126,.831 -.269,.537 -.695,.705 -.533,.276 -.829,.137 -.593,-.09 -.885,-.443 -.427,-.421 -.387,-.746 -.098,-.592"/><circle r=".68" fill="#8e1c1a"/><circle r=".6" fill="#e53935"/><circle cx="-.2" cy="-.22" r=".22" fill="#ff6f66"/><rect x="-.1" y="-.5" width=".2" height=".6" rx=".1" fill="#fff"/><circle cy=".32" r=".1" fill="#fff"/></g>`;
const iconA = `<rect width="100" height="100" fill="${BG}"/><g transform="translate(13.5 71.7) scale(.35)">${toy([['B', 0, P.y]], P)}${bang(172, P)}</g>`;
const iconB = `<rect width="100" height="100" fill="${BG}"/><rect x="13" y="13" width="74" height="74" rx="16" fill="#130a26"/>` + btn(50, 46, 24, P.red, P.o, 4, 8);
const knob = (cx, cy, rr, c, o, ow) => `<g stroke="${o}" stroke-width="${ow}" ${PO}><circle cx="${cx}" cy="${r(cy + rr * 0.2)}" r="${r(rr * 1.08)}" fill="${mix(c, 0.62)}"/><circle cx="${cx}" cy="${cy}" r="${rr}" fill="${c}"/></g><rect x="${r(cx - rr * 0.12)}" y="${r(cy - rr * 0.78)}" width="${r(rr * 0.24)}" height="${r(rr * 0.62)}" rx="${r(rr * 0.12)}" fill="#fff"/>`;
const iconC = `<rect width="100" height="100" fill="${BG}"/><circle cx="51" cy="29" r="12" fill="${P.y}" stroke="${P.o}" stroke-width="4" paint-order="stroke"/><path d="M44 27A8 8 0 0 1 51 21" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>` + knob(66, 60, 15, P.blue, P.o, 4) + btn(35, 58, 17, P.red, P.o, 4, 6);

module.exports = { wordA, wordB, wordC, VIEW, iconHoje, iconA, iconB, iconC, TEMAS };

if (require.main === module) {
  const svg = (vb, w, inner, style = '') => `<svg viewBox="${vb}" width="${w}" style="display:block;${style}">${inner}</svg>`;
  const icons = (i) => svg('0 0 100 100', 120, i, 'border-radius:28px') + svg('0 0 100 100', 64, i, 'border-radius:50%') + svg('0 0 100 100', 40, i, 'border-radius:10px');
  const linha = (nome, frase, palavra, icone) => `<div class="row"><div class="lab"><b>${nome}</b><span>${frase}</span></div><div class="word">${palavra}</div><div class="icons">${icone}</div></div>`;
  const hoje = `<div style="font:700 88px Fredoka;letter-spacing:-.03em;color:#ffc41a;text-shadow:0 4px 0 #b88d13">BA<span style="color:#e53935;text-shadow:0 4px 0 #892220">TE!</span></div>`;
  const temas = Object.values(TEMAS).map((t) => `<div class="tema" style="background:${t.bg};color:${t.bg === '#faf5ea' ? '#5b5170' : '#b9add6'}"><span>${t.nome}</span>${svg(VIEW.A, 270, wordA(t))}</div>`).join('');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Estudo da logo do Bate!</title><style>
@font-face{font-family:Fredoka;font-weight:700;src:url('../../src/fonts/fredoka-latin-700.woff2') format('woff2')}
@font-face{font-family:Atkinson;font-weight:200 800;src:url('../../src/fonts/atkinson-hyperlegible-next-latin-wght.woff2') format('woff2')}
body{margin:0;padding:28px;width:1344px;background:#120a24;color:#fff;font:17px Atkinson,sans-serif}
h1{font:700 34px Fredoka;margin:0 0 18px}
.row{display:flex;align-items:center;gap:32px;padding:18px 24px;margin-bottom:14px;background:#2a1a4d;border-radius:20px}
.lab{width:250px;display:flex;flex-direction:column;gap:4px}.lab b{font:700 24px Fredoka}.lab span{color:#cfc6e6}
.word{width:600px;height:150px;display:flex;align-items:center;justify-content:center;background:#1b1033;border-radius:14px}
.icons{display:flex;align-items:flex-end;gap:14px}
.temas{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.tema{height:150px;border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-weight:700}
</style></head><body><h1>Estudo da logo do Bate! (pausado)</h1>
${linha('Hoje', 'em produção', hoje, svg('0 0 100 100', 120, iconHoje, 'border-radius:28px'))}
${linha('A · Botão no !', 'recomendada', svg(VIEW.A, 420, wordA(P)), icons(iconA))}
${linha('B · Primeiro comando', 'o comando como na partida', svg(VIEW.B, 520, wordB(P)), icons(iconB))}
${linha('C · Três peças', 'as cores das peças clássicas', svg(VIEW.C, 400, wordC(P)), icons(iconC))}
<div class="temas">${temas}</div>
</body></html>`;
  fs.writeFileSync(path.join(__dirname, 'estudo.html'), html);
  console.log('docs/logo/estudo.html escrito');
}
