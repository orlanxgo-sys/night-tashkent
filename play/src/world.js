// Shahar tashqarisi: Katta halqa yo'li, Bunyodkor estakadasi, Navoiy tunneli, Chimyon tog'lari va offroad yo'llar,
// dachalar va Bo'zsuv anhori. Hammasi bir xil urug' bilan quriladi — onlayn o'yinchilarda dunyo bir xil.
// surface(x, z, y) — fizika uchun yuza balandligi: yer, tog', estakada, ko'prik yoki tunnel (mashina qaysi qatlamda bo'lsa).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function h2(i, j) { let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
const fbm = (x, z) => vnoise(x, z) * .55 + vnoise(x * 2.1 + 17, z * 2.1 + 5) * .3 + vnoise(x * 4.3 + 3, z * 4.3 + 11) * .15;

export const WB = { x0: -1290, x1: 1290, z0: -1560, z1: 980 };       // o'ynaladigan hudud chegarasi
export const MAPW = { x0: -1350, z0: -1630, size: 2700 };             // butun hudud xaritasi
export const TUN = { x: -100, z: 0, hw: 5.6, cov: 20, flat: 21, end: 85, deep: -6.6 }; // Navoiy ko'chasidagi tunnel (o'rta 2 qator)
export const EXP = { z: 200, y: 10, a: 418, b: 548, hw: 7.6 };       // Bunyodkor estakadasi: |x|<a da 10 m balandda
export const tunnelY = z => { const a = Math.abs(z - TUN.z); return a >= TUN.end ? 0 : TUN.deep * (1 - ss(TUN.flat, TUN.end, a)); };
export const expY = x => { const a = Math.abs(x); return a <= EXP.a ? EXP.y : EXP.y * (1 - ss(EXP.a, EXP.b, a)); };
export const canalX = z => -955 + 22 * Math.sin(z / 140);
const CANAL = { z0: -632, z1: 1000, hw: 5 };
// shahardan chiqadigan ko'chalar: v=1 — tik ko'cha x=c, s=-1 shimolga; v=0 — yotiq ko'cha z=c, s=-1 g'arbga
export const CONN = [{ v: 1, c: 0, s: -1 }, { v: 1, c: -300, s: -1 }, { v: 1, c: -200, s: 1 }, { v: 1, c: 200, s: 1 }, { v: 0, c: -100, s: 1 }, { v: 0, c: -100, s: -1 }];
const RING_CP = [[0, -600], [330, -578], [560, -460], [648, -210], [662, 40], [625, 250], [520, 470], [285, 612], [0, 640], [-300, 600], [-545, 452], [-655, 205], [-672, -70], [-628, -300], [-500, -500], [-280, -604]];
export const SUMMIT = { x: 128, z: -1362, r: 34 };
const TRACKS = [
  { n: "Chimyon yo'li (offroad)", cp: [[250, -585], [282, -700], [215, -800], [305, -905], [195, -1005], [270, -1105], [150, -1185], [70, -1270], [SUMMIT.x, SUMMIT.z]] },
  { n: "Tog' yo'li (offroad)", cp: [[-830, -540], [-815, -660], [-905, -780], [-795, -895], [-885, -1010], [-760, -1105], [-630, -1180], [-470, -1225], [-290, -1262], [-110, -1300], [60, -1345], [SUMMIT.x, SUMMIT.z]] }
];
const TER = { x0: -1400, x1: 1400, z0: -1650, z1: -620, s: 10 };
const NX = Math.round((TER.x1 - TER.x0) / TER.s) + 1, NZ = Math.round((TER.z1 - TER.z0) / TER.s) + 1;
const LANES_D = [-830, -1080], DROAD = { z: -100, x1: -1250, hw: 4.5 };
export const WORLD_MARKS = [
  { n: "Katta halqa yo'li", x: 470, z: 500 }, { n: 'Bunyodkor estakadasi', x: 300, z: 200 }, { n: 'Navoiy tunneli', x: -100, z: 40 },
  { n: "Chimyon tog'lari", x: 600, z: -1150 }, { n: "Ko'rish maydoni", x: SUMMIT.x, z: SUMMIT.z }, { n: 'Dachalar', x: -955, z: -330 },
  { n: "Bo'zsuv anhori", x: -940, z: 560 }, { n: 'Shahar markazi', x: 0, z: 0 }
];

// ---- chiziqlar ----
function cr(cp, closed, step) { // Catmull-Rom egri chizig'i nuqtalari
  const out = [], n = cp.length, P = i => closed ? cp[(i + n) % n] : cp[Math.max(0, Math.min(n - 1, i))], segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), k = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push([cp[n - 1][0], cp[n - 1][1]]);
  return out;
}
const ring = cr(RING_CP, true, 4);
function ringCross(v, c, s) { // ko'cha chizig'i halqani qayerda kesadi
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], ka = (v ? a[0] : a[1]) - c, kb = (v ? b[0] : b[1]) - c;
    if (ka * kb > 0 || ka === kb) continue;
    const t = ka / (ka - kb), x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t);
    if ((v ? z : x) * s > 0) return [x, z];
  }
  return v ? [c, s * 620] : [s * 650, c];
}

