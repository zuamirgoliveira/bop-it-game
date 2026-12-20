// Gera os ícones do PWA sem dependências (desenho procedural + zlib): os PNGs e o SVG.
// Desenho "Bate!": o botão Bate! do jogo, batido (afundado na base), sobre a explosão amarela de
// impacto com o miolo laranja (docs/proposta-logo.md). Só círculos, um arco e polígonos.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// A versão entra no nome dos arquivos: trocar o desenho exige subir a versão em
// icon.config.json, senão o Android não atualiza o ícone do app já instalado.
const { version } = JSON.parse(readFileSync('icon.config.json', 'utf8'));

// ---------- o desenho, num quadro de 512 ----------
const BG = '#1b1033'; // o fundo do jogo (--bg), também o contorno do botão (--outline)
const AMARELO = '#ffc41a';
const LARANJA = '#ff8a1f';
const VERMELHO = '#f2403a'; // a peça Bate! (--c-bop)
const BASE = '#9d2a26'; // a base que afunda: o vermelho a 65% (--c-shade)

/** A explosão: 12 pontas de tamanhos e ângulos diferentes (graus a partir do alto, raio). */
const PONTAS = [[-4, 246], [24, 198], [50, 238], [80, 208], [108, 246], [140, 192], [166, 234], [196, 214], [226, 246], [256, 198], [284, 240], [318, 206]];
const VALES = [138, 132, 140, 128, 136, 132, 140, 128, 138, 132, 140, 130];
/** Os vértices da explosão; `k` encolhe tudo, `giro` gira (graus) e `kv` encolhe só os vales. */
function explosao(k = 1, giro = 0, kv = 1) {
  const pts = [];
  const P = (g, r) => {
    const a = ((g + giro - 90) * Math.PI) / 180;
    pts.push([256 + r * k * Math.cos(a), 256 + r * k * Math.sin(a)]);
  };
  PONTAS.forEach(([g, r], i) => {
    P(g, r);
    let h = PONTAS[(i + 1) % PONTAS.length][0];
    if (h < g) h += 360;
    P((g + h) / 2, VALES[i] * kv);
  });
  return pts;
}
const FORA = explosao();
const MIOLO = explosao(0.8, 16, 0.86);

// A peça Bate! (BOP_ART, em Pieces.tsx) 3 vezes maior: a base (r 41) e o botão (r 37), com o
// botão 4 unidades acima do centro da base (solto, são 10), o contorno de 4 e o reflexo.
const CONTORNO = 12;
const BASE_C = [256, 271];
const BASE_R = 123;
const BOTAO_C = [256, 259];
const BOTAO_R = 111;
// o reflexo: um arco de raio 87 (de 172,250 a 286,166), traço de 15 com pontas redondas, a 45%
const REFLEXO = { de: [172, 250], ate: [286, 166], r: 87, traco: 15, opac: 0.45 };
const BRILHO = { c: [200.5, 200.5], r: 15, opac: 0.9 };
// o centro do arco (o SVG o acha sozinho, com large-arc 0 e sweep 1) e os ângulos das pontas
const ARCO = (() => {
  const [x1, y1] = REFLEXO.de;
  const [x2, y2] = REFLEXO.ate;
  const L = Math.hypot(x2 - x1, y2 - y1);
  const h = Math.sqrt(REFLEXO.r ** 2 - (L / 2) ** 2);
  const ux = (x2 - x1) / L;
  const uy = (y2 - y1) / L;
  const cx = (x1 + x2) / 2 - uy * h;
  const cy = (y1 + y2) / 2 + ux * h;
  const ang = (x, y) => ((Math.atan2(y - cy, x - cx) * 180) / Math.PI + 360) % 360;
  return { cx, cy, a1: ang(x1, y1), a2: ang(x2, y2) };
})();

