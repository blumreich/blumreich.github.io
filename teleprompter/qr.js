/* QR-Code nach ISO/IEC 18004, nur was hier gebraucht wird: Byte-Modus, Fehlerkorrektur M, Version 1 bis 40.
   qrCode("Text") liefert ein Quadrat aus true/false (true = dunkel), ohne weißen Rand. */
"use strict";
const qrCode = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
  const BLOECKE = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
  const rohBits = v => {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; }
    return r;
  };
  const rohBytes = v => Math.floor(rohBits(v) / 8), datenBytes = v => rohBytes(v) - ECC[v] * BLOECKE[v];
  const mal = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  function teiler(grad) {
    const t = Array(grad - 1).fill(0).concat(1); let w = 1;
    for (let i = 0; i < grad; i++) { for (let j = 0; j < grad; j++) { t[j] = mal(t[j], w); if (j + 1 < grad) t[j] ^= t[j + 1]; } w = mal(w, 2); }
    return t;
  }
  function rest(daten, t) {
    const r = t.map(() => 0);
    for (const b of daten) { const f = b ^ r.shift(); r.push(0); t.forEach((k, i) => { r[i] ^= mal(k, f); }); }
    return r;
  }
  const MASKEN = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  function strafe(m) {
    const n = m.length; let s = 0, dunkel = 0;
    for (let a = 0; a < n; a++) for (const f of [b => m[a][b], b => m[b][a]]) {
      let lauf = 1;
      for (let b = 1; b <= n; b++) { if (b < n && f(b) === f(b - 1)) lauf++; else { if (lauf >= 5) s += lauf - 2; lauf = 1; } }
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (m[y][x]) dunkel++;
      if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) s += 3;
    }
    return s + Math.floor(Math.abs(dunkel * 20 - n * n * 10) / (n * n)) * 10;
  }
  return text => {
    const roh = new TextEncoder().encode(text); let v = 1;
    while (v <= 40 && 4 + (v < 10 ? 8 : 16) + roh.length * 8 > datenBytes(v) * 8) v++;
    if (v > 40) throw new RangeError("Zu viel Text für einen QR-Code");
    /* Daten, Auffüllen, Fehlerkorrektur, Verschränken */
    const bits = [], dazu = (w, l) => { for (let i = l - 1; i >= 0; i--) bits.push((w >>> i) & 1); };
    dazu(4, 4); dazu(roh.length, v < 10 ? 8 : 16); for (const b of roh) dazu(b, 8);
    dazu(0, Math.min(4, datenBytes(v) * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let p = 0xEC; d.length < datenBytes(v); p ^= 0xEC ^ 0x11) d.push(p);
    const anz = BLOECKE[v], kurz = anz - rohBytes(v) % anz, lang = Math.floor(rohBytes(v) / anz), t = teiler(ECC[v]), bl = [];
    for (let i = 0, k = 0; i < anz; i++) { const a = d.slice(k, k += lang - ECC[v] + (i < kurz ? 0 : 1)); bl.push([a, rest(a, t)]); }
    const alles = [];
    for (let i = 0; i <= lang - ECC[v]; i++) for (const [a] of bl) if (i < a.length) alles.push(a[i]);
    for (let i = 0; i < ECC[v]; i++) for (const [, e] of bl) alles.push(e[i]);
    /* Feste Muster */
    const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fest = m.map(z => z.slice());
    const setz = (x, y, w) => { m[y][x] = !!w; fest[y][x] = true; };
    for (let i = 0; i < n; i++) { setz(6, i, i % 2 === 0); setz(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const a = Math.max(Math.abs(x), Math.abs(y)), px = cx + x, py = cy + y;
      if (px >= 0 && px < n && py >= 0 && py < n) setz(px, py, a !== 2 && a !== 4);
    }
    if (v > 1) {
      const a = Math.floor(v / 7) + 2, w = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (a * 2 - 2)) * 2, p = [6];
      for (let q = n - 7; p.length < a; q -= w) p.splice(1, 0, q);
      p.forEach((cy, i) => p.forEach((cx, j) => {
        if ((i === 0 && (j === 0 || j === a - 1)) || (i === a - 1 && j === 0)) return;
        for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) setz(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
      }));
    }
    const format = maske => {
      let r = maske; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);   // M = 00
      const b = ((maske << 10) | r) ^ 0x5412, bit = i => (b >>> i) & 1;
      for (let i = 0; i <= 5; i++) setz(8, i, bit(i));
      setz(8, 7, bit(6)); setz(8, 8, bit(7)); setz(7, 8, bit(8));
      for (let i = 9; i < 15; i++) setz(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) setz(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) setz(8, n - 15 + i, bit(i));
      setz(8, n - 8, 1);
    };
    format(0);
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); setz(a, c, (b >>> i) & 1); setz(c, a, (b >>> i) & 1); }
    }
    /* Daten im Zickzack */
    let i = 0;
    for (let r = n - 1; r >= 1; r -= 2) {
      if (r === 6) r = 5;
      for (let q = 0; q < n; q++) for (let j = 0; j < 2; j++) {
        const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - q : q;
        if (!fest[y][x] && i < alles.length * 8) { m[y][x] = !!((alles[i >>> 3] >>> (7 - (i & 7))) & 1); i++; }
      }
    }
    const maskiere = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fest[y][x] && MASKEN[k](x, y) === 0) m[y][x] = !m[y][x]; };
    let beste = 0, wert = Infinity;
    for (let k = 0; k < 8; k++) { maskiere(k); format(k); const s = strafe(m); if (s < wert) { wert = s; beste = k; } maskiere(k); }
    maskiere(beste); format(beste);
    return m;
  };
})();