// ---- relyef ----
function rawH(x, z) {
  const m = ss(-640, -900, z); if (m <= 0) return 0;
  const base = 22 + 175 * ss(-860, -1580, z);
  return m * ss(1420, 1150, Math.abs(x)) * (base * (.45 + .95 * fbm(x * .0026 + 3.1, z * .0026 + 7.7)) + 6 * vnoise(x * .025, z * .025));
}
const HG = new Float32Array(NX * NZ);
export function H(x, z) {
  if (z >= TER.z1) return 0;
  const fx = (x - TER.x0) / TER.s, fz = (z - TER.z0) / TER.s;
  if (fx < 0 || fz < 0 || fx >= NX - 1 || fz >= NZ - 1) return 0;
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i;
  return lerp(lerp(HG[k], HG[k + 1], u), lerp(HG[k + NX], HG[k + NX + 1], u), v);
}
// offroad yo'llar: balandligi silliqlanadi, atrofidagi yer yo'lga moslab tekislanadi
const tracks = TRACKS.map(t => {
  const p = cr(t.cp, false, 4); let y = p.map(([x, z]) => rawH(x, z));
  for (let k = 0; k < 4; k++) y = y.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 6); j <= Math.min(y.length - 1, i + 6); j++) { s += y[j]; n++; } return s / n; });
  return { n: t.n, p, y };
});
// qiyalik 17% dan oshmasin (kuchsiz mashinalar ham chiqa olsin): kerak joyda yo'l qazib/ko'tarib o'tadi
const G_MAX = .17;
function gradeLimit(t, fixEnd) {
  const { p, y } = t, ds = i => Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * G_MAX;
  for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i - 1] - ds(i), Math.min(y[i - 1] + ds(i), y[i]));
  if (fixEnd != null) y[y.length - 1] = fixEnd;
  for (let i = y.length - 2; i >= 0; i--) y[i] = Math.max(y[i + 1] - ds(i + 1), Math.min(y[i + 1] + ds(i + 1), y[i]));
  y[0] = 0;
}
gradeLimit(tracks[0]);
const padY = tracks[0].y[tracks[0].y.length - 1];
for (const t of tracks) { const n = t.y.length; for (let i = Math.max(0, n - 16); i < n; i++) t.y[i] = lerp(t.y[i], padY, (i - (n - 16)) / 15); }
gradeLimit(tracks[1], padY);
export const TRACK_LINES = tracks;
{
  const grid = new Map(), TS = [];
  for (const t of tracks) t.p.forEach(([x, z], i) => { const k = Math.floor(x / 20) * 1000 + Math.floor(z / 20); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(TS.length); TS.push(x, z, t.y[i]); });
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = TER.x0 + i * TER.s, z = TER.z0 + j * TER.s; let h = rawH(x, z);
    { // ko'rish maydonidan janubga (shahar tomonga) manzara ochiq bo'lsin
      const dz = z - SUMMIT.z, dx = Math.abs(x - SUMMIT.x);
      if (dz > 8 && dz < 280 && dx < 170) { const cap = padY - 1.4 - Math.max(0, dz - 34) * .22, w = 1 - ss(70, 170, dx); if (h > cap) h = lerp(h, cap, w); }
    }
    let bd = 1e9, by = 0; const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = grid.get((cx + a) * 1000 + cz + b); if (l) for (const k of l) { const d = Math.hypot(TS[k] - x, TS[k + 1] - z); if (d < bd) { bd = d; by = TS[k + 2]; } } }
    if (bd < 46) h = lerp(h, by, 1 - ss(4.5, 16 + Math.min(26, Math.abs(h - by) * 1.1), bd)); // chuqur qazilgan joyda qiyalik yumshoqroq
    const dp = Math.hypot(x - SUMMIT.x, z - SUMMIT.z); if (dp < SUMMIT.r) h = lerp(h, padY, 1 - ss(SUMMIT.r * .55, SUMMIT.r, dp));
    HG[j * NX + i] = h;
  }
}
for (const t of tracks) t.y = t.p.map(([x, z]) => H(x, z));

// ---- qatlamlar: estakada, tunnel, ko'prik (fizika uchun) ----
const decks = [], DG = new Map(); // DG: 20 m katakli to'r -> [deck, seg]
function addDeck(pts, hw, name) {
  const d = { pts, hw, name }; decks.push(d);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    for (let x = Math.floor((Math.min(a[0], b[0]) - hw) / 20); x <= Math.floor((Math.max(a[0], b[0]) + hw) / 20); x++)
      for (let z = Math.floor((Math.min(a[2], b[2]) - hw) / 20); z <= Math.floor((Math.max(a[2], b[2]) + hw) / 20); z++) { const k = x * 1000 + z; if (!DG.has(k)) DG.set(k, []); DG.get(k).push(d, i); }
  }
  return d;
}
const expPts = []; for (let x = -EXP.b; x <= EXP.b + .1; x += 6) expPts.push([x, expY(x), EXP.z]);
addDeck(expPts, EXP.hw, 'Bunyodkor estakadasi');
const tunPts = []; for (let z = -TUN.end; z <= TUN.end + .1; z += 2.5) tunPts.push([TUN.x, tunnelY(z), TUN.z + z]);
addDeck(tunPts, TUN.hw, 'Navoiy tunneli');
const BR = { x: canalX(DROAD.z), z: DROAD.z, half: 28, y: 1.7 };
const brY = x => { const d = Math.abs(x - BR.x); return d >= BR.half ? 0 : BR.y * (.5 + .5 * Math.cos(Math.PI * d / BR.half)); };
const brPts = []; for (let x = BR.x + BR.half; x >= BR.x - BR.half - .1; x -= 2) brPts.push([x, brY(x), BR.z]);
addDeck(brPts, DROAD.hw, "Anhor ko'prigi");
const STEP = 1.3;
function deckAt(x, z, yRef, best, out) {
  const l = DG.get(Math.floor(x / 20) * 1000 + Math.floor(z / 20)); if (!l) return best;
  for (let i = 0; i < l.length; i += 2) {
    const d = l[i], s = l[i + 1], a = d.pts[s], b = d.pts[s + 1], ex = b[0] - a[0], ez = b[2] - a[2], L2 = ex * ex + ez * ez;
    let t = ((x - a[0]) * ex + (z - a[2]) * ez) / L2; if (t < -.02 || t > 1.02) continue; t = Math.max(0, Math.min(1, t));
    const px = a[0] + ex * t - x, pz = a[2] + ez * t - z; if (px * px + pz * pz > d.hw * d.hw) continue;
    const y = lerp(a[1], b[1], t); if (y <= yRef + STEP && y > best) { best = y; if (out) out.deck = d; }
  }
  return best;
}
const inTrenchOpen = (x, z) => Math.abs(x - TUN.x) < TUN.hw && Math.abs(z - TUN.z) > TUN.cov && Math.abs(z - TUN.z) < TUN.end;
// shahar ichida: yo'lak (trotuar) 0.22, yo'l 0.02; tashqarida — relyef
export function groundY(x, z) {
  if (Math.abs(x) < 411 && Math.abs(z) < 411) {
    const bx = 50 + Math.round((x - 50) / 100) * 100, bz = 50 + Math.round((z - 50) / 100) * 100;
    return Math.abs(x - bx) < 39 && Math.abs(z - bz) < 39 && Math.abs(bx) < 400 && Math.abs(bz) < 400 ? .22 : .02;
  }
  return H(x, z) + .02;
}
// yRef — hozirgi balandlik: undan 1.3 m dan baland yuzalar (masalan tunnel ustidagi ko'cha) hisobga olinmaydi
const sOut = { deck: null };
export function surface(x, z, yRef = 0, out = null) {
  let best = -1e9; if (out) out.deck = null;
  if (!inTrenchOpen(x, z)) { const g = groundY(x, z); if (g <= yRef + STEP) best = g; }
  best = deckAt(x, z, yRef, best, out);
  return best > -1e8 ? best : groundY(x, z);
}

