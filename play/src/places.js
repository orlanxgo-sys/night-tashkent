// Kiriladigan joylar: kafe, choyxona, Besh Qozon, Seoul Mall, Milliy bank (NBU), teleminora restorani va garaj ichi.
// Har bir xona shahardan uzoqda (z = -1500) quriladi; eshikdan kirganda o'yinchi shu xonaga ko'chiriladi.
// Xona: { g, kind, name, w, d, spawn, exit, obs (to'siqlar), acts (harakatlar), npcs, light }
import * as THREE from 'three';
import { makePerson, animatePerson } from './life.js';
import { textMat } from './city.js';

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tx(c, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const std = (o) => new THREE.MeshStandardMaterial({ roughness: .8, ...o });
const glowM = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });

// ---- teksturalar ----
const TEX = {
  wood(c1 = '#6b4528', c2 = '#4e301a') { const [c, g] = cv(256, 256); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(0, i * 32, 256, 32); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 32, 256, 2); g.fillRect((i * 97) % 256, i * 32, 2, 32); } for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 30, 1); } return c; },
  tiles(a = '#e8e4dc', b = '#d7d2c8', n = 4, line = 'rgba(0,0,0,.18)') { const [c, g] = cv(256, 256), s = 256 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s); } g.strokeStyle = line; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 256); g.moveTo(0, i * s); g.lineTo(256, i * s); g.stroke(); } return c; },
  carpet() { const [c, g] = cv(256, 256); g.fillStyle = '#8e1a22'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#e0b04a'; g.lineWidth = 8; g.strokeRect(12, 12, 232, 232); g.strokeStyle = '#1d2e6b'; g.lineWidth = 6; g.strokeRect(28, 28, 200, 200);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.save(); g.translate(64 + i * 43, 64 + j * 43); g.rotate(Math.PI / 4); g.fillStyle = (i + j) % 2 ? '#e0b04a' : '#f2ead8'; g.fillRect(-9, -9, 18, 18); g.restore(); } return c; },
  ganch() { const [c, g] = cv(256, 128); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1b6fa8'; g.fillRect(0, 96, 256, 32); g.fillStyle = '#e8c35a'; g.fillRect(0, 92, 256, 4);
    for (let i = 0; i < 8; i++) { g.save(); g.translate(16 + i * 32, 112); g.rotate(Math.PI / 4); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(-7, -7, 14, 14); g.restore(); }
    g.strokeStyle = 'rgba(160,130,80,.5)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(32 + i * 64, 70, 26, Math.PI, 0); g.stroke(); } return c; },
  metal() { const [c, g] = cv(128, 128); g.fillStyle = '#4a5260'; g.fillRect(0, 0, 128, 128); for (let x = 0; x < 128; x += 16) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x, 0, 7, 128); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 8, 0, 3, 128); } return c; },
  epoxy() { const [c, g] = cv(512, 512); g.fillStyle = '#3a3f47'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); } g.fillStyle = '#e2b630'; g.fillRect(0, 250, 512, 10); for (let x = 0; x < 512; x += 64) g.fillRect(x, 120, 34, 8); return c; },
  brick() { const [c, g] = cv(256, 128); g.fillStyle = '#5b3326'; g.fillRect(0, 0, 256, 128); for (let y = 0; y < 128; y += 16) for (let x = (y / 16 % 2) * 16; x < 256; x += 32) { g.fillStyle = `hsl(${12 + Math.random() * 8},${35 + Math.random() * 10}%,${26 + Math.random() * 8}%)`; g.fillRect(x + 1, y + 1, 30, 14); } return c; },
  board(lines, title, col = '#ffd98a') { const [c, g] = cv(512, 384); g.fillStyle = '#16120f'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#6b4a2a'; g.lineWidth = 12; g.strokeRect(6, 6, 500, 372);
    g.fillStyle = col; g.font = '900 44px Arial'; g.textAlign = 'center'; g.fillText(title, 256, 64); g.font = '600 30px Arial'; g.textAlign = 'left';
    lines.forEach((l, i) => { g.fillStyle = '#f2ece0'; g.fillText(l[0], 36, 124 + i * 48); g.textAlign = 'right'; g.fillStyle = col; g.fillText(l[1], 476, 124 + i * 48); g.textAlign = 'left'; }); return c; },
  shopfront(hue) { const [c, g] = cv(256, 128); const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, `hsl(${hue},40%,82%)`); gr.addColorStop(1, `hsl(${hue},35%,55%)`); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 26; i++) { g.fillStyle = `hsla(${(hue + Math.random() * 80) % 360},55%,${35 + Math.random() * 30}%,.9)`; g.fillRect(10 + Math.random() * 236, 40 + Math.random() * 70, 8 + Math.random() * 18, 10 + Math.random() * 30); }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 30, 256, 3); g.fillStyle = 'rgba(20,20,26,.9)'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 4, 128); return c; }
};

