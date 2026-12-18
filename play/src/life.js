// Shahar hayoti: yo'l harakati (AI mashinalar) va piyodalar.
import * as THREE from 'three';
import { CARS, CAR_BY_ID, buildCar, disposeCar, modelCache, lodNear } from './cars.js';
import { CELL, N, LANES } from './city.js';
import { TUN, tunnelY, pathAt } from './world.js';

const LIM = N * CELL;
// Toshkent ko'chalarida ko'p uchraydigan mashinalar ko'proq chiqadi
export const WEIGHTS = { gentra: 15, nexia2: 7, spark: 6, matiz: 6, onix: 6, malibu: 5, tracker: 4, captiva: 3, chazor: 3, sparkeuv: 2, equinox: 2, song: 2, champion: 2, camry: 2, jetour: 2, han: 1, traverse: 1, lc300: 1, x5: .8, m5f10: .6, tiguan: .6, passat: .6, rangerover: .5, integra: .5 };
// Yo'lda faqat yengil (lod) modeli yuklangan mashinalar chiqadi
export function weightedPool(ids) { const p = []; for (const id of ids) for (let i = 0; i < Math.max(1, (WEIGHTS[id] || .4) * 2); i++) p.push(id); return p; }
const TURN_IN = 13; // burilish chorraha markazidan shuncha metr oldin boshlanadi
const bez = (p, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t, e = 3 * u * u, f = 6 * u * t, g = 3 * t * t;
  return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7], e * (p[2] - p[0]) + f * (p[4] - p[2]) + g * (p[6] - p[4]), e * (p[3] - p[1]) + f * (p[5] - p[3]) + g * (p[7] - p[5])]; };
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class Traffic {
  constructor(scene) { this.scene = scene; this.cars = []; this.pool = ['matiz']; this.paths = null; }
  setModels(ids) { this.pool = weightedPool(ids.length ? ids : ['matiz']); }
  setPaths(P) { this.paths = P; }
  // n — shahar ko'chalaridagi botlar; qo'shimcha ~n/2 bot halqa yo'li va estakadada yuradi
  setCount(n, px = 0, pz = 0) {
    const grid = this.cars.filter(c => !c.path), path = this.cars.filter(c => c.path), m = this.paths ? Math.round(n * .5) : 0;
    const drop = c => { this.scene.remove(c.o.root); disposeCar(c.o); };
    while (grid.length > n) drop(grid.pop()); while (path.length > m) drop(path.pop());
    while (grid.length < n) { const c = this.make(); grid.push(c); this.place(c, px, pz, 20, 260); }
    const all = this.paths ? [...this.paths.ring, ...this.paths.ring, ...this.paths.exp] : [];
    while (path.length < m) { const c = this.make(), k = path.length, P = all[k % all.length]; c.path = P; c.s = (k * 0.618 % 1) * P.len; c.pi = 0; c.vt = (P.closed ? 17 : 21) + Math.random() * 7; c.v = c.vt * .8; pathAt(P, c.s, c); path.push(c); }
    this.cars = [...grid, ...path];
  }
  make() {
    const spec = CAR_BY_ID[this.pool[Math.random() * this.pool.length | 0]];
    const o = buildCar(spec, spec.colors[Math.random() * spec.colors.length | 0], undefined, modelCache[spec.id + '@lod'] ? 'lod' : false);
    o.sign.visible = Math.random() < .18; // ba'zilari taksi
    this.scene.add(o.root);
    o.root.rotation.order = 'YXZ';
    return { spec, o, axis: 'z', rc: 0, al: 0, dir: 1, lane: 0, v: 8, vt: 9 + Math.random() * 7, lx: 0, ly: .02, lz: 0, lh: 0, lp: 0, ox: 0, oz: 0, oh: 0, stun: 0, key: '', honkCd: 0, R: spec.W * .55 };
  }
  pos(c) {
    if (c.axis === 'z') { c.lx = c.rc - c.dir * LANES[c.lane]; c.lz = c.al; c.lh = c.dir > 0 ? 0 : Math.PI; }
    else { c.lx = c.al; c.lz = c.rc + c.dir * LANES[c.lane]; c.lh = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
  }
  place(c, px, pz, minD, maxD) {
    for (let t = 0; t < 40; t++) {
      c.axis = Math.random() < .5 ? 'x' : 'z'; c.rc = ((Math.random() * 9 | 0) - N) * CELL;
      c.al = -LIM + 15 + Math.random() * (2 * LIM - 30); c.lane = Math.random() < .5 ? 0 : 1; c.dir = Math.random() < .5 ? 1 : -1;
      const m = ((c.al % CELL) + CELL) % CELL; if (m < 16 || m > CELL - 16) continue;
      this.pos(c); const d = Math.hypot(c.lx - px, c.lz - pz); if (d < minD || d > maxD) continue;
      if (this.cars.some(o => o !== c && Math.hypot(o.lx - c.lx, o.lz - c.lz) < 12)) continue;
      break;
    }
    c.ox = c.oz = c.oh = 0; c.v = c.vt * .7; c.stun = 0; c.key = ''; c.curve = null;
    c.ly = .02; c.o.root.position.set(c.lx, .02, c.lz); c.o.root.rotation.set(0, c.lh, 0);
  }
  // Chorrahada burilish: yo'lak chizig'idan yangi yo'lak chizig'iga silliq kubik yoy (Bezier) bo'ylab
  pick(c, node) { // oldindan qaror: to'g'ri (null), chap/o'ng [nx,nz] yoki orqaga 'u'
    // tunnel ustidagi chorrahada burilish yo'q (pastdagilar ham, ustidagilar ham to'g'ri o'tadi)
    if ((c.axis === 'z' && c.rc === TUN.x && node === TUN.z) || (c.axis === 'x' && c.rc === TUN.z && node === TUN.x)) return null;
    const fx = c.axis === 'x' ? c.dir : 0, fz = c.axis === 'z' ? c.dir : 0, opts = [];
    if (Math.abs(node + c.dir * CELL) <= LIM) opts.push(null, null, null);
    for (const [nx, nz] of [[-fz, fx], [fz, -fx]]) { const nd = nx || nz, al = c.rc; if (Math.abs(al + nd * CELL) <= LIM) opts.push([nx, nz]); }
    return opts.length ? opts[Math.random() * opts.length | 0] : 'u';
  }
  turn(c, node) {
    const fx = c.axis === 'x' ? c.dir : 0, fz = c.axis === 'z' ? c.dir : 0;
    const ch = c.planNode === node + ':' + c.axis + ':' + c.rc ? c.plan : this.pick(c, node);
    c.planNode = null;
    if (ch === null) return;
    const p0x = c.lx, p0z = c.lz;
    let k = 0, vmax = 3.5;
    if (ch === 'u') { c.dir = -c.dir; c.al = node + c.dir * TURN_IN; k = 9; }
    else { const [nx, nz] = ch, oldRc = c.rc; c.axis = nx ? 'x' : 'z'; c.dir = nx || nz; c.rc = node; c.al = oldRc + c.dir * TURN_IN; c.key = `${c.axis}:${c.rc}:${oldRc}`; k = 7; }
    this.pos(c);
    // 90° burilish: radius = vatar/√2, Bezier tutqichi 0.55·R (aylana yoyiga eng yaqin). Tor burilishda sekinroq
    if (ch !== 'u') { const Rr = Math.hypot(c.lx - p0x, c.lz - p0z) / Math.SQRT2; k = .5523 * Rr; vmax = Math.max(3, Math.min(6.5, Math.sqrt(3 * Rr))); }
    const f2x = Math.sin(c.lh), f2z = Math.cos(c.lh);
    const cv = [p0x, p0z, p0x + fx * k, p0z + fz * k, c.lx - f2x * k, c.lz - f2z * k, c.lx, c.lz];
    let len = 0, qx = p0x, qz = p0z; for (let i = 1; i <= 12; i++) { const b = bez(cv, i / 12); len += Math.hypot(b[0] - qx, b[1] - qz); qx = b[0]; qz = b[1]; }
    c.curve = { cv, len, s: 0, vmax }; c.ox = c.oz = c.oh = 0;
  }
  update(dt, P, others, onHonk) {
    const cars = this.cars; this.far = this.far || 260;
    const nearCity = Math.abs(P.x) < 700 && Math.abs(P.z) < 700; // shahardan uzoqda ko'chadagi botlar uxlaydi
    for (const c of cars) {
      if (!c.path) { if (!nearCity) { if (!c.sleep) { c.sleep = true; c.o.root.visible = false; } continue; } if (c.sleep) { c.sleep = false; this.place(c, P.x, P.z, 160, 270); } }
      let target = c.stun > 0 ? 0 : c.vt; if (c.stun > 0) c.stun -= dt;
      const fx = Math.sin(c.lh), fz = Math.cos(c.lh);
      for (const o of cars) {
        if (o === c || o.sleep) continue; const dx = o.lx - c.lx, dz = o.lz - c.lz, f = dx * fx + dz * fz; if (f <= 0 || f > 18 || Math.abs(o.ly - c.ly) > 3) continue;
        const lat = Math.abs(dx * fz - dz * fx); if (lat > 2.4) continue;
        const same = Math.sin(o.lh) * fx + Math.cos(o.lh) * fz > .5;
        target = Math.min(target, same ? Math.max(0, (f - 7) * 1.3) : Math.max(2.5, (f - 6) * 1.3));
      }
      for (const p of others) {
        const dx = p.x - c.lx, dz = p.z - c.lz, f = dx * fx + dz * fz; if (f <= 0 || f > 16 || Math.abs((p.y ?? .02) - c.ly) > 3) continue;
        if (Math.abs(dx * fz - dz * fx) > 2.8) continue; target = Math.min(target, Math.max(0, (f - 6.5) * 1.2));
        if (p === P && f < 9 && c.honkCd <= 0 && Math.abs(P.speed) < 2) { c.honkCd = 4 + Math.random() * 4; onHonk?.(c); }
      }
      if (c.honkCd > 0) c.honkCd -= dt;
      if (c.path) { this.movePath(c, dt, P, target); continue; }
      // chorrahaga yaqinlashganda (burilish ehtimoli bor) va burilish paytida sekinlashadi
      const ahead = Math.round((c.al + c.dir * (TURN_IN + 1)) / CELL) * CELL, toNode = (ahead - c.al) * c.dir;
      const pk = ahead + ':' + c.axis + ':' + c.rc;
      if (!c.curve && toNode > TURN_IN && toNode < TURN_IN + 26 && c.planNode !== pk) { c.planNode = pk; c.plan = this.pick(c, ahead); }
      if (c.curve) target = Math.min(target, c.curve.vmax); else if (c.planNode === pk && c.plan !== null && toNode > TURN_IN) target = Math.min(target, 4 + (toNode - TURN_IN) * .5);
      c.v += Math.max(-7 * dt, Math.min(2.4 * dt, target - c.v)); if (c.v < 0) c.v = 0;
      if (c.curve) {
        const q = c.curve; q.s += c.v * dt;
        if (q.s >= q.len) { c.curve = null; this.pos(c); }
        else { const b = bez(q.cv, q.s / q.len); c.lx = b[0]; c.lz = b[1]; c.lh = Math.atan2(b[2], b[3]); }
      } else {
        const prev = c.al; c.al += c.dir * c.v * dt;
        const node = Math.round((c.al + c.dir * TURN_IN) / CELL) * CELL, e = node - c.dir * TURN_IN, key = `${c.axis}:${c.rc}:${node}`;
        if ((prev - e) * (c.al - e) <= 0 && prev !== c.al && c.key !== key) { c.key = key; this.pos(c); this.turn(c, node); }
        if (!c.curve) this.pos(c);
      }
      const k = Math.exp(-dt * 2.6); c.ox *= k; c.oz *= k; c.oh *= k;
      // tunnelga tushadigan o'rta qator
      c.ly = !c.curve && c.axis === 'z' && c.rc === TUN.x && c.lane === 0 ? Math.min(.02, tunnelY(c.lz)) : .02;
      const R = c.o.root; R.position.set(c.lx + c.ox, c.ly, c.lz + c.oz); R.rotation.y = c.lh + c.oh;
      R.rotation.x = c.ly < -.01 ? -Math.atan((tunnelY(c.lz + c.dir) - tunnelY(c.lz - c.dir)) / 2) : 0;
      const dist = Math.hypot(c.lx - P.x, c.lz - P.z);
      R.visible = dist < this.far;
      if (R.visible && dist < 90) { for (const w of c.o.wheels) w.rotation.x += c.v * dt / c.o.wr; }
      const br = target < c.v - .5; if (br !== c.br) { c.br = br; c.o.setBrake(br); }
      if (dist > 300) this.place(c, P.x, P.z, 160, 270);
    }
    for (const c of cars) if (c.o.setLod && c.o.root.visible) c.o.setLod(lodNear(c.o));
  }
  // halqa yo'li / estakada bo'ylab yuradigan bot
  movePath(c, dt, P, target) {
    const Pt = c.path; target = Math.min(target, c.vcap || 30);
    c.v += Math.max(-7 * dt, Math.min(2.6 * dt, target - c.v)); if (c.v < 0) c.v = 0;
    c.s += c.v * dt;
    if (!Pt.closed && c.s >= Pt.len - .5) { c.s = 0; c.pi = 0; } // estakada oxiriga yetdi — boshidan
    pathAt(Pt, c.s, c);
    const R = c.o.root; R.position.set(c.lx, c.ly, c.lz); R.rotation.y = c.lh; R.rotation.x = c.lp;
    const dist = Math.hypot(c.lx - P.x, c.lz - P.z); R.visible = dist < this.far;
    if (R.visible && dist < 90) for (const w of c.o.wheels) w.rotation.x += c.v * dt / c.o.wr;
    const br = target < c.v - .5; if (br !== c.br) { c.br = br; c.o.setBrake(br); }
  }
}

// ---- piyodalar ----
const MATS = {}, BOXES = {};
const SKIN = [0xc99a75, 0xb5835e, 0xdcae8a, 0x9c6b4a];
const CLOTH = [0x2f5d8a, 0x8a2f3a, 0x3c6e47, 0xd9d4c6, 0x2b2b30, 0x6d4c8f, 0xc77d2a, 0x1f7a7a, 0x9b9b9b];
export function makePerson(seed = Math.random()) {
  const r = (() => { let s = seed * 1e9 | 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();
  const mat = c => MATS[c] || (MATS[c] = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .18 }));
  const g = new THREE.Group(), skin = mat(SKIN[r() * 4 | 0]), shirt = mat(CLOTH[r() * CLOTH.length | 0]), pants = mat(r() < .5 ? 0x22252b : CLOTH[r() * CLOTH.length | 0]);
  const female = r() < .45;
  const box = (w, h, d, m, x, y, z, p = g) => { const k = w + ',' + h + ',' + d; const b = new THREE.Mesh(BOXES[k] || (BOXES[k] = new THREE.BoxGeometry(w, h, d)), m); b.position.set(x, y, z); p.add(b); return b; };
  box(.5, .62, .28, shirt, 0, 1.16, 0); box(.26, .28, .26, skin, 0, 1.62, 0);
  if (female) { box(.3, .14, .3, mat(CLOTH[r() * CLOTH.length | 0]), 0, 1.78, -.01); box(.54, .5, .32, shirt, 0, .62, 0); }
  else if (r() < .35) { box(.29, .07, .29, mat(0x111111), 0, 1.79, 0); box(.3, .02, .3, mat(0xeeeeee), 0, 1.76, 0); } // do'ppi
  else box(.27, .07, .27, mat(0x1d1510), 0, 1.78, 0);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const lp = new THREE.Group(); lp.position.set(s * .13, .86, 0); g.add(lp); box(.18, .84, .2, pants, 0, -.42, 0, lp); legs.push(lp);
    const ap = new THREE.Group(); ap.position.set(s * .33, 1.42, 0); g.add(ap); box(.14, .62, .16, shirt, 0, -.29, 0, ap); arms.push(ap);
  }
  return { g, legs, arms, ph: r() * 6 };
}
export function animatePerson(p, dt, speed, wave = false, t = 0) {
  p.ph += dt * speed * 4.2; const s = Math.sin(p.ph) * Math.min(1, speed) * .6;
  p.legs[0].rotation.x = s; p.legs[1].rotation.x = -s;
  p.arms[0].rotation.x = -s; p.arms[1].rotation.x = wave ? 0 : s;
  p.arms[1].rotation.z = wave ? 2.7 + Math.sin(t * 9) * .3 : 0;
}