// ---- yo'llar (masofa so'rovi: offroad, nom, respawn) ----
const segs = [], SG = new Map();
function addRoad(pts2, hw, type, name, closed = false) {
  const n = pts2.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts2[i], b = pts2[(i + 1) % n], s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], hw, type, name }; const id = segs.length; segs.push(s);
    for (let x = Math.floor((Math.min(a[0], b[0]) - hw) / 40); x <= Math.floor((Math.max(a[0], b[0]) + hw) / 40); x++)
      for (let z = Math.floor((Math.min(a[1], b[1]) - hw) / 40); z <= Math.floor((Math.max(a[1], b[1]) + hw) / 40); z++) { const k = x * 1000 + z; if (!SG.has(k)) SG.set(k, []); SG.get(k).push(id); }
  }
}
const qOut = { d: 1e9, s: null, t: 0, x: 0, z: 0 };
export function roadQuery(x, z) {
  qOut.d = 1e9; qOut.s = null; const cx = Math.floor(x / 40), cz = Math.floor(z / 40);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const l = SG.get((cx + a) * 1000 + cz + b); if (!l) continue;
    for (const id of l) {
      const s = segs[id], ex = s.bx - s.ax, ez = s.bz - s.az, L2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * ex + (z - s.az) * ez) / L2)), px = s.ax + ex * t, pz = s.az + ez * t, d = Math.hypot(x - px, z - pz);
      if (d < qOut.d) { qOut.d = d; qOut.s = s; qOut.t = t; qOut.x = px; qOut.z = pz; }
    }
  }
  return qOut;
}
addRoad(ring, 8, 'paved', "Katta halqa yo'li", true);
const connEnds = CONN.map(c => { const [x, z] = ringCross(c.v, c.c, c.s); return c.v ? [[c.c, c.s * 411], [c.c, z]] : [[c.s * 411, c.c], [x, c.c]]; });
connEnds.forEach(e => addRoad(e, 11, 'paved', "Shahar chiqish yo'li"));
const expEnds = [1, -1].map(s => { const [x] = ringCross(0, EXP.z, s); return [[s * EXP.b, EXP.z], [x, EXP.z]]; });
expEnds.forEach(e => addRoad(e, 8, 'paved', 'Bunyodkor estakadasi'));
const dStart = connEnds[5][1][0];
addRoad([[dStart, DROAD.z], [DROAD.x1, DROAD.z]], DROAD.hw, 'paved', "Dacha yo'li");
for (const x of LANES_D) addRoad([[x, -545], [x, 320]], 3.5, 'dirt', "Dacha ko'chasi");
for (const t of tracks) addRoad(t.p, 3.6, 'dirt', t.n);
export function placeName(x, z, y) {
  if (y > 3 && Math.abs(z - EXP.z) < 10 && Math.abs(x) < EXP.b) return 'Bunyodkor estakadasi';
  if (y < -1.2 && Math.abs(x - TUN.x) < 8) return 'Navoiy tunneli';
  if (Math.abs(x) < 415 && Math.abs(z) < 415) return null;
  const q = roadQuery(x, z); if (q.s && q.d < q.s.hw + 3) return q.s.name;
  if (x < -700 && z > -640 && z < 340) return 'Dachalar';
  if (z < -640) return "Chimyon tog'lari";
  return 'Shahar chekkasi';
}
// yo'ldan chiqib ketgan mashinani eng yaqin yo'lga qaytarish
export function nearestRoad(x, z) {
  let best = null;
  for (const s of segs) { const ex = s.bx - s.ax, ez = s.bz - s.az, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - s.ax) * ex + (z - s.az) * ez) / L2)), px = s.ax + ex * t, pz = s.az + ez * t, d = Math.hypot(x - px, z - pz); if (!best || d < best.d) best = { d, x: px, z: pz, h: Math.atan2(ex, ez) }; }
  return best;
}

// ---- botlar uchun yo'nalishlar (halqa va estakada) ----
function mkPath(p3, closed) {
  const n = p3.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p3[i][0] - p3[i - 1][0], p3[i][1] - p3[i - 1][1], p3[i][2] - p3[i - 1][2]));
  const len = cum[n - 1] + (closed ? Math.hypot(p3[0][0] - p3[n - 1][0], p3[0][2] - p3[n - 1][2]) : 0);
  const vm = p3.map((_, i) => {
    const a = p3[(i - 1 + n) % n], b = p3[i], c = p3[(i + 1) % n]; if (!closed && (i === 0 || i === n - 1)) return 30;
    const h1 = Math.atan2(b[0] - a[0], b[2] - a[2]), h2_ = Math.atan2(c[0] - b[0], c[2] - b[2]); let d = Math.abs(h2_ - h1); if (d > Math.PI) d = 2 * Math.PI - d;
    const k = d / Math.max(1, Math.hypot(c[0] - a[0], c[2] - a[2]) / 2); return Math.min(30, Math.sqrt(3.5 / Math.max(k, 1e-4)));
  });
  const ahead = vm.map((_, i) => { let m = 30; for (let j = 0; j < 12; j++) { const k = closed ? (i + j) % n : Math.min(n - 1, i + j); m = Math.min(m, vm[k]); } return m; });
  return { p: p3, cum, len, closed, vmax: ahead };
}
function offsetPath(pts2, off, closed, yf) {
  const n = pts2.length;
  return pts2.map((p, i) => { const a = pts2[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts2[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const x = p[0] - tz * off, z = p[1] + tx * off; return [x, yf(x, z), z]; });
}
const ringRev = ring.slice().reverse();
const expLine = []; { const [xw] = ringCross(0, EXP.z, -1), [xe] = ringCross(0, EXP.z, 1); for (let x = xw; x <= xe; x += 5) expLine.push([x, EXP.z]); }
const expLineW = expLine.slice().reverse();
export const PATHS = {
  ring: [2.3, 5.7].flatMap(o => [mkPath(offsetPath(ring, o, true, () => .02), true), mkPath(offsetPath(ringRev, o, true, () => .02), true)]),
  exp: [2, 5.4].flatMap(o => [mkPath(offsetPath(expLine, o, false, x => Math.max(.02, expY(x))), false), mkPath(offsetPath(expLineW, o, false, x => Math.max(.02, expY(x))), false)])
};
export function pathAt(P, s, c) { // c.pi — indeks ko'rsatkichi
  if (P.closed) s = ((s % P.len) + P.len) % P.len; else s = Math.max(0, Math.min(P.len - 1e-3, s));
  const n = P.p.length; let i = c.pi || 0; if (i >= n || P.cum[i] > s) i = 0;
  while (i < n - 1 && P.cum[i + 1] <= s) i++;
  c.pi = i; const a = P.p[i], b = P.p[(i + 1) % n], segL = (i < n - 1 ? P.cum[i + 1] : P.len) - P.cum[i], t = segL > 0 ? (s - P.cum[i]) / segL : 0;
  c.lx = lerp(a[0], b[0], t); c.ly = lerp(a[1], b[1], t); c.lz = lerp(a[2], b[2], t); c.lh = Math.atan2(b[0] - a[0], b[2] - a[2]);
  c.lp = -Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]) || 1); c.vcap = P.vmax[i];
}