export function buildPlaces(scene) {
  const all = new THREE.Group(); scene.add(all);
  const rooms = {};
  let slot = 0;
  function room(kind, name, w, d, h, { wall, floor, ceil = std({ color: 0x1a1a1e }), li = 40 }) {
    const g = new THREE.Group(); g.position.set(-300 + slot++ * 90, 0, -1500); g.visible = false; all.add(g);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), [wall, wall, ceil, floor, wall, wall].map(m => { m = m.clone(); m.side = THREE.BackSide; return m; }));
    box.material[3] = floor.clone(); box.material[3].side = THREE.BackSide; g.add(box);
    const R = { kind, name, g, w, d, h, obs: [], acts: [], npcs: [], li,
      spawn: { x: 0, z: d / 2 - 3.2, h: Math.PI }, exit: { x: 0, z: d / 2 - .7 },
      lights: [[-w / 4, h - .6, 0], [w / 4, h - .6, -d / 5]] };
    // kirish eshigi (ichkaridan): yorug' romli eshik
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.9), glowM(1.6, 1.25, .8)); dm.position.set(0, 1.45, d / 2 - .02); dm.rotation.y = Math.PI; g.add(dm);
    const ex = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .4), textMat('CHIQISH', '#58ff8a', { w: 512, h: 160, k: 1.6 })); ex.position.set(0, 3.15, d / 2 - .03); ex.rotation.y = Math.PI; g.add(ex);
    rooms[kind] = R; return R;
  }
  // xona ichidagi buyumlar (mahalliy koordinatalarda), to'siq sifatida ham qo'shiladi
  const put = (R, geo, m, x, y, z, solid = false, ry = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; R.g.add(o);
    if (solid) { geo.computeBoundingBox(); const b = geo.boundingBox, c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = (b.max.x - b.min.x) / 2, hz = (b.max.z - b.min.z) / 2, ex = hx * c + hz * s, ez = hx * s + hz * c;
      R.obs.push({ b: 1, x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez }); }
    return o;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  const Cy = (r1, r2, h, n = 20) => new THREE.CylinderGeometry(r1, r2, h, n).translate(0, h / 2, 0);
  const npc = (R, x, z, h, { sit = false, seed = Math.random(), walk = null } = {}) => {
    const p = makePerson(seed); p.g.position.set(x, sit ? -.36 : 0, z); p.g.rotation.y = h; R.g.add(p.g);
    if (sit) { for (const l of p.legs) l.rotation.x = -1.45; }
    R.npcs.push({ p, sit, walk, t: Math.random() * 10 }); if (!walk) R.obs.push({ x, z, r: .35 });
    return p;
  };
  const lamp = (R, x, z, col = [2.6, 1.9, 1.1], y = R.h) => { put(R, new THREE.CylinderGeometry(.01, .01, .8, 4).translate(0, -.4, 0), std({ color: 0x111111 }), x, y, z); put(R, new THREE.SphereGeometry(.16, 12, 8), glowM(...col), x, y - .85, z); };
  const chair = (R, x, z, ry, m) => { put(R, B(.42, .45, .42), m, x, 0, z, false, ry); put(R, new THREE.BoxGeometry(.42, .5, .06).translate(0, .7, -.18), m, x, 0, z, false, ry); };

  // ---- KAFE ----
  {
    const R = room('cafe', 'Kafe "Anhor"', 16, 12, 4.2, { wall: std({ map: tx(TEX.brick(), 4, 2), emissive: 0xffffff, emissiveMap: tx(TEX.brick(), 4, 2), emissiveIntensity: .25 }), floor: std({ map: tx(TEX.wood(), 4, 3), roughness: .6 }), li: 26 });
    const dark = std({ color: 0x2b1d14 }), marble = std({ color: 0xe9e4da, roughness: .3 }), steel = std({ color: 0xb8c0c8, metalness: .8, roughness: .3 });
    put(R, B(8, 1.05, .9), dark, 2, 0, -4.4, true); put(R, B(8.1, .06, 1), marble, 2, 1.05, -4.4);
    put(R, B(.9, .55, .5), steel, 4.4, 1.11, -4.5); put(R, B(.5, .6, .4), std({ color: 0x1a1a1a }), 3.4, 1.11, -4.5);
    for (let i = 0; i < 5; i++) put(R, Cy(.05, .04, .12, 10), std({ color: 0xf4f4f0 }), .2 + i * .22, 1.11, -4.2);
    const menu = put(R, new THREE.PlaneGeometry(3.4, 2.5), new THREE.MeshBasicMaterial({ map: tx(TEX.board([['Espresso', '12 000'], ['Kapuchino', '18 000'], ['Latte', '20 000'], ['Choy (ko\'k)', '8 000'], ['Medovik', '22 000']], 'KOFE MENYU')), toneMapped: false, color: new THREE.Color(1.2, 1.2, 1.2) }), 2, 2.6, -5.95);
    menu.material.map.repeat.set(1, 1);
    const neon = put(R, new THREE.PlaneGeometry(4.4, 1.1), textMat('NIGHT TASHKENT', '#ff6ec7', { bg: null, frame: false, k: 2 }), -7.95, 2.6, 0, false, Math.PI / 2);
    const wood = std({ color: 0x5a3b24 });
    for (const [x, z] of [[-5, -2], [-5, 2.4], [-1.5, 0], [-1.5, 3.6], [2.5, 1.4]]) {
      put(R, Cy(.04, .04, .72, 8), steel, x, 0, z); put(R, Cy(.48, .48, .05, 24), marble, x, .72, z); R.obs.push({ x, z, r: .55 });
      chair(R, x - .8, z, Math.PI / 2, wood); chair(R, x + .8, z, -Math.PI / 2, wood); lamp(R, x, z);
    }
    for (const [x, z] of [[-7.4, -5.4], [7.4, -5.4], [7.4, 5.4]]) { put(R, Cy(.25, .2, .5), std({ color: 0x3a2a22 }), x, 0, z, true); put(R, new THREE.IcosahedronGeometry(.45, 1), std({ color: 0x2e6b32 }), x, .9, z); }
    npc(R, 2, -5.3, 0, { seed: .31 }); npc(R, -5.8, -2, Math.PI / 2, { sit: true, seed: .77 }); npc(R, -.7, 0, -Math.PI / 2, { sit: true, seed: .52 }); npc(R, 3.3, 1.4, -Math.PI / 2, { sit: true, seed: .14 });
    R.acts.push({ x: 2, z: -3.4, r: 1.6, label: 'Kapuchino olish · 18 000', price: 18000, msg: ['Kapuchino tayyor!', 'Issiq qahva kayfiyatni ko\'tardi'] });
    R.lights = [[-3, 3.4, 0], [3, 3.4, -2]];
  }
  // ---- OSH MARKAZI ----
  {
    const R = room('rest', 'Choyxona "Navro\'z"', 22, 16, 4.6, { wall: std({ map: tx(TEX.ganch(), 6, 1), emissive: 0xffffff, emissiveMap: tx(TEX.ganch(), 6, 1), emissiveIntensity: .28 }), floor: std({ map: tx(TEX.tiles('#a35a35', '#8e4b2b', 4), 6, 4), roughness: .7 }), li: 34 });
    const black = std({ color: 0x151515, metalness: .6, roughness: .4 }), gold = std({ color: 0xd8a93e, metalness: .8, roughness: .3, emissive: 0x3a2808 }), wood = std({ color: 0x6b4426 });
    put(R, B(3.6, .8, 3.6), std({ color: 0xd8cdb8 }), 0, 0, -6, true);
    put(R, new THREE.SphereGeometry(1.4, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 1.35, 0), black, 0, 0, -6);
    put(R, new THREE.TorusGeometry(1.4, .07, 8, 32).rotateX(Math.PI / 2), gold, 0, 1.35, -6);
    put(R, new THREE.CircleGeometry(1.33, 24).rotateX(-Math.PI / 2), std({ color: 0xd99a3c, emissive: 0x5a3208, roughness: .9 }), 0, 1.2, -6);
    const carpetM = std({ map: tx(TEX.carpet()), roughness: .95 });
    for (const [x, z] of [[-7, -3], [7, -3], [-7, 3.5], [7, 3.5], [-2.6, 3.5], [2.6, 3.5]]) {
      put(R, B(3.2, .45, 3.2), wood, x, 0, z, true); put(R, new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), carpetM, x, .46, z);
      put(R, B(1.1, .3, 1.1), std({ color: 0x4a2d18 }), x, .46, z); put(R, Cy(.25, .2, .08, 16), std({ color: 0xf0ece4 }), x, .76, z);
      put(R, new THREE.SphereGeometry(.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xe3a548, emissive: 0x4a2a08 }), x, .78, z);
      lamp(R, x, z, [2.6, 1.7, .8]);
    }
    npc(R, 1.8, -6, -Math.PI / 2, { seed: .2 }); // oshpaz
    const sitOn = (x, z, h, seed) => { const p = npc(R, x, z, h, { sit: true, seed }); p.g.position.y = .1; };
    sitOn(-7.8, -3, Math.PI / 2, .61); sitOn(-6.2, -3, -Math.PI / 2, .44); sitOn(7, 4.4, Math.PI, .9); sitOn(-2.6, 2.6, 0, .05);
    put(R, new THREE.PlaneGeometry(6, 1.4), textMat('CHOYXONA', '#ffb347', { bg: 'rgba(30,14,4,.85)' }), 0, 3.5, -7.95);
    R.acts.push({ x: 0, z: -3.6, r: 1.8, label: "Lag'mon buyurtma qilish · 30 000", price: 30000, msg: ["Lag'mon keldi!", 'Choyxona — choy, lagmon, suhbat'] });
    R.acts.push({ x: -7, z: 1.4, r: 1.6, label: "Ko'k choy · 6 000", price: 6000, msg: ['Choy damlandi', 'Bir piyola ko\'k choy'] });
    R.lights = [[-5, 4, 0], [5, 4, -3]];
  }
  // ---- SEOUL MALL ----
  {
    const R = room('mall', 'Seoul Mall', 40, 30, 11, { wall: std({ color: 0xd9d6d0, emissive: 0x2a2a2e }), floor: std({ map: tx(TEX.tiles('#f2f0ec', '#e2dfd8', 2, 'rgba(0,0,0,.08)'), 10, 8), roughness: .18, metalness: .1 }), ceil: std({ color: 0x2a2c32 }), li: 80 });
    const names = [['KIYIM-KECHAK', 330, '#ff5fa2'], ['TELEFONLAR', 210, '#4ae0ff'], ['KOSMETIKA', 300, '#ffb3e6'], ["O'YINCHOQLAR", 40, '#ffd54a'], ['POYABZAL', 20, '#ff9a4a'], ['KITOBLAR', 120, '#a3ff6a']];
    names.forEach(([n, hue, col], i) => {
      const side = i < 3 ? -1 : 1, z = -10 + (i % 3) * 9, x = side * 19.95;
      const f = put(R, new THREE.PlaneGeometry(7.6, 3.6), new THREE.MeshBasicMaterial({ map: tx(TEX.shopfront(hue)), toneMapped: false, color: new THREE.Color(1.1, 1.1, 1.1) }), x, 1.9, z, false, side < 0 ? Math.PI / 2 : -Math.PI / 2);
      put(R, new THREE.PlaneGeometry(6.4, 1), textMat(n, col, { k: 1.8 }), x - side * .02, 4.3, z, false, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    });
    // food court (orqa devor)
    put(R, B(14, 1.1, 1.2), std({ color: 0x2a2a30 }), 0, 0, -13.8, true);
    put(R, new THREE.PlaneGeometry(10, 1.6), textMat('FOOD COURT', '#ffcf4a', { k: 1.8 }), 0, 4.2, -14.95);
    put(R, new THREE.PlaneGeometry(6, 4.4), new THREE.MeshBasicMaterial({ map: tx(TEX.board([['Lavash', '28 000'], ['Burger', '32 000'], ['Somsa', '9 000'], ['Kola', '8 000'], ['Muzqaymoq', '12 000']], 'MENYU', '#ffcf4a')), toneMapped: false }), -9.5, 2.8, -14.95);
    // ikkinchi qavat galereyasi va eskalator
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: .25, roughness: .1 });
    for (const s of [-1, 1]) { put(R, B(4, .4, 30), std({ color: 0xcfcbc4 }), s * 18, 5, 0); put(R, B(.06, 1, 30), glass, s * 16, 5.4, 0); }
    const esc = put(R, new THREE.BoxGeometry(2, .5, 11).translate(0, 0, 0), std({ color: 0x8a9098, metalness: .6, roughness: .35 }), -14.9, 2.55, 4); esc.rotation.x = .43; R.obs.push({ b: 1, x0: -15.9, x1: -13.9, z0: -1.4, z1: 9.6 });
    for (const sx of [-1, 1]) { const rl = put(R, new THREE.BoxGeometry(.08, .9, 12.1), glass, -14.9 + sx * 1.02, 3.1, 4); rl.rotation.x = .43; }
    // markaz: favvora va daraxtlar
    put(R, Cy(3, 3.2, .6, 32), std({ color: 0xbfbab0 }), 0, 0, 1, true);
    put(R, new THREE.CircleGeometry(2.8, 32).rotateX(-Math.PI / 2), std({ color: 0x1c5a7a, emissive: 0x0a3a55, metalness: .6, roughness: .1 }), 0, .61, 1);
    put(R, new THREE.CylinderGeometry(.15, .9, 2.2, 12, 1, true).translate(0, 1.7, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 1.6, 2.2), transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0, 1);
    for (const [x, z] of [[-6, -6], [6, -6], [6, 8], [-4, 11]]) { put(R, Cy(.5, .45, .8), std({ color: 0x3b3b40 }), x, 0, z, true); put(R, new THREE.IcosahedronGeometry(1, 1), std({ color: 0x2f7a3a }), x, 1.8, z); }
    for (let i = 0; i < 6; i++) put(R, new THREE.BoxGeometry(30, .12, .5), glowM(2.4, 2.3, 2.1), 0, 10.9, -12 + i * 5);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; npc(R, Math.sin(a) * 7, 1 + Math.cos(a) * 7, a + Math.PI / 2, { seed: i * .13, walk: { r: 7 + (i % 3), a, sp: .18 + (i % 3) * .04 } }); }
    for (const x of [-4, 0, 4]) npc(R, x, -14.8, 0, { seed: .4 + x * .01 });
    R.acts.push({ x: 0, z: -12.2, r: 2.2, label: 'Lavash olish · 28 000', price: 28000, msg: ['Lavash tayyor!', 'Food court — Seoul Mall'] });
    R.acts.push({ x: -18.6, z: -1, r: 1.8, label: 'Telefon g\'ilofi · 45 000', price: 45000, msg: ['Yangi g\'ilof!', 'Telefonlar do\'koni'] });
    R.acts.push({ x: 18.6, z: -10, r: 1.8, label: 'Krossovka · 350 000', price: 350000, msg: ['Yangi krossovka!', 'Poyabzal do\'koni'] });
    R.lights = [[-10, 9, -4], [10, 9, 4]];
  }
  // ---- MILLIY BANK (NBU) ----
  {
    const R = room('bank', 'Milliy bank (NBU)', 24, 18, 7, { wall: std({ color: 0xeceff3, emissive: 0x30343a }), floor: std({ map: tx(TEX.tiles('#59606c', '#474d58', 2, 'rgba(255,255,255,.15)'), 8, 6), roughness: .2, metalness: .1 }), li: 55 });
    put(R, B(16, 6.5, .3), std({ color: 0x0d3c8a, emissive: 0x08204a }), 0, 0, -8.8);
    put(R, new THREE.PlaneGeometry(8, 3), textMat('NBU', '#8fd0ff', { w: 512, h: 192, bg: null, frame: false, k: 2 }), 0, 4.4, -8.6);
    put(R, new THREE.PlaneGeometry(9, .8), textMat("O'ZBEKISTON MILLIY BANKI", '#ffffff', { w: 1024, h: 128, bg: null, frame: false, k: 1.4 }), 0, 2.7, -8.6);
    put(R, B(12, 1.1, .9), std({ color: 0xf2f2f2, roughness: .3 }), 0, 0, -6, true); put(R, B(12.1, .05, 1), std({ color: 0x0d3c8a }), 0, 1.1, -6);
    for (const x of [-4, 0, 4]) { npc(R, x, -7, 0, { seed: .2 + x * .03 }); put(R, B(.5, .35, .05), glowM(.5, 1.2, 2.4), x, 1.15, -6.3); }
    for (const z of [-3, 0, 3]) { put(R, B(.9, 1.8, .7), std({ color: 0x2c3138, metalness: .5 }), 11.4, 0, z, true); put(R, new THREE.PlaneGeometry(.5, .4), glowM(.4, 1.4, 2.6), 11.04, 1.35, z, false, -Math.PI / 2); }
    for (let i = 0; i < 5; i++) chair(R, -9 + i * 1, 4, Math.PI, std({ color: 0x0d3c8a }));
    npc(R, -9, 4, Math.PI, { sit: true, seed: .66 }); npc(R, -6, 4, Math.PI, { sit: true, seed: .27 });
    put(R, new THREE.PlaneGeometry(2.4, .9), textMat('NAVBAT  A-047', '#ff5a4e', { w: 512, h: 192, k: 1.6 }), -11.95, 3.2, 0, false, Math.PI / 2);
    for (let i = 0; i < 4; i++) put(R, new THREE.BoxGeometry(18, .1, .4), glowM(2.4, 2.4, 2.5), 0, 6.9, -6 + i * 4);
    R.acts.push({ x: 10.2, z: 0, r: 1.6, label: 'Bankomat: balansni ko\'rish', atm: true });
    R.acts.push({ x: 0, z: -4.6, r: 1.8, label: 'Kassaga murojaat', msg: ['Xush kelibsiz!', 'Milliy bank — har doim siz bilan'] });
    R.lights = [[-6, 6, -2], [6, 6, 2]];
  }

  // ---- BESH QOZON: 5 ta ulkan qozon, uzun stollar, ko'p mehmon ----
  {
    const R = room('beshqozon', 'Besh Qozon — osh markazi', 34, 24, 7.5, { wall: std({ map: tx(TEX.ganch(), 9, 1), emissive: 0xffffff, emissiveMap: tx(TEX.ganch(), 9, 1), emissiveIntensity: .3 }), floor: std({ map: tx(TEX.tiles('#b9885a', '#a2744a', 4), 8, 6), roughness: .7 }), li: 60 });
    const black = std({ color: 0x151515, metalness: .6, roughness: .4 }), gold = std({ color: 0xd8a93e, metalness: .8, roughness: .3, emissive: 0x3a2808 }), fire = glowM(3, 1.2, .2);
    const flames = [];
    for (let i = 0; i < 5; i++) {
      const x = -12 + i * 6, z = -9.2;
      put(R, Cy(2.3, 2.5, 1.1, 24), std({ color: 0xd8cdb8 }), x, 0, z, true);
      put(R, new THREE.SphereGeometry(2, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 1.95, 0), black, x, 0, z);
      put(R, new THREE.TorusGeometry(2, .09, 8, 32).rotateX(Math.PI / 2), gold, x, 1.95, z);
      put(R, new THREE.CircleGeometry(1.93, 24).rotateX(-Math.PI / 2), std({ color: 0xd99a3c, emissive: 0x6a3a08, roughness: .9 }), x, 1.8, z);
      flames.push(put(R, new THREE.BoxGeometry(1.6, .4, .1), fire, x, .45, z + 2.45));
      npc(R, x + 1.6, z + 2.2, Math.PI, { seed: .1 + i * .17 }); // oshpazlar
    }
    R.anim = t => flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 9 + i * 1.7) * .35; });
    put(R, new THREE.PlaneGeometry(12, 2.4), textMat('BESH QOZON', '#ffb347', { bg: 'rgba(30,14,4,.88)' }), 0, 5.6, -11.95);
    put(R, new THREE.PlaneGeometry(5, 3.8), new THREE.MeshBasicMaterial({ map: tx(TEX.board([['Osh (to\'y oshi)', '40 000'], ['Choy', '5 000'], ['Non', '4 000'], ['Achchiq-chuchuk', '8 000'], ['Kompot', '7 000']], 'MENYU', '#ffb347')), toneMapped: false }), -14.5, 3, -11.95);
    const wood = std({ color: 0x6b4426 }), cloth = std({ color: 0xf2ece0, roughness: .9 });
    for (const x of [-11, -3.7, 3.7, 11]) for (const z of [-1, 6]) {
      put(R, B(2.2, .76, 5.4), wood, x, 0, z, true); put(R, B(2.3, .03, 5.5), cloth, x, .76, z);
      for (let k = -2; k <= 2; k++) put(R, new THREE.SphereGeometry(.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xe3a548, emissive: 0x4a2a08 }), x, .8, z + k * 1);
      for (const sd of [-1, 1]) put(R, B(.5, .45, 5.2), std({ color: 0x4a2d18 }), x + sd * 1.5, 0, z);
      lamp(R, x, z, [2.6, 1.7, .8]);
    }
    let sd = .3; for (const x of [-11, -3.7, 3.7, 11]) for (const z of [-1, 6]) { if ((x + z) % 2) continue; npc(R, x - 1.5, z - 1, Math.PI / 2, { sit: true, seed: sd += .07 }); npc(R, x + 1.5, z + 1, -Math.PI / 2, { sit: true, seed: sd += .07 }); }
    R.acts.push({ x: 0, z: -5.6, r: 2.2, label: 'Osh buyurtma qilish · 40 000', price: 40000, msg: ['To\'y oshi keldi!', 'Besh Qozon — Toshkentning mashhur oshi'] });
    R.acts.push({ x: -14.5, z: -9.8, r: 1.8, label: 'Choy · 5 000', price: 5000, msg: ['Choy keldi', 'Oshdan keyin ko\'k choy'] });
    R.lights = [[-8, 6.8, -3], [8, 6.8, 3]];
  }
  // ---- TELEMINORA: "Koinot" restorani ~100 m balandlikda. Shahar shisha devor ortidan ko'rinib turadi ----
  // Bu xona boshqalardan farqli: shaharning o'zida, minora ustida turadi (keepCity) va dumaloq (round).
  {
    const Y = 100, RAD = 13, H = 4.2, CORE = 2.6;
    const g = new THREE.Group(); g.position.set(250, Y, -250); g.visible = false; all.add(g);
    const R = { kind: 'tower', name: 'Teleminora · "Koinot" restorani', g, w: RAD * 2, d: RAD * 2, h: H, round: RAD, core: CORE, keepCity: true, minMoney: 3000000,
      obs: [], acts: [], npcs: [], li: 22, spawn: { x: 0, z: CORE + 1.4, h: 0 }, exit: { x: 0, z: CORE + .6 }, lights: [[-6, H - .4, 0], [6, H - .4, 0]] };
    rooms.tower = R;
    const carpetT = (() => { const [c, x] = cv(256, 256); x.fillStyle = '#2a0f18'; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(214,170,90,.35)'; x.lineWidth = 2; for (let i = 0; i < 256; i += 32) { x.beginPath(); x.arc(128, 128, i, 0, 7); x.stroke(); } return tx(c); })();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(RAD, 48).rotateX(-Math.PI / 2), std({ map: carpetT, roughness: .9 })); g.add(floor);
    const under = new THREE.Mesh(new THREE.CylinderGeometry(RAD + .4, RAD - 3, 3, 48), std({ color: 0x8a939e, metalness: .6, roughness: .35, emissive: 0x10141a })); under.position.y = -1.55; g.add(under);
    const ceil = new THREE.Mesh(new THREE.CylinderGeometry(RAD + .4, RAD + .4, .4, 48), std({ color: 0x1a1d24, metalness: .5 })); ceil.position.y = H + .2; g.add(ceil);
    const ringL = new THREE.Mesh(new THREE.TorusGeometry(RAD - 1, .06, 6, 64).rotateX(Math.PI / 2), glowM(2.6, 2.2, 1.6)); ringL.position.y = H - .05; g.add(ringL);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(RAD, RAD, H, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fc8ff, transparent: true, opacity: .14, roughness: .05, metalness: .3, side: THREE.DoubleSide, depthWrite: false })); glass.position.y = H / 2; g.add(glass);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(.12, H, .12), std({ color: 0x2a2e36, metalness: .7 })); m.position.set(Math.sin(a) * RAD, H / 2, Math.cos(a) * RAD); g.add(m); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(RAD - .25, .04, 6, 64).rotateX(Math.PI / 2), std({ color: 0xd8a93e, metalness: .8, roughness: .3 })); rail.position.y = .95; g.add(rail);
    // markaz: lift shaxtasi
    const core = new THREE.Mesh(new THREE.CylinderGeometry(CORE, CORE, H, 32), std({ color: 0x3a3f48, metalness: .6, roughness: .3, emissive: 0x0c0f14 })); core.position.y = H / 2; g.add(core);
    const ld = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.5), std({ color: 0xb9bec6, metalness: .9, roughness: .25, emissive: 0x3a342a })); ld.position.set(0, 1.25, CORE + .02); g.add(ld);
    const ls = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .45), textMat('LIFT · PASTGA', '#58ff8a', { w: 512, h: 144, k: 1.5 })); ls.position.set(0, 2.85, CORE + .03); g.add(ls);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .8), textMat('KOINOT', '#ffd27a', { w: 512, h: 128, bg: null, frame: false, k: 1.6 })); logo.position.set(0, 3.5, -CORE - .03); logo.rotation.y = Math.PI; g.add(logo);
    // stollar deraza bo'ylab: oq dasturxon, shamlar
    const clothM = std({ color: 0xf6f2ea, roughness: .85 }), chairM = std({ color: 0x5a1a26 }), candle = glowM(3, 2, .9);
    const tables = [];
    for (let i = 0; i < 12; i++) {
      const a = (i + .5) / 12 * Math.PI * 2, d = RAD - 2.4, x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (Math.abs(x) < 2.2 && z > 0) continue; // lift oldi bo'sh
      const tb = new THREE.Mesh(Cy(.7, .7, .76, 24), clothM); tb.position.set(x, 0, z); g.add(tb); R.obs.push({ x, z, r: .85 }); tables.push([x, z, a]);
      const cd = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), candle); cd.position.set(x, .86, z); g.add(cd);
      for (const sd of [-1, 1]) { const cx = x + Math.cos(a) * sd * 1.05, cz = z - Math.sin(a) * sd * 1.05, ch = new THREE.Mesh(B(.48, .5, .48), chairM); ch.position.set(cx, 0, cz); g.add(ch); }
    }
    // boy mehmonlar va ofitsiant
    tables.forEach(([x, z, a], i) => { if (i % 3 === 2) return; const sd = i % 2 ? 1 : -1, p = makePerson(.21 + i * .09); p.g.position.set(x + Math.cos(a) * sd * 1.05, -.36, z - Math.sin(a) * sd * 1.05); p.g.rotation.y = a + Math.PI / 2 * -sd + Math.PI; for (const l of p.legs) l.rotation.x = -1.45; g.add(p.g); R.npcs.push({ p, sit: true, t: i }); });
    { const p = makePerson(.83); g.add(p.g); R.npcs.push({ p, sit: false, walk: { r: RAD - 4.6, a: 0, sp: .12, cx: 0, cz: 0 }, t: 0 }); }
    R.acts.push({ x: -4.5, z: -5.2, r: 2.4, label: "Ko'k choy · 150 000", price: 150000, msg: ['Choy keltirildi', '100 metr balandlikda, shahar ustida choy'] });
    R.acts.push({ x: 4.5, z: -5.2, r: 2.4, label: 'Steyk va desert · 450 000', price: 450000, msg: ['Ishtahangiz chog\' bo\'lsin!', '"Koinot" — shaharning eng qimmat restorani'] });
    R.acts.push({ x: 0, z: -RAD + 2.2, r: 2, label: 'Shaharga qarash', msg: ['Toshkent tunda', 'Pastda — butun shahar chiroqlari'] });
  }

  function update(dt, t, R) {
    if (!R) return;
    R.anim?.(t);
    for (const n of R.npcs) {
      n.t += dt;
      if (n.walk) { const w = n.walk; w.a += dt * w.sp; const x = Math.sin(w.a) * w.r, z = (w.cz ?? 1) + Math.cos(w.a) * w.r; n.p.g.position.set(x, 0, z); n.p.g.rotation.y = w.a + Math.PI / 2; animatePerson(n.p, dt, 1); }
      else if (!n.sit) { n.p.arms[1].rotation.x = Math.sin(n.t * 1.3) * .25; }
    }
  }
  return { rooms, update };
}