export class People {
  constructor(scene, blocks) { this.scene = scene; this.blocks = blocks; this.list = []; }
  setCount(n, P) {
    while (this.list.length > n) this.scene.remove(this.list.pop().p.g);
    while (this.list.length < n) { const p = makePerson(); this.scene.add(p.g); const it = { p, t: 0, b: null, sp: 1 + Math.random() * .7, dir: Math.random() < .5 ? 1 : -1, dodge: 0, dv: 0 }; this.list.push(it); this.place(it, P); }
  }
  place(it, P) {
    const near = this.blocks.filter(b => Math.abs(b.cx - P.x) < 220 && Math.abs(b.cz - P.z) < 220);
    it.b = (near.length ? near : this.blocks)[Math.random() * (near.length || this.blocks.length) | 0]; it.t = Math.random() * 288;
  }
  update(dt, P, t) {
    for (const it of this.list) {
      it.t = (it.t + it.dir * it.sp * dt + 288) % 288;
      const side = it.t / 72 | 0, s = it.t % 72 - 36, R = 35.8 - it.dodge;
      let x, z, hx, hz;
      if (side === 0) { x = s; z = -R; hx = 1; hz = 0; } else if (side === 1) { x = R; z = s; hx = 0; hz = 1; } else if (side === 2) { x = -s; z = R; hx = -1; hz = 0; } else { x = -R; z = -s; hx = 0; hz = -1; }
      x += it.b.cx; z += it.b.cz;
      const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz);
      if (d < 7 && Math.abs(P.speed) > 3) it.dv = 9; // mashinadan qochish
      it.dodge = Math.max(0, Math.min(5, it.dodge + (it.dv > 0 ? 10 : -1.5) * dt)); if (it.dv > 0) it.dv -= dt * 6;
      const g = it.p.g; g.visible = d < 140; if (!g.visible) { if (d > 260) this.place(it, P); continue; }
      g.position.set(x, .2 + (it.dv > 0 ? Math.abs(Math.sin(t * 12)) * .25 : 0), z); g.rotation.y = Math.atan2(hx * it.dir, hz * it.dir);
      animatePerson(it.p, dt, it.sp * (it.dv > 0 ? 2.5 : 1));
      if (d > 260) this.place(it, P);
    }
  }
}
