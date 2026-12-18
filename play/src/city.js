// Tungi Toshkent shahri: ko'chalar, binolar, diqqatga sazovor joylar.
// Shahar har doim bir xil urug' (seed) bilan quriladi, shuning uchun online o'yinchilarda bir xil.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TUN, EXP, CONN, drawCityOverlay } from './world.js';

export const CELL = 100, RW = 22, N = 4, BH = 39, WALL = 438;
export const LANES = [2.75, 8.25];
export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const VN = ['Farobiy', 'Beruniy', 'Furqat', 'Navoiy', 'Amir Temur shoh', 'Shahrisabz', 'Shota Rustaveli', 'Bobur', "Mirzo Ulug'bek"];
const HN = ['Yunusobod', 'Abdulla Qodiriy', 'Labzak', 'Islom Karimov', 'Mustaqillik shoh', 'Afrosiyob', 'Nukus', 'Bunyodkor shoh', 'Chilonzor'];
export const vStreet = i => VN[i + N] + " ko'chasi";
export const hStreet = i => HN[i + N] + " ko'chasi";

export const LANDMARKS = [
  { n: 'Amir Temur xiyoboni', x: 50, z: -50 }, { n: 'Mustaqillik maydoni', x: -50, z: -50 },
  { n: 'Navoiy teatri', x: -50, z: 50 }, { n: 'Teleminora', x: 250, z: -250 },
  { n: 'Chorsu bozori', x: -250, z: 50 }, { n: 'Hazrati Imom', x: -250, z: -150 },
  { n: 'Tashkent City', x: 150, z: 150 }, { n: 'Tashkent City Park', x: 250, z: 150 },
  { n: 'Milliy stadion', x: 50, z: 250 }, { n: 'Milliy bank (NBU)', x: 50, z: -150 }, { n: 'Oliy Majlis', x: -150, z: -50 },
  { n: 'Anhor', x: -150, z: 200 }, { n: 'Avtoparkovka', x: 50, z: 50 }, { n: 'Seoul Mall', x: 150, z: 50 },
  { n: 'Besh Qozon', x: 150, z: -250 }, { n: "O'zbekiston mehmonxonasi", x: 150, z: -50 }, { n: 'Forumlar saroyi', x: -50, z: -150 }
];

export function districtAt(x, z) {
  const c = v => v < -150 ? 0 : v > 150 ? 2 : 1;
  return [["Olmazor", 'Shayxontohur', 'Chilonzor'], ['Yunusobod', 'Markaz', 'Yakkasaroy'], ["Mirzo Ulug'bek", 'Yashnobod', 'Mirobod']][c(x)][c(z)];
}
export function streetAt(x, z) {
  const ix = Math.round(x / CELL), iz = Math.round(z / CELL);
  const onV = Math.abs(x - ix * CELL) < RW / 2 + 2 && Math.abs(ix) <= N && Math.abs(z) < 420;
  const onH = Math.abs(z - iz * CELL) < RW / 2 + 2 && Math.abs(iz) <= N && Math.abs(x) < 420;
  if (onV && onH) return VN[ix + N] + ' / ' + HN[iz + N];
  if (onV) return vStreet(ix);
  if (onH) return hStreet(iz);
  return districtAt(x, z) + ' tumani';
}

const SIGNS = [
  ['CHOYXONA', '#ffb347'], ['OSH MARKAZI', '#ff5a4e'], ['SAMSA', '#ffd54a'], ['SHASHLIK', '#ff7a3d'], ['APTEKA', '#3dff8a'],
  ['NON', '#ffcf73'], ['MAGAZIN 24/7', '#48d1ff'], ['KAFE', '#ff6ec7'], ["LAG'MON", '#ff9a4a'], ['MILLIY TAOMLAR', '#ffc04a'],
  ['SUPERMARKET', '#4ae0ff'], ['MOBILE', '#7a8cff'], ['SARTAROSHXONA', '#ff5fa2'], ['BANK', '#4affc3'], ['KOFE', '#ffb37a'],
  ['DONER', '#ff4f4f'], ["TO'YXONA", '#ffd700'], ['MEBEL', '#a3ff6a'], ['AVTO EHTIYOT', '#53b6ff'], ['ЧАЙХАНА', '#ffb347'],
  ['ПРОДУКТЫ', '#5effa0'], ['АПТЕКА', '#3dff8a'], ['PLOV CENTER', '#ff8c3a'], ['GILAMLAR', '#ff6ad5'], ['TEXNIKA', '#5ad1ff'], ['MANTI', '#ffe066']
];

const KINDS = {
  panel: { wall: '#9a958a', lit: .36, ww: .56, wh: .5, bal: 1, warm: .86 },
  white: { wall: '#d6d2c6', lit: .34, ww: .5, wh: .5, bal: 1, warm: .88, loggia: 1 },
  ochre: { wall: '#a8824f', lit: .42, ww: .44, wh: .58, warm: .95 },
  brick: { wall: '#74483a', lit: .36, ww: .5, wh: .5, warm: .9 },
  glass: { wall: '#1e2d40', lit: .5, ww: .92, wh: .72, warm: .25, office: 1 },
  dark: { wall: '#121a26', lit: .46, ww: .94, wh: .58, warm: .35, office: 1 }
};

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tx(c, rep = true, srgb = true) { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function glowTex(col) { const [c, g] = cv(128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tx(c, false); }

// Neon yozuv (kanvasda), masalan: textMat('SEOUL MALL', '#4ae0ff')
export function textMat(t, col, { w = 1024, h = 256, bg = 'rgba(5,5,12,.8)', frame = true, font = 'Arial Black, Arial', k = 1.5 } = {}) {
  const [c, g] = cv(w, h); let fs = h * .62; g.font = `900 ${fs}px ${font}`; while (g.measureText(t).width > w * .9) { fs -= 4; g.font = `900 ${fs}px ${font}`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  if (frame) { g.strokeStyle = col; g.lineWidth = h * .04; g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(h * .07, h * .07, w - h * .14, h - h * .14); }
  g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.fillText(t, w / 2, h * .54); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(t, w / 2, h * .54);
  return new THREE.MeshBasicMaterial({ map: tx(c, false), transparent: true, toneMapped: false, color: new THREE.Color(k, k, k), side: THREE.DoubleSide });
}

function facade(K, r) {
  const S = 512, C = 8, cs = S / C, [c1, a] = cv(S, S), [c2, b] = cv(S, S);
  a.fillStyle = K.wall; a.fillRect(0, 0, S, S); b.fillStyle = '#000'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < 1800; i++) { a.fillStyle = `rgba(0,0,0,${r() * .09})`; a.fillRect(r() * S, r() * S, 2 + r() * 7, 2 + r() * 7); }
  for (let fy = 0; fy < C; fy++) for (let fx = 0; fx < C; fx++) {
    const w = cs * K.ww, h = cs * K.wh, x = fx * cs + (cs - w) / 2, y = fy * cs + cs * .16;
    if (K.bal) { a.fillStyle = 'rgba(255,255,255,.10)'; a.fillRect(fx * cs + 3, y + h + 2, cs - 6, cs * .12); }
    if (K.loggia && fx % 3 === 1) { a.fillStyle = 'rgba(0,0,0,.18)'; a.fillRect(fx * cs + 2, y - 3, cs - 4, h + 8); }
    if (r() < K.lit) {
      const col = r() < K.warm ? ['#ffcf7a', '#ffe2a6', '#ffd08a', '#ffb864', '#fff0c8'][r() * 5 | 0] : ['#cfe8ff', '#eaf6ff', '#a9d2ff', '#b8f0ff'][r() * 4 | 0];
      a.fillStyle = col; a.fillRect(x, y, w, h); b.fillStyle = col; b.fillRect(x, y, w, h);
      if (r() < .45) { const cw = w * (.2 + r() * .3); a.fillStyle = b.fillStyle = r() < .5 ? 'rgba(120,40,20,.75)' : 'rgba(40,30,60,.7)'; a.fillRect(x, y, cw, h); b.fillRect(x, y, cw, h); }
      if (K.office) { b.fillStyle = 'rgba(0,0,0,.35)'; b.fillRect(x, y + h * .5, w, 2); }
    } else { a.fillStyle = K.office ? '#0f1824' : '#161c26'; a.fillRect(x, y, w, h); }
    a.strokeStyle = 'rgba(0,0,0,.45)'; a.lineWidth = 2; a.strokeRect(x, y, w, h);
  }
  return { map: tx(c1), emi: tx(c2) };
}

// 9 qavatli oq uylarning yuqori qavatidagi arkali derazalar (Toshkent panel uylari)
function archFacade(r) {
  const [c1, a] = cv(512, 64), [c2, b] = cv(512, 64); a.fillStyle = '#ddd9ce'; a.fillRect(0, 0, 512, 64); b.fillStyle = '#000'; b.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 8; i++) {
    const x = i * 64 + 14, w = 36, top = 10, h = 44, lit = r() < .4, col = ['#ffd08a', '#ffe2a6', '#ffcf7a'][r() * 3 | 0];
    for (const g of lit ? [a, b] : [a]) { g.fillStyle = lit ? col : '#1a2029'; g.beginPath(); g.moveTo(x, top + h); g.lineTo(x, top + w / 2); g.arc(x + w / 2, top + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, top + h); g.closePath(); g.fill(); }
    a.strokeStyle = 'rgba(0,0,0,.35)'; a.lineWidth = 2; a.stroke();
  }
  return { map: tx(c1), emi: tx(c2) };
}
// Daraxtlarga o'ralgan chiroqchalar (Tashkent City kabi)
function fairy(list, r) {
  const p = [], c = [], col = new THREE.Color();
  for (const [x, z, s] of list) for (let i = 0; i < 46; i++) {
    const a = r() * 6.283, y = r() * 2 - 1, rr = 2.3 * s * Math.sqrt(1 - y * y);
    p.push(x + Math.cos(a) * rr, .2 + 4.8 * s + y * 2.2 * s, z + Math.sin(a) * rr);
    col.setRGB(2.4, 2.1, 1.5); c.push(col.r, col.g, col.b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, toneMapped: false, transparent: true, opacity: .95 }));
}

class Hash {
  constructor(s) { this.s = s; this.m = new Map(); this.stamp = 0; }
  _add(o, x0, x1, z0, z1) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) { const k = i * 4096 + j; let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(o); } }
  box(x0, x1, z0, z1) { this._add({ b: 1, x0, x1, z0, z1, s: 0 }, x0, x1, z0, z1); }
  circle(x, z, r) { const o = { b: 0, x, z, r, s: 0 }; this._add(o, x - r, x + r, z - r, z + r); return o; }
  // faqat y0..y1 balandlikdagilar uchun to'siq (estakada panjarasi, tunnel devori, ustunlar)
  boxY(x0, x1, z0, z1, y0, y1) { this._add({ b: 1, x0, x1, z0, z1, y0, y1, s: 0 }, x0, x1, z0, z1); }
  circleY(x, z, r, y0, y1) { this._add({ b: 0, x, z, r, y0, y1, s: 0 }, x - r, x + r, z - r, z + r); }
  query(x, z, rad, out) {
    out.length = 0; const st = ++this.stamp, s = this.s;
    for (let i = Math.floor((x - rad) / s); i <= Math.floor((x + rad) / s); i++) for (let j = Math.floor((z - rad) / s); j <= Math.floor((z + rad) / s); j++) {
      const l = this.m.get(i * 4096 + j); if (l) for (const o of l) if (o.s !== st) { o.s = st; out.push(o); }
    }
    return out;
  }
}