// ================== 3D QURILISH ==================
export function buildWorld(city) {
  const { root: croot, hash, kit } = city, { mats, LM } = kit;
  const r = mulberry(91357);
  const root = new THREE.Group(); croot.add(root);
  const B = {}, add = (k, g) => (B[k] || (B[k] = [])).push(g);
  const std = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o });
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const texOf = (c, rep = true) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const noiseT = (base, spots, n = 1400) => { const [c, g] = cv(128, 128); g.fillStyle = base; g.fillRect(0, 0, 128, 128); for (let i = 0; i < n; i++) { g.fillStyle = spots[r() * spots.length | 0]; g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 3); } return texOf(c); };
  const M = {
    road: mats.road, inter: mats.inter, fence: mats.fence, roof: mats.roof,
    conc: std({ color: 0x8b8e94, emissive: 0x101216, side: THREE.DoubleSide }),
    barrier: std({ color: 0xc9cbcf, emissive: 0x24262a, side: THREE.DoubleSide }),
    dirt: std({ map: noiseT('#6e5c46', ['rgba(40,30,20,.5)', 'rgba(150,130,100,.35)', 'rgba(90,80,70,.5)']), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    gravel: std({ map: noiseT('#57524b', ['rgba(30,28,25,.5)', 'rgba(140,130,120,.3)']), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    field: std({ map: noiseT('#1f2b19', ['rgba(10,18,8,.5)', 'rgba(70,90,45,.25)', 'rgba(50,45,30,.3)'], 1800) }),
    terrain: std({ vertexColors: true, map: noiseT('#d8d8d8', ['rgba(0,0,0,.18)', 'rgba(255,255,255,.12)'], 2000), roughness: 1 }),
    water: LM.water, stone: LM.stone, steel: LM.steel, white: LM.white,
    stoneD: Object.assign(LM.stone.clone(), { side: THREE.DoubleSide }), whiteD: Object.assign(LM.white.clone(), { side: THREE.DoubleSide }),
    lit: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.1), toneMapped: false }),
    tunL: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.2, 1.6), toneMapped: false }),
    refl: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .35, .2), toneMapped: false }),
    post: std({ color: 0xe8e8e8, emissive: 0x303030 }),
    wallA: std({ color: 0xd9cfb8, emissive: 0x16130e }), wallB: std({ color: 0xb98d6a, emissive: 0x140d08 }), wallC: std({ color: 0xe6e4dc, emissive: 0x161616 }),
    roofR: std({ color: 0x8a3328, emissive: 0x1a0806, roughness: .6, metalness: .3 }), roofB: std({ color: 0x3d6378, emissive: 0x081014, roughness: .6, metalness: .3 }),
    tin: std({ color: 0x8f969c, metalness: .5, roughness: .5, emissive: 0x101214 }), wood: std({ color: 0x6a4a2e }), carpet: std({ color: 0x8e1f24, emissive: 0x200406 }),
    snow: std({ color: 0xe8eef6, emissive: 0x2a3040 })
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); root.add(m); return m; };
  // yo'l lentasi: markaziy chiziq nuqtalari [x,y,z], kengligi 2*hw
  function ribbon(pts, hw, { closed = false, vlen = 22, u0 = 0, u1 = 1, lift = 0 } = {}) {
    const n = pts.length, cnt = closed ? n + 1 : n, pos = [], uv = [], idx = []; let s = 0;
    for (let k = 0; k < cnt; k++) {
      const i = k % n, a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (k) { const q = pts[(k - 1) % n]; s += Math.hypot(pts[i][0] - q[0], pts[i][2] - q[2]); }
      const p = pts[i]; pos.push(p[0] - tz * hw, p[1] + lift, p[2] + tx * hw, p[0] + tz * hw, p[1] + lift, p[2] - tx * hw); uv.push(u0, s / vlen, u1, s / vlen);
    }
    for (let k = 0; k < cnt - 1; k++) { const a = k * 2, b = a + 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // kesim (profil) bo'ylab cho'zilgan shakl: prof(p) => [[yon siljish, mutlaq y], ...]
  function sweep(pts, prof) {
    const n = pts.length, pos = [], uv = [], idx = []; let P = 0, s = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
      const pr = prof(pts[i]); P = pr.length;
      pr.forEach(([o, y], k) => { pos.push(pts[i][0] - tz * o, y, pts[i][2] + tx * o); uv.push(k / (P - 1), s / 4); });
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < P - 1; k++) { const a = i * P + k, b = a + P; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const box = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); return g; };
  // devor bo'laklari uchun to'qnashuv (y oralig'i bilan — ko'prik ostidagilar ustidagilarga urilmaydi)
  const wallSeg = (a, b, off, y0, y1) => {
    let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const ax = a[0] - tz * off, az = a[2] + tx * off, bx = b[0] - tz * off, bz = b[2] + tx * off, n = Math.max(1, Math.ceil(l / 3));
    if (Math.abs(tx) < .02 || Math.abs(tz) < .02) { hash.boxY(Math.min(ax, bx) - .3, Math.max(ax, bx) + .3, Math.min(az, bz) - .3, Math.max(az, bz) + .3, y0, y1); return; }
    for (let i = 0; i <= n; i++) hash.circleY(lerp(ax, bx, i / n), lerp(az, bz, i / n), .45, y0, y1);
  };
  const lamps = []; // [x, y, z, burchak]

  // ---- yer: tekislik (tunnel og'zi uchun teshik bilan), tog' relyefi, uzoq atrof ----
  {
    const sh = new THREE.Shape([new THREE.Vector2(-1400, 620), new THREE.Vector2(1400, 620), new THREE.Vector2(1400, -1100), new THREE.Vector2(-1400, -1100)]);
    for (const s of [1, -1]) { const z0 = TUN.z + s * TUN.cov, z1 = TUN.z + s * TUN.end, h = new THREE.Path(); h.moveTo(TUN.x - TUN.hw, -z0); h.lineTo(TUN.x + TUN.hw, -z0); h.lineTo(TUN.x + TUN.hw, -z1); h.lineTo(TUN.x - TUN.hw, -z1); h.closePath(); sh.holes.push(h); }
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5);
    mesh(g, M.field, 0, -.02, 0);
    const o = new THREE.Shape([new THREE.Vector2(-4000, -4000), new THREE.Vector2(4000, -4000), new THREE.Vector2(4000, 4000), new THREE.Vector2(-4000, 4000)]);
    const oh = new THREE.Path(); oh.moveTo(-1400, 1650); oh.lineTo(1400, 1650); oh.lineTo(1400, -1100); oh.lineTo(-1400, -1100); oh.closePath(); o.holes.push(oh);
    const og = new THREE.ShapeGeometry(o); og.rotateX(-Math.PI / 2); mesh(og, std({ color: 0x0c110d }), 0, -.05, 0);
    // tog'lar
    const pos = new Float32Array(NX * NZ * 3), col = new Float32Array(NX * NZ * 3), uvs = new Float32Array(NX * NZ * 2), idx = [];
    const grass = new THREE.Color(.13, .19, .1), dry = new THREE.Color(.27, .25, .17), rock = new THREE.Color(.3, .29, .28), snow = new THREE.Color(.85, .88, .95), c = new THREE.Color();
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, x = TER.x0 + i * TER.s, z = TER.z0 + j * TER.s, h = HG[k];
      const hx = HG[j * NX + Math.min(NX - 1, i + 1)] - HG[j * NX + Math.max(0, i - 1)], hz = HG[Math.min(NZ - 1, j + 1) * NX + i] - HG[Math.max(0, j - 1) * NX + i], sl = Math.hypot(hx, hz) / (2 * TER.s);
      pos[k * 3] = x; pos[k * 3 + 1] = h - .03; pos[k * 3 + 2] = z; uvs[k * 2] = x / 9; uvs[k * 2 + 1] = z / 9;
      const nv = vnoise(x * .03, z * .03);
      c.copy(grass).lerp(dry, ss(30, 110, h + nv * 30)).lerp(rock, ss(.4, .85, sl + nv * .2)).lerp(snow, ss(150, 182, h + nv * 25));
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      if (i < NX - 1 && j < NZ - 1) idx.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1);
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); tg.setIndex(idx); tg.computeVertexNormals();
    const tm = mesh(tg, M.terrain); tm.matrixAutoUpdate = false; tm.updateMatrix();
  }

  // ---- Katta halqa yo'li va shahardan chiqish yo'llari ----
  const ringP = ring.map(([x, z]) => [x, .035, z]);
  add('road', ribbon(ringP, 8, { closed: true, u0: .136, u1: .864 }));
  for (let i = 0; i < ring.length; i += 11) {
    const [x, z] = ring[i], b = ring[(i + 1) % ring.length]; let tx = b[0] - x, tz = b[1] - z; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const out = (-tz * x + tx * z) > 0 ? 1 : -1, px = x + (-tz) * out * 9.6, pz = z + tx * out * 9.6; // tashqi chekka
    lamps.push([px, 0, pz, Math.atan2(tz * out, -tx * out)]); hash.circle(px, pz, .3);
  }
  connEnds.forEach(([a, b]) => {
    const pts = [[a[0], .028, a[1]], [b[0], .028, b[1]]]; add('road', ribbon(pts, 11, { vlen: 22 }));
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    for (let s = 20; s < L - 14; s += 30) for (const sd of [-1, 1]) { const px = a[0] + tx * s - tz * sd * 11.7, pz = a[1] + tz * s + tx * sd * 11.7; lamps.push([px, 0, pz, Math.atan2(tz * sd, -tx * sd)]); hash.circle(px, pz, .3); }
  });
  expEnds.forEach(([a, b]) => add('road', ribbon([[a[0], .028, a[1]], [b[0], .028, b[1]]], 8, { u0: .136, u1: .864 })));

  // ---- Bunyodkor estakadasi (shahar ustidan 10 m balandlikda o'tadi) ----
  {
    const top = expPts.map(p => [p[0], Math.max(.045, p[1]), p[2]]), hw = EXP.hw;
    add('road', ribbon(top, hw, { u0: .155, u1: .845 }));
    const bot = y => y < 4 ? (y - 1.3) * ss(1.3, 4, y) : y - 1.3;
    add('conc', sweep(top, p => [[hw, p[1]], [hw, bot(p[1])], [-hw, bot(p[1])], [-hw, p[1]]]));
    for (const s of [1, -1]) add('barrier', sweep(top, p => [[s * (hw - .45), p[1]], [s * (hw - .45), p[1] + 1.05], [s * (hw + .05), p[1] + 1.05], [s * (hw + .05), p[1]]]));
    for (let i = 0; i < top.length - 1; i++) {
      const a = expPts[i], b = expPts[i + 1], y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
      for (const s of [1, -1]) wallSeg(a, b, s * (hw - .2), y0 < 4 ? -3 : y0 - 1.4, y1 + 1.6);
    }
    for (let x = -EXP.b + 40; x <= EXP.b - 40; x += 32) {
      const y = expY(x); if (y < 4.5 || Math.abs(x - Math.round(x / 100) * 100) < 17) continue;
      const h = y - 1.3; mesh(new THREE.CylinderGeometry(.85, 1, h, 12), M.conc, x, h / 2, EXP.z); mesh(new THREE.BoxGeometry(2.4, 1, 11), M.conc, x, h - .5, EXP.z);
      hash.circleY(x, EXP.z, 1, -3, y - 1.4);
    }
    for (let x = -EXP.b + 60, k = 0; x <= EXP.b - 60; x += 46, k++) { const s = k % 2 ? 1 : -1, y = expY(x); lamps.push([x, y, EXP.z + s * (hw - .2), Math.atan2(0, -s)]); }
  }

  // ---- Navoiy tunneli: o'rta ikki qator yer ostidan chorraha tagidan o'tadi ----
  {
    const hw = TUN.hw, cov = z => Math.abs(z - TUN.z) <= TUN.cov;
    add('road', ribbon(tunPts.map(p => [p[0], p[1] + .02, p[2]]), hw, { u0: .245, u1: .755 }));
    for (const s of [1, -1]) add('conc', sweep(tunPts, p => [[s * hw, p[1] - .3], [s * hw, cov(p[2]) ? -.06 : 1.1], [s * (hw + .35), cov(p[2]) ? -.06 : 1.1]]));
    for (let i = 0; i < tunPts.length - 1; i++) { const a = tunPts[i], b = tunPts[i + 1], c = cov((a[2] + b[2]) / 2); for (const s of [1, -1]) wallSeg(a, b, s * (hw + .1), -10, c ? -1.2 : 1.3); }
    // tom (chorraha ostida), chiroqlar, kirish oldidagi to'siq (ko'chadan tunnelga yiqilib tushmaslik uchun)
    mesh(new THREE.BoxGeometry(2 * hw + .8, .95, 2 * TUN.cov), M.conc, TUN.x, -.52, TUN.z);
    for (const s of [-2.6, 2.6]) mesh(new THREE.BoxGeometry(.25, .05, 2 * TUN.cov - 2), M.tunL, TUN.x + s, -1.02, TUN.z);
    for (const s of [1, -1]) { mesh(new THREE.BoxGeometry(2 * hw, .9, .5), M.barrier, TUN.x, .45, TUN.z + s * TUN.cov); hash.boxY(TUN.x - hw, TUN.x + hw, TUN.z + s * TUN.cov - .4, TUN.z + s * TUN.cov + .4, -.8, 2); }
    const gl = new THREE.MeshBasicMaterial({ map: kit.glowTex('rgba(255,225,170,0.6)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let z = -TUN.cov - 10; z <= TUN.cov + 10; z += 10) { const m = mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), gl, TUN.x, TUN.deep + .08, TUN.z + z); m.renderOrder = 2; }
  }

  // ---- offroad yo'llar (tuproq), yo'l ustunchalari, cho'qqidagi ko'rish maydoni ----
  const posts = [];
  for (const t of tracks) {
    const pts = t.p.map(([x, z], i) => [x, t.y[i], z]);
    add('dirt', ribbon(pts, 3.6, { lift: .14, vlen: 8 }));
    for (let i = 6; i < pts.length - 4; i += 6) {
      const a = pts[i - 1], b = pts[i + 1]; let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      for (const s of [1, -1]) { const x = pts[i][0] - tz * s * 4.8, z = pts[i][2] + tx * s * 4.8; posts.push([x, H(x, z), z]); }
    }
  }
  {
    const sy = padY;
    add('gravel', ribbon([[SUMMIT.x - 15, sy, SUMMIT.z], [SUMMIT.x + 15, sy, SUMMIT.z]], 15, { lift: .1, vlen: 10 }));
    for (let a = -2.2; a <= 1.2; a += .12) { const x = SUMMIT.x + Math.sin(a) * 17.5, z = SUMMIT.z - Math.cos(a) * 17.5; add('stone', box(2.1, .9, .5, x, sy - .2, z, -a)); hash.circle(x, z, .6); }
    const px = SUMMIT.x + 7, pz = SUMMIT.z + 8;
    add('wallC', box(8, 3.2, 6, px, sy - .3, pz)); add('roof', box(9, .4, 7, px, sy + 2.9, pz)); hash.box(px - 4, px + 4, pz - 3, pz + 3);
    for (const dx of [-2, 0, 2]) add('lit', box(1.2, 1.2, .05, px + dx * 1.2, sy + 1, pz - 3.03));
    const sg = mesh(new THREE.PlaneGeometry(8, 1.9), kit.textMat("KO'RISH MAYDONI", '#ffd27a', { w: 1024, h: 250 }), px, sy + 4.3, pz - 3.1); sg.rotation.y = Math.PI;
    for (const [dx, dz] of [[-11, 7], [-5, 11], [5, -9]]) { add('wood', box(2.2, .45, .7, SUMMIT.x + dx, sy, SUMMIT.z + dz)); hash.circle(SUMMIT.x + dx, SUMMIT.z + dz, .9); }
    lamps.push([SUMMIT.x - 14, sy, SUMMIT.z + 2, 1.5], [SUMMIT.x + 4, sy, SUMMIT.z - 14, 0]);
  }
  if (posts.length) {
    const d = new THREE.Object3D(), pg = new THREE.BoxGeometry(.14, 1, .14).translate(0, .5, 0), rg = new THREE.BoxGeometry(.16, .14, .16).translate(0, .86, 0);
    const pi = new THREE.InstancedMesh(pg, M.post, posts.length), ri = new THREE.InstancedMesh(rg, M.refl, posts.length);
    posts.forEach(([x, y, z], i) => { d.position.set(x, y, z); d.updateMatrix(); pi.setMatrixAt(i, d.matrix); ri.setMatrixAt(i, d.matrix); });
    root.add(pi, ri);
  }

  // ---- Bo'zsuv anhori (beton qirg'oqli kanal) va ko'prik ----
  {
    const pts = []; for (let z = CANAL.z0; z <= CANAL.z1; z += 8) pts.push([canalX(z), .06, z]);
    add('water', ribbon(pts, CANAL.hw, { vlen: 12 }));
    for (const s of [1, -1]) add('stoneD', sweep(pts, p => [[s * CANAL.hw, -.1], [s * CANAL.hw, .85], [s * (CANAL.hw + .6), .85], [s * (CANAL.hw + .6), -.1]]));
    for (let i = 0; i < pts.length - 1; i++) for (const s of [1, -1]) wallSeg(pts[i], pts[i + 1], s * (CANAL.hw + .3), -3, .95);
    add('stone', box(2 * CANAL.hw + 1.2, 2.2, 2, canalX(CANAL.z0), -.1, CANAL.z0 - 1)); hash.box(canalX(CANAL.z0) - 6, canalX(CANAL.z0) + 6, CANAL.z0 - 2, CANAL.z0);
    for (let z = CANAL.z0 + 20; z < 400; z += 34) for (const s of [1, -1]) { const x = canalX(z) + s * (CANAL.hw + 2.2); lamps.push([x, 0, z, Math.atan2(-s, 0), 1]); }
    // ko'prik
    add('inter', ribbon(brPts.map(p => [p[0], p[1] + .03, p[2]]), DROAD.hw, { vlen: 10 }));
    add('stoneD', sweep(brPts, p => [[DROAD.hw, p[1]], [DROAD.hw, Math.max(0, p[1] - .7)], [-DROAD.hw, Math.max(0, p[1] - .7)], [-DROAD.hw, p[1]]]));
    for (const s of [1, -1]) add('whiteD', sweep(brPts, p => [[s * (DROAD.hw - .25), p[1]], [s * (DROAD.hw - .25), p[1] + 1], [s * (DROAD.hw + .1), p[1] + 1], [s * (DROAD.hw + .1), p[1]]]));
    for (let i = 0; i < brPts.length - 1; i++) { const a = brPts[i], b = brPts[i + 1]; for (const s of [1, -1]) wallSeg(a, b, s * (DROAD.hw - .1), Math.min(a[1], b[1]) - 1.2, Math.max(a[1], b[1]) + 1.5); }
  }

  // ---- dachalar ----
  {
    add('inter', ribbon([[dStart, .03, DROAD.z], [BR.x + BR.half, .03, DROAD.z]], DROAD.hw, { vlen: 10 }));
    add('inter', ribbon([[BR.x - BR.half, .03, DROAD.z], [DROAD.x1, .03, DROAD.z]], DROAD.hw, { vlen: 10 }));
    for (let x = dStart - 30; x > DROAD.x1; x -= 38) { if (Math.abs(x - BR.x) < BR.half + 4) continue; lamps.push([x, 0, DROAD.z + 6, Math.PI]); hash.circle(x, DROAD.z + 6, .3); }
    for (const lx of LANES_D) add('gravel', ribbon([[lx, .025, -545], [lx, .025, 320]], 3.5, { vlen: 8 }));
    const walls = ['wallA', 'wallB', 'wallC'], roofs = ['roofR', 'roofB', 'tin'], trees = [];
    for (const lx of LANES_D) for (const s of [-1, 1]) for (let z = -520; z < 300; z += 40) {
      const pz = z + 18, px = lx + s * 19.5;
      if (Math.abs(pz - DROAD.z) < 26 || Math.abs(px - canalX(pz)) < 24 || r() < .12) continue;
      const fx = px - s * 15, bx = px + s * 15; // old (ko'chaga qaragan) va orqa devor
      const fW = 34, fh = 1.7;
      for (const [x0, z0, x1, z1] of [[bx, pz - 17, bx, pz + 17], [fx, pz - 17, bx, pz - 17], [fx, pz + 17, bx, pz + 17], [fx, pz - 17, fx, pz - 2.8], [fx, pz + 2.8, fx, pz + 17]]) {
        const w = Math.max(.2, Math.abs(x1 - x0)), d = Math.max(.2, Math.abs(z1 - z0)); add('fence', box(w, fh, d, (x0 + x1) / 2, 0, (z0 + z1) / 2)); hash.box(Math.min(x0, x1) - .15, Math.max(x0, x1) + .15, Math.min(z0, z1) - .15, Math.max(z0, z1) + .15);
      }
      const two = r() < .3, hh = two ? 6 : 3.3, hd = 7 + r() * 2, hwz = 9 + r() * 3, hx = px + s * (15 - hd / 2 - 3), hz = pz + (r() - .5) * 6, wk = walls[r() * 3 | 0];
      add(wk, box(hd, hh, hwz, hx, 0, hz)); hash.box(hx - hd / 2, hx + hd / 2, hz - hwz / 2, hz + hwz / 2);
      const rs = new THREE.Shape([new THREE.Vector2(-hd / 2 - .5, 0), new THREE.Vector2(hd / 2 + .5, 0), new THREE.Vector2(0, 2)]);
      const rg = new THREE.ExtrudeGeometry(rs, { depth: hwz + 1, bevelEnabled: false }); rg.translate(0, 0, -(hwz + 1) / 2); rg.translate(hx, hh, hz); add(roofs[r() * 3 | 0], rg);
      const fxw = hx - s * (hd / 2 + .03);
      for (let k = -1; k <= 1; k++) for (let f = 0; f < (two ? 2 : 1); f++) if (r() < .62) { const g = new THREE.PlaneGeometry(1.3, 1.2); g.rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2); g.translate(fxw, 1.5 + f * 2.8, hz + k * 3); add('lit', g); }
      add('lit', box(.25, .25, .25, fx + s * .3, fh + .1, pz + 3.1));
      if (r() < .7) { const tx = px - s * 4, tz = pz + (r() < .5 ? -9 : 9); add('wood', box(2.6, .5, 2.6, tx, 0, tz)); add('carpet', box(2.4, .06, 2.4, tx, .5, tz)); hash.box(tx - 1.3, tx + 1.3, tz - 1.3, tz + 1.3); }
      for (let k = 0; k < 4; k++) { const tx = px - s * (5 + r() * 8), tz = pz + (r() - .5) * 28; if (Math.abs(tz - pz) < 3.5 && Math.abs(tx - fx) < 6) continue; trees.push([tx, tz, .55 + r() * .3]); hash.circle(tx, tz, .3); }
    }
    for (let z = -560; z < 980; z += 18) for (const s of [1, -1]) if (r() < .55) { const x = canalX(z) + s * (CANAL.hw + 5 + r() * 6); if (Math.abs(z - DROAD.z) < 12) continue; trees.push([x, z, .9 + r() * .5]); hash.circle(x, z, .4); }
    const sg = mesh(new THREE.PlaneGeometry(7, 1.6), kit.textMat('DACHALAR', '#9cff7a', { w: 1024, h: 230 }), dStart - 40, 4.2, DROAD.z - 7); sg.rotation.y = 0;
    add('steel', box(.15, 3.4, .15, dStart - 43.4, 0, DROAD.z - 7)); add('steel', box(.15, 3.4, .15, dStart - 36.6, 0, DROAD.z - 7));
    const d = new THREE.Object3D(), c = new THREE.Color();
    const tr = new THREE.InstancedMesh(kit.trunkG, std({ color: 0x3b2c20 }), trees.length), cr2 = new THREE.InstancedMesh(kit.crownG, std({ color: 0xffffff, roughness: 1 }), trees.length);
    trees.forEach(([x, z, s], i) => { d.position.set(x, 0, z); d.rotation.set(0, i, 0); d.scale.setScalar(s); d.updateMatrix(); tr.setMatrixAt(i, d.matrix); cr2.setMatrixAt(i, d.matrix); cr2.setColorAt(i, c.setHSL(.24 + (i % 7) * .015, .45, .09 + (i % 5) * .015)); });
    for (const m of [tr, cr2]) { m.frustumCulled = false; root.add(m); }
  }

  // ---- tog'dagi qarag'aylar va toshlar ----
  const pines = [], rocks = [];
  for (let i = 0; i < 2600 && pines.length < 650; i++) {
    const x = -1350 + r() * 2700, z = -1580 + r() * 900, h = H(x, z); if (h < 6 || h > 175) continue;
    const sl = Math.hypot(H(x + 4, z) - H(x - 4, z), H(x, z + 4) - H(x, z - 4)) / 8; if (sl > .75) continue;
    const q = roadQuery(x, z); if (q.s && q.d < 11) continue; if (Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < 46) continue;
    pines.push([x, h, z, .8 + r() * .8]); hash.circle(x, z, .5);
  }
  for (let i = 0; i < 700 && rocks.length < 160; i++) {
    const x = -1350 + r() * 2700, z = -1580 + r() * 940, h = H(x, z); if (h < 3) continue;
    const q = roadQuery(x, z); if (q.s && q.d < 9) continue; rocks.push([x, h, z, .6 + r() * 1.6, r() * 6]); hash.circle(x, z, .9 * rocks[rocks.length - 1][3]);
  }
  {
    const d = new THREE.Object3D(), c = new THREE.Color();
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .26, 3, 5).translate(0, 1.5, 0), std({ color: 0x3b2c20 }), pines.length);
    const crown = new THREE.InstancedMesh(mergeGeometries([new THREE.ConeGeometry(2.1, 4.2, 7).translate(0, 3.6, 0), new THREE.ConeGeometry(1.6, 3.4, 7).translate(0, 5.6, 0), new THREE.ConeGeometry(1, 2.6, 7).translate(0, 7.3, 0)]), std({ color: 0xffffff, roughness: 1 }), pines.length);
    pines.forEach(([x, y, z, s], i) => { d.position.set(x, y - .1, z); d.rotation.set(0, s * 9, 0); d.scale.setScalar(s); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix); crown.setMatrixAt(i, d.matrix); crown.setColorAt(i, c.setHSL(.36 + s * .03, .35, y > 150 ? .2 : .07 + s * .03)); });
    const rk = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), std({ color: 0x5d5a55 }), rocks.length);
    rocks.forEach(([x, y, z, s, a], i) => { d.position.set(x, y + s * .25, z); d.rotation.set(a, a * 2, a * .5); d.scale.set(s, s * .7, s); d.updateMatrix(); rk.setMatrixAt(i, d.matrix); });
    for (const m of [trunk, crown, rk]) { m.frustumCulled = false; root.add(m); }
  }

  // ---- shahar chekkasidagi mahallalar (to'qnashuvli) va ufqdagi uylar ----
  {
    const kinds = ['panel', 'white', 'panel', 'ochre', 'brick', 'white', 'glass'];
    const bld = (x, z, w, d, fl, coll) => {
      const kind = kinds[r() * kinds.length | 0], h = fl * 3.2; add('f_' + kind, kit.boxGeo(w, h, d, x, 0, z)); add('roof', kit.slab(w + .3, .35, d + .3, x, h, z, 4));
      if (coll) hash.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    };
    const inRing = (x, z) => { const a = Math.atan2(x, z); let best = 0, bd = 9; for (const [rx, rz] of ring) { const d = Math.abs(Math.atan2(rx, rz) - a); if (d < bd) { bd = d; best = Math.hypot(rx, rz); } } return Math.hypot(x, z) < best; };
    for (let gx = -1250; gx <= 1250; gx += 64) for (let gz = -560; gz <= 950; gz += 64) {
      if (r() < .35) continue; const x = gx + (r() - .5) * 20, z = gz + (r() - .5) * 20, w = 16 + r() * 16, d = 14 + r() * 14;
      if (Math.abs(x) < 470 && Math.abs(z) < 470) continue; if (x < -690 && z < 360) continue; if (Math.abs(x - canalX(z)) < 34) continue;
      if (Math.abs(z - EXP.z) < 24 && Math.abs(x) < 700) continue;
      const q = roadQuery(x, z); if (q.s && q.d < q.s.hw + Math.max(w, d) / 2 + 8) continue;
      if (x < WB.x0 + 20 || x > WB.x1 - 20 || z > WB.z1 - 20) continue;
      const fl = inRing(x, z) ? 4 + (r() * 9 | 0) : 2 + (r() * 7 | 0); bld(x, z, w, d, fl, true);
    }
    for (let i = 0; i < 160; i++) {
      const side = i % 3, x = side === 0 ? -1340 - r() * 400 : side === 1 ? 1340 + r() * 400 : -1600 + r() * 3200, z = side === 2 ? 1030 + r() * 450 : -600 + r() * 1900;
      bld(x, z, 18 + r() * 20, 16 + r() * 18, 4 + (r() * 18 | 0), false);
    }
  }

  // ---- hudud chegarasi: tekislikda panjara, tog'da ko'rinmas devor ----
  {
    const { x0, x1, z0, z1 } = WB, t = 3;
    hash.box(x0 - t, x0, z0 - t, z1 + t); hash.box(x1, x1 + t, z0 - t, z1 + t); hash.box(x0 - t, x1 + t, z1, z1 + t); hash.box(x0 - t, x1 + t, z0 - t, z0);
    add('fence', box(x1 - x0, 1.4, .3, 0, 0, z1)); for (const x of [x0, x1]) add('fence', box(.3, 1.4, z1 + 640, x, 0, (z1 - 640) / 2));
  }

  // ---- chiroqlar (instanslar) ----
  {
    const d = new THREE.Object3D(), fn = (im, f) => { lamps.forEach((l, i) => { f(l, d); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.frustumCulled = false; root.add(im); };
    const place = ([x, y, z, a, low], o) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.set(1, low ? .45 : 1, 1); };
    fn(new THREE.InstancedMesh(kit.poleG, kit.lampM, lamps.length), place);
    fn(new THREE.InstancedMesh(kit.armG, kit.lampM, lamps.length), place);
    fn(new THREE.InstancedMesh(kit.headG, kit.headM, lamps.length), place);
    fn(new THREE.InstancedMesh(kit.poolG, kit.poolM, lamps.length), ([x, y, z, a, low], o) => { o.position.set(x + Math.sin(a) * (low ? 2 : 4), y + .07, z + Math.cos(a) * (low ? 2 : 4)); o.rotation.set(0, 0, 0); o.scale.set(low ? 9 : 16, 1, low ? 9 : 16); });
  }

  for (const k in B) { const mat = M[k] || mats[k]; if (!mat) continue; const m = new THREE.Mesh(mergeGeometries(B[k]), mat); m.matrixAutoUpdate = false; m.updateMatrix(); root.add(m); }

  return { root, map: drawMap() };
}

