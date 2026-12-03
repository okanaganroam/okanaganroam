'use strict';
// A small QR code maker (2026-12-03) for Book All ticket pages: byte mode, error correction level M, versions 1–10
// (up to 213 bytes, plenty for a ticket link). No package and no outside service: the code is drawn as an SVG on our own
// page. Follows the QR standard (ISO/IEC 18004); tests check it against known codes and the Mac's own QR reader.

// Per version (1–10) at level M: [error-correction bytes per block, blocks in group 1, data bytes each, blocks in group 2, data bytes each]
const M_BLOCKS = [null,
  [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0],
  [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const capacity = (v) => { const b = M_BLOCKS[v]; return b[1] * b[2] + b[3] * b[4]; };

// Galois field GF(256) with the QR polynomial 0x11D.
const EXP = new Array(512); const LOG = new Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function rsGenerator(n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const next = new Array(g.length + 1).fill(0); g.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= gmul(c, EXP[i]); }); g = next; }
  return g;
}
function rsRemainder(data, n) {
  const gen = rsGenerator(n); const r = new Array(n).fill(0);
  for (const d of data) { const f = d ^ r.shift(); r.push(0); for (let i = 0; i < n; i++) r[i] ^= gmul(gen[i + 1], f); }
  return r;
}

function codewords(bytes, v) {
  const cap = capacity(v); const bits = [];
  const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let p = 0; data.length < cap; p++) data.push(p % 2 ? 0x11 : 0xec);
  const [ec, g1, d1, g2, d2] = M_BLOCKS[v]; const blocks = []; let at = 0;
  for (let i = 0; i < g1 + g2; i++) { const n = i < g1 ? d1 : d2; const d = data.slice(at, at + n); at += n; blocks.push({ d, e: rsRemainder(d, ec) }); }
  const out = []; const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b.e[i]);
  return out;
}

// BCH codes for the format (level M = 00) and version bits.
function formatBits(mask) {
  const d = (0 << 3) | mask; let r = d << 10;
  for (let i = 14; i >= 10; i--) if ((r >>> i) & 1) r ^= 0x537 << (i - 10);
  return ((d << 10) | r) ^ 0x5412;
}
function versionBits(v) { let r = v << 12; for (let i = 17; i >= 12; i--) if ((r >>> i) & 1) r ^= 0x1f25 << (i - 12); return (v << 12) | r; }

const MASKS = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];

function build(v, words, mask) {
  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => new Array(n).fill(false));
  const fixed = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (r, c, on) => { m[r][c] = on; fixed[r][c] = true; };
  const finder = (r0, c0) => { for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) { const rr = r0 + r; const cc = c0 + c; if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue; const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3)); set(rr, cc, ring !== 2 && ring !== 4); } };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
  for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const al = ALIGN[v];
  for (const r of al) for (const c of al) {
    if ((r === 6 && c === 6) || (r === 6 && c === al[al.length - 1]) || (r === al[al.length - 1] && c === 6)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
  }
  // Format bits (both copies) and the always-dark module.
  const f = formatBits(mask); const fb = (i) => ((f >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(i, 8, fb(i));
  set(7, 8, fb(6)); set(8, 8, fb(7)); set(8, 7, fb(8));
  for (let i = 9; i < 15; i++) set(8, 14 - i, fb(i));
  for (let i = 0; i < 8; i++) set(8, n - 1 - i, fb(i));
  for (let i = 8; i < 15; i++) set(n - 15 + i, 8, fb(i));
  set(n - 8, 8, true);
  if (v >= 7) { const vb = versionBits(v); for (let i = 0; i < 18; i++) { const on = ((vb >>> i) & 1) === 1; const a = n - 11 + (i % 3); const b = Math.floor(i / 3); set(a, b, on); set(b, a, on); } }
  // Data in the zigzag, masked.
  const bits = []; words.forEach((w) => { for (let i = 7; i >= 0; i--) bits.push((w >>> i) & 1); });
  let k = 0; const mk = MASKS[mask];
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
      const c = right - j; const upward = ((right + 1) & 2) === 0; const r = upward ? n - 1 - vert : vert;
      if (fixed[r][c]) continue;
      const bit = k < bits.length ? bits[k] === 1 : false; k++;
      m[r][c] = bit !== mk(r, c);
    }
  }
  return m;
}

// The standard penalty score; the mask with the lowest score is used.
function penalty(m) {
  const n = m.length; let p = 0;
  const lineRuns = (get) => { for (let a = 0; a < n; a++) { let run = 1; for (let b = 1; b <= n; b++) { if (b < n && get(a, b) === get(a, b - 1)) run++; else { if (run >= 5) p += run - 2; run = 1; } } } };
  lineRuns((r, c) => m[r][c]); lineRuns((c, r) => m[r][c]);
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const x = m[r][c]; if (x === m[r][c + 1] && x === m[r + 1][c] && x === m[r + 1][c + 1]) p += 3; }
  const pat = [true, false, true, true, true, false, true];
  const finderLike = (get) => { for (let a = 0; a < n; a++) for (let b = 0; b + 7 <= n; b++) {
    if (!pat.every((x, i) => get(a, b + i) === x)) continue;
    const before = b >= 4 && [1, 2, 3, 4].every((i) => !get(a, b - i)); const after = b + 11 <= n && [7, 8, 9, 10].every((i) => !get(a, b + i));
    if (before || after) p += 40; } };
  finderLike((r, c) => m[r][c]); finderLike((c, r) => m[r][c]);
  let dark = 0; m.forEach((row) => row.forEach((x) => { if (x) dark++; }));
  p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  return p;
}

// Returns the module grid (true = dark) for the text, or null if it's too long.
function matrix(text) {
  const bytes = [...Buffer.from(String(text), 'utf8')];
  let v = 1; while (v <= 10 && bytes.length + (v < 10 ? 2 : 3) > capacity(v)) v++;
  if (v > 10) return null;
  const words = codewords(bytes, v);
  let best = null; let bestP = Infinity;
  for (let mask = 0; mask < 8; mask++) { const m = build(v, words, mask); const p = penalty(m); if (p < bestP) { bestP = p; best = m; } }
  return best;
}

// An SVG with a 4-module quiet zone, drawn as one path so it stays small.
function svg(text, { size = 240, label = 'QR code' } = {}) {
  const m = matrix(text); if (!m) return '';
  const n = m.length; const q = 4; const d = [];
  m.forEach((row, r) => { for (let c = 0; c < n; c++) { if (!row[c]) continue; let e = c; while (e + 1 < n && row[e + 1]) e++; const w = e - c + 1; d.push(`M${c + q} ${r + q}h${w}v1h-${w}z`); c = e; } });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" width="${size}" height="${size}" role="img" aria-label="${esc(label)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="${d.join('')}"/></svg>`;
}

module.exports = { matrix, svg, rsRemainder, formatBits, versionBits };
