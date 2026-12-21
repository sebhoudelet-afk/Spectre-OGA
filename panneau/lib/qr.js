'use strict';
// QR code en mode octets, correction M, versions 1 à 6 : jusqu'à 106 caractères.
// Suit la norme ISO/IEC 18004. Rend une matrice de booléens (true = noir).

// Par version : octets de correction par bloc, puis taille des blocs de données.
const BLOCS = [null, [10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]], [16, [27, 27, 27, 27]]];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const fois = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function correction(donnees, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const p = new Array(g.length + 1).fill(0); g.forEach((c, j) => { p[j] ^= c; p[j + 1] ^= fois(c, EXP[i]); }); g = p; }
  const r = [...donnees, ...new Array(n).fill(0)];
  for (let i = 0; i < donnees.length; i++) { const c = r[i]; if (c) g.forEach((x, j) => { r[i + j] ^= fois(x, c); }); }
  return r.slice(donnees.length);
}

function octets(texte) {
  const d = [...Buffer.from(texte, 'utf8')], version = BLOCS.findIndex((b, v) => v && d.length <= b[1].reduce((x, y) => x + y) - 2);
  if (version < 0) throw new Error('Texte trop long pour ce QR code');
  const [n, tailles] = BLOCS[version], total = tailles.reduce((x, y) => x + y);
  let bits = '0100' + d.length.toString(2).padStart(8, '0') + d.map((o) => o.toString(2).padStart(8, '0')).join('');
  bits += '0'.repeat(Math.min(4, total * 8 - bits.length));
  bits += '0'.repeat((8 - bits.length % 8) % 8);
  const o = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; o.length < total; i++) o.push(i % 2 ? 17 : 236);
  const blocs = []; let k = 0;
  for (const t of tailles) { blocs.push(o.slice(k, k + t)); k += t; }
  const ecc = blocs.map((b) => correction(b, n)), sortie = [];
  for (let i = 0; i < Math.max(...tailles); i++) for (const b of blocs) if (i < b.length) sortie.push(b[i]);
  for (let i = 0; i < n; i++) for (const e of ecc) sortie.push(e[i]);
  return { version, sortie };
}

const MASQUES = [(l, c) => (l + c) % 2, (l) => l % 2, (l, c) => c % 3, (l, c) => (l + c) % 3, (l, c) => ((l >> 1) + Math.floor(c / 3)) % 2, (l, c) => (l * c) % 2 + (l * c) % 3, (l, c) => ((l * c) % 2 + (l * c) % 3) % 2, (l, c) => ((l + c) % 2 + (l * c) % 3) % 2];

function penalite(m) {
  const n = m.length; let p = 0, noirs = 0;
  const lignes = [...m, ...m.map((_, c) => m.map((l) => l[c]))];
  for (const l of lignes) {
    let suite = 1;
    for (let i = 1; i <= n; i++) { if (i < n && l[i] === l[i - 1]) suite++; else { if (suite >= 5) p += suite - 2; suite = 1; } }
    const s = l.map(Number).join('');
    for (let i = 0; i + 11 <= n; i++) if (s.startsWith('10111010000', i) || s.startsWith('00001011101', i)) p += 40;
  }
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) { noirs += m[l][c]; if (l && c && m[l][c] === m[l - 1][c] && m[l][c] === m[l][c - 1] && m[l][c] === m[l - 1][c - 1]) p += 3; }
  return p + Math.floor(Math.abs(noirs * 20 / (n * n) - 10)) * 10;
}

function qr(texte) {
  const { version, sortie } = octets(texte), n = 17 + version * 4;
  const base = Array.from({ length: n }, () => new Array(n).fill(false)), pris = base.map((l) => [...l]);
  const poser = (l, c, v) => { if (l >= 0 && c >= 0 && l < n && c < n) { base[l][c] = Boolean(v); pris[l][c] = true; } };
  for (const [l0, c0] of [[3, 3], [3, n - 4], [n - 4, 3]]) for (let l = -4; l <= 4; l++) for (let c = -4; c <= 4; c++) { const d = Math.max(Math.abs(l), Math.abs(c)); poser(l0 + l, c0 + c, d !== 2 && d !== 4); }
  for (let i = 8; i < n - 8; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
  if (version > 1) for (let l = -2; l <= 2; l++) for (let c = -2; c <= 2; c++) poser(n - 7 + l, n - 7 + c, Math.max(Math.abs(l), Math.abs(c)) !== 1);
  const format = (masque, ecrire) => {
    let r = masque; // correction M = 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((masque << 10) | r) ^ 0x5412, bit = (i) => (f >> i) & 1;
    for (let i = 0; i <= 5; i++) ecrire(i, 8, bit(i));
    ecrire(7, 8, bit(6)); ecrire(8, 8, bit(7)); ecrire(8, 7, bit(8));
    for (let i = 9; i < 15; i++) ecrire(8, 14 - i, bit(i));
    for (let i = 0; i < 8; i++) ecrire(8, n - 1 - i, bit(i));
    for (let i = 8; i < 15; i++) ecrire(n - 15 + i, 8, bit(i));
    ecrire(n - 8, 8, 1);
  };
  format(0, poser);
  const bits = sortie.map((o) => o.toString(2).padStart(8, '0')).join('');
  let k = 0;
  for (let droite = n - 1; droite > 0; droite -= 2) {
    if (droite === 6) droite = 5;
    const monte = ((droite + 1) & 2) === 0;
    for (let i = 0; i < n; i++) for (const c of [droite, droite - 1]) { const l = monte ? n - 1 - i : i; if (!pris[l][c]) base[l][c] = bits[k++] === '1'; }
  }
  let meilleur = null, moins = Infinity;
  MASQUES.forEach((f, num) => {
    const m = base.map((l, i) => l.map((v, c) => (pris[i][c] ? v : v !== (f(i, c) === 0))));
    format(num, (l, c, v) => { m[l][c] = Boolean(v); });
    const p = penalite(m);
    if (p < moins) { moins = p; meilleur = m; }
  });
  return meilleur;
}

// Tracé SVG : un seul chemin, un carré par module noir, marge blanche de 4 modules.
function qrSvg(texte) {
  const m = qr(texte), n = m.length + 8;
  const d = m.map((l, y) => l.map((v, x) => (v ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  return { taille: n, chemin: d };
}

module.exports = { qr, qrSvg };
