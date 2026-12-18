// TRAFFIC SHASHKI: cheksiz katta yo'l (halqa yo'li uslubida), mashinalar orasidan tez o'tib ochko yig'ish.
// O'yinchi +z yo'nalishda haydaydi. Yo'l 60 metrlik bo'laklardan yig'iladi va oldinga qayta qo'yiladi.
// Uzoqqa ketganda hamma narsa orqaga suriladi (floating origin), shuning uchun yo'l haqiqatan cheksiz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR_BY_ID, buildCar, disposeCar, modelCache, loadRes, randomPlate } from './cars.js';
import { weightedPool } from './life.js';
import { rng } from './city.js';

export const LANES = [-5.55, -1.85, 1.85, 5.55];      // bizning yo'nalish (4 qator)
const ONC = [-11.45, -15.15, -18.85, -22.55];         // qarama-qarshi yo'nalish
const CH = 60;                                        // bo'lak uzunligi
const EDGE_R = 7.25, EDGE_L = -7.25;                  // yo'l chetlari (o'ng: panjara, chap: beton ajratgich)
const PLACES = ['Chilonzor', 'Sergeli', 'Yunusobod', 'Tashkent City', 'Aeroport', 'Yashnobod', 'Olmazor', 'Qo\'yliq', 'Bodomzor', 'Mirobod', 'Uchtepa', 'Shayxontohur'];

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = true) { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export class Highway {
  constructor(scene, kit, mobile) {
    this.scene = scene; this.kit = kit; this.mobile = mobile;
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.r = rng(7071);
    this.cars = []; this.onc = []; this.pickups = []; this.chunks = [];
    this.pool = ['matiz'];
    this.buildMaterials();
    this.templates = []; for (let i = 0; i < 7; i++) this.templates.push(this.buildTemplate(i));
    const n = mobile ? 8 : 11;
    for (let i = 0; i < n; i++) { const c = new THREE.Group(); this.group.add(c); this.chunks.push(c); }
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(1600, 2400), new THREE.MeshStandardMaterial({ color: 0x0b0e11, roughness: 1 }));
    gr.rotation.x = -Math.PI / 2; gr.position.y = -.05; this.ground = gr; this.group.add(gr);
    this.nonMesh = null;
    loadRes('non', .12).then(m => { if (m) { this.nonMesh = m; for (const p of this.pickups) this.dressPickup(p); } });
  }
  setModels(ids) { this.pool = weightedPool(ids.length ? ids : ['matiz']); }

  // ---------- materiallar ----------
  buildMaterials() {
    const r = this.r;
    // 4 qatorli asfalt: chiziqlar 3 m, oraliq 9 m; teksturada 24 m
    const [c, g] = cv(512, 512); g.fillStyle = '#1f2125'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 12000; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${r() * .28})` : `rgba(255,255,255,${r() * .05})`; g.fillRect(r() * 512, r() * 512, 2, 2); }
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(r() * 512, 0, 30 + r() * 30, 512); } // g'ildirak izlari
    const px = m => (m + 7.4) / 14.8 * 512;
    g.fillStyle = '#e9e6dc';
    for (const x of [-3.7, 0, 3.7]) for (const y of [0, 256]) g.fillRect(px(x) - 3, y, 6, 64);
    g.fillRect(px(-7.1) - 4, 0, 8, 512); g.fillRect(px(7.1) - 4, 0, 8, 512);
    this.roadT = tex(c);
    const std = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o });
    this.M = {
      road: std({ map: this.roadT, roughness: .62, metalness: .05 }),
      conc: std({ color: 0x8d8c88 }), curb: std({ color: 0x6f6e6a }), walk: std({ color: 0x55575b }),
      grass: std({ color: 0x1d2a18 }), rail: std({ color: 0xaab2bb, metalness: .7, roughness: .35 }),
      pole: this.kit.lampM, head: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.5, 1.7), toneMapped: false }),
      trunk: std({ color: 0x3b2c20 }), crown: std({ color: 0x1c3418, roughness: 1 }),
      refl: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.2, .2), toneMapped: false }),
      sign: std({ color: 0x23262b, metalness: .6, roughness: .5 })
    };
    this.poolM = new THREE.MeshBasicMaterial({ map: this.kit.poolM.map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.7, 1.55, 1.35) });
  }
  signMat(i) {
    const [c, g] = cv(512, 192); g.fillStyle = '#0d4ea6'; g.fillRect(0, 0, 512, 192); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 172);
    g.fillStyle = '#fff'; g.font = '800 54px Montserrat, Arial'; g.textBaseline = 'middle';
    const a = PLACES[i % PLACES.length], b = PLACES[(i + 5) % PLACES.length];
    g.fillText(a, 34, 64); g.fillText(b, 34, 136);
    g.font = '700 40px Montserrat, Arial'; g.textAlign = 'right'; g.fillText((2 + i % 7) + ' km ↑', 478, 64); g.fillText('↗', 478, 136);
    return new THREE.MeshBasicMaterial({ map: tex(c, false), color: new THREE.Color(1.25, 1.25, 1.25), toneMapped: false });
  }

  // ---------- yo'l bo'lagi namunasi ----------
  buildTemplate(k) {
    const r = this.r, kit = this.kit, M = this.M, G = {}, add = (m, g) => (G[m] || (G[m] = [])).push(g);
    const box = (m, w, h, d, x, y, z) => add(m, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
    const z0 = 0, z1 = CH, zc = CH / 2;
    // asfalt: ikki tomon
    for (const cx of [0, -17]) { const p = new THREE.PlaneGeometry(14.8, CH); const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * CH / 24); p.rotateX(-Math.PI / 2); p.translate(cx, 0, zc); if (cx < 0) { p.rotateY(Math.PI); p.translate(-34, 0, CH); } add('road', p); }
    // o'rtadagi ajratgich: beton to'siq
    box('curb', 2.2, .18, CH, -8.5, 0, zc); box('conc', .55, .85, CH, -8.5, .18, zc); box('conc', .3, .25, CH, -8.5, 1.03, zc);
    // o'ng chet: bordyur, metall panjara (otboynik), yo'lak, maysa
    box('curb', .35, .2, CH, 7.6, 0, zc); box('walk', 6, .2, CH, 10.8, 0, zc); box('grass', 40, .1, CH, 33.8, 0, zc);
    box('rail', .08, .34, CH, 7.95, .5, zc);
    for (let z = 2; z < CH; z += 4) box('rail', .12, .7, .12, 8.05, 0, z);
    for (let z = 6; z < CH; z += 12) box('refl', .06, .12, .12, 7.9, .62, z);
    // chap chet (qarama-qarshi yo'l tashqarisi)
    box('curb', .35, .2, CH, -25.6, 0, zc); box('walk', 6, .2, CH, -28.8, 0, zc); box('grass', 40, .1, CH, -51.8, 0, zc);
    // ikki qanotli chiroqlar o'rtada (rasmdagidek), har 30 m
    const pools = [];
    for (const z of [15, 45]) {
      box('pole', .3, 11, .3, -8.5, 1.2, z);
      add('pole', new THREE.BoxGeometry(7.4, .12, .12).translate(-8.5, 12.1, z));
      add('pole', new THREE.CylinderGeometry(.18, .18, .4, 6).translate(-8.5, 12.1, z));
      for (const s of [-1, 1]) add('head', new THREE.BoxGeometry(1.1, .16, .42).translate(-8.5 + s * 3.75, 12.0, z));
      pools.push([-4.6, z], [-12.4, z]);
      // o'ng yo'lakda past chiroq
      box('pole', .14, 6, .14, 12.6, .2, z + 15); add('head', new THREE.BoxGeometry(.3, .5, .3).translate(12.6, 6.4, z + 15)); pools.push([12, z + 15, 8]);
    }
    // daraxtlar
    const trees = [];
    for (const side of [1, -1]) for (let z = 4; z < CH; z += 7 + r() * 5) {
      const x = side > 0 ? 15.5 + r() * 3 : -32.5 - r() * 3, s = .8 + r() * .5;
      add('trunk', new THREE.CylinderGeometry(.16 * s, .26 * s, 3.2 * s, 5).translate(x, 1.6 * s, z));
      add('crown', new THREE.IcosahedronGeometry(2.3 * s, 1).scale(1, 1.1, 1).translate(x, 4.8 * s, z));
      if (k % 3 === 0 || r() < .25) trees.push([x, z, s]);
    }
    // binolar: o'ngda va chapda (oq 9 qavatli uylar, ba'zan shisha minora)
    const bl = [];
    for (const side of [1, -1]) {
      let z = r() * 6;
      while (z < CH - 8) {
        const len = 18 + r() * 24, w = Math.min(len, CH - z - 2), cz = z + w / 2;
        const tall = r() < (k === 3 ? .7 : .15), kind = tall ? (r() < .5 ? 'glass' : 'dark') : r() < .75 ? 'white' : 'panel';
        const fl = tall ? 16 + (r() * 18 | 0) : r() < .7 ? 9 : 5 + (r() * 4 | 0), dep = tall ? Math.min(22, w) : 12, h = fl * 3.2;
        const x = side > 0 ? 24 + dep / 2 + r() * 6 : -42 - dep / 2 - r() * 6;
        add('f_' + kind, kit.boxGeo(dep, h, w, x, 0, cz));
        add('roof', new THREE.BoxGeometry(dep + .3, .35, w + .3).translate(x, h + .17, cz));
        if (kind === 'white' && fl >= 5) { const g = new THREE.BoxGeometry(dep + .12, 3.2, w + .12), uv = g.attributes.uv; for (let f = 0; f < 6; f++) { const fw = f < 2 ? w : dep; for (let i = 0; i < 4; i++) { const idx = f * 4 + i; if (f === 2 || f === 3) uv.setXY(idx, .01, .01); else uv.setXY(idx, uv.getX(idx) * fw / 28.8, uv.getY(idx)); } } g.translate(x, h - 1.6, cz); add('arch', g); }
        // pastki qavatda do'kon yozuvi (yo'lga qaragan)
        if (r() < .7) { const si = r() * kit.signs | 0, sw = Math.min(w * .7, 9), p = new THREE.PlaneGeometry(sw, sw / 4); p.rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2); p.translate(x - side * (dep / 2 + .12), 4.4, cz); add('sign' + si, p); }
        bl.push(1); z += w + 4 + r() * 10;
      }
    }
    // har ikkinchi namunada yo'l ko'rsatkichi (ko'k), bittasida piyoda ko'prigi
    let signM = null;
    if (k % 2 === 0) {
      for (const x of [-7.8, 7.8]) box('sign', .35, 7.2, .35, x, .2, 30);
      box('sign', 16.2, .5, .4, 0, 6.9, 30);
      signM = this.signMat(k);
    }
    if (k === 5) { // piyoda ko'prigi
      for (const x of [-27, -8.5, 9]) box('conc', .9, 6, .9, x, 0, 30);
      box('conc', 40, .7, 3.4, -9, 6, 30); box('rail', 40, 1.1, .08, -9, 6.7, 28.4); box('rail', 40, 1.1, .08, -9, 6.7, 31.6);
      add('head', new THREE.BoxGeometry(40, .12, .12).translate(-9, 6, 28.25));
    }
    const grp = new THREE.Group();
    const mats = { ...kit.mats, ...M };
    for (const m in G) { const mesh = new THREE.Mesh(mergeGeometries(G[m]), mats[m]); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); grp.add(mesh); }
    if (signM) { const p = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.8), signM); p.position.set(3.4, 8.7, 29.78); p.rotation.y = Math.PI; grp.add(p); const p2 = p.clone(); p2.position.x = -3.6; grp.add(p2); }
    // chiroq nuri dog'lari
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pl = mergeGeometries(pools.map(([x, z, s = 17]) => pg.clone().scale(s, 1, s * 1.25).translate(x, .04, z)));
    const pm = new THREE.Mesh(pl, this.poolM); pm.matrixAutoUpdate = false; pm.updateMatrix(); grp.add(pm);
    if (trees.length) grp.add(this.kit.fairy(trees));
    return grp;
  }
  fillChunk(c, i) {
    c.clear(); const n = this.templates.length, t = this.templates[(((i * 5 + (i * i) % 7) % n) + n) % n];
    for (const m of t.children) c.add(m.clone());
    c.userData.i = i; c.position.z = this.base + i * CH;
  }

  // ---------- poyga boshlash ----------
  start(P) {
    this.base = 0; this.dist = 0; this.shifted = 0;
    for (let i = 0; i < this.chunks.length; i++) this.fillChunk(this.chunks[i], i - 2);
    this.head = this.chunks.length - 3;
    // traffic
    const n = this.mobile ? 11 : 16, no = this.mobile ? 4 : 8;
    while (this.cars.length < n) this.cars.push(this.makeCar(false));
    while (this.onc.length < no) this.onc.push(this.makeCar(true));
    let z = P.z + 70;
    for (const c of this.cars) { this.spawn(c, z); z += 26 + Math.random() * 30; }
    for (const c of this.onc) this.spawn(c, P.z + 60 + Math.random() * 600);
    for (const p of this.pickups) this.group.remove(p.g); this.pickups = [];
    for (let i = 0; i < 4; i++) this.addPickup(P.z + 200 + i * 260);
    this.group.visible = true;
  }
  stop() { this.group.visible = false; }
  makeCar(onc) {
    const spec = CAR_BY_ID[this.pool[Math.random() * this.pool.length | 0]];
    const o = buildCar(spec, spec.colors[Math.random() * spec.colors.length | 0], randomPlate(), modelCache[spec.id + '@lod'] ? 'lod' : false);
    o.sign.visible = !onc && Math.random() < .15; this.group.add(o.root);
    return { spec, o, onc, lane: 0, x: 0, z: 0, v: 20, vt: 20, tx: 0, cd: 0, rel: 0, near: false, br: false, R: spec.W * .55 };
  }
  spawn(c, z) {
    if (c.onc) { c.lane = Math.random() * 4 | 0; c.x = c.tx = ONC[c.lane]; c.z = z; c.v = c.vt = (60 + Math.random() * 35) / 3.6; }
    else {
      for (let t = 0; t < 12; t++) { c.lane = Math.random() * 4 | 0; if (!this.cars.some(o => o !== c && o.lane === c.lane && Math.abs(o.z - z) < 16)) break; }
      c.x = c.tx = LANES[c.lane]; c.z = z;
      const lv = [92, 80, 68, 58][c.lane] + this.level() * 3; // chap qator tezroq
      c.vt = (lv + (Math.random() - .5) * 18) / 3.6; c.v = c.vt; c.near = false; c.rel = 1;
    }
    c.cd = 2 + Math.random() * 6;
  }
  level() { return Math.min(10, this.dist / 1500); }
  addPickup(z) {
    const g = new THREE.Group(); g.position.set(LANES[Math.random() * 4 | 0], .9, z); this.group.add(g);
    const p = { g, taken: false }; this.dressPickup(p); this.pickups.push(p);
  }
  dressPickup(p) {
    p.g.clear();
    if (this.nonMesh) { const m = this.nonMesh.clone(true); const s = .6 / Math.max(this.nonMesh.userData.size.x, .01); m.scale.setScalar(s); m.rotation.x = Math.PI / 2.4; p.g.add(m); }
    else p.g.add(new THREE.Mesh(new THREE.CylinderGeometry(.32, .3, .1, 20).rotateX(Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: 0xc98a3c, emissive: 0x3a2008 })));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.kit.poolM.map, color: new THREE.Color(2.2, 1.6, .6), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.scale.setScalar(2.6); p.g.add(glow);
  }

  // ---------- har kadr ----------
  // P: o'yinchi. cb: { nearMiss(gap), pickup(), } Qaytaradi: to'qnashgan mashina (yoki null)
  update(dt, P, t, cb) {
    // bo'laklarni oldinga ko'chirish
    for (const c of this.chunks) if (c.position.z + CH < P.z - 2 * CH) { this.head++; this.fillChunk(c, this.head); }
    this.ground.position.z = P.z;
    const lv = this.level();
    // bizning yo'nalishdagi mashinalar
    for (const c of this.cars) {
      let target = c.vt;
      for (const o of this.cars) { if (o === c || Math.abs(o.x - c.x) > 2.6) continue; const d = o.z - c.z; if (d > 0 && d < 26) target = Math.min(target, o.v - (26 - d) * .25); }
      { const d = P.z - c.z; if (Math.abs(P.x - c.x) < 2.4 && d > 0 && d < 22) target = Math.min(target, Math.max(0, P.speed - (22 - d) * .3)); }
      c.v += Math.max(-8 * dt, Math.min(2.5 * dt, target - c.v)); if (c.v < 0) c.v = 0;
      // qator almashtirish: oldinda sekin mashina bo'lsa yoki tasodifan
      c.cd -= dt;
      if (c.cd <= 0 && Math.abs(c.x - c.tx) < .1) {
        c.cd = 3 + Math.random() * (8 - lv * .5);
        if (Math.random() < .35 + lv * .04) {
          const nl = c.lane + (Math.random() < .5 ? -1 : 1);
          if (nl >= 0 && nl < 4 && !this.cars.some(o => o !== c && o.lane === nl && o.z - c.z > -12 && o.z - c.z < 22) && !(Math.abs(P.x - LANES[nl]) < 2.4 && P.z - c.z > -10 && P.z - c.z < 20)) { c.lane = nl; c.tx = LANES[nl]; }
        }
      }
      const dx = c.tx - c.x, lat = Math.sign(dx) * Math.min(Math.abs(dx), 1.9 * dt); c.x += lat; c.z += c.v * dt;
      const br = target < c.v - .4; if (br !== c.br) { c.br = br; c.o.setBrake(br); }
      const R = c.o.root; R.position.set(c.x, .02, c.z); R.rotation.y = Math.atan2(lat / Math.max(dt, 1e-4), Math.max(c.v, 2)) * .9;
      const d = c.z - P.z; R.visible = d < 520 && d > -60;
      if (R.visible && Math.abs(d) < 80) for (const w of c.o.wheels) w.rotation.x += c.v * dt / c.o.wr;
      // yaqin o'tish (shashki): o'yinchi mashinani quvib o'tdi
      const rel = c.z - P.z;
      if (c.rel > 0 && rel <= 0) {
        const gap = Math.abs(P.x - c.x) - (P.spec.W + c.spec.W) / 2;
        if (gap < 1.5 && gap > -.2) cb.nearMiss?.(Math.max(0, gap), c);
      }
      c.rel = rel;
      if (rel < -45 || rel > 700) this.spawn(c, P.z + 300 + Math.random() * 250 + Math.max(0, P.speed) * 2);
    }
    // qarama-qarshi yo'nalish (faqat ko'rinish uchun)
    for (const c of this.onc) {
      c.z -= c.v * dt; const R = c.o.root; R.position.set(c.x, .02, c.z); R.rotation.y = Math.PI;
      const d = c.z - P.z; R.visible = d < 520 && d > -60;
      if (R.visible && Math.abs(d) < 60) for (const w of c.o.wheels) w.rotation.x += c.v * dt / c.o.wr;
      if (d < -60) this.spawn(c, P.z + 450 + Math.random() * 350 + Math.max(0, P.speed) * 3);
    }
    // non (bonus)
    for (const p of this.pickups) {
      p.g.rotation.y = t * 2.4; p.g.position.y = .9 + Math.sin(t * 3 + p.g.position.z) * .12;
      if (!p.taken && Math.abs(p.g.position.z - P.z) < 2.2 && Math.abs(p.g.position.x - P.x) < 1.7) { p.taken = true; p.g.visible = false; cb.pickup?.(); }
      if (p.g.position.z < P.z - 30) { p.g.position.set(LANES[Math.random() * 4 | 0], .9, P.z + 700 + Math.random() * 500); p.taken = false; p.g.visible = true; }
    }
    // cheksiz yo'l: 2 km dan keyin hamma narsani orqaga suramiz
    if (P.z > 2000) this.shift(-2000, P);
  }
  shift(dz, P) {
    P.z += dz; this.base += dz; this.shifted -= dz;
    for (const c of this.chunks) c.position.z += dz;
    for (const c of [...this.cars, ...this.onc]) { c.z += dz; c.o.root.position.z += dz; }
    for (const p of this.pickups) p.g.position.z += dz;
    this.ground.position.z += dz;
    this.onShift?.(dz);
  }
  // o'yinchi doirasi (x,z,R) mashinalar bilan to'qnashuvi
  hit(P) {
    const fx = Math.sin(P.h), fz = Math.cos(P.h);
    for (const c of this.cars) {
      if (Math.abs(c.z - P.z) > 8 || Math.abs(c.x - P.x) > 4) continue;
      const R = P.spec.W * .5 + c.spec.W * .5, ox = Math.sin(c.o.root.rotation.y), oz = Math.cos(c.o.root.rotation.y);
      for (const a of [1, 0, -1]) for (const b of [1, 0, -1]) {
        const px = P.x + fx * P.spec.L * .3 * a, pz = P.z + fz * P.spec.L * .3 * a, qx = c.x + ox * c.spec.L * .3 * b, qz = c.z + oz * c.spec.L * .3 * b;
        const dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz);
        if (d < R * .98 && d > 1e-3) return { c, nx: dx / d, nz: dz / d, pen: R - d };
      }
    }
    return null;
  }
  clearCars() {
    for (const c of [...this.cars, ...this.onc]) { this.group.remove(c.o.root); disposeCar(c.o); }
    this.cars = []; this.onc = [];
  }
}
export const SK_EDGES = { L: EDGE_L, R: EDGE_R };
