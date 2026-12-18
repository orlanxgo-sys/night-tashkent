// O'yinchi personaji: LOOKS dagi 8 xil (4 erkak, 4 ayol). Oddiy shakllardan yig'ilgan, bo'g'imlari bor:
// yurganda oyoqlar tizzadan bukiladi, qo'llar tirsakdan, tana yengil chayqaladi. Old tomoni +z.
import * as THREE from 'three';

const GEO = {};
const geo = (k, f) => GEO[k] || (GEO[k] = f());
const cap = (r, l) => geo('c' + r + ',' + l, () => new THREE.CapsuleGeometry(r, l, 4, 10));
const sph = r => geo('s' + r, () => new THREE.SphereGeometry(r, 16, 12));
const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .75, emissive: c, emissiveIntensity: .14 });

const M0 = { hip: .93, th: .44, sh: .44, tor: .56, sw: .43, hr: .117, tr: .165 }, F0 = { f: 1, hip: .88, th: .42, sh: .42, tor: .5, sw: .36, hr: .11, tr: .14 };
// Personajlar: tashqi ko'rinish + aksessuarlar (do'ppi, kepka, ro'mol, soqol, galstuk, chopon, ko'zoynak...)
export const LOOKS = {
  m: { n: 'Shahar yigiti', ...M0, skin: 0xd6a37c, hair: 0x18120e, top: 0x1f2b3d, shirt: 0xe9e6df, legs: 0x2f4466, shoe: 0xf0f0ee },
  m2: { n: 'Sportchi', ...M0, skin: 0xc9956c, hair: 0x0f0b08, top: 0xb3161c, shirt: 0xffffff, legs: 0xb3161c, shoe: 0xf4f4f4, cap: 0x111111, stripe: 1 },
  m3: { n: 'Biznesmen', ...M0, skin: 0xdcae8a, hair: 0x2a1d14, top: 0x16181e, shirt: 0xf4f4f4, legs: 0x16181e, shoe: 0x0b0b0b, tie: 0x8c1420, glasses: 1 },
  m4: { n: 'Otaxon', ...M0, hip: .9, skin: 0xb98762, hair: 0xb9b6b0, top: 0x2d3a6b, shirt: 0xe9e2cf, legs: 0x26242a, shoe: 0x1a1410, doppi: 1, beard: 0xd8d4cc, coat: 0x2d3a6b, atlas: 'chopon' },
  f: { n: 'Shahar qizi', ...F0, skin: 0xe0b28e, hair: 0x2b1a12, top: 0x8a2436, shirt: 0xf2e6da, legs: 0x2a2228, shoe: 0x141414, skirt: 0x1c1c24, long: 1 },
  f2: { n: 'Sportchi qiz', ...F0, skin: 0xd8a580, hair: 0x5a3420, top: 0xe85d9a, shirt: 0xffffff, legs: 0x1b1b22, shoe: 0xffffff, pony: 1, stripe: 1 },
  f3: { n: 'Atlas libos', ...F0, skin: 0xd9a47e, hair: 0x140d09, top: 0xffffff, shirt: 0xffd35a, legs: 0xb3161c, shoe: 0x6b1420, skirt: 0xffffff, dress: 1, scarf: 0xf2f0ea, atlas: 'atlas' },
  f4: { n: 'Ofis xodimi', ...F0, skin: 0xeac0a0, hair: 0x6b4426, top: 0x55595f, shirt: 0xffffff, legs: 0xd9b89a, shoe: 0x0b0b0b, skirt: 0x16181e, glasses: 1, bun: 1 }
};
export const HERO_IDS = Object.keys(LOOKS);
// Atlas (ikat) va chopon naqshlari — kanvasda chiziladi
const PAT = {};
function pattern(kind) {
  if (PAT[kind]) return PAT[kind];
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  const cols = kind === 'atlas' ? ['#d81b3c', '#ffd23f', '#1e9bd7', '#2bb36b', '#7b2cbf', '#ffffff'] : ['#1f2a5c', '#b3161c', '#2d3a6b', '#e2b23a', '#1f2a5c'];
  for (let x = 0; x < 128; x += 16) { g.fillStyle = cols[(x / 16) % cols.length]; g.fillRect(x, 0, 16, 256); }
  if (kind === 'atlas') for (let y = 0; y < 256; y += 32) for (let x = 0; x < 128; x += 16) { g.fillStyle = cols[(x / 16 + y / 32 + 2) % cols.length]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 16); g.lineTo(x, y + 32); g.lineTo(x + 6, y + 16); g.fill(); }
  else for (let x = 0; x < 128; x += 8) { g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x, 0, 2, 256); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return PAT[kind] = t;
}