// Garaj ichi: ko'rgazma maydonchasi atrofida devorlar, chiroq chiziqlari, asboblar
export function buildGarageRoom(parent) {
  const g = new THREE.Group(); parent.add(g);
  const W = 36, D = 36, H = 11;
  const wall = std({ map: tx(TEX.metal(), 8, 2), emissive: 0xffffff, emissiveMap: tx(TEX.metal(), 8, 2), emissiveIntensity: .18, metalness: .4, roughness: .55 });
  const floor = std({ map: tx(TEX.epoxy(), 3, 3), roughness: .25, metalness: .2 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, D).translate(0, H / 2 - .02, 0), [wall, wall, std({ color: 0x15171b }), floor, wall, wall].map(m => { const c = m.clone(); c.side = THREE.BackSide; return c; }));
  g.add(box);
  const glow = glowM(2.6, 2.6, 2.7);
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(26, .14, .5), glow); m.position.set(0, H - .3, -12 + i * 6); g.add(m); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(10, 6.5), new THREE.MeshStandardMaterial({ map: tx(TEX.metal(), 1, 3), metalness: .5, roughness: .5, color: 0x8a919c })); door.position.set(0, 3.25, D / 2 - .05); door.rotation.y = Math.PI; g.add(door);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.8), textMat('NIGHT TASHKENT · GARAJ', '#ffb347', { bg: null, frame: false, k: 1.9 })); sg.position.set(0, 7.6, -D / 2 + .06); g.add(sg);
  const peg = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.4), new THREE.MeshStandardMaterial({ map: (() => { const [c, x] = cv(256, 96); x.fillStyle = '#c9ccd1'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#8a8e95'; for (let i = 6; i < 256; i += 12) for (let j = 6; j < 96; j += 12) x.fillRect(i, j, 2, 2); x.fillStyle = '#c0392b'; x.fillRect(20, 20, 50, 8); x.fillRect(90, 14, 8, 50); x.fillStyle = '#2c3e50'; x.fillRect(120, 30, 60, 10); x.fillRect(200, 20, 10, 50); return tx(c); })(), emissive: 0x303236 }));
  peg.position.set(-W / 2 + .06, 2.8, -6); peg.rotation.y = Math.PI / 2; g.add(peg);
  const red = std({ color: 0xb3161c, metalness: .5, roughness: .4 });
  const tb = new THREE.Mesh(B2(2.2, 1.1, .7), red); tb.position.set(-W / 2 + .5, 0, 2); tb.rotation.y = Math.PI / 2; g.add(tb);
  const tire = new THREE.TorusGeometry(.36, .14, 10, 24).rotateX(Math.PI / 2), rub = std({ color: 0x111214, roughness: .95 });
  for (const [x, z] of [[W / 2 - 1.2, -10], [W / 2 - 1.2, -8.8], [W / 2 - 1.2, 8]]) for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(tire, rub); m.position.set(x, .14 + i * .28, z); g.add(m); }
  const shelf = std({ color: 0x2b2f36, metalness: .4 });
  for (const z of [-14, 14]) { const s = new THREE.Mesh(B2(8, 2.4, .6), shelf); s.position.set(W / 2 - .5, 0, z); s.rotation.y = Math.PI / 2; g.add(s); }
  return g;
}
function B2(w, h, d) { return new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0); }