// ---- xarita ----
function drawMap() {
  const S = 1024, sc = S / MAPW.size, mx = x => (x - MAPW.x0) * sc, mz = z => (z - MAPW.z0) * sc;
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#0b120f'; g.fillRect(0, 0, S, S);
  // relyef soyasi
  const img = g.getImageData(0, 0, S, S), D = img.data;
  for (let py = Math.floor(mz(TER.z0)); py < Math.ceil(mz(TER.z1)); py++) for (let px = Math.floor(mx(TER.x0)); px < Math.ceil(mx(TER.x1)); px++) {
    if (px < 0 || py < 0 || px >= S || py >= S) continue;
    const x = MAPW.x0 + (px + .5) / sc, z = MAPW.z0 + (py + .5) / sc, h = H(x, z); if (h < .5) continue;
    const sh = Math.max(-1, Math.min(1, (H(x - 6, z - 6) - H(x + 6, z + 6)) / 10)), k = (py * S + px) * 4, b = 14 + h * .32 + sh * 26;
    D[k] = b * .85 + (h > 160 ? 60 : 0); D[k + 1] = b + 6 + (h > 160 ? 60 : 0); D[k + 2] = b * .75 + (h > 160 ? 70 : 0);
  }
  g.putImageData(img, 0, 0);
  const line = (pts, w, col, closed, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(mx(x), mz(z)) : g.moveTo(mx(x), mz(z))); if (closed) g.closePath(); g.stroke(); g.setLineDash([]); };
  const cp = []; for (let z = CANAL.z0; z <= CANAL.z1; z += 10) cp.push([canalX(z), z]); line(cp, 10 * sc + 2, '#1f6f9a');
  for (const x of LANES_D) line([[x, -545], [x, 320]], 3, '#5a4a36');
  for (const t of tracks) line(t.p, 3, '#b08550', false, [7, 4]);
  line([[connEnds[5][1][0], DROAD.z], [DROAD.x1, DROAD.z]], 4, '#4a5670');
  connEnds.forEach(e => line(e, 22 * sc + 1, '#4a5670')); expEnds.forEach(e => line(e, 16 * sc + 1, '#4a5670'));
  line(ring, 16 * sc + 2, '#56648a', true); line(ring, 1, 'rgba(255,214,120,.5)', true, [4, 4]);
  g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(mx(SUMMIT.x), mz(SUMMIT.z), 5, 0, 7); g.fill();
  g.strokeStyle = '#6b7aa0'; g.lineWidth = 2; g.strokeRect(mx(WB.x0), mz(WB.z0), (WB.x1 - WB.x0) * sc, (WB.z1 - WB.z0) * sc);
  return { c, sc, ...MAPW };
}
// shahar xaritasiga: estakada va tunnel
export function drawCityOverlay(g, m, k) {
  g.lineCap = 'round'; g.strokeStyle = 'rgba(10,12,20,.9)'; g.lineWidth = 15 * k + 4; g.beginPath(); g.moveTo(m(-450), m(EXP.z)); g.lineTo(m(450), m(EXP.z)); g.stroke();
  g.strokeStyle = '#e8a64a'; g.lineWidth = 15 * k; g.stroke();
  g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = 1.5; g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]);
  g.strokeStyle = 'rgba(5,6,10,.85)'; g.lineWidth = 9; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(m(TUN.x), m(TUN.z - TUN.end)); g.lineTo(m(TUN.x), m(TUN.z + TUN.end)); g.stroke(); g.setLineDash([]); g.lineCap = 'butt';
}