export function makeHero(kind = 'm', colors = {}) {
  const L = { ...LOOKS[kind] || LOOKS.m, ...colors }, F = !!L.f;
  const M = { skin: mat(L.skin), hair: mat(L.hair), top: mat(L.top), shirt: mat(L.shirt), legs: mat(L.legs), shoe: mat(L.shoe), eye: mat(0x0c0c0c), skirt: mat(L.skirt || L.legs) };
  if (L.atlas) { const pm = new THREE.MeshStandardMaterial({ map: pattern(L.atlas), roughness: .6, emissive: 0xffffff, emissiveMap: pattern(L.atlas), emissiveIntensity: .12 }); if (L.atlas === 'atlas') M.skirt = M.top = pm; else M.coat = pm; }
  const g = new THREE.Group(), add = (p, m, x, y, z) => { m.position.set(x, y, z); m.castShadow = false; p.add(m); return m; };
  const mesh = (gg, m) => new THREE.Mesh(gg, m);
  const hip = new THREE.Group(); hip.position.y = L.hip; g.add(hip);
  // tana
  const body = new THREE.Group(); hip.add(body);
  add(body, mesh(cap(L.tr * .92, .1), M.legs), 0, .04, 0).scale.set(1.25, 1, .8);
  const torso = add(body, mesh(cap(L.tr, L.tor - L.tr * 2 + .08), M.top), 0, L.tor / 2 + .04, 0); torso.scale.set(F ? 1.12 : 1.3, 1, .72);
  add(body, mesh(geo('shirt', () => new THREE.BoxGeometry(.1, .3, .02)), M.shirt), 0, L.tor * .62, L.tr * .74);
  if (L.skirt) { const len = L.dress ? .78 : .44, sk = add(hip, mesh(geo('skirt' + len, () => new THREE.CylinderGeometry(.17, L.dress ? .32 : .27, len, 16, 1, true)), M.skirt), 0, -len / 2 + .05, 0); sk.material.side = THREE.DoubleSide; }
  if (L.coat) { const cm = M.coat || mat(L.coat), co = add(hip, mesh(geo('coat', () => new THREE.CylinderGeometry(.2, .3, .8, 16, 1, true)), cm), 0, -.3, 0); co.material.side = THREE.DoubleSide; co.scale.z = .8; add(body, mesh(cap(L.tr * 1.04, L.tor - L.tr * 2 + .08), cm), 0, L.tor / 2 + .04, 0).scale.set(1.33, 1, .76); }
  if (L.tie) add(body, mesh(geo('tie', () => new THREE.BoxGeometry(.045, .26, .02)), mat(L.tie)), 0, L.tor * .55, L.tr * .76);
  if (L.stripe) for (const s of [-1, 1]) add(body, mesh(geo('stripe', () => new THREE.BoxGeometry(.02, .4, .02)), M.shirt), s * .1, L.tor * .5, L.tr * .7);
  add(body, mesh(geo('neck', () => new THREE.CylinderGeometry(.045, .05, .1, 8)), M.skin), 0, L.tor + .07, 0);
  // bosh, soch, ko'zlar
  const head = new THREE.Group(); head.position.y = L.tor + .2; body.add(head);
  add(head, mesh(sph(L.hr), M.skin), 0, 0, 0).scale.set(.95, 1.1, 1);
  for (const s of [-1, 1]) add(head, mesh(sph(.016), M.eye), s * L.hr * .36, L.hr * .1, L.hr * .9);
  add(head, mesh(geo('nose', () => new THREE.ConeGeometry(.018, .05, 6).rotateX(Math.PI / 2)), M.skin), 0, -.01, L.hr * .98);
  const hairCap = geo('hc' + L.hr, () => new THREE.SphereGeometry(L.hr * 1.07, 16, 10, 0, Math.PI * 2, 0, Math.PI * .52));
  add(head, mesh(hairCap, M.hair), 0, L.hr * .06, -L.hr * .05).scale.set(.97, 1.08, 1.02);
  if (L.long) add(head, mesh(cap(.09, .22), M.hair), 0, -L.hr * .95, -L.hr * .55).scale.set(1.7, 1, .7); // uzun soch
  if (L.pony) add(head, mesh(cap(.04, .2), M.hair), 0, -L.hr * .5, -L.hr * 1.15).rotation.x = .5; // ot dumi
  if (L.bun) add(head, mesh(sph(.06), M.hair), 0, L.hr * .55, -L.hr * .85);
  if (F && !L.scarf) add(head, mesh(geo('bang', () => new THREE.BoxGeometry(.2, .05, .06)), M.hair), 0, L.hr * .62, L.hr * .78);
  if (L.scarf) { const sm = mat(L.scarf); add(head, mesh(geo('scarf', () => new THREE.SphereGeometry(L.hr * 1.16, 16, 10, Math.PI * .72, Math.PI * 1.56, 0, Math.PI * .8)), sm), 0, L.hr * .04, -L.hr * .02).material.side = THREE.DoubleSide; add(head, mesh(cap(.07, .16), sm), 0, -L.hr * 1.1, -L.hr * .45).scale.set(1.6, 1, .8); }
  if (L.doppi) { add(head, mesh(geo('doppi', () => new THREE.CylinderGeometry(L.hr * .98, L.hr * 1.02, .07, 4)), mat(0x111111)), 0, L.hr * .78, -.005).rotation.y = Math.PI / 4; add(head, mesh(geo('doppiW', () => new THREE.CylinderGeometry(L.hr * 1.03, L.hr * 1.03, .015, 4)), mat(0xeeeeee)), 0, L.hr * .76, -.005).rotation.y = Math.PI / 4; }
  if (L.cap) { const cm = mat(L.cap); add(head, mesh(geo('capT', () => new THREE.SphereGeometry(L.hr * 1.1, 14, 8, 0, Math.PI * 2, 0, Math.PI * .45)), cm), 0, L.hr * .12, 0); add(head, mesh(geo('capV', () => new THREE.BoxGeometry(.17, .015, .12)), cm), 0, L.hr * .55, L.hr * 1.05); }
  if (L.beard) add(head, mesh(geo('beard', () => new THREE.SphereGeometry(L.hr * .75, 12, 8, 0, Math.PI * 2, Math.PI * .45, Math.PI * .55)), mat(L.beard)), 0, -L.hr * .2, L.hr * .32).scale.set(1, 1.2, .9);
  if (L.glasses) { const gm = mat(0x0a0a0a); for (const sd of [-1, 1]) add(head, mesh(geo('lens', () => new THREE.TorusGeometry(.028, .007, 6, 14)), gm), sd * L.hr * .36, L.hr * .1, L.hr * .95); add(head, mesh(geo('bridge', () => new THREE.BoxGeometry(.03, .006, .006)), gm), 0, L.hr * .12, L.hr * .97); }
  // qo'llar: yelka -> tirsak -> kaft
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * L.sw / 2, L.tor - .02, 0); body.add(sh);
    add(sh, mesh(cap(.052, .2), M.top), 0, -.13, 0);
    const el = new THREE.Group(); el.position.y = -.28; sh.add(el);
    add(el, mesh(cap(.045, .18), F ? M.top : M.top), 0, -.12, 0);
    add(el, mesh(sph(.048), M.skin), 0, -.27, 0);
    sh.rotation.z = s * .07; arms.push({ sh, el });
  }
  // oyoqlar: son -> tizza -> tovon
  for (const s of [-1, 1]) {
    const hp = new THREE.Group(); hp.position.set(s * (F ? .085 : .1), -.02, 0); hip.add(hp);
    add(hp, mesh(cap(F ? .068 : .078, L.th - .14), M.legs), 0, -L.th / 2, 0);
    const kn = new THREE.Group(); kn.position.y = -L.th; hp.add(kn);
    add(kn, mesh(cap(F ? .055 : .062, L.sh - .14), M.legs), 0, -L.sh / 2, 0);
    add(kn, mesh(geo('shoe' + F, () => new THREE.BoxGeometry(F ? .085 : .11, .08, F ? .22 : .26)), M.shoe), 0, -L.sh + .0, .045);
    legs.push({ hp, kn });
  }
  const st = { ph: 0, k: 0 };
  // speed: m/s. Yurish va yugurish orasida silliq o'tadi.
  function update(dt, speed, t = 0) {
    const run = Math.min(1, Math.max(0, (speed - 2.4) / 2.5));
    st.ph += dt * speed * (3.2 - run * .9);
    st.k += ((speed > .15 ? 1 : 0) - st.k) * Math.min(1, dt * 8);
    const a = st.k * (.5 + run * .38), s = Math.sin(st.ph), c = Math.cos(st.ph);
    legs[0].hp.rotation.x = -s * a; legs[1].hp.rotation.x = s * a;
    legs[0].kn.rotation.x = Math.max(0, c) * a * (1.3 + run); legs[1].kn.rotation.x = Math.max(0, -c) * a * (1.3 + run);
    arms[0].sh.rotation.x = s * a * .9; arms[1].sh.rotation.x = -s * a * .9;
    for (const ar of arms) ar.el.rotation.x = -.18 - a * (.4 + run * .9);
    hip.position.y = L.hip - st.k * Math.abs(c) * .035 * (1 + run) + (1 - st.k) * Math.sin(t * 2) * .004;
    body.rotation.x = run * .18 * st.k; body.rotation.y = s * a * .12;
    head.rotation.x = -run * .12 * st.k;
  }
  return { g, update, kind };
}