const pts = (p) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
/** O desenho em SVG, no quadro de 512 (o mesmo que os PNGs pintam ponto a ponto). */
const DESENHO =
  `<polygon fill="${AMARELO}" points="${pts(FORA)}"/>` +
  `<polygon fill="${LARANJA}" points="${pts(MIOLO)}"/>` +
  `<circle cx="${BASE_C[0]}" cy="${BASE_C[1]}" r="${BASE_R}" fill="${BASE}" stroke="${BG}" stroke-width="${CONTORNO}"/>` +
  `<circle cx="${BOTAO_C[0]}" cy="${BOTAO_C[1]}" r="${BOTAO_R}" fill="${VERMELHO}" stroke="${BG}" stroke-width="${CONTORNO}"/>` +
  `<path d="M${REFLEXO.de.join(' ')} A${REFLEXO.r} ${REFLEXO.r} 0 0 1 ${REFLEXO.ate.join(' ')}" fill="none" stroke="#fff" stroke-width="${REFLEXO.traco}" stroke-linecap="round" opacity="${REFLEXO.opac}"/>` +
  `<circle cx="${BRILHO.c[0]}" cy="${BRILHO.c[1]}" r="${BRILHO.r}" fill="#fff" opacity="${BRILHO.opac}"/>`;

// ---------- pintura ponto a ponto (PNG) ----------
const rgb = (hex) => hex.match(/\w\w/g).map((h) => parseInt(h, 16));
const C = { bg: rgb(BG), amarelo: rgb(AMARELO), laranja: rgb(LARANJA), vermelho: rgb(VERMELHO), base: rgb(BASE) };
const BRANCO = [255, 255, 255];
const sobre = (c, k) => c.map((v, i) => v * (1 - k) + BRANCO[i] * k);

function dentro(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function noReflexo(x, y) {
  const meio = REFLEXO.traco / 2;
  if (Math.hypot(x - REFLEXO.de[0], y - REFLEXO.de[1]) <= meio) return true;
  if (Math.hypot(x - REFLEXO.ate[0], y - REFLEXO.ate[1]) <= meio) return true;
  if (Math.abs(Math.hypot(x - ARCO.cx, y - ARCO.cy) - REFLEXO.r) > meio) return false;
  const a = ((Math.atan2(y - ARCO.cy, x - ARCO.cx) * 180) / Math.PI + 360) % 360;
  return a >= ARCO.a1 && a <= ARCO.a2;
}

/** Cor do ponto (x, y) em coordenadas normalizadas [-1, 1], na ordem de pintura do SVG. */
function shade(nx, ny) {
  const x = 256 + nx * 256;
  const y = 256 + ny * 256;
  let c = C.bg;
  if (dentro(FORA, x, y)) c = C.amarelo;
  if (dentro(MIOLO, x, y)) c = C.laranja;
  const db = Math.hypot(x - BASE_C[0], y - BASE_C[1]);
  if (db <= BASE_R) c = C.base;
  if (Math.abs(db - BASE_R) <= CONTORNO / 2) c = C.bg;
  const dc = Math.hypot(x - BOTAO_C[0], y - BOTAO_C[1]);
  if (dc <= BOTAO_R) c = C.vermelho;
  if (Math.abs(dc - BOTAO_R) <= CONTORNO / 2) c = C.bg;
  if (noReflexo(x, y)) c = sobre(c, REFLEXO.opac);
  if (Math.hypot(x - BRILHO.c[0], y - BRILHO.c[1]) <= BRILHO.r) c = sobre(c, BRILHO.opac);
  return c;
}

function crcTable() {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
}
const TABLE = crcTable();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** `scale` < 1 encolhe o desenho (área segura do ícone maskable). */
function png(size, scale) {
  const SS = 4; // supersampling 4×4 para bordas suaves
  const row = size * 3 + 1;
  const raw = Buffer.alloc(size * row);
  for (let py = 0; py < size; py++) {
    raw[py * row] = 0;
    for (let px = 0; px < size; px++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const x = ((px + (sx + 0.5) / SS) / size) * 2 - 1;
          const y = ((py + (sy + 0.5) / SS) / size) * 2 - 1;
          const c = shade(x / scale, y / scale);
          acc[0] += c[0];
          acc[1] += c[1];
          acc[2] += c[2];
        }
      raw.set(acc.map((v) => Math.round(v / (SS * SS))), py * row + 1 + px * 3);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
writeFileSync(`public/icon-${version}-192.png`, png(192, 0.95));
writeFileSync(`public/icon-${version}-512.png`, png(512, 0.95));
writeFileSync(`public/icon-${version}-512-maskable.png`, png(512, 0.75));
// o SVG (aba do navegador): o quadrado de cantos redondos e o desenho a 95%, como nos PNGs
writeFileSync(
  `public/icon-${version}.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="102.4" fill="${BG}"/><g transform="translate(256 256) scale(.95) translate(-256 -256)">${DESENHO}</g></svg>\n`,
);
console.log(`ícones ${version} gerados em public/`);
