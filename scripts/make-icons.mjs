// Gera os ícones PNG do PWA sem dependências (desenho procedural + zlib).
// Desenho "Bate!": botão vermelho com "!" branco sobre explosão amarela de impacto.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';

// A versão entra no nome dos arquivos: trocar o desenho exige subir a versão em
// icon.config.json, senão o Android não atualiza o ícone do app já instalado.
const { version } = JSON.parse(readFileSync('icon.config.json', 'utf8'));
import { deflateSync } from 'node:zlib';

const BG = [0x1b, 0x10, 0x33];
const BURST = [0xff, 0xc4, 0x1a];
const RIM = [0x8e, 0x1c, 0x1a];
const RED = [0xe5, 0x39, 0x35];
const SHINE = [0xff, 0x6f, 0x66];
const WHITE = [0xff, 0xff, 0xff];

/** Estrela de impacto com pontas retas e afiadas (polígono, pontas de tamanhos alternados). */
const STAR = (() => {
  const pts = [];
  const n = 10;
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n - Math.PI / 2 + 0.15;
    const r = i % 2 === 1 ? 0.6 : i % 4 === 0 ? 0.99 : 0.84;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
})();
function inBurst(x, y) {
  let inside = false;
  for (let i = 0, j = STAR.length - 1; i < STAR.length; j = i++) {
    const [xi, yi] = STAR[i];
    const [xj, yj] = STAR[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Cor do ponto (x, y) em coordenadas normalizadas [-1, 1]. */
function shade(x, y) {
  const d = Math.hypot(x, y);
  // "!" — haste arredondada + ponto
  const stem = Math.abs(x) <= 0.1 && y >= -0.4 && y <= 0.1;
  const stemCap = Math.hypot(x, y + 0.4) <= 0.1 || Math.hypot(x, y - 0.1) <= 0.1;
  const dot = Math.hypot(x, y - 0.32) <= 0.1;
  if ((stem || stemCap || dot) && d <= 0.6) return WHITE;
  if (d <= 0.6) return Math.hypot(x + 0.2, y + 0.22) <= 0.22 ? SHINE : RED;
  if (d <= 0.68) return RIM;
  if (inBurst(x, y)) return BURST;
  return BG;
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
console.log(`ícones ${version} gerados em public/`);