// Doira (x,z,R) ni to'siqlardan itarib chiqaradi. Qaytaradi: {nx,nz,d} yoki null
const tmp = [];
export function collide(hash, p, R, y = 0) {
  let hit = null;
  for (const o of hash.query(p.x, p.z, R + 2, tmp)) {
    if (o.off || (o.y0 !== undefined && (y < o.y0 || y > o.y1))) continue; // off: vaqtincha o'chirilgan (onlayndagi parkovka)
    let dx, dz, pen;
    if (o.b) {
      const cx = Math.max(o.x0, Math.min(p.x, o.x1)), cz = Math.max(o.z0, Math.min(p.z, o.z1));
      dx = p.x - cx; dz = p.z - cz; const d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d > 1e-4) { dx /= d; dz /= d; pen = R - d; }
      else { const l = p.x - o.x0, rr = o.x1 - p.x, t = p.z - o.z0, bb = o.z1 - p.z, m = Math.min(l, rr, t, bb);
        if (m === l) { dx = -1; dz = 0; } else if (m === rr) { dx = 1; dz = 0; } else if (m === t) { dx = 0; dz = -1; } else { dx = 0; dz = 1; } pen = m + R; }
    } else {
      dx = p.x - o.x; dz = p.z - o.z; const d = Math.hypot(dx, dz), rr = R + o.r;
      if (d >= rr || d < 1e-4) continue; dx /= d; dz /= d; pen = rr - d;
    }
    p.x += dx * pen; p.z += dz * pen; hit = { nx: dx, nz: dz };
  }
  return hit;
}

export function buildCity(scene, q) {
  const r = rng(20261217);
  const root = new THREE.Group(); scene.add(root);
  const hash = new Hash(25);
  const B = {}; const add = (k, g) => (B[k] || (B[k] = [])).push(g);
  const lampsS = [], trees = [], lampsV = [], aviation = [], foot = [], blocks = [], radars = [], glows = [];
  const doors = [], parkSpots = [], spots = {}; // kiriladigan joylar, bo'sh parkovka joylari, maxsus nuqtalar
  const anim = [];

  const slab = (w, h, d, x, y, z, uvs = 3) => { const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / uvs, uv.getY(i) * d / uvs); g.translate(x, y + h / 2, z); return g; };
  const FW = 3.6 * 8, FH = 3.2 * 8;
  function boxGeo(w, h, d, x, y0, z) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, ou = (r() * 8 | 0) / 8, ov = (r() * 8 | 0) / 8;
    for (let f = 0; f < 6; f++) { const fw = f < 2 ? d : w; for (let i = 0; i < 4; i++) { const idx = f * 4 + i; if (f === 2 || f === 3) uv.setXY(idx, .002, .002); else uv.setXY(idx, ou + uv.getX(idx) * fw / FW, ov + uv.getY(idx) * h / FH); } }
    g.translate(x, y0 + h / 2, z); return g;
  }
  const litTrees = [], proc = {};
  const tree = (x, z, s = .8 + r() * .5, lit = false) => { trees.push([x, z, s, r()]); hash.circle(x, z, .45 * s); if (lit) litTrees.push([x, z, s]); };

  function shop(x, z, w, d, nx, nz, y0 = .2) {
    const fw = nx ? d : w, off = nx ? w / 2 : d / 2, rot = Math.atan2(nx, nz);
    if (r() < .85) {
      const g = new THREE.PlaneGeometry(fw * .9, 3); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * fw / 8);
      g.rotateY(rot); g.translate(x + nx * (off + .06), y0 + 1.6, z + nz * (off + .06)); add('shop', g);
    }
    if (r() < .8) {
      const i = r() * SIGNS.length | 0, sw = Math.min(fw * .75, 6 + r() * 5), s = (r() - .5) * (fw - sw) * .8;
      const g = new THREE.PlaneGeometry(sw, sw / 4); g.rotateY(rot);
      g.translate(x + nx * (off + .14) + (nz ? s : 0), y0 + 3.4 + sw / 8 + .2, z + nz * (off + .14) + (nx ? s : 0)); add('sign' + i, g);
    }
  }
  function bld(kind, x, z, w, d, fl, faces = [], y0 = .2, coll = true) {
    const h = fl * 3.2;
    add('f_' + kind, boxGeo(w, h, d, x, y0, z));
    if (kind === 'white' && fl >= 5) { // yuqori qavat: arkali derazalar
      const g = new THREE.BoxGeometry(w + .12, 3.2, d + .12), uv = g.attributes.uv;
      for (let f = 0; f < 6; f++) { const fw = f < 2 ? d : w; for (let i = 0; i < 4; i++) { const idx = f * 4 + i; if (f === 2 || f === 3) uv.setXY(idx, .01, .01); else uv.setXY(idx, uv.getX(idx) * fw / 28.8, uv.getY(idx)); } }
      g.translate(x, y0 + h - 1.6, z); add('arch', g);
    }
    add('roof', slab(w + .3, .35, d + .3, x, y0 + h, z, 4));
    for (let i = r() * 3 | 0; i > 0; i--) add('roof', slab(1.5 + r() * 3, 1 + r() * 1.5, 1.5 + r() * 3, x + (r() - .5) * (w - 5), y0 + h + .3, z + (r() - .5) * (d - 5), 4));
    if (coll) { hash.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2); foot.push([x - w / 2, z - d / 2, w, d]); }
    if (h > 38) aviation.push(x, y0 + h + 1.5, z);
    for (const [nx, nz] of faces) shop(x, z, w, d, nx, nz, y0);
  }

  // ---- materiallar ----
  const tile = (() => { const [c, g] = cv(128, 128); g.fillStyle = '#6a6c70'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * .12})`; g.fillRect(r() * 128, r() * 128, 3, 3); } g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke(); return tx(c); })();
  const grassT = (() => { const [c, g] = cv(128, 128); g.fillStyle = '#26361f'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? 'rgba(10,20,8,.35)' : 'rgba(80,110,50,.18)'; g.fillRect(r() * 128, r() * 128, 2, 4); } return tx(c); })();
  const asphalt = (lines) => {
    const [c, g] = cv(512, 512); g.fillStyle = '#25272c'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = v < .5 ? `rgba(0,0,0,${r() * .25})` : `rgba(255,255,255,${r() * .05})`; g.fillRect(r() * 512, r() * 512, 2, 2); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 60, 15 + r() * 30, r() * 3, 0, 7); g.fill(); }
    if (lines) {
      g.fillStyle = '#e8e6dc'; g.fillRect(250, 0, 4, 512); g.fillRect(258, 0, 4, 512);
      g.fillRect(8, 0, 5, 512); g.fillRect(499, 0, 5, 512);
      for (const u of [128, 384]) for (const v of [0, 256]) g.fillRect(u - 2, v, 4, 70);
    }
    return tx(c);
  };
  const roadT = asphalt(true), interT = asphalt(false);
  const zebraT = (() => { const [c, g] = cv(256, 64); for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(235,235,225,.9)'; g.fillRect(i * 25.6 + 5, 0, 15, 64); } return tx(c, false); })();
  const shopT = (() => {
    const [c, g] = cv(256, 64); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#ffe3b0'); gr.addColorStop(1, '#c9783c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 40; i++) { g.fillStyle = `hsla(${r() * 360},60%,50%,.55)`; g.fillRect(r() * 256, 20 + r() * 34, 6 + r() * 14, 4 + r() * 8); }
    g.fillStyle = '#1a1410'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 5, 64); g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5); return tx(c);
  })();
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .9, ...o });
  const mats = {
    walk: std({ map: tile, color: 0x9a9da3 }), grass: std({ map: grassT }), plaza: std({ map: tile, color: 0x8c8378 }),
    path: std({ color: 0x6d655a }), road: std({ map: roadT, roughness: .75 }), inter: std({ map: interT, roughness: .75 }),
    zebra: new THREE.MeshStandardMaterial({ map: zebraT, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }),
    roof: std({ color: 0x24262b }), fence: std({ color: 0x2b2f36 }),
    shop: new THREE.MeshBasicMaterial({ map: shopT, color: new THREE.Color(1.05, .9, .75), toneMapped: false }),
    pline: new THREE.MeshBasicMaterial({ color: new THREE.Color(.75, .75, .7), polygonOffset: true, polygonOffsetFactor: -2 }),
    door: new THREE.MeshBasicMaterial({ map: (() => { const [c, g] = cv(64, 128); const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ffe2b0'); gr.addColorStop(1, '#d9883a'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); g.fillStyle = 'rgba(20,12,6,.85)'; g.fillRect(30, 0, 4, 128); g.fillRect(0, 0, 64, 5); g.fillRect(0, 0, 4, 128); g.fillRect(60, 0, 4, 128); return tx(c, false); })(), color: new THREE.Color(1.4, 1.3, 1.2), toneMapped: false })
  };
  { const f = archFacade(r); mats.arch = std({ map: f.map, emissiveMap: f.emi, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: .85 }); }
  for (const k in KINDS) { const f = facade(KINDS[k], r); mats['f_' + k] = std({ map: f.map, emissiveMap: f.emi, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: .85 }); }
  SIGNS.forEach(([t, col], i) => {
    const [c, g] = cv(512, 128); let fs = 76; g.font = `900 ${fs}px Arial Black, Arial`; while (g.measureText(t).width > 470) { fs -= 4; g.font = `900 ${fs}px Arial Black, Arial`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(5,5,12,.75)'; g.fillRect(8, 10, 496, 108);
    g.strokeStyle = col; g.lineWidth = 5; g.shadowColor = col; g.shadowBlur = 16; g.strokeRect(14, 16, 484, 96);
    g.fillStyle = col; g.fillText(t, 256, 66); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(t, 256, 66);
    mats['sign' + i] = new THREE.MeshBasicMaterial({ map: tx(c, false), transparent: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) });
  });
  const LM = {
    stone: std({ color: 0xd8cdb8, emissive: 0x3a3020, roughness: .8 }),
    white: std({ color: 0xeeeae2, emissive: 0x34363c, roughness: .7 }),
    tile: std({ color: 0x1aa6bd, emissive: 0x0b5866, roughness: .35, metalness: .2 }),
    gold: std({ color: 0xd8a93e, emissive: 0x4a3208, metalness: .7, roughness: .3 }),
    bronze: std({ color: 0x6d5236, emissive: 0x2a1a0a, metalness: .6, roughness: .45 }),
    steel: std({ color: 0x9aa3ad, emissive: 0x141c26, metalness: .7, roughness: .4 }),
    blue: new THREE.MeshBasicMaterial({ color: new THREE.Color(.35, .9, 2.6), toneMapped: false }),
    warm: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, .8), toneMapped: false }),
    red: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .2, .2), toneMapped: false }),
    water: std({ color: 0x0c3346, emissive: 0x08324a, metalness: .6, roughness: .12 }),
    jet: new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 1.6, 2.2), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    green: std({ color: 0x1f5a2a, roughness: .9 })
  };
  const mesh = (geo, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const beam = (a, b, rad, mat, parent) => { const d = new THREE.Vector3().subVectors(b, a), len = d.length(); const g = new THREE.CylinderGeometry(rad, rad, len, 6); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); parent.add(m); return m; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  function fountain(x, z, rad) {
    mesh(new THREE.CylinderGeometry(rad, rad + .3, .7, 24), LM.stone, x, .55, z);
    mesh(new THREE.CylinderGeometry(rad - .3, rad - .3, .1, 24), LM.water, x, .9, z);
    const j = mesh(new THREE.CylinderGeometry(.25, rad * .55, rad * 1.3, 12, 1, true), LM.jet, x, .9 + rad * .65, z);
    anim.push(t => { j.scale.y = 1 + Math.sin(t * 2.3 + x) * .12; });
    glows.push([x, z, rad * 3.2, 'c']); hash.circle(x, z, rad + .3);
  }

  // Anhor kanali: suv, toshli qirg'oq, panjara, kafe va chiroqlar
  const garland = [];
  function anhor(cx, cz) {
    mesh(new THREE.PlaneGeometry(12, 66).rotateX(-Math.PI / 2), LM.water, cx, -.35, cz);
    for (const s of [-1, 1]) {
      add('plaza', slab(1.2, .9, 66, cx + s * 6.6, -.7, cz, 3));
      add('fence', slab(.12, 1.1, 66, cx + s * 7.1, .2, cz));
      for (let i = 0; i < 6; i++) { const z = cz - 28 + i * 11.2; hash.box(cx - 7.3, cx + 7.3, z - 5.6, z + 5.6); }
      // kafe va do'konlar qirg'oq bo'ylab
      for (let i = 0; i < 4; i++) { const z = cz - 24 + i * 16, x = cx + s * 24; bld(['ochre', 'brick', 'white'][i % 3], x, z, 14, 12, 2 + (r() * 2 | 0), [[-s, 0]]); }
      for (let i = 0; i < 7; i++) { const z = cz - 30 + i * 10; tree(cx + s * 12, z, .8, true); lampsS.push([cx + s * 8, z + 5]); hash.circle(cx + s * 8, z + 5, .2); }
      for (let i = 0; i < 22; i++) garland.push(cx + s * 8, 3.1 - Math.sin(i / 21 * Math.PI * 7) ** 2 * .5, cz - 33 + i * 3.1);
    }
    for (let i = 0; i < 3; i++) add('plaza', slab(14, .35, 4, cx, 0, cz - 20 + i * 20)); // ko'prikchalar
    glows.push([cx, cz, 50, 'w']);
  }
  const ledT = (() => { const [c, g] = cv(128, 256); for (let i = 0; i < 16; i++) { const x = i * 8 + 2, hue = (i * 37) % 360; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, `hsla(${hue},90%,60%,0)`); gr.addColorStop(.5, `hsla(${hue},95%,62%,1)`); gr.addColorStop(1, `hsla(${(hue + 120) % 360},90%,60%,0)`); g.fillStyle = gr; g.fillRect(x, 0, 3, 256); } return tx(c); })();
  // Kiriladigan eshik: yorug' eshik + soyabon; o'yinchi piyoda yaqinlashsa "Kirish" chiqadi
  function door(x, z, nx, nz, kind, name, y0 = .2, w = 2.4, h = 3) {
    const rot = Math.atan2(nx, nz), g = new THREE.PlaneGeometry(w, h); g.rotateY(rot); g.translate(x + nx * .08, y0 + h / 2, z + nz * .08); add('door', g);
    add('roof', new THREE.BoxGeometry(w + 1.2, .22, 1.4).rotateY(rot).translate(x + nx * .7, y0 + h + .25, z + nz * .7));
    doors.push({ kind, name, x: x + nx * 1.7, z: z + nz * 1.7, h: rot }); glows.push([x + nx * 2.2, z + nz * 2.2, 8, 'w']);
  }
  const sign = (mat, w, h, x, y, z, rot) => { const m = mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z); m.rotation.y = rot; return m; };
  // ---- diqqatga sazovor joylar ----
  const SPECIAL = {
    '4,4': (cx, cz) => { // Avtoparkovka: hamma o'yinchilar shu yerda paydo bo'ladi va yig'iladi
      const x0 = cx - 37, nb = 19, bw = 2.7;
      // [qator markazi z, mashina yo'nalishi]: qo'sh qatorlar umumiy chiziqqa qaragan
      for (const [zc, h] of [[cz - 31, Math.PI], [cz - 17.6, 0], [cz - 12.2, Math.PI], [cz + 1.2, 0], [cz + 6.6, Math.PI], [cz + 20, 0]]) {
        for (let i = 0; i <= nb; i++) add('pline', slab(.13, .02, 5.2, x0 + i * bw, .245, zc));
        const back = zc + (h ? -2.65 : 2.65); add('pline', slab(nb * bw, .02, .13, x0 + nb * bw / 2, .245, back));
        for (let i = 0; i < nb; i++) parkSpots.push({ x: x0 + (i + .5) * bw, z: zc, h });
      }
      for (const zl of [cz - 14.9, cz + 3.9]) for (let x = x0 + 6; x < x0 + nb * bw; x += 13) { lampsV.push([x, zl, 0]); hash.circle(x, zl, .3); }
      // "P" belgisi
      const pm = textMat('P', '#ffffff', { w: 256, h: 256, bg: '#1565c0', frame: false, k: 1.3 });
      for (const [px, pz] of [[cx - 37.5, cz - 37.5], [cx - 37.5, cz + 24]]) { mesh(new THREE.CylinderGeometry(.08, .08, 5, 6), LM.steel, px, 2.7, pz); const b = mesh(new THREE.BoxGeometry(1.4, 1.4, .1), pm, px, 5.6, pz); b.rotation.y = Math.PI / 4; hash.circle(px, pz, .3); }
      // Garaj binosi: ichkariga kirib mashina tanlanadi
      const gx = cx + 30, gz = cz - 8;
      mesh(new THREE.BoxGeometry(16, 9, 34), std({ color: 0x2b3038, metalness: .35, roughness: .55, emissive: 0x0a0d12 }), gx, 4.7, gz);
      mesh(new THREE.BoxGeometry(16.6, .5, 34.6), LM.steel, gx, 9.4, gz);
      const gd = mesh(new THREE.PlaneGeometry(8, 5.4), new THREE.MeshBasicMaterial({ map: (() => { const [c, g] = cv(128, 96); const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#5a4a38'); gr.addColorStop(.35, '#ffcf8a'); gr.addColorStop(1, '#fff1d8'); g.fillStyle = gr; g.fillRect(0, 0, 128, 96); g.fillStyle = 'rgba(40,40,46,.95)'; for (let y = 0; y < 30; y += 5) g.fillRect(0, y, 128, 4); return tx(c, false); })(), toneMapped: false, color: new THREE.Color(1.3, 1.2, 1.1) }), gx - 8.03, 2.9, gz);
      gd.rotation.y = -Math.PI / 2;
      sign(textMat('GARAJ', '#ffb347'), 10, 2.5, gx - 8.06, 7.1, gz, -Math.PI / 2);
      for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.3, .3, .3), LM.warm, gx - 8.2, 5.9, gz + s * 4.6);
      hash.box(gx - 8, gx + 8, gz - 17, gz + 17); foot.push([gx - 8, gz - 17, 16, 34]); glows.push([gx - 13, gz, 20, 'w']);
      spots.garage = { x: gx - 13, z: gz, h: -Math.PI / 2, dx: gx - 9, dz: gz };
      // Kafe va restoran (lot tomonda eshik, ko'cha tomonda vitrina)
      bld('ochre', cx - 24, cz + 32.5, 24, 11, 2, [[0, 1]]); door(cx - 24, cz + 27, 0, -1, 'cafe', 'Kafe "Anhor"');
      sign(textMat('KOFE · KAFE', '#ffb37a'), 9, 2.2, cx - 24, 4.9, cz + 26.85, Math.PI);
      bld('brick', cx + 6, cz + 32.5, 26, 11, 2, [[0, 1]]); door(cx + 6, cz + 27, 0, -1, 'rest', 'Choyxona "Navro\'z"', .2, 3.2, 3.2);
      sign(textMat('CHOYXONA', '#ff7a3d'), 10, 2.5, cx + 6, 5.1, cz + 26.85, Math.PI);
      for (let i = 0; i < 6; i++) tree(cx - 34 + i * 9, cz - 37, .8, true);
      spots.spawn = { x: cx - 24, z: cz - 5.5, h: -Math.PI / 2 };
      glows.push([cx - 10, cz - 6, 46, 'w']);
    },
    '5,4': (cx, cz) => { // Seoul Mall: katta savdo markazi
      const mx0 = cx + 2, mz0 = cz + 4;
      bld('glass', mx0, mz0, 60, 56, 6, [[0, 1], [1, 0]]);
      const band = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .5, 1.6), toneMapped: false });
      for (const y of [6.8, 19.6]) for (const sd of [-1, 1]) { mesh(new THREE.BoxGeometry(60.5, .5, .3), band, mx0, y, mz0 + sd * 28.1); mesh(new THREE.BoxGeometry(.3, .5, 56.5), band, mx0 + sd * 30.1, y, mz0); }
      const sm = textMat('SEOUL MALL', '#ff5fb0', { bg: null, frame: false, k: 1.8 });
      sign(sm, 34, 8.5, mx0, 13.4, mz0 - 28.2, Math.PI); sign(sm, 34, 8.5, mx0 - 30.2, 13.4, mz0, -Math.PI / 2);
      const led = new THREE.MeshBasicMaterial({ map: ledT, toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4) });
      sign(led, 12, 7, mx0 + 20, 12, mz0 - 28.15, Math.PI);
      door(mx0 - 30, mz0, -1, 0, 'mall', 'Seoul Mall', .2, 7, 4.6);
      add('roof', slab(6, .35, 14, mx0 - 33, 5.2, mz0));
      for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.18, .18, 5, 8), LM.steel, mx0 - 35.6, 2.7, mz0 + s * 6.4);
      for (let i = 0; i < 8; i++) tree(cx - 34, cz - 30 + i * 9, .9, true);
      glows.push([mx0 - 36, mz0, 26, 'p'], [mx0, mz0 - 34, 30, 'p']);
    },
    '4,3': (cx, cz) => { // Amir Temur xiyoboni
      mesh(new THREE.CylinderGeometry(34, 34, .3, 48), LM.green, cx, .2, cz);
      mesh(new THREE.RingGeometry(18, 21, 48).rotateX(-Math.PI / 2), mats.path, cx, .37, cz);
      for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(3.5, 68); g.rotateX(-Math.PI / 2); g.rotateY(i * Math.PI / 4); mesh(g, mats.path, cx, .36, cz); }
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; tree(cx + Math.sin(a) * 27, cz + Math.cos(a) * 27, 1.2, true); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .2; tree(cx + Math.sin(a) * 14, cz + Math.cos(a) * 14, .9, true); }
      // xiyobonlar: 8 ta nurli yo'lak bo'ylab past chiroqlar va o'rindiqlar
      const benchM = std({ color: 0x5a3b24 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
        for (const d of [9, 16, 24, 31]) for (const sd of [-1, 1]) { const x = cx + sa * d + ca * sd * 2.4, z = cz + ca * d - sa * sd * 2.4; lampsS.push([x, z]); hash.circle(x, z, .2); }
        for (const d of [12.5, 20]) { const b = mesh(new THREE.BoxGeometry(1.8, .45, .5), benchM, cx + sa * d + ca * 2.6, .55, cz + ca * d - sa * 2.6); b.rotation.y = a; } }
      fountain(cx, cz + 9.5, 2); fountain(cx, cz - 9.5, 2);
      const g = new THREE.Group(); g.position.set(cx, .35, cz); root.add(g); proc.amir = g;
      mesh(new THREE.BoxGeometry(5, 3.6, 7.5), LM.stone, 0, 1.8, 0, g);
      mesh(new THREE.BoxGeometry(5.6, .5, 8), LM.stone, 0, .25, 0, g);
      const br = LM.bronze;
      mesh(new THREE.BoxGeometry(1.4, 1.5, 3.4), br, 0, 5.4, 0, g);
      for (const [lx, lz] of [[-.45, 1.2], [.45, 1.2], [-.45, -1.2], [.45, -1.2]]) mesh(new THREE.CylinderGeometry(.16, .13, 1.7, 6), br, lx, 4.1, lz, g);
      const nk = mesh(new THREE.BoxGeometry(.7, 1.6, .8), br, 0, 6.5, 1.75, g); nk.rotation.x = .5;
      mesh(new THREE.BoxGeometry(.55, .6, 1.2), br, 0, 7.2, 2.4, g);
      mesh(new THREE.BoxGeometry(.9, 1.3, .7), br, 0, 6.8, -.2, g);
      mesh(new THREE.SphereGeometry(.35, 10, 8), br, 0, 7.75, -.15, g);
      const arm = mesh(new THREE.BoxGeometry(.22, 1.2, .22), br, .55, 7.4, .2, g); arm.rotation.x = -1;
      for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.3, .2, .3), LM.warm, s * 3.5, .45, 4.5, g);
      hash.circle(cx, cz, 4.6); glows.push([cx, cz, 18, 'w']);
      // Toshkent kurantlari
      const k = new THREE.Group(); k.position.set(cx - 22, .35, cz - 33.5); root.add(k);
      mesh(new THREE.BoxGeometry(6, 26, 6), LM.white, 0, 13, 0, k);
      mesh(new THREE.ConeGeometry(4.4, 5, 4).rotateY(Math.PI / 4), LM.tile, 0, 28.5, 0, k);
      const clockT = (() => { const [c, g2] = cv(128, 128); g2.fillStyle = '#f7f1df'; g2.beginPath(); g2.arc(64, 64, 60, 0, 7); g2.fill(); g2.strokeStyle = '#222'; g2.lineWidth = 5; g2.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g2.fillStyle = '#222'; g2.fillRect(64 + Math.sin(a) * 48 - 3, 64 - Math.cos(a) * 48 - 3, 6, 6); } g2.lineWidth = 6; g2.beginPath(); g2.moveTo(64, 64); g2.lineTo(64, 26); g2.moveTo(64, 64); g2.lineTo(92, 70); g2.stroke(); return tx(c, false); })();
      const cm = new THREE.MeshBasicMaterial({ map: clockT, color: new THREE.Color(1.3, 1.25, 1.1), toneMapped: false });
      for (let i = 0; i < 4; i++) { const p = new THREE.PlaneGeometry(3.6, 3.6); p.translate(0, 0, 3.02); p.rotateY(i * Math.PI / 2); mesh(p, cm, 0, 21, 0, k); }
      hash.box(cx - 25, cx - 19, cz - 36.5, cz - 30.5); foot.push([cx - 25, cz - 36.5, 6, 6]);
    },
    '3,3': (cx, cz) => { // Mustaqillik maydoni, Ezgulik arkasi
      for (let i = 0; i < 30; i++) { const x = cx + (r() - .5) * 60, z = cz + (r() - .5) * 60; if (Math.abs(z - cz) > 10) tree(x, z); }
      const g = new THREE.Group(); g.position.set(cx, .24, cz); root.add(g);
      for (const zz of [-3.5, 3.5]) for (let i = 0; i < 8; i++) mesh(new THREE.CylinderGeometry(.55, .65, 14, 10), LM.white, -24.5 + i * 7, 7, zz, g);
      for (const zz of [-3.5, 3.5]) mesh(new THREE.BoxGeometry(52, 1.6, 1.6), LM.white, 0, 14.6, zz, g);
      mesh(new THREE.BoxGeometry(52, .8, 8.6), LM.white, 0, 15.6, 0, g);
      for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.position.set(-21 + i * 14, 16, 0); g.add(s); mesh(new THREE.BoxGeometry(.5, .6, 1.6), LM.white, 0, .6, 0, s); const nk = mesh(new THREE.BoxGeometry(.25, 1.4, .25), LM.white, 0, 1.4, .7, s); nk.rotation.x = .5; for (const w of [-1, 1]) { const wg = mesh(new THREE.BoxGeometry(2.2, .08, 1), LM.white, w * 1.2, .9, 0, s); wg.rotation.z = w * .5; } }
      for (let i = 0; i < 8; i++) for (const zz of [-3.5, 3.5]) hash.circle(cx - 24.5 + i * 7, cz + zz, .7);
      for (const s of [-1, 1]) fountain(cx + s * 18, cz + 22, 4); glows.push([cx, cz, 30, 'w']);
    },
    '3,4': (cx, cz) => { // Navoiy teatri
      bld('ochre', cx, cz - 6, 46, 28, 5, [], .2, true);
      const g = new THREE.Group(); g.position.set(cx, .2, cz + 8.5); root.add(g);
      for (let i = 0; i < 10; i++) mesh(new THREE.CylinderGeometry(.6, .7, 12, 10), LM.stone, -18 + i * 4, 6, 0, g);
      mesh(new THREE.BoxGeometry(42, 1.8, 3.2), LM.stone, 0, 12.9, 0, g);
      mesh(new THREE.BoxGeometry(40, 9, .3), LM.warm, 0, 4.5, -.8, g);
      mesh(new THREE.CylinderGeometry(7, 9, 4, 6), LM.tile, 0, 18.4, -14.5, g);
      fountain(cx, cz + 24, 5); for (let i = 0; i < 10; i++) tree(cx - 30 + i * 6.6, cz + 33, 1);
      hash.box(cx - 21, cx + 21, cz + 7.5, cz + 9.5); glows.push([cx, cz + 14, 30, 'w']);
    },
    '6,1': (cx, cz) => { // Teleminora
      for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = 24 + r() * 10, z = Math.cos(a) * d; if (z > 19) continue; tree(cx + Math.sin(a) * d, cz + z); }
      // pastida avtoparkovka (bir qator) va kirish pavilyoni: lift yuqoridagi "Koinot" restoraniga olib chiqadi
      add('inter', slab(66, .26, 13, cx, 0, cz + 31, 22));
      { const x0 = cx - 31, nb = 23, bw = 2.7, zc = cz + 31.5;
        for (let i = 0; i <= nb; i++) add('pline', slab(.13, .02, 5.2, x0 + i * bw, .265, zc));
        add('pline', slab(nb * bw, .02, .13, x0 + nb * bw / 2, .265, zc - 2.65));
        for (let i = 0; i < nb; i++) parkSpots.push({ x: x0 + (i + .5) * bw, z: zc, h: 0, y: .26 });
        for (let x = x0 + 5; x < x0 + nb * bw; x += 15) { lampsV.push([x, cz + 25.2, 0]); hash.circle(x, cz + 25.2, .3); } }
      { const px = cx - 6, pz = cz + 12;
        mesh(new THREE.BoxGeometry(14, 5, 8), std({ color: 0x2a3140, metalness: .5, roughness: .35, emissive: 0x0b1220 }), px, 2.7, pz);
        mesh(new THREE.BoxGeometry(14.4, .4, 8.4), LM.blue, px, 5.3, pz);
        hash.box(px - 7, px + 7, pz - 4, pz + 4); foot.push([px - 7, pz - 4, 14, 8]);
        door(px, pz + 4, 0, 1, 'tower', 'Teleminora · "Koinot" restorani', .2, 3, 3.4);
        sign(textMat('TELEMINORA · LIFT', '#8fd0ff', { bg: 'rgba(6,16,40,.85)' }), 9, 2.2, px, 4.4, pz + 4.06, 0);
        spots.tower = { x: px, z: pz + 6 }; }
      const g = new THREE.Group(); g.position.set(cx, .2, cz); root.add(g); proc.tv = g;
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, base = V3(Math.sin(a) * 22, 0, Math.cos(a) * 22), top = V3(Math.sin(a) * 2.6, 64, Math.cos(a) * 2.6); beam(base, top, 1.5, LM.steel, g); hash.circle(cx + base.x, cz + base.z, 2.2); mesh(new THREE.BoxGeometry(.6, .6, .6), LM.blue, base.x, .5, base.z, g); }
      mesh(new THREE.CylinderGeometry(1.5, 3.2, 215, 10), LM.steel, 0, 107, 0, g);
      for (let i = 0; i < 3; i++) { const a = i * 2.094; const s = mesh(new THREE.BoxGeometry(.35, 150, .35), LM.blue, Math.sin(a) * 2.6, 140, Math.cos(a) * 2.6, g); s.rotation.y = a; }
      mesh(new THREE.CylinderGeometry(9, 7, 8, 24), LM.steel, 0, 98, 0, g);
      mesh(new THREE.CylinderGeometry(9.1, 9.1, 2.2, 24, 1, true), LM.warm, 0, 99, 0, g);
      mesh(new THREE.CylinderGeometry(12, 12, 2.5, 28), LM.steel, 0, 108, 0, g);
      mesh(new THREE.CylinderGeometry(12.1, 12.1, .8, 28, 1, true), LM.blue, 0, 108, 0, g);
      mesh(new THREE.CylinderGeometry(.6, .9, 50, 8), LM.white, 0, 240, 0, g);
      for (const y of [64, 130, 190, 230, 264]) aviation.push(cx, y, cz);
      glows.push([cx, cz, 40, 'b']);
    },
    '1,4': (cx, cz) => { // Chorsu bozori
      const g = new THREE.Group(); g.position.set(cx, .24, cz); root.add(g);
      mesh(new THREE.CylinderGeometry(25, 25, 7, 40), LM.stone, 0, 3.5, 0, g);
      mesh(new THREE.CylinderGeometry(25.1, 25.1, 1.4, 40, 1, true), LM.warm, 0, 4, 0, g);
      const dg = new THREE.Group(); dg.position.y = 7; dg.scale.y = .62; g.add(dg);
      mesh(new THREE.SphereGeometry(25, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), LM.tile, 0, 0, 0, dg);
      for (let i = 0; i < 12; i++) { const rb = mesh(new THREE.TorusGeometry(25.1, .25, 4, 32, Math.PI), LM.white, 0, 0, 0, dg); rb.rotation.y = i / 12 * Math.PI; }
      mesh(new THREE.CylinderGeometry(3, 3, 3, 16), LM.white, 0, 23, 0, g);
      mesh(new THREE.SphereGeometry(3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), LM.tile, 0, 24.5, 0, g);
      hash.circle(cx, cz, 25.3); foot.push([cx - 25, cz - 25, 50, 50]);
      const aw = [0xd23c3c, 0x2f8fd6, 0xe0a52a, 0x2fae6a];
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, d = 30.5; const s = new THREE.Group(); s.position.set(cx + Math.sin(a) * d, .24, cz + Math.cos(a) * d); s.rotation.y = a; root.add(s);
        mesh(new THREE.BoxGeometry(4, 2.4, 2.4), LM.stone, 0, 1.2, 0, s); const roofM = mesh(new THREE.BoxGeometry(4.6, .15, 3.4), std({ color: aw[i % 4], emissive: aw[i % 4], emissiveIntensity: .25 }), 0, 2.7, .4, s); roofM.rotation.x = .15;
        mesh(new THREE.BoxGeometry(3.6, .8, .2), LM.warm, 0, 1.5, 1.21, s); hash.circle(s.position.x, s.position.z, 2.2); }
      glows.push([cx, cz, 45, 'w']);
    },
    '1,2': (cx, cz) => { // Hazrati Imom
      const g = new THREE.Group(); g.position.set(cx, .24, cz); root.add(g);
      mesh(new THREE.BoxGeometry(44, 12, 16), LM.stone, 0, 6, -8, g);
      mesh(new THREE.BoxGeometry(16, 22, 4), LM.stone, 0, 11, 1.5, g);
      mesh(new THREE.BoxGeometry(12, 17, .3), LM.tile, 0, 10.5, 3.6, g);
      mesh(new THREE.BoxGeometry(6, 12, .4), LM.warm, 0, 6, 3.7, g);
      for (const s of [-1, 1]) {
        mesh(new THREE.CylinderGeometry(6.5, 6.5, 4, 20), LM.stone, s * 12, 14, -8, g);
        mesh(new THREE.SphereGeometry(6.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), LM.tile, s * 12, 16, -8, g);
        mesh(new THREE.CylinderGeometry(1.5, 2.2, 46, 12), LM.stone, s * 26, 23, 0, g);
        mesh(new THREE.CylinderGeometry(2.6, 2.2, 3, 12), LM.stone, s * 26, 44, 0, g);
        mesh(new THREE.CylinderGeometry(2.62, 2.62, 1.2, 12, 1, true), LM.warm, s * 26, 44, 0, g);
        mesh(new THREE.ConeGeometry(1.6, 4, 12), LM.tile, s * 26, 47.5, 0, g);
        hash.circle(cx + s * 26, cz, 2.4);
      }
      hash.box(cx - 22, cx + 22, cz - 16, cz); hash.box(cx - 8, cx + 8, cz, cz + 3.5); foot.push([cx - 22, cz - 16, 44, 16]);
      for (let i = 0; i < 8; i++) tree(cx - 28 + i * 8, cz + 22, 1); fountain(cx, cz + 16, 3); glows.push([cx, cz + 6, 34, 'w']);
    },
    '5,5': (cx, cz) => { // Tashkent City minoralari
      bld('dark', cx, cz, 64, 64, 2, [[0, -1], [0, 1], [-1, 0], [1, 0]]);
      const cols = [new THREE.Color(.2, 1.6, 2.4), new THREE.Color(2.2, .4, 2), new THREE.Color(2.4, 1.6, .5)];
      [[-14, -14, 44, 20], [14, -12, 36, 18], [-12, 15, 30, 18], [15, 14, 24, 16]].forEach(([dx, dz, fl, w], i) => {
        bld(i % 2 ? 'glass' : 'dark', cx + dx, cz + dz, w, w, fl, [], 6.6, false);
        const h = 6.6 + fl * 3.2, lm = new THREE.MeshBasicMaterial({ color: cols[i % 3], toneMapped: false });
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(new THREE.BoxGeometry(.4, h - 6.6, .4), lm, cx + dx + sx * w / 2, 6.6 + (h - 6.6) / 2, cz + dz + sz * w / 2);
        mesh(new THREE.BoxGeometry(w + .6, 1.2, w + .6), lm, cx + dx, h + .9, cz + dz);
        if (i === 0) { // Hilton: fasadda rang-barang LED chiziqlar
          const led = new THREE.MeshBasicMaterial({ map: ledT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) });
          for (let f = 0; f < 4; f++) { const p = new THREE.PlaneGeometry(w * .96, h - 8); p.translate(0, 0, w / 2 + .08); p.rotateY(f * Math.PI / 2); mesh(p, led, cx + dx, 6.6 + (h - 6.6) / 2 + 1, cz + dz); }
          anim.push(t => { ledT.offset.y = -t * .06; led.color.setHSL((t * .03) % 1, .6, .62).multiplyScalar(2.2); });
        }
      });
      for (let i = 0; i < 18; i++) tree(cx - 30 + (i % 9) * 7.5, cz + (i < 9 ? -36.5 : 36.5), .8, true);
    },
    '6,5': (cx, cz) => { // Tashkent City Park + charxpalak
      const lake = mesh(new THREE.CircleGeometry(16, 40).rotateX(-Math.PI / 2), LM.water, cx - 8, .3, cz + 6); lake.scale.set(1.3, 1, 1);
      hash.box(cx - 28, cx + 12, cz - 9, cz + 21); fountain(cx - 8, cz + 6, 3.5);
      for (let i = 0; i < 26; i++) { const a = r() * 6.28; tree(cx - 8 + Math.sin(a) * 26, cz + 6 + Math.cos(a) * 22, undefined, true); }
      const w = new THREE.Group(); w.position.set(cx + 20, 25, cz - 20); root.add(w);
      const wheel = new THREE.Group(); w.add(wheel); w.rotation.y = .6;
      mesh(new THREE.TorusGeometry(21, .35, 6, 64), LM.steel, 0, 0, 0, wheel);
      const pts = [], cl = [];
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; beam(V3(0, 0, 0), V3(Math.sin(a) * 21, Math.cos(a) * 21, 0), .12, LM.steel, wheel); mesh(new THREE.BoxGeometry(1.6, 1.8, 1.6), std({ color: [0xd23c3c, 0x2f8fd6, 0xe0a52a][i % 3] }), Math.sin(a) * 21, Math.cos(a) * 21 - 1.4, 0, wheel); }
      for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; pts.push(Math.sin(a) * 21.4, Math.cos(a) * 21.4, 0); const c = new THREE.Color().setHSL(i / 90, 1, .6).multiplyScalar(2.2); cl.push(c.r, c.g, c.b); }
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
      wheel.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, vertexColors: true, toneMapped: false })));
      for (const s of [-1, 1]) for (const zz of [-4, 4]) beam(V3(s * 9, -25, zz), V3(0, 0, zz * .2), .5, LM.steel, w);
      mesh(new THREE.CylinderGeometry(1, 1, 3, 10).rotateX(Math.PI / 2), LM.steel, 0, 0, 0, w);
      anim.push((t, dt) => { wheel.rotation.z += dt * .07; });
      const fx = cx + 20 + Math.cos(.6) * 9, fz = cz - 20 - Math.sin(.6) * 9; hash.circle(fx, fz, 1.2); hash.circle(cx + 20 - Math.cos(.6) * 9, cz - 20 + Math.sin(.6) * 9, 1.2);
      glows.push([cx + 20, cz - 20, 30, 'p']);
      const gx = cx - 12, gz = cz - 36.5; // kirish darvozasi
      for (const s2 of [-1, 1]) { mesh(new THREE.BoxGeometry(1.6, 9, 1.6), LM.white, gx + s2 * 10, 4.7, gz); hash.circle(gx + s2 * 10, gz, 1.2); }
      mesh(new THREE.BoxGeometry(22, 2.6, 1.2), LM.white, gx, 9.9, gz);
      sign(textMat('TASHKENT CITY PARK', '#7dffa8', { bg: 'rgba(4,20,10,.85)' }), 19, 2.3, gx, 9.9, gz - .65, Math.PI);
      add('path', slab(8, .3, 30, gx, 0, gz + 14)); glows.push([gx, gz + 4, 22, 'p']);
    },
    '4,2': (cx, cz) => { // Milliy bank (NBU): 110 metrli minora + podium, ichkariga kirish mumkin
      add('path', slab(60, .3, 14, cx, 0, cz + 26));
      bld('glass', cx, cz - 4, 44, 30, 4, [], .2, true);
      const h0 = .2 + 4 * 3.2, fl = 30, H = fl * 3.2;
      bld('dark', cx, cz - 6, 26, 22, fl, [], h0, false);
      const blue = new THREE.MeshBasicMaterial({ color: new THREE.Color(.35, 1.1, 3), toneMapped: false });
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(new THREE.BoxGeometry(.45, H, .45), blue, cx + sx * 13.1, h0 + H / 2, cz - 6 + sz * 11.1);
      mesh(new THREE.BoxGeometry(27, 1, 23), blue, cx, h0 + H + .5, cz - 6);
      mesh(new THREE.CylinderGeometry(7, 9, 9, 24), LM.steel, cx, h0 + H + 5.5, cz - 6);
      mesh(new THREE.CylinderGeometry(.35, .6, 16, 8), LM.white, cx, h0 + H + 18, cz - 6); aviation.push(cx, h0 + H + 27, cz - 6);
      const logo = textMat('NBU', '#6ec0ff', { w: 512, h: 256, bg: 'rgba(6,26,70,.92)', k: 1.6 });
      for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2, d = f % 2 ? 13.2 : 11.2; sign(logo, 12, 6, cx + Math.sin(a) * d, h0 + H - 6, cz - 6 + Math.cos(a) * d, a); }
      sign(textMat('MILLIY BANK', '#6ec0ff', { bg: null, frame: false, k: 1.6 }), 22, 3.6, cx, 10.4, cz + 11.1, 0);
      door(cx, cz + 11, 0, 1, 'bank', 'Milliy bank (NBU)', .2, 5, 4);
      fountain(cx - 18, cz + 26, 3); fountain(cx + 18, cz + 26, 3); for (let i = 0; i < 8; i++) tree(cx - 28 + i * 8, cz + 34, .9, true);
      glows.push([cx, cz + 20, 36, 'b']);
    },
    '2,3': (cx, cz) => { // Oliy Majlis: oq bino, gumbaz
      const g = new THREE.Group(); g.position.set(cx, .24, cz - 6); root.add(g); proc.majlis = g;
      mesh(new THREE.BoxGeometry(48, 16, 26), LM.white, 0, 8, 0, g);
      for (let i = 0; i < 10; i++) mesh(new THREE.CylinderGeometry(.6, .7, 14, 10), LM.white, -18 + i * 4, 7, 13.8, g);
      mesh(new THREE.CylinderGeometry(8, 8, 4, 24), LM.white, 0, 18, 0, g);
      mesh(new THREE.SphereGeometry(8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), LM.tile, 0, 20, 0, g);
      mesh(new THREE.BoxGeometry(40, 8, .3), LM.warm, 0, 6, 13.2, g);
      hash.box(cx - 24, cx + 24, cz - 19, cz + 8); foot.push([cx - 24, cz - 19, 48, 27]);
      add('path', slab(10, .3, 22, cx, 0, cz + 22)); fountain(cx - 16, cz + 24, 3.5); fountain(cx + 16, cz + 24, 3.5);
      for (let i = 0; i < 12; i++) tree(cx - 31 + (i % 6) * 12.4, cz + (i < 6 ? -30 : 33), 1, true);
      glows.push([cx, cz + 10, 40, 'w']);
    },
    '5,1': (cx, cz) => { // Besh Qozon osh markazi: tashqarida 5 ta ulkan qozon, ichkariga kirish mumkin
      const bx = cx + 4, bz = cz - 16;
      bld('ochre', bx, bz, 50, 24, 3, [], .2, true);
      const tileB = std({ color: 0x1aa6bd, emissive: 0x0b5866, roughness: .35, metalness: .2 });
      for (const sx of [-16, 0, 16]) { mesh(new THREE.CylinderGeometry(3.4, 3.4, 2, 20), LM.white, bx + sx, 10.8, bz); mesh(new THREE.SphereGeometry(3.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), tileB, bx + sx, 11.8, bz); }
      mesh(new THREE.BoxGeometry(50.4, 1.4, .3), new THREE.MeshBasicMaterial({ map: (() => { const [c, g] = cv(512, 32); g.fillStyle = '#0d5f8a'; g.fillRect(0, 0, 512, 32); for (let i = 0; i < 32; i++) { g.save(); g.translate(8 + i * 16, 16); g.rotate(Math.PI / 4); g.fillStyle = i % 2 ? '#f2e6c8' : '#e8b84a'; g.fillRect(-5, -5, 10, 10); g.restore(); } return tx(c, false); })(), toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) }), bx, 8.6, bz + 12.1);
      sign(textMat('BESH QOZON', '#ffb347', { bg: 'rgba(30,14,4,.88)' }), 20, 5, bx, 5.6, bz + 12.12, 0);
      door(bx, bz + 12, 0, 1, 'beshqozon', 'Besh Qozon — osh markazi', .2, 4, 3.6);
      // 5 ta qozon soyabon ostida (olov yonib turadi)
      const kz = cz + 14, black = std({ color: 0x141414, metalness: .6, roughness: .4 }), fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.2, .2), toneMapped: false });
      add('roof', slab(40, .4, 9, bx, 5.2, kz)); for (const sx of [-19, 19]) for (const sz of [-4, 4]) { mesh(new THREE.CylinderGeometry(.18, .18, 5, 8), LM.steel, bx + sx, 2.7, kz + sz); hash.circle(bx + sx, kz + sz, .25); }
      const flames = [];
      for (let i = 0; i < 5; i++) { const x = bx - 14 + i * 7;
        mesh(new THREE.CylinderGeometry(2.1, 2.3, 1.1, 20), LM.stone, x, .75, kz); mesh(new THREE.SphereGeometry(1.8, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), black, x, 2.1, kz);
        mesh(new THREE.CircleGeometry(1.72, 20).rotateX(-Math.PI / 2), std({ color: 0xd99a3c, emissive: 0x6a3a08 }), x, 2, kz); mesh(new THREE.TorusGeometry(1.8, .08, 8, 28).rotateX(Math.PI / 2), LM.gold, x, 2.1, kz);
        flames.push(mesh(new THREE.BoxGeometry(1.4, .35, .1), fire, x, .6, kz + 2.25)); hash.circle(x, kz, 2.3); glows.push([x, kz + 3, 8, 'w']); }
      anim.push(t => { flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 9 + i * 1.7) * .35; }); });
      for (let i = 0; i < 7; i++) tree(cx - 32 + i * 10.5, cz + 33, .9, true);
      glows.push([bx, bz + 18, 40, 'w']);
    },
    '5,3': (cx, cz) => { // "O'zbekiston" mehmonxonasi: Amir Temur xiyoboni yonida, sharqona panjarali fasad
      const hx = cx - 4, hz = cz, H = 17 * 3.2;
      bld('white', hx, hz, 18, 58, 3, [], .2, true);
      const lat = (() => { const [c, g] = cv(256, 512); g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, 256, 512); for (let y = 0; y < 512; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = Math.random() < .55 ? '#ffd38a' : '#1b1e26'; g.fillRect(x + 6, y + 6, 20, 20); g.strokeStyle = '#cfc6b2'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + 16); g.lineTo(x + 16, y); g.lineTo(x + 32, y + 16); g.lineTo(x + 16, y + 32); g.closePath(); g.stroke(); } return tx(c); })();
      lat.repeat.set(4, 6);
      const hm = std({ map: lat, emissive: 0xffffff, emissiveMap: lat, emissiveIntensity: .9, roughness: .8 });
      const g = new THREE.Group(); g.position.set(hx, 9.8, hz); root.add(g);
      mesh(new THREE.BoxGeometry(14, H, 52), hm, 0, H / 2, 0, g);
      mesh(new THREE.BoxGeometry(15, 1.2, 53), LM.white, 0, H + .6, 0, g);
      sign(textMat("HOTEL UZBEKISTAN", '#ffe0a0', { bg: null, frame: false, k: 1.6 }), 30, 4, hx - 7.1, 9.8 + H + 4, hz, -Math.PI / 2);
      aviation.push(hx, 9.8 + H + 2, hz);
      for (let i = 0; i < 6; i++) tree(cx - 30, cz - 27 + i * 11, 1, true);
      glows.push([hx - 14, hz, 40, 'w']);
    },
    '3,2': (cx, cz) => { // Xalqaro forumlar saroyi: oq ustunlar, ko'k gumbaz
      const g = new THREE.Group(); g.position.set(cx, .24, cz - 4); root.add(g);
      mesh(new THREE.BoxGeometry(50, 15, 30), LM.white, 0, 7.5, 0, g);
      for (let i = 0; i < 14; i++) mesh(new THREE.CylinderGeometry(.7, .8, 15, 12), LM.white, -22.75 + i * 3.5, 7.5, 16.2, g);
      mesh(new THREE.BoxGeometry(52, 1.4, 4), LM.white, 0, 15.7, 15.5, g);
      mesh(new THREE.CylinderGeometry(9, 9, 3, 28), LM.white, 0, 16.5, 0, g);
      mesh(new THREE.SphereGeometry(9, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), LM.tile, 0, 18, 0, g);
      mesh(new THREE.BoxGeometry(46, 10, .3), LM.warm, 0, 5.5, 14.9, g);
      hash.box(cx - 25, cx + 25, cz - 19, cz + 13.2); foot.push([cx - 25, cz - 19, 50, 32]);
      add('path', slab(24, .3, 18, cx, 0, cz + 26)); fountain(cx, cz + 27, 4.5);
      for (let i = 0; i < 8; i++) tree(cx - 32 + i * 9, cz + 35, 1, true);
      glows.push([cx, cz + 18, 46, 'w']);
    },
    '2,5': (cx, cz) => anhor(cx, cz), '2,6': (cx, cz) => anhor(cx, cz),
    '4,6': (cx, cz) => { // Milliy stadion: elliptik tribunalar, maydon, projektorlar
      const RX = 29, RZ = 20, OX = 37, OZ = 28, N2 = 72;
      const pitch = (() => { const [c, g] = cv(512, 340); for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#2f7d33' : '#38903b'; g.fillRect(i * 512 / 12, 0, 512 / 12 + 1, 340); }
        g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.strokeRect(14, 14, 484, 312); g.beginPath(); g.moveTo(256, 14); g.lineTo(256, 326); g.stroke();
        g.beginPath(); g.arc(256, 170, 42, 0, 7); g.stroke(); g.strokeRect(14, 95, 70, 150); g.strokeRect(428, 95, 70, 150); g.strokeRect(14, 135, 26, 70); g.strokeRect(472, 135, 26, 70); return tx(c, false); })();
      mesh(new THREE.PlaneGeometry(52, 34).rotateX(-Math.PI / 2), std({ map: pitch, emissive: 0xffffff, emissiveMap: pitch, emissiveIntensity: .35 }), cx, .38, cz);
      const ring = (ri, ro, y0, y1, mat, uRep) => { const p = [], uv = [], ix = [];
        for (let i = 0; i <= N2; i++) { const a = i / N2 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); p.push(cx + c * ri[0], y0, cz + sn * ri[1], cx + c * ro[0], y1, cz + sn * ro[1]); uv.push(i / N2 * uRep, 0, i / N2 * uRep, 1); if (i < N2) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(ix); gg.computeVertexNormals(); return mesh(gg, mat, 0, 0, 0); };
      const seats = (() => { const [c, g] = cv(64, 256); for (let y = 0; y < 256; y += 8) { g.fillStyle = (y / 8 | 0) % 6 < 3 ? '#1d5fb8' : '#e8e8e8'; g.fillRect(0, y, 64, 6); g.fillStyle = '#20242c'; g.fillRect(0, y + 6, 64, 2); } return tx(c); })();
      ring([RX, RZ], [OX, OZ], .9, 13, std({ map: seats, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: seats, emissiveIntensity: .25 }), 40);
      const facadeM = std({ color: 0x5a6270, emissive: 0x141a24, side: THREE.DoubleSide });
      ring([OX, OZ], [OX, OZ], .2, 14, facadeM, 1);
      ring([OX + .05, OZ + .05], [OX + .05, OZ + .05], 7.6, 8.8, LM.blue, 1);
      ring([OX, OZ], [OX - 7, OZ - 7], 14, 15.6, std({ color: 0x9aa3ad, metalness: .6, roughness: .4, side: THREE.DoubleSide, emissive: 0x10141a }), 1);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const px = cx + sx * 34.5, pz = cz + sz * 26.5; mesh(new THREE.CylinderGeometry(.45, .7, 34, 6), LM.steel, px, 17, pz); hash.circle(px, pz, .9);
        const pnl = mesh(new THREE.BoxGeometry(6, 3.4, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.9, 2.6), toneMapped: false }), px, 34.5, pz); pnl.lookAt(cx, 0, cz);
      }
      sign(textMat('MILLIY STADION', '#5ab4ff', { bg: null, frame: false, k: 1.7 }), 26, 5, cx, 11.2, cz - OZ - .3, Math.PI);
      hash.box(cx - OX, cx + OX, cz - 19, cz + 19); hash.box(cx - 27, cx + 27, cz - OZ, cz + OZ); foot.push([cx - OX, cz - OZ, OX * 2, OZ * 2]);
      glows.push([cx, cz, 70, 'w']);
    }
  };
  const SP = { '4,3': 'amir', '3,3': 'arch', '3,4': 'theater', '6,1': 'tv', '1,4': 'chorsu', '1,2': 'imom', '5,5': 'tcity', '6,5': 'tcpark', '4,6': 'stadium', '4,2': 'nbu', '4,4': 'parking', '5,4': 'mall', '2,3': 'majlis', '2,5': 'anhor', '2,6': 'anhor', '5,1': 'beshqozon', '5,3': 'hotel', '3,2': 'forum' };

  const TYPES = {
    res(cx, cz) {
      const fl0 = r() < .7 ? 9 : 4 + (r() * 4 | 0), kind = r() < .7 ? 'white' : 'panel';
      for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (r() < .12) continue; const len = 34 + r() * 8, dep = 12, fl = Math.max(4, fl0 - (r() < .3 ? r() * 3 | 0 : 0));
        bld(kind, cx + nx * 27, cz + nz * 27, nx ? dep : len, nx ? len : dep, fl, r() < .6 ? [[nx, nz]] : []);
      }
      for (let i = 0; i < 9; i++) tree(cx + (r() - .5) * 34, cz + (r() - .5) * 34);
    },
    mixed(cx, cz) {
      for (const [qx, qz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        if (r() < .12) { tree(cx + qx * 18, cz + qz * 18, 1.3); continue; }
        const w = 22 + r() * 8, d = 22 + r() * 8;
        bld(['ochre', 'brick', 'white', 'glass', 'panel'][r() * 5 | 0], cx + qx * (33 - w / 2), cz + qz * (33 - d / 2), w, d, 3 + (r() * 10 | 0), [[qx, 0], [0, qz]]);
      }
    },
    modern(cx, cz) {
      bld('dark', cx, cz, 62, 62, 2, [[0, -1], [0, 1], [-1, 0], [1, 0]]);
      const n = 1 + (r() * 3 | 0), P = n === 1 ? [[0, 0]] : n === 2 ? [[-14, -12], [14, 12]] : [[-15, -14], [15, -12], [0, 15]];
      for (const [dx, dz] of P) { const w = n === 1 ? 26 + r() * 8 : 18 + r() * 6; bld(r() < .5 ? 'glass' : 'dark', cx + dx, cz + dz, w, w, 12 + (r() * 22 | 0), [], 6.6, false); }
    },
    park(cx, cz) {
      add('path', slab(64, .28, 4, cx, 0, cz)); add('path', slab(4, .28, 64, cx, 0, cz));
      for (let i = 0; i < 46; i++) { const x = (r() - .5) * 60, z = (r() - .5) * 60; if (Math.abs(x) > 4 && Math.abs(z) > 4 && Math.hypot(x, z) > 8) tree(cx + x, cz + z); }
      fountain(cx, cz, 4);
    }
  };

  for (let bx = 0; bx < 8; bx++) for (let bz = 0; bz < 8; bz++) {
    const cx = -350 + bx * 100, cz = -350 + bz * 100, d = Math.max(Math.abs(cx), Math.abs(cz)), key = bx + ',' + bz;
    let type = SP[key];
    if (!type) { const v = r(); type = d <= 150 ? (v < .6 ? 'mixed' : 'modern') : d <= 250 ? (v < .5 ? 'res' : v < .84 ? 'mixed' : v < .92 ? 'modern' : 'park') : (v < .74 ? 'res' : v < .9 ? 'mixed' : 'park'); }
    blocks.push({ cx, cz, type, key });
    if (type === 'anhor') { for (const sx of [-1, 1]) { add('walk', slab(31.8, .2, 78, cx + sx * 23.1, 0, cz)); add('grass', slab(26, .24, 66, cx + sx * 20, 0, cz, 4)); } }
    else add('walk', slab(78, .2, 78, cx, 0, cz));
    if (type === 'parking') add('inter', slab(78, .24, 78, cx, 0, cz, 22));
    else if (type !== 'anhor') add(['res', 'park', 'amir', 'tv', 'tcpark', 'arch', 'theater', 'imom', 'majlis', 'anhor', 'forum', 'hotel'].includes(type) ? 'grass' : 'plaza', slab(66, .24, 66, cx, 0, cz, 4));
    if (SPECIAL[key]) SPECIAL[key](cx, cz); else TYPES[type](cx, cz);
  }

  // ---- ko'chalar, chiroqlar, daraxtlar ----
  const tlights = [];
  for (let i = -N; i <= N; i++) {
    const c = i * CELL;
    for (let k = -N; k < N; k++) {
      const a = k * CELL + RW / 2, b = (k + 1) * CELL - RW / 2, len = b - a, mid = (a + b) / 2;
      for (const vert of [1, 0]) {
        if (vert && c === TUN.x && (k === -1 || k === 0)) {
          // tunnel og'zi: o'rta ikki qator ochiq (pastga tushadi), chetdagi qatorlar va chorraha ustidagi qismi yer ustida
          const piece = (u0, u1, s0, s1) => { const w = (u1 - u0) * RW, l = s1 - s0, g = new THREE.PlaneGeometry(w, l), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) * (u1 - u0), (s0 + uv.getY(j) * l) / 22); g.rotateX(-Math.PI / 2); g.translate(c - RW / 2 + (u0 + u1) / 2 * RW, .02, (s0 + s1) / 2); add('road', g); };
          const hu = TUN.hw / RW; piece(0, .5 - hu, a, b); piece(.5 + hu, 1, a, b);
          const o0 = TUN.z + (k === -1 ? -TUN.end : TUN.cov), o1 = TUN.z + (k === -1 ? -TUN.cov : TUN.end);
          if (a < o0) piece(.5 - hu, .5 + hu, a, o0); if (o1 < b) piece(.5 - hu, .5 + hu, o1, b);
        } else {
        const g = new THREE.PlaneGeometry(RW, len), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setY(j, uv.getY(j) * len / 22);
        g.rotateX(-Math.PI / 2); if (!vert) g.rotateY(Math.PI / 2); g.translate(vert ? c : mid, .02, vert ? mid : c); add('road', g);
        }
        for (const [e, s] of [[a + 2.4, 1], [b - 2.4, -1]]) { const z = new THREE.PlaneGeometry(RW - 2, 3.6); z.rotateX(-Math.PI / 2); if (!vert) z.rotateY(Math.PI / 2); z.translate(vert ? c : e, .035, vert ? e : c); add('zebra', z); }
        for (let s = a + 8; s < b - 4; s += 24) for (const side of [-1, 1]) {
          const px = vert ? c + side * 11.7 : s, pz = vert ? s : c + side * 11.7;
          lampsV.push([px, pz, vert ? Math.atan2(-side, 0) : Math.atan2(0, -side)]); hash.circle(px, pz, .3);
          const tx2 = vert ? c + side * 14.6 : s + 12, tz2 = vert ? s + 12 : c + side * 14.6;
          if (s + 12 < b - 4 && Math.abs(tx2) < 430 && Math.abs(tz2) < 430) tree(tx2, tz2, .9 + r() * .4);
        }
      }
    }
    for (let j = -N; j <= N; j++) {
      const g = new THREE.PlaneGeometry(RW, RW); g.rotateX(-Math.PI / 2); g.translate(c, .021, j * CELL); add('inter', g);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = c + sx * 12.4, z = j * CELL + sz * 12.4; tlights.push([x, z]); hash.circle(x, z, .3); }
    }
  }
  // radarlar (tezlik kameralari)
  const rr = rng(77);
  for (let i = 0; i < 14; i++) {
    const vert = rr() < .5, line = (rr() * 9 | 0) - N, seg = (rr() * 8 | 0) - N, s = seg * CELL + 50, side = rr() < .5 ? -1 : 1;
    const x = vert ? line * CELL + side * 11.8 : s, z = vert ? s : line * CELL + side * 11.8;
    radars.push({ x: vert ? line * CELL : s, z: vert ? s : line * CELL, cd: 0 });
    mesh(new THREE.CylinderGeometry(.12, .12, 6, 6), LM.steel, x, 3, z);
    mesh(new THREE.BoxGeometry(.6, .5, .9), std({ color: 0xdedede }), x, 6.1, z);
    mesh(new THREE.BoxGeometry(.15, .15, .15), LM.red, x, 6.5, z);
  }
  // metro belgilari
  const mT = (() => { const [c, g] = cv(64, 64); g.fillStyle = '#1565c0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.font = '900 48px Arial'; g.textAlign = 'center'; g.fillText('M', 32, 50); return tx(c, false); })();
  const mM = new THREE.MeshBasicMaterial({ map: mT, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) });
  for (let i = 0; i < 10; i++) { const x = ((rr() * 9 | 0) - N) * CELL + 15, z = ((rr() * 9 | 0) - N) * CELL + 15; mesh(new THREE.CylinderGeometry(.1, .1, 3.2, 6), LM.steel, x, 1.8, z); mesh(new THREE.BoxGeometry(1, 1, 1), mM, x, 3.8, z); hash.circle(x, z, .4); }

  // chegara: tashqi tasma, panjara
  // shahar cheti: daraxtlar qatori (chiqish yo'llari va estakada o'tadigan joylar ochiq qoladi). Devor yo'q — shahardan tashqariga chiqish mumkin
  for (let i = 0; i < 220; i++) {
    const side = i % 4, along = (r() - .5) * 860, off = (420 + r() * 14) * (side % 2 ? 1 : -1), v = side < 2, x = v ? along : off, z = v ? off : along;
    if (CONN.some(c => c.v === (v ? 1 : 0) && c.s * off > 0 && Math.abs(along - c.c) < 17)) continue;
    if (!v && Math.abs(z - EXP.z) < 14) continue;
    tree(x, z);
  }

  // ---- birlashtirish ----
  for (const k in B) { const m = new THREE.Mesh(mergeGeometries(B[k]), mats[k]); m.matrixAutoUpdate = false; m.updateMatrix(); root.add(m); }

  // instanslar
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list, fn) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((v, i) => { fn(v, dummy, i, im); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.frustumCulled = false; root.add(im); return im; };
  const trunkG = new THREE.CylinderGeometry(.18, .28, 3.2, 5).translate(0, 1.6, 0), crownG = new THREE.IcosahedronGeometry(2.4, q > 0 ? 1 : 0).translate(0, 4.8, 0); // telefonda (q=0) daraxt sodda: 80 o'rniga 20 uchburchak
  const tc = new THREE.Color();
  inst(trunkG, std({ color: 0x3b2c20 }), trees, ([x, z, s], d) => { d.position.set(x, .2, z); d.scale.setScalar(s); d.rotation.set(0, 0, 0); });
  inst(crownG, std({ color: 0xffffff, roughness: 1 }), trees, ([x, z, s, v], d, i, im) => { d.position.set(x, .2, z); d.scale.set(s, s * (.9 + v * .4), s); d.rotation.set(0, v * 6, 0); im.setColorAt(i, tc.setHSL(.26 + v * .08, .45, .1 + v * .07)); });
  // Toshkentcha ikki qanotli chiroq ustuni: biri yo'lga, biri yo'lakka qaragan
  const poleG = new THREE.CylinderGeometry(.09, .16, 9, 6).translate(0, 4.5, 0);
  const armG = mergeGeometries([new THREE.BoxGeometry(.09, .09, 2.6).rotateX(-.12).translate(0, 8.95, 1.25), new THREE.BoxGeometry(.09, .09, 1.6).rotateX(.12).translate(0, 8.95, -.75), new THREE.CylinderGeometry(.13, .13, .5, 6).translate(0, 8.9, 0)]);
  const headG = mergeGeometries([new THREE.BoxGeometry(.36, .12, .9).translate(0, 9.08, 2.55), new THREE.BoxGeometry(.3, .1, .6).translate(0, 9.06, -1.5)]);
  const lampM = std({ color: 0x3a3f47, metalness: .5 }), headM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, 1.1), toneMapped: false });
  const lampFn = ([x, z, a], d) => { d.position.set(x, .2, z); d.rotation.set(0, a, 0); d.scale.setScalar(1); };
  inst(poleG, lampM, lampsV, lampFn); inst(armG, lampM, lampsV, lampFn); inst(headG, headM, lampsV, lampFn);
  const poolM = new THREE.MeshBasicMaterial({ map: glowTex('rgba(255,170,80,0.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const poolG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  inst(poolG, poolM, lampsV, ([x, z, a], d) => { d.position.set(x + Math.sin(a) * 4, .06, z + Math.cos(a) * 4); d.rotation.set(0, 0, 0); d.scale.set(16, 1, 16); });
  const gcol = { w: 'rgba(255,190,110,0.5)', b: 'rgba(80,170,255,0.5)', c: 'rgba(80,220,255,0.45)', p: 'rgba(255,120,220,0.45)' };
  for (const [x, z, s, c] of glows) { const m = new THREE.Mesh(poolG, new THREE.MeshBasicMaterial({ map: glowTex(gcol[c]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, .45, z); m.scale.set(s, 1, s); root.add(m); }
  // Anhor bo'yidagi past chiroqlar va girlyandalar
  if (lampsS.length) {
    inst(new THREE.CylinderGeometry(.06, .08, 3.2, 6).translate(0, 1.6, 0), lampM, lampsS, ([x, z], d) => { d.position.set(x, .2, z); d.rotation.set(0, 0, 0); d.scale.setScalar(1); });
    inst(new THREE.SphereGeometry(.22, 8, 6).translate(0, 3.35, 0), headM, lampsS, ([x, z], d) => { d.position.set(x, .2, z); });
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(garland, 3));
    root.add(new THREE.Points(gg, new THREE.PointsMaterial({ color: new THREE.Color(2.6, 2, 1.2), size: 3, sizeAttenuation: false, toneMapped: false })));
  }
  if (litTrees.length) root.add(fairy(litTrees, r));
  const tlHeadM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.8, .2), toneMapped: false });
  inst(new THREE.CylinderGeometry(.1, .1, 4.4, 6).translate(0, 2.2, 0), lampM, tlights, ([x, z], d) => { d.position.set(x, .2, z); d.rotation.set(0, 0, 0); });
  inst(new THREE.BoxGeometry(.35, .35, .35).translate(0, 4.6, 0), tlHeadM, tlights, ([x, z], d) => { d.position.set(x, .2, z); });
  const av = new THREE.BufferGeometry(); av.setAttribute('position', new THREE.Float32BufferAttribute(aviation, 3));
  const avM = new THREE.PointsMaterial({ color: new THREE.Color(3, .3, .3), size: 5, sizeAttenuation: false, transparent: true, toneMapped: false });
  root.add(new THREE.Points(av, avM));

  // ---- osmon ----
  const skyM = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {}, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float h=max(p.y,0.);vec3 top=vec3(.012,.02,.05),mid=vec3(.05,.07,.14),hor=vec3(.20,.13,.16);vec3 c=mix(hor,mid,smoothstep(0.,.12,h));c=mix(c,top,smoothstep(.1,.6,h));gl_FragColor=vec4(c,1.);}'
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), skyM); scene.add(sky);
  const st = []; for (let i = 0; i < 1600; i++) { const a = r() * 6.283, b = .12 + r() * 1.4; st.push(Math.cos(b) * Math.sin(a) * 2400, Math.sin(b) * 2400, Math.cos(b) * Math.cos(a) * 2400); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3));
  sky.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .8 })));
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(235,240,255,1)'), fog: false, color: new THREE.Color(1.6, 1.6, 1.7), toneMapped: false }));
  moon.position.set(-900, 900, -1600); moon.scale.setScalar(180); sky.add(moon);
  const mtM = new THREE.MeshBasicMaterial({ color: 0x0d1424, fog: false }), mtS = new THREE.MeshBasicMaterial({ color: 0x1b2438, fog: false });
  for (let i = 0; i < 16; i++) { const a = -.9 + i * .11 + r() * .05, d = 2000, h = 200 + r() * 320, w = 260 + r() * 200; const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), mtM); m.position.set(Math.sin(a) * d, h / 2 - 20, -Math.cos(a) * d); sky.add(m); const s = new THREE.Mesh(new THREE.ConeGeometry(w * .2, h * .2, 5), mtS); s.position.set(m.position.x, h - h * .1 - 20, m.position.z); sky.add(s); }

  // ---- xarita rasmi ----
  const MS = 1024, msc = MS / 900, mx = v => (v + 450) * msc;
  const [mapC, mg] = cv(MS, MS);
  // Xarita: yumaloq burchakli mavzelar, bog'larda daraxtlar, Anhor suvi, yo'llar o'rta chizig'i bilan
  const bcol = { res: '#151b29', mixed: '#171e2e', modern: '#1a2236', park: '#143524', amir: '#14402a', arch: '#14402a', tv: '#143524', tcpark: '#14402a', theater: '#3a2c14', chorsu: '#3a2c14', imom: '#3a2c14', tcity: '#26335c', stadium: '#14402a', nbu: '#1d3366', parking: '#2c3240', mall: '#3d2446', majlis: '#2e3a52', anhor: '#143524', beshqozon: '#45301a', hotel: '#3a3424', forum: '#2e3a52' };
  const rr2 = (x, y, w, h, rad) => { mg.beginPath(); mg.roundRect(x, y, w, h, rad); mg.fill(); };
  mg.fillStyle = '#0e1524'; rr2(mx(-WALL), mx(-WALL), 2 * WALL * msc, 2 * WALL * msc, 40);
  for (const b of blocks) { mg.fillStyle = bcol[b.type] || '#1a2338'; rr2(mx(b.cx - BH), mx(b.cz - BH), 78 * msc, 78 * msc, 14); }
  mg.fillStyle = '#26314d'; for (const [x, z, w, d] of foot) if (Math.abs(x) < 440 && Math.abs(z) < 440) rr2(mx(x), mx(z), w * msc, d * msc, 3);
  mg.fillStyle = 'rgba(70,150,90,.55)'; for (const [x, z, s] of trees) if (Math.abs(x) < 430 && Math.abs(z) < 430) { mg.beginPath(); mg.arc(mx(x), mx(z), 1.6 * s * msc, 0, 7); mg.fill(); }
  mg.fillStyle = '#39445e'; for (let i = -N; i <= N; i++) { mg.fillRect(mx(i * CELL - 11), mx(-411), 22 * msc, 822 * msc); mg.fillRect(mx(-411), mx(i * CELL - 11), 822 * msc, 22 * msc); }
  mg.strokeStyle = 'rgba(255,214,120,.35)'; mg.lineWidth = 1.5; mg.setLineDash([8, 8]);
  for (let i = -N; i <= N; i++) { mg.beginPath(); mg.moveTo(mx(i * CELL), mx(-411)); mg.lineTo(mx(i * CELL), mx(411)); mg.moveTo(mx(-411), mx(i * CELL)); mg.lineTo(mx(411), mx(i * CELL)); mg.stroke(); }
  mg.setLineDash([]);
  for (const b of blocks) if (b.type === 'anhor') { mg.fillStyle = '#1f6f9a'; mg.fillRect(mx(b.cx - 6), mx(b.cz - 39), 12 * msc, 78 * msc); }
  mg.fillStyle = '#39445e'; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { mg.beginPath(); mg.arc(mx(i * CELL), mx(j * CELL), 13 * msc, 0, 7); mg.fill(); }
  { const a = blocks.find(b => b.type === 'amir'); if (a) { mg.strokeStyle = '#8fc79a'; mg.lineWidth = 3; mg.beginPath(); mg.arc(mx(a.cx), mx(a.cz), 20 * msc, 0, 7); mg.stroke(); for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; mg.beginPath(); mg.moveTo(mx(a.cx), mx(a.cz)); mg.lineTo(mx(a.cx + Math.sin(an) * 34), mx(a.cz + Math.cos(an) * 34)); mg.stroke(); } } }
  drawCityOverlay(mg, mx, msc);

  const update = (dt, t) => {
    tlHeadM.color.setRGB(...(Math.sin(t * 3.4) > 0 ? [3, 1.8, .2] : [.25, .15, .02]));
    avM.opacity = Math.sin(t * 2.2) > .2 ? 1 : .15;
    for (const f of anim) f(t, dt);
    for (const rd of radars) if (rd.cd > 0) rd.cd -= dt;
  };
  // Haqiqiy 3D modellar (models/opt/res): yuklangach oddiy shakllar o'rnini egallaydi
  async function decorate(loadRes) {
    const put = async (name, h, key, x, z, ry = 0, collide = false, fit = 0, drop = null) => {
      const m = await loadRes(name, h, fit, drop); if (!m) return;
      const o = m.clone(true); o.position.set(x, .2, z); o.rotation.y = ry; root.add(o);
      if (proc[key]) proc[key].visible = false;
      if (key === 'tv') towerObjs.push(o);
      if (collide) { const sz = m.userData.size, hw = Math.min(31, (ry % Math.PI ? sz.z : sz.x) / 2), hd = Math.min(31, (ry % Math.PI ? sz.x : sz.z) / 2); hash.box(x - hw, x + hw, z - hd, z + hd); }
    };
    await Promise.all([
      put('tvtower', 300, 'tv', 250, -250),
      put('timur', 11, 'amir', 50, -50, Math.PI, false, 30, /google_earth/i),
      put('majlis', 30, 'majlis', -150, -56, 0, true, 62, /google_earth/i)
    ]);
  }
  // teleminora restoraniga kirganda minora modeli yashiriladi (restoran xonasi uning o'rnida turadi)
  const towerObjs = [];
  const setTower = v => { if (towerObjs.length) for (const o of towerObjs) o.visible = v; else if (proc.tv) proc.tv.visible = v; };
  const kit = { mats, LM, boxGeo, slab, lampM, headM, poolM, poolG, poleG, armG, headG, trunkG, crownG, signs: SIGNS.length, fairy: l => fairy(l, r), glowTex, textMat };
  return { root, hash, blocks, radars, mapC, msc, update, sky, decorate, kit, doors, parkSpots, spots, setTower };
}
