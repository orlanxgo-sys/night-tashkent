// Mashinalar katalogi va 3D modelni kod bilan yasash.
// models/cars/<id>.glb fayli bo'lsa, o'sha model ishlatiladi.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Kuzov turlari: hb kuzov balandligi, cab = salon [pastki orqa, pastki old, tepa orqa, tepa old] (L ulushi)
const T = {
  micro: { hb: .5, cab: [.08, .78, .18, .62], ch: .8, wr: .27, gc: .17, tw: .86 },
  hatch: { hb: .52, cab: [.06, .72, .14, .58], ch: .74, wr: .3, gc: .17, tw: .86 },
  sedan: { hb: .55, cab: [.22, .72, .32, .6], ch: .66, wr: .32, gc: .16, tw: .84 },
  sport: { hb: .5, cab: [.24, .7, .36, .58], ch: .56, wr: .35, gc: .13, tw: .82 },
  coupe: { hb: .52, cab: [.16, .68, .3, .55], ch: .54, wr: .35, gc: .12, tw: .8 },
  cross: { hb: .66, cab: [.08, .72, .16, .62], ch: .72, wr: .37, gc: .22, tw: .86 },
  suv: { hb: .74, cab: [.05, .72, .1, .64], ch: .78, wr: .4, gc: .24, tw: .88 },
  boxy: { hb: .82, cab: [.04, .7, .06, .68], ch: .86, wr: .43, gc: .28, tw: .92, boxy: true },
  van: { hb: .62, cab: [.02, .88, .03, .8], ch: 1.08, wr: .27, gc: .18, tw: .94 },
  wagon: { hb: .58, cab: [.05, .72, .1, .6], ch: .66, wr: .37, gc: .15, tw: .84 }
};

const C = (id, brand, name, type, L, W, H, vmax, acc, grip, price, colors, x = {}) =>
  ({ id, brand, name, type, L, W, H, vmax, acc, grip, price, colors, ...x });
const BASIC = ['#f2f2f0', '#1b1d22', '#9ea3a8', '#b3161c', '#1f4fa8', '#3b4a3a'];
const EVC = ['#f2f2f0', '#1b1d22', '#5f8fa8', '#2c6e8f', '#9ea3a8', '#c9c2b4'];
const LUX = ['#0f1012', '#f2f2f0', '#55595f', '#1e2a44', '#6b1420'];

export const CARS = [
  // Chevrolet / Daewoo (O'zbekistonda yig'ilgan va mashhurlari)
  C('matiz', 'Chevrolet', 'Matiz', 'micro', 3.5, 1.5, 1.48, 145, 4.2, .9, 0, ['#f2f2f0', '#c21d2a', '#2a62c9', '#f2c230', '#3aa657', '#1b1d22']),
  C('spark', 'Chevrolet', 'Spark', 'hatch', 3.64, 1.6, 1.52, 165, 4.8, .92, 250000, ['#f2f2f0', '#c21d2a', '#8fd14f', '#2a62c9', '#7d3cbf', '#1b1d22']),
  C('nexia2', 'Chevrolet', 'Nexia 2', 'sedan', 4.48, 1.66, 1.42, 180, 4.9, .9, 400000, BASIC),
  C('gentra', 'Chevrolet', 'Gentra', 'sedan', 4.52, 1.73, 1.45, 190, 5.6, .95, 750000, BASIC),
  C('onix', 'Chevrolet', 'Onix', 'sedan', 4.47, 1.73, 1.47, 190, 6, .98, 1000000, BASIC),
  C('sparkeuv', 'Chevrolet', 'Spark EUV', 'cross', 4.1, 1.76, 1.6, 150, 6.2, .95, 1100000, EVC, { ev: 1 }),
  C('tracker', 'Chevrolet', 'Tracker', 'cross', 4.27, 1.79, 1.63, 185, 6, .96, 1400000, BASIC),
  C('captiva', 'Chevrolet', 'Captiva', 'suv', 4.66, 1.84, 1.76, 185, 5.8, .92, 1600000, BASIC),
  C('malibu', 'Chevrolet', 'Malibu', 'sedan', 4.93, 1.85, 1.47, 230, 7.5, 1.02, 2000000, BASIC),
  C('equinox', 'Chevrolet', 'Equinox', 'suv', 4.65, 1.84, 1.66, 200, 6.8, .98, 2200000, BASIC),
  C('traverse', 'Chevrolet', 'Traverse', 'suv', 5.2, 2.0, 1.79, 210, 7, .95, 3200000, BASIC),
  C('corvette', 'Chevrolet', 'Corvette C8', 'sport', 4.63, 1.93, 1.23, 312, 12.5, 1.14, 9000000, ['#c21d2a', '#f2f2f0', '#0f1012', '#f2c230', '#2a62c9']),
  // BYD
  C('chazor', 'BYD', 'Chazor', 'sedan', 4.78, 1.84, 1.5, 185, 7, 1, 2400000, EVC, { ev: 1 }),
  C('song', 'BYD', 'Song Plus', 'suv', 4.79, 1.89, 1.66, 175, 7.2, .96, 2600000, EVC, { ev: 1 }),
  C('champion', 'BYD', 'Song Plus Champion', 'suv', 4.78, 1.89, 1.67, 180, 7.6, .97, 2800000, EVC, { ev: 1 }),
  C('han', 'BYD', 'Han', 'sedan', 5, 1.91, 1.5, 240, 9.5, 1.05, 4000000, ['#1b1d22', '#6b1420', '#f2f2f0', '#2b3f6b'], { ev: 1 }),
  // Boshqalar
  C('jetour', 'Jetour', 'X70 Plus', 'suv', 4.75, 1.9, 1.72, 185, 6.4, .94, 2300000, BASIC),
  C('integra', 'Honda', 'Integra', 'sedan', 4.73, 1.83, 1.42, 210, 7.4, 1.02, 2700000, BASIC),
  C('passat', 'Volkswagen', 'Passat', 'sedan', 4.87, 1.83, 1.46, 230, 7.6, 1.02, 3000000, LUX),
  C('tiguan', 'Volkswagen', 'Tiguan L', 'suv', 4.74, 1.86, 1.68, 210, 7.6, .98, 3600000, LUX),
  C('camry', 'Toyota', 'Camry 70', 'sedan', 4.89, 1.84, 1.45, 210, 7.4, 1.0, 4200000, LUX),
  C('lc300', 'Toyota', 'Land Cruiser 300', 'boxy', 4.99, 1.98, 1.95, 210, 7.8, .93, 12000000, LUX),
  C('rangerover', 'Land Rover', 'Range Rover', 'boxy', 4.95, 1.96, 1.86, 225, 7.8, .93, 5000000, LUX),
  // Premium
  C('x5', 'BMW', 'X5', 'suv', 4.92, 2, 1.75, 250, 9, 1.02, 7000000, LUX),
  C('m5e60', 'BMW', 'M5 E60', 'sport', 4.86, 1.85, 1.47, 290, 10.5, 1.08, 5500000, LUX),
  C('m5f10', 'BMW', 'M5 F10', 'sport', 4.91, 1.89, 1.46, 300, 11.2, 1.09, 7500000, LUX),
  C('m5cs', 'BMW', 'M5 CS', 'sport', 4.98, 1.9, 1.47, 305, 12, 1.11, 11000000, ['#3b4a3a', '#0f1012', '#f2f2f0', '#1e2a44', '#6b1420']),
  C('m4', 'BMW', 'M4 Competition', 'coupe', 4.79, 1.89, 1.39, 290, 11.5, 1.11, 9500000, ['#1f8a5b', '#0f1012', '#f2f2f0', '#f2c230', '#2a62c9']),
  C('c63', 'Mercedes-Benz', 'C63 S AMG Coupe', 'coupe', 4.75, 1.86, 1.4, 290, 11.2, 1.09, 9000000, LUX),
  C('panamera', 'Porsche', 'Panamera Turbo', 'sport', 5.05, 1.94, 1.42, 306, 11.8, 1.1, 13000000, LUX),
  C('p911', 'Porsche', '911 Turbo S', 'coupe', 4.54, 1.9, 1.3, 330, 13, 1.16, 15000000, ['#c21d2a', '#f2c230', '#f2f2f0', '#0f1012', '#7fa8c9'])
];
export const CAR_BY_ID = Object.fromEntries(CARS.map(c => [c.id, c]));

export const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ');

// ---- umumiy materiallar ----
let envTex = null;
const M = {
  glass: new THREE.MeshStandardMaterial({ color: 0x0a1018, metalness: .9, roughness: .08 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x101114, roughness: .65 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 1, roughness: .18 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: .9 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xb4b8be, metalness: .9, roughness: .3 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 3.2 }),
  sign: null
};
export function setEnv(t) { envTex = t; for (const k of ['glass', 'chrome', 'rim']) { M[k].envMap = t; M[k].envMapIntensity = .8; M[k].needsUpdate = true; } }

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const radial = (inner, outer = 'rgba(0,0,0,0)') => canvasTex(128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const shadowMat = new THREE.MeshBasicMaterial({ map: radial('rgba(0,0,0,0.75)'), transparent: true, depthWrite: false });
const beamMat = new THREE.MeshBasicMaterial({
  map: canvasTex(64, 256, g => {
    const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(255,240,210,0.55)'); gr.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(22, 256); g.lineTo(42, 256); g.lineTo(64, 0); g.lineTo(0, 0); g.fill();
  }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .4
});
M.sign = new THREE.MeshBasicMaterial({
  toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4),
  map: canvasTex(128, 48, g => {
    for (let i = 0; i < 16; i++) { g.fillStyle = (i + (i > 7 ? 1 : 0)) % 2 ? '#111' : '#ffd21f'; g.fillRect(i % 8 * 16, i > 7 ? 32 : 0, 16, 16); }
    g.fillStyle = '#ffd21f'; g.fillRect(0, 16, 128, 16); g.fillStyle = '#111'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.fillText('TAXI', 64, 29);
  })
});

const L1 = 'ABDEHKLMNOPRSTUVXYZ';
// Uzoqdagi mashinalar oddiy shaklda chiziladi (telefonda juda katta tejam). d — shu masofadan yaqinda to'liq model.
export const LODD = { d: 110, x: 0, z: 0 };
export function lodNear(o, k = 1) { const dx = o.root.position.x - LODD.x, dz = o.root.position.z - LODD.z, d = LODD.d * k; return dx * dx + dz * dz < d * d; }
let farPlate = null;
export function randomPlate() {
  const p = () => L1[Math.random() * L1.length | 0];
  return '01' + p() + String(Math.random() * 900 + 100 | 0) + p() + p();
}
function plateMat(txt) {
  return new THREE.MeshBasicMaterial({
    color: 0xb8b8b4, map: canvasTex(256, 56, g => {
      g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 56); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 52);
      g.beginPath(); g.moveTo(54, 4); g.lineTo(54, 52); g.stroke();
      g.fillStyle = '#111'; g.font = 'bold 34px Arial'; g.textBaseline = 'middle';
      g.fillText(txt.slice(0, 2), 9, 30); g.fillText(txt[2] + ' ' + txt.slice(3, 6) + ' ' + txt.slice(6), 62, 30);
      g.fillStyle = '#1eb4e6'; g.fillRect(224, 9, 24, 6); g.fillStyle = '#fff'; g.fillRect(224, 15, 24, 6); g.fillStyle = '#1fa64a'; g.fillRect(224, 21, 24, 6);
      g.fillStyle = '#111'; g.font = 'bold 13px Arial'; g.fillText('UZ', 226, 41);
    })
  });
}

function prism(zb0, zb1, zt0, zt1, wb, wt, h) {
  const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0, front = p.getZ(i) > 0, sx = Math.sign(p.getX(i));
    p.setXYZ(i, sx * (top ? wt : wb) / 2, top ? h : 0, front ? (top ? zt1 : zb1) : (top ? zt0 : zb0));
  }
  g.computeVertexNormals(); return g;
}

// ---- GLB modellar (models/cars/models.json da qaysi fayl qaysi mashinaga tegishli yozilgan) ----
// Model faqat kerak bo'lganda (mashina tanlanganda) yuklanadi, chunki fayllar katta.
export const modelCache = {};      // id -> tayyor (o'lchami to'g'rilangan) Group
const modelInfo = {};              // id -> {file, ry, paint}
const loading = {};                // id -> Promise
let loader = null;
const PAINT_RE = /carpaint|car_paint|colorbody|^primary$|byd_carp|^body(_2)?$|body_color|^paint$|paintfl|coatfl|m4car_(body|hood|spoiler|bodykit)1|amg_c63_base/i;
const TAIL_RE = /(?<!de)tail|stop.?lamp|red.?glass|redglass|red_glas|rear.?light|r_lights|brake.?light|light_red|red_glow|^tl_|_tl_|reverse/i;
const HEAD_RE = /head|front.?light|fara|^hl_|_hl_|day_light/i;
export async function loadCarModels() {
  let n = 0;
  try {
    const r = await fetch('models/cars/models.json', { cache: 'no-cache' });
    if (r.ok) for (const [id, v] of Object.entries(await r.json())) if (CAR_BY_ID[id] && v && v.file) { modelInfo[id] = v; n++; }
  } catch { }
  return n;
}
export const hasModel = id => !!modelInfo[id];
async function getLoader() {
  if (loader) return loader;
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
  loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); return loader;
}
// lod=true: yo'ldagi traffic uchun yengil nusxa (models/opt/lod). Siqilgan fayl bo'lmasa, asl fayl olinadi.
export function loadModel(id, lod = false) {
  const key = lod ? id + '@lod' : id;
  if (modelCache[key]) return Promise.resolve(modelCache[key]);
  if (!modelInfo[id]) return Promise.resolve(null);
  return loading[key] || (loading[key] = (async () => {
    const ld = await getLoader();
    const info = modelInfo[id], spec = CAR_BY_ID[id];
    let gl;
    try { gl = await ld.loadAsync(lod ? `models/opt/lod/${id}.glb` : `models/opt/${id}.glb`); }
    catch { gl = await ld.loadAsync('models/cars/' + encodeURIComponent(info.file)); }
    const scene = gl.scene;
    // Yo'nalishni to'g'rilash: uzunlik +z bo'ylab, tepa +y
    const wrap = new THREE.Group(); wrap.add(scene);
    let s = new THREE.Box3().setFromObject(wrap).getSize(new THREE.Vector3());
    if (s.y > s.x && s.y > s.z) { scene.rotation.x = -Math.PI / 2; }
    else if (s.x > s.z) { scene.rotation.y = Math.PI / 2; }
    wrap.updateMatrixWorld(true);
    if (info.rx) scene.rotateX(info.rx * Math.PI / 180);
    if (info.rz) scene.rotateZ(info.rz * Math.PI / 180);
    const outer = new THREE.Group(); outer.add(wrap);
    outer.updateMatrixWorld(true);
    let ry = info.ry;
    if (ry === undefined) { // old tomonni chiroqlar bo'yicha aniqlaymiz: orqa (qizil) chiroqlar -z da bo'lishi kerak
      const acc = { t: [0, 0], h: [0, 0] }, c = new THREE.Vector3();
      outer.traverse(o => { if (!o.isMesh) return; const n = matName(o) + ' ' + chainName(o); const k = TAIL_RE.test(n) ? 't' : HEAD_RE.test(n) ? 'h' : null; if (!k) return; new THREE.Box3().setFromObject(o).getCenter(c); acc[k][0] += c.z; acc[k][1]++; });
      const tz = acc.t[1] ? acc.t[0] / acc.t[1] : null, hz = acc.h[1] ? acc.h[0] / acc.h[1] : null;
      ry = (tz !== null && hz !== null ? tz > hz : tz !== null ? tz > 0 : hz !== null ? hz < 0 : false) ? 180 : 0;
    }
    wrap.rotation.y = ry * Math.PI / 180;
    outer.updateMatrixWorld(true);
    s = new THREE.Box3().setFromObject(outer).getSize(new THREE.Vector3());
    wrap.scale.setScalar(spec.L / Math.max(s.z, .01) * (info.scale || 1));
    outer.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(outer), c = b.getCenter(new THREE.Vector3());
    wrap.position.set(-c.x, -b.min.y, -c.z);
    const paintRe = info.paint ? new RegExp(info.paint, 'i') : PAINT_RE;
    outer.traverse(o => {
      if (!o.isMesh) return;
      o.userData.shared = true; o.frustumCulled = true; o.castShadow = o.receiveShadow = false;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, .4); m.depthWrite = false; } // tezlik uchun
        if (m.thickness) m.thickness = 0;
        // deyarli shaffof bo'lmagan (90-99%) material — model xatosi: Range Rover'da rul arvohdek ko'rinardi
        if (m.transparent && m.opacity >= .85 && m.opacity < 1 && !m.transmission && !/glass|window|lens|stekl|shisha/i.test(m.name)) { m.transparent = false; m.opacity = 1; m.depthWrite = true; }
        if (lod) { m.clearcoat = 0; m.sheen = 0; m.iridescence = 0; m.anisotropy = 0; }
        if ('envMap' in m && envTex) { m.envMap = envTex; m.envMapIntensity = .8; }
        if (paintRe.test(m.name)) m.userData.paint = true;
        m.needsUpdate = true;
      }
    });
    try { rigModel(outer, spec, info, lod); } catch (e) { console.warn('Rul/g\'ildirak topilmadi:', id, e); }
    if (!/nobake/.test(location.search)) try { bake(outer, info); } catch (e) { console.warn('Birlashtirib bo\'lmadi:', id, e); }
    outer.userData.ry = ry;
    modelCache[key] = outer; return outer;
  })().catch(e => { console.warn('Model yuklanmadi:', id, e); delete loading[key]; return null; }));
}

// Tezlik uchun: qimirlamaydigan qismlar (g'ildirak va rul emas) bir xil material bo'yicha bitta meshga birlashtiriladi.
// Yuzlab "draw call" o'rniga bir necha o'nta qoladi — telefonlarda juda katta farq.
const BAKE_ATTRS = ['position', 'normal', 'uv', 'uv1', 'color', 'tangent'];
function bake(outer, info = {}) {
  outer.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(outer.matrixWorld).invert(), groups = new Map();
  outer.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences || o.geometry.groups.length > 1) return;
    for (let p = o.parent; p && p !== outer; p = p.parent) if (p.name.startsWith('__')) return;
    const g = o.geometry, names = BAKE_ATTRS.filter(n => g.attributes[n]);
    const key = o.material.uuid + '|' + names.join(',') + '|' + names.map(n => g.attributes[n].itemSize).join('') + '|' + (o.material.side === THREE.DoubleSide ? 2 : 1);
    (groups.get(key) || groups.set(key, []).get(key)).push(o);
  });
  const mtx = new THREE.Matrix4();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => {
      const g = o.geometry, out = new THREE.BufferGeometry();
      for (const n of BAKE_ATTRS) {
        const a = g.attributes[n]; if (!a) continue;
        const sz = a.itemSize, arr = new Float32Array(a.count * sz), get = [a.getX, a.getY, a.getZ, a.getW];
        for (let i = 0; i < a.count; i++) for (let k = 0; k < sz; k++) arr[i * sz + k] = get[k].call(a, i);
        out.setAttribute(n, new THREE.BufferAttribute(arr, sz));
      }
      mtx.multiplyMatrices(inv, o.matrixWorld);
      // indekssiz geometriyaga ham indeks beramiz: oynadek aks ettirilgan (masalan chap eshik) qismlarning
      // uchburchak yo'nalishini to'g'rilash uchun kerak, aks holda ular "ichi tashqariga" chiqib qolardi
      const idx = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i);
      if (mtx.determinant() < 0 && !info.noflip) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      out.setIndex(new THREE.BufferAttribute(idx, 1));
      out.applyMatrix4(mtx); return out;
    });
    const merged = mergeGeometries(geos); if (!merged) continue;
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, list[0].material); m.userData.shared = true; m.renderOrder = list[0].renderOrder; outer.add(m);
    for (const o of list) o.parent.remove(o);
  }
}

// Shahar binolari va buyumlar (models/opt/res): balandligi h metrga keltiriladi, tagi y=0, markazi x=z=0
const resCache = {};
// fit: eni/bo'yi shu metrdan oshmasin. drop: shu nomli materiallar (masalan, Google Earth yer qatlami) olib tashlanadi
export function loadRes(name, h, fit = 0, drop = null) {
  return resCache[name] || (resCache[name] = (async () => {
    const ld = await getLoader(); const gl = await ld.loadAsync(`models/opt/res/${name}.glb`);
    if (drop) { const rm = []; gl.scene.traverse(o => { if (o.isMesh && drop.test(matName(o))) rm.push(o); }); for (const o of rm) o.parent.remove(o); }
    const wrap = new THREE.Group(); wrap.add(gl.scene); wrap.updateMatrixWorld(true);
    let b = new THREE.Box3().setFromObject(wrap); const s = b.getSize(new THREE.Vector3());
    let k = h / Math.max(s.y, .001); if (fit) k = Math.min(k, fit / Math.max(s.x, s.z, .001));
    wrap.scale.setScalar(k); wrap.updateMatrixWorld(true);
    b = new THREE.Box3().setFromObject(wrap); const c = b.getCenter(new THREE.Vector3());
    wrap.position.set(-c.x, -b.min.y, -c.z);
    const outer = new THREE.Group(); outer.add(wrap); outer.updateMatrixWorld(true);
    // Tungi ko'rinish: kunduzgi teksturalar xiralashtiriladi, bino past projektor bilan yoritilgandek bo'ladi
    const night = new Map();
    const fix = m => {
      if (night.has(m)) return night.get(m);
      let n = m;
      if (m.isMeshBasicMaterial) n = new THREE.MeshStandardMaterial({ map: m.map, color: m.color, transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest });
      if (n.transmission > 0) { n.transmission = 0; n.transparent = true; n.opacity = .5; }
      n.color.multiplyScalar(.55); n.envMap = null; n.metalness = Math.min(n.metalness, .5); n.roughness = Math.max(n.roughness, .45);
      n.emissive.setRGB(.2, .17, .13); if (n.map) n.emissiveMap = n.map; else n.emissive.multiply(n.color).multiplyScalar(2);
      n.needsUpdate = true; night.set(m, n); return n;
    };
    outer.traverse(o => { if (!o.isMesh) return; o.userData.shared = true; o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material); });
    outer.userData.size = new THREE.Box3().setFromObject(outer).getSize(new THREE.Vector3());
    return outer;
  })().catch(e => { console.warn('Bino modeli yuklanmadi:', name, e); delete resCache[name]; return null; }));
}

// ---- 3D modelda g'ildirak va rulni topib, aylanadigan qilish ----
// Nomlar (mesh, ota-obyekt, material) bo'yicha topiladi; 4 g'ildirak bitta meshda bo'lsa, uchburchaklar
// joylashuviga qarab 4 qismga bo'linadi. Natija: '__w_LF_s' (burilish) va '__w_LF_r' (aylanish) guruhlari, '__steer' rul.
const WHEEL_RE = /wheel|tire|tyre|(?<!t)rim|disk|disc|caliper|koles|shina/i, STEER_RE = /steer/i;
const chainName = o => { let s = '', p = o; for (let i = 0; p && i < 5; i++, p = p.parent) s += ' ' + (p.name || ''); return s; };
const matName = o => (Array.isArray(o.material) ? o.material : [o.material]).map(m => (m && m.name) || '').join(' ');
function rigModel(outer, spec, info, lod) {
  outer.updateMatrixWorld(true);
  const meshes = []; outer.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) meshes.push(o); });
  const steerM = [], wheelM = [], steerRe = info.steer ? new RegExp(info.steer, 'i') : null;
  for (const m of meshes) {
    const cn = chainName(m), n = cn + ' ' + matName(m);
    if (STEER_RE.test(cn) || (steerRe && steerRe.test(n))) steerM.push(m); else if (WHEEL_RE.test(n) && !STEER_RE.test(n)) wheelM.push(m);
  }
  // Nomi yo'q g'ildiraklar: shakli bo'yicha (yumaloq, yerga tegib turgan, burchaklarda yoki butun o'q bo'ylab) topiladi
  {
    const bx = meshes.filter(m => !steerM.includes(m)).map(m => { const b = new THREE.Box3().setFromObject(m); return { m, b, s: b.getSize(new THREE.Vector3()), c: b.getCenter(new THREE.Vector3()) }; });
    const tires = bx.filter(q => q.b.min.y < .12 && q.s.y > .4 && q.s.y < 1 && Math.abs(q.s.y - q.s.z) < .12 && Math.abs(q.c.z) > spec.L * .18 &&
      ((Math.abs(q.c.x) > spec.W * .25 && q.s.x < .5) || (q.s.x > spec.W * .6 && q.s.x < spec.W * 1.15 && Math.abs(q.c.x) < .25)));
    for (const t of tires) if (!wheelM.includes(t.m)) wheelM.push(t.m);
    for (const q of bx) {
      if (wheelM.includes(q.m) || q.s.y < .08) continue;
      if (tires.some(t => q.b.min.y >= t.b.min.y - .03 && q.b.max.y <= t.b.max.y + .03 && q.b.min.z >= t.b.min.z - .03 && q.b.max.z <= t.b.max.z + .03 && q.b.min.x >= t.b.min.x - .12 && q.b.max.x <= t.b.max.x + .12)) wheelM.push(q.m);
    }
  }
  const rig = { wheels: {}, steer: null };
  const v = new THREE.Vector3(), H = spec.H;
  const quads = {};
  for (const m of wheelM) {
    const g = m.geometry, pos = g.attributes.position; if (!pos) continue;
    const n = pos.count, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); X[i] = v.x; Y[i] = v.y; Z[i] = v.z; }
    const idx = g.index ? g.index.array : null, tc = (idx ? idx.length : n) / 3, lists = {};
    for (let t = 0; t < tc; t++) {
      const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      const k = (Y[a] + Y[b] + Y[c]) / 3 > H * .6 || Math.abs((X[a] + X[b] + X[c]) / 3) < spec.W * .18 ? 'x'
        : ((X[a] + X[b] + X[c]) > 0 ? 'L' : 'R') + ((Z[a] + Z[b] + Z[c]) > 0 ? 'F' : 'B');
      (lists[k] || (lists[k] = [])).push(a, b, c);
    }
    const keys = Object.keys(lists).filter(k => k !== 'x');
    if (!keys.length) continue;
    const add = (k, mesh, ids) => (quads[k] || (quads[k] = [])).push({ mesh, ids, X, Y, Z });
    if (keys.length === 1 && !lists.x) { add(keys[0], m, lists[keys[0]]); continue; }
    if (Array.isArray(m.material) || g.groups.length > 1) { // ko'p materialli meshni bo'lmaymiz
      const best = keys.sort((p, q) => lists[q].length - lists[p].length)[0]; if (lists[best].length > tc * 1.5) add(best, m, lists[best]); continue;
    }
    for (const k of keys) {
      const sub = new THREE.BufferGeometry(); for (const nm in g.attributes) sub.setAttribute(nm, g.attributes[nm]);
      sub.setIndex(lists[k]); sub.computeBoundingSphere();
      const sm = new THREE.Mesh(sub, m.material); sm.name = m.name + '_' + k; sm.userData.shared = true;
      sm.position.copy(m.position); sm.quaternion.copy(m.quaternion); sm.scale.copy(m.scale); m.parent.add(sm); sm.updateMatrixWorld(true);
      add(k, sm, lists[k]);
    }
    if (lists.x) { const rest = new THREE.BufferGeometry(); for (const nm in g.attributes) rest.setAttribute(nm, g.attributes[nm]); rest.setIndex(lists.x); rest.computeBoundingSphere(); m.geometry = rest; }
    else m.parent.remove(m);
  }
  for (const k in quads) {
    // Har bir qism alohida: faqat g'ildirak kattaligidagi, yerga yaqin qismlar olinadi
    const ents = [];
    for (const e of quads[k]) {
      const eb = new THREE.Box3(); for (const i of e.ids) eb.expandByPoint(v.set(e.X[i], e.Y[i], e.Z[i]));
      const s = eb.getSize(new THREE.Vector3());
      if (s.z > 1.0 || s.y > 1.0 || eb.min.y > .5 || eb.max.y > H * .62) continue;
      ents.push({ e, eb, s });
    }
    if (!ents.length) continue;
    // Eng katta qism = shina: markaz va radius shundan
    const round = ents.filter(q => Math.abs(q.s.y - q.s.z) < .12 && q.eb.min.y < .15 && q.s.z > .4);
    if (!round.length) continue; // yumaloq shina yo'q — bu g'ildirak emas (kuzov bo'lagi aylanib ketmasin)
    const ref = round.reduce((p, q) => q.s.z > p.s.z ? q : p);
    const rad = Math.max(ref.s.z, ref.s.y) / 2, c = ref.eb.getCenter(new THREE.Vector3()); c.y = ref.eb.min.y + rad;
    if (rad < .15 || rad > .55) continue;
    const steer = new THREE.Group(); steer.name = '__w_' + k + '_s'; steer.position.copy(c); outer.add(steer);
    const spin = new THREE.Group(); spin.name = '__w_' + k + '_r'; steer.add(spin); outer.updateMatrixWorld(true);
    const lim = rad * 1.15;
    for (const { e, eb } of ents) {
      if (eb.max.y > c.y + lim || eb.min.y < c.y - lim || eb.max.z > c.z + lim || eb.min.z < c.z - lim) continue; // g'ildirakdan tashqari qism
      spin.attach(e.mesh);
    }
    rig.wheels[k] = rad;
  }
  fillWheels(outer, spec, info, rig);
  if (lod) { outer.userData.rig = rig; return; } // traffic mashinasida rul kerak emas
  if (info.steerAt) { hintSteer(outer, spec, rig, info.steerAt); outer.userData.rig = rig; return; }
  // Asosiy usul: haydovchi oldidagi to'liq aylana (rul gardishi) geometriyadan qidiriladi
  try { const ring = ringSearch(outer, spec); if (ring && captureSteer(outer, spec, rig, ring.c, ring.a, ring.R + .035)) { outer.userData.rig = rig; return; } } catch (e) { console.warn('Rul qidiruvi:', e); }
  // Rul nomi bo'lmasa: haydovchi oldidagi yumaloq, yupqa qism (diametri 30-48 sm) qidiriladi
  if (!steerM.length) {
    outer.updateMatrixWorld(true);
    const info2 = [];
    outer.traverse(o => {
      if (!o.isMesh || WHEEL_RE.test(chainName(o))) return;
      const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      info2.push({ o, b, s, c, st: STEER_RE.test(matName(o)) });
    });
    let ring = null;
    for (const e of info2) {
      const { s, c } = e, d = [s.x, s.y, s.z].sort((p, q) => p - q);
      if (c.x < .12 || c.x > .62 || c.y < H * .4 || c.y > H * .82 || Math.abs(c.z) > spec.L * .3) continue;
      if (d[2] > .5 || d[1] < (e.st ? .2 : .26) || d[2] - d[1] > (e.st ? .2 : .12) || d[0] > .22) continue;
      const a = d[1] * d[2] * (e.st ? 3 : 1);
      if (!ring || a > ring.a) ring = { ...e, a };
    }
    if (ring) {
      const lim = ring.b.clone().expandByScalar(.03);
      for (const e of info2) if (lim.containsBox(e.b)) steerM.push(e.o);
    }
  }
  if (!steerM.length) { try { rayFindSteer(outer, spec, rig); } catch (e) { console.warn(e); } if (rig.steer) { outer.userData.rig = rig; return; } }
  // Rul: markazi va o'qi (eng yupqa yo'nalish) topiladi
  if (steerM.length) {
    const pts = [];
    for (const m of steerM) { const pos = m.geometry.attributes.position; const step = Math.max(1, pos.count / 4000 | 0); for (let i = 0; i < pos.count; i += step) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).clone()); }
    const bb = new THREE.Box3().setFromPoints(pts), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
    if (size.length() < 1.2 && c.y > H * .3) {
      const best = thinAxis(pts, c); // o'q haydovchi tomonga (orqaga) qaraydi
      // markaz: gardish tekisligidagi chegaralar o'rtasi (rul ustuni markazni siljitmasin)
      { const u = new THREE.Vector3().crossVectors(best, new THREE.Vector3(1, 0, 0)).normalize(), w = new THREE.Vector3().crossVectors(best, u);
        let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9, a = 0; const q = new THREE.Vector3();
        for (const p of pts) { q.subVectors(p, c); const pu = q.dot(u), pw = q.dot(w); u0 = Math.min(u0, pu); u1 = Math.max(u1, pu); w0 = Math.min(w0, pw); w1 = Math.max(w1, pw); }
        const cu = (u0 + u1) / 2, cw = (w0 + w1) / 2, rr = Math.max(u1 - u0, w1 - w0) / 2; let na = 0;
        for (const p of pts) { q.subVectors(p, c); const pu = q.dot(u) - cu, pw = q.dot(w) - cw; if (Math.hypot(pu, pw) > rr * .75) { a += q.dot(best); na++; } }
        c.addScaledVector(u, cu).addScaledVector(w, cw).addScaledVector(best, na ? a / na : 0);
        size.setScalar(rr * 2); }
      if (best.z > -.6 || Math.abs(c.z) > spec.L * .3) { try { rayFindSteer(outer, spec, rig); } catch (e) { } outer.userData.rig = rig; return; } // rulga o'xshamaydi
      // nomlangan qismlar + rul doirasidagi boshqa qismlar (o'rtadagi signal, logotip, tugmalar)
      // nomlangan qism ba'zan faqat o'rtadagi yostiq bo'ladi: gardish ham olinishi uchun radius kamida 21 sm
      const R = Math.min(.25, Math.max(.21, Math.max(size.x, size.y, size.z) / 2 + .02));
      const others = steerMeshes(outer).filter(m => !steerM.includes(m));
      captureSteer(outer, spec, rig, c, best, R, others, steerM);
      const eye = c.clone().addScaledVector(best, .62); eye.y = c.y + .3; rig.steer.eye = eye;
    }
  }
  outer.userData.rig = rig;
}

// Modelda ba'zi g'ildiraklar umuman yo'q bo'lsa (masalan Nexia 2 da faqat bittasi bor),
// bor g'ildirakni nusxalab yetishmayotgan burchaklarga qo'yamiz (chap/o'ng tomon oynadek aks ettiriladi).
function fillWheels(outer, spec, info, rig) {
  const all = ['LF', 'RF', 'LB', 'RB'], have = all.filter(k => rig.wheels[k]);
  if (!have.length || have.length === 4) return;
  const pos = k => outer.getObjectByName('__w_' + k + '_s').position;
  for (const k of all) {
    if (rig.wheels[k]) continue;
    const side = k[0], axle = k[1];
    const src = have.find(h => h[1] === axle) || have.find(h => h[0] === side) || have[0], sp = pos(src);
    const sameAxle = have.find(h => h[1] === axle), sameSide = have.find(h => h[0] === side), any = have[0];
    const x = sameSide ? pos(sameSide).x : -pos(any).x;
    const z = sameAxle ? pos(sameAxle).z : info.wb ? pos(any).z + (axle === 'F' ? info.wb : -info.wb) : -pos(any).z * .95;
    const cl = outer.getObjectByName('__w_' + src + '_s').clone(true);
    cl.name = '__w_' + k + '_s'; cl.children[0].name = '__w_' + k + '_r';
    cl.position.set(x, sp.y, z); if (src[0] !== side) cl.scale.x *= -1;
    outer.add(cl); rig.wheels[k] = rig.wheels[src];
  }
}

// Rul alohida qism bo'lmasa: haydovchi ko'zidan pastga-oldinga nur yuborib rul markazini topamiz,
// so'ng shu atrofdagi uchburchaklarni (rul diski) boshqa qismlardan ajratib, aylanadigan guruhga o'tkazamiz.
export const defaultEye = spec => new THREE.Vector3(spec.W * .22, spec.H * .78, -spec.L * .02);
function rayFindSteer(outer, spec, rig) {
  for (const dz of [0, -.15, -.3]) for (const mode of [0, 1]) { rayFindSteerAt(outer, spec, rig, defaultEye(spec).add(new THREE.Vector3(0, 0, dz)), mode); if (rig.steer) return; }
}
function rayFindSteerAt(outer, spec, rig, eye, mode) {
  outer.updateMatrixWorld(true);
  const meshes = [];
  outer.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !/__w_/.test(chainName(o)) && !(o.material.transparent && o.material.opacity < .9)) meshes.push(o); });
  const rc = new THREE.Raycaster(); rc.near = .25; rc.far = 1.1;
  // Nurlar yelpig'ichi: eng yaqin "gardish" urilishlarining chetlari rulning yuqori/pastki (chap/o'ng) nuqtalari
  const fan = (mk, from, to) => {
    const hits = [];
    for (let a = from; a <= to; a += 1) { rc.set(eye, mk(a).normalize()); const h = rc.intersectObjects(meshes, false)[0]; if (h) hits.push({ a, p: h.point.clone(), d: h.distance }); }
    if (!hits.length) return null;
    const dmin = Math.min(...hits.map(h => h.d)), near = hits.filter(h => h.d < dmin + .14);
    // bir-biriga yaqin (burchak oralig'i <= 8°) urilishlar guruhi; eng yaqin urilish turgan guruh olinadi
    const groups = [[near[0]]];
    for (let i = 1; i < near.length; i++) { if (near[i].a - near[i - 1].a > 8) groups.push([]); groups[groups.length - 1].push(near[i]); }
    const g = groups.find(q => q.some(h => h.d === dmin));
    return [g[0], g[g.length - 1]];
  };
  const tan = a => Math.tan(a * Math.PI / 180);
  // Vertikal: yuqoridan pastga birinchi yaqin urilish = gardish tepasi; undan keyingi eng yaqin nuqta = markaz (hub)
  let vb, mid, dia;
  if (mode === 0) {
    const vh = [];
    for (let a = -6; a <= 60; a++) { rc.set(eye, new THREE.Vector3(0, -tan(a), 1).normalize()); const h = rc.intersectObjects(meshes, false)[0]; if (h) vh.push({ a, p: h.point.clone(), d: h.distance }); }
    const ti = vh.findIndex(h => h.d < .85); if (ti < 0) return;
    const top = vh[ti]; let hubH = top;
    for (const h of vh) if (h.a > top.a + 4 && h.a <= top.a + 40 && h.d < hubH.d + .001 && h.d < .85) hubH = h;
    if (hubH === top) return;
    vb = [top, hubH]; mid = hubH.p.clone(); dia = top.p.distanceTo(hubH.p) * 2;
  } else { vb = fan(a => new THREE.Vector3(0, -tan(a), 1), 2, 60); if (!vb) return; mid = vb[0].p.clone().add(vb[1].p).multiplyScalar(.5); dia = vb[0].p.distanceTo(vb[1].p); }
  if (dia < .12 || dia > .6) return;
  const fw = mid.clone().sub(eye).normalize(), side = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 1, 0)).normalize();
  // Gorizontal: markazdan ikki tomonga, masofa deyarli o'zgarmay turguncha (rul tekisligi) yuramiz
  const ray = a => { rc.set(eye, fw.clone().addScaledVector(side, tan(a)).normalize()); const h = rc.intersectObjects(meshes, false)[0]; return h ? { a, p: h.point.clone(), d: h.distance } : null; };
  const h0 = ray(0); if (!h0) return;
  const walk = s => { let last = h0, prev = h0.d; for (let a = s; Math.abs(a) <= 30; a += s) { const h = ray(a); if (!h || Math.abs(h.d - prev) > .05) break; last = h; prev = h.d; } return last; };
  const hb = [walk(-1), walk(1)];
  if (!hb) return;
  // Gardishning 3 nuqtasi (tepa, chap, o'ng) orqali aylana: markaz va o'q
  const T0 = vb[0].p, a = hb[0].p.clone().sub(T0), b = hb[1].p.clone().sub(T0), axb = new THREE.Vector3().crossVectors(a, b);
  if (axb.lengthSq() < 1e-6) return;
  const hub = T0.clone().add(new THREE.Vector3().crossVectors(b.clone().multiplyScalar(a.lengthSq()).sub(a.clone().multiplyScalar(b.lengthSq())), axb).divideScalar(2 * axb.lengthSq()));
  const rad = hub.distanceTo(T0);
  if (rad < .13 || rad > .24 || hub.z < defaultEye(spec).z + .15) return; // o'rindiq va h.k. emas
  const axis = axb.normalize(); if (axis.z > 0) axis.negate();
  if (axis.z > -.55) return;
  dia = rad * 2;
  { // Halqa testi: gardish bo'ylab 16 nuqtaga nur — ko'pi gardishga tegishi kerak
    const u = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(1, 0, 0)).normalize(), w = new THREE.Vector3().crossVectors(axis, u);
    let ok = 0;
    for (let k = 0; k < 16; k++) {
      const p = hub.clone().addScaledVector(u, Math.cos(k / 16 * Math.PI * 2) * rad * .96).addScaledVector(w, Math.sin(k / 16 * Math.PI * 2) * rad * .96);
      const dir = p.clone().sub(eye), dist = dir.length(); rc.set(eye, dir.normalize());
      const h = rc.intersectObjects(meshes, false)[0]; if (h && Math.abs(h.distance - dist) < .06) ok++;
    }
    if (ok < 11) return;
  }
  captureSteer(outer, spec, rig, hub, axis, Math.min(.25, dia / 2 + .03), meshes);
}

// Rul tekisligi atrofidagi (silindr ichidagi) barcha uchburchaklar aylanadigan "__steer" guruhiga o'tkaziladi:
// gardish, o'rtadagi signal qismi, logotip va tugmalar birga buriladi; asl joyida nusxa qolmaydi.
const steerMeshes = outer => { const a = []; outer.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !/__w_|__steer/.test(chainName(o)) && !(o.material.transparent && o.material.opacity < .9)) a.push(o); }); return a; };
function pickSteer(meshes, hub, axis, R, T = .1, F = .13) {
  const v = new THREE.Vector3(), d = new THREE.Vector3(), pick = []; let maxR = 0, cnt = 0;
  for (const m of meshes) {
    const g = m.geometry, pos = g.attributes.position; if (!pos || g.groups.length > 1 || Array.isArray(m.material)) continue;
    const n = pos.count, P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
    const idx = g.index ? g.index.array : null, tc = (idx ? idx.length : n) / 3, take = [], keep = [];
    const vi = (t, k) => idx ? idx[t * 3 + k] : t * 3 + k;
    // har bir nuqta: rul o'qidan masofasi va o'q bo'ylab joyi
    const AL = new Float32Array(n), RR = new Float32Array(n);
    for (let i = 0; i < n; i++) { d.set(P[i * 3] - hub.x, P[i * 3 + 1] - hub.y, P[i * 3 + 2] - hub.z); const al = d.dot(axis); AL[i] = al; RR[i] = d.addScaledVector(axis, -al).length(); }
    const tk = new Uint8Array(tc); let any = 0;
    for (let t = 0; t < tc; t++) {
      let ok = true;
      for (let k = 0; k < 3; k++) { const i = vi(t, k); if (AL[i] > F || AL[i] < -T || RR[i] > R) { ok = false; break; } } // faqat rul tekisligi atrofi
      if (ok) { // katta (tekis panel) uchburchaklar rulga kirmaydi
        const i0 = vi(t, 0), i1 = vi(t, 1), i2 = vi(t, 2), e = (p, q) => Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 1] - P[q * 3 + 1], P[p * 3 + 2] - P[q * 3 + 2]);
        if (Math.max(e(i0, i1), e(i1, i2), e(i2, i0)) > .11) ok = false;
      }
      if (ok) { tk[t] = 1; any++; }
    }
    let near = any; if (!near) for (let i = 0; i < n; i++) if (RR[i] < Math.max(R, .23) && AL[i] < F && AL[i] > -T) { near = 1; break; }
    if (near) {
      // Bo'lakni yaxlit olish: bir-biriga ulangan uchburchaklar (bitta bo'lak — masalan gardishning yog'och qismi) qisman
      // olingan bo'lsa, rul doirasidan chiqmasa, butunlay olinadi. Aks holda yarmi joyida qotib qoladi.
      const weld = new Map(), wid = new Int32Array(n);
      for (let i = 0; i < n; i++) { const key = Math.round(P[i * 3] * 2e3) + ',' + Math.round(P[i * 3 + 1] * 2e3) + ',' + Math.round(P[i * 3 + 2] * 2e3); let w = weld.get(key); if (w === undefined) { w = weld.size; weld.set(key, w); } wid[i] = w; }
      const par = new Int32Array(weld.size).map((_, i) => i), find = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
      for (let t = 0; t < tc; t++) { const a = find(wid[vi(t, 0)]), b = find(wid[vi(t, 1)]), c = find(wid[vi(t, 2)]); par[a] = b; par[find(c)] = find(b); }
      // rul gardishi odatda 18-23 sm radiusda: topilgan doira kichik bo'lsa ham (ichki halqa topilgan) gardish sig'adi
      const RX = Math.max(R * 1.2, .245), RI = Math.max(R * 1.12, .235);
      const comp = new Map(); // ildiz -> [olingan, jami, chetga chiqadimi, rul doirasidan sal chiqadimi]
      for (let t = 0; t < tc; t++) {
        const r = find(wid[vi(t, 0)]); let s = comp.get(r); if (!s) comp.set(r, s = [0, 0, 0, 0]);
        s[0] += tk[t]; s[1]++;
        for (let k = 0; k < 3; k++) { const i = vi(t, k); if (RR[i] > RX || AL[i] > F + .05 || AL[i] < -T - .05) s[2] = 1; if (RR[i] > RI || AL[i] > F || AL[i] < -Math.min(T, .05)) s[3] = 1; } // orqadagi (ustun, richaglar) olinmaydi
      }
      // qisman olingan bo'lak yoki rul doirasi ichida to'liq turgan bo'lak (uzun uchburchakli gardish qismi) — butunlay olinadi
      for (let t = 0; t < tc; t++) { const s = comp.get(find(wid[vi(t, 0)])); if (!tk[t] && !s[2] && ((s[0] && s[0] / s[1] >= .05) || (!s[3] && s[1] >= 8))) tk[t] = 1; }
    }
    for (let t = 0; t < tc; t++) {
      const ids = [vi(t, 0), vi(t, 1), vi(t, 2)];
      if (tk[t]) { take.push(...ids); for (const i of ids) maxR = Math.max(maxR, RR[i]); } else keep.push(...ids);
    }
    if (take.length) { pick.push({ m, take, keep, P }); cnt += take.length / 3; }
  }
  return { pick, cnt, maxR };
}
function moveToSteer(sw, pick) {
  for (const { m, take, keep } of pick) {
    const mk = list => { const g = new THREE.BufferGeometry(); for (const nm in m.geometry.attributes) g.setAttribute(nm, m.geometry.attributes[nm]); g.setIndex(list); g.computeBoundingSphere(); return g; };
    const sm = new THREE.Mesh(mk(take), m.material); sm.userData.shared = true;
    sm.position.copy(m.position); sm.quaternion.copy(m.quaternion); sm.scale.copy(m.scale); m.parent.add(sm); sm.updateMatrixWorld(true); sw.attach(sm);
    if (keep.length) m.geometry = mk(keep); else m.parent.remove(m);
  }
}
// Eng yupqa yo'nalish (rul o'qi) — nuqtalar bo'yicha
function thinAxis(pts, c) {
  let best = null, bv = 1e9; const d = new THREE.Vector3();
  for (let i = 0; i < 400; i++) {
    const u = i / 400, th = Math.acos(1 - u), ph = i * 2.39996; d.set(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th));
    let s = 0, s2 = 0; for (const p of pts) { const x = (p.x - c.x) * d.x + (p.y - c.y) * d.y + (p.z - c.z) * d.z; s += x; s2 += x * x; }
    const varr = s2 / pts.length - (s / pts.length) ** 2; if (varr < bv) { bv = varr; best = d.clone(); }
  }
  if (best.z > 0) best.negate(); return best;
}
function captureSteer(outer, spec, rig, hub, axis, R, meshes = steerMeshes(outer), pre = []) {
  outer.updateMatrixWorld(true);
  const { pick, cnt, maxR } = pickSteer(meshes, hub, axis, R);

  if (!pre.length && (cnt < 40 || maxR < .13)) return false; // rulga o'xshamaydi
  const sw = new THREE.Group(); sw.name = '__steer'; sw.position.copy(hub);
  sw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis); outer.add(sw); outer.updateMatrixWorld(true);
  for (const m of pre) sw.attach(m);
  moveToSteer(sw, pick);
  for (let it = 0; it < 2; it++) if (!refineSteer(outer, sw)) break;
  // rul hech qachon shaffof emas (ba'zi modellarda teksturaning alfa kanali buzuq — Range Rover'da rul ko'rinmasdi)
  sw.traverse(m => { if (m.isMesh && m.material.transparent && m.material.opacity >= .85) { m.material = m.material.clone(); m.material.transparent = false; m.material.alphaTest = 0; m.material.depthWrite = true; } });
  rig.steer = { base: sw.quaternion.clone(), eye: new THREE.Vector3(hub.x, Math.min(hub.y + .3, spec.H * .8), Math.max(hub.z - .6, defaultEye(spec).z - .04)) };
  return true;
}
// O'qni aniqlashtirish: gardish (eng chetdagi nuqtalar) tekisligi topiladi, o'q shu tekislikka tik qilib, markaz gardish
// markaziga suriladi. O'q bir necha gradus qiyshiq bo'lsa, rul burilganda "tebranib" aylanadi (Land Cruiser'da 7° edi).
function refineSteer(outer, sw) {
  outer.updateMatrixWorld(true);
  const inv = sw.matrixWorld.clone().invert(), v = new THREE.Vector3(), pts = [];
  sw.traverse(m => {
    if (!m.isMesh) return; const p = m.geometry.attributes.position, ix = m.geometry.index;
    const list = ix ? new Set(ix.array) : null, n = p.count, step = Math.max(1, (list ? list.size : n) / 6000 | 0); let k = 0;
    for (const i of list || Array.from({ length: n }, (_, j) => j)) { if (k++ % step) continue; v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); pts.push(v.x, v.y, v.z); }
  });
  let rmax = 0; for (let i = 0; i < pts.length; i += 3) rmax = Math.max(rmax, Math.hypot(pts[i], pts[i + 1]));
  // gardish halqasi: qaysi radiusda (±2 sm) aylana eng to'liq yopiladi — o'sha halqa olinadi (bo'rtiq richaglar adashtirmasin)
  let band = null;
  for (let rr = .13; rr <= Math.min(.25, rmax); rr += .005) {
    const bins = new Uint8Array(36); let cnt = 0;
    for (let i = 0; i < pts.length; i += 3) { const r = Math.hypot(pts[i], pts[i + 1]); if (Math.abs(r - rr) < .02) { bins[((Math.atan2(pts[i + 1], pts[i]) + Math.PI) / (2 * Math.PI) * 36 | 0) % 36] = 1; cnt++; } }
    let cov = 0; for (const q of bins) cov += q; const sc = cov * 1e5 + cnt;
    if (!band || sc > band.sc || (cov === band.cov && rr > band.rr && cnt > band.cnt * .6)) band = { sc, cov, cnt, rr };
  }
  if (!band || band.cov < 30) return false;
  const rim0 = []; for (let i = 0; i < pts.length; i += 3) if (Math.abs(Math.hypot(pts[i], pts[i + 1]) - band.rr) < .02) rim0.push(pts[i], pts[i + 1], pts[i + 2]);
  if (rim0.length / 3 < 150 || rmax < .12) return false;
  const coverage = arr => { const bins = new Uint8Array(24); for (let i = 0; i < arr.length; i += 3) bins[((Math.atan2(arr[i + 1], arr[i]) + Math.PI) / (2 * Math.PI) * 24 | 0) % 24] = 1; let s = 0; for (const q of bins) s += q; return s; };
  // tekislik: z = a·x + b·y + c (eng kichik kvadratlar); gardishdan uzoq nuqtalar (qanotchalar, ustun) 2 marta chiqarib tashlanadi
  let a = 0, b = 0, c = 0, rms = 1, n = 0, rim = rim0, planeOK = true;
  for (let pass = 0; pass < 3; pass++) {
    n = rim.length / 3; if (n < 120) { planeOK = false; break; }
    let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sz = 0, sxz = 0, syz = 0;
    for (let i = 0; i < rim.length; i += 3) { const x = rim[i], y = rim[i + 1], z = rim[i + 2]; sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y; sz += z; sxz += x * z; syz += y * z; }
    const M = new THREE.Matrix3().set(sxx, sxy, sx, sxy, syy, sy, sx, sy, n); if (Math.abs(M.determinant()) < 1e-12) { planeOK = false; break; }
    [a, b, c] = new THREE.Vector3(sxz, syz, sz).applyMatrix3(M.invert()).toArray();
    let res = 0; for (let i = 0; i < rim.length; i += 3) res += (rim[i + 2] - a * rim[i] - b * rim[i + 1] - c) ** 2;
    rms = Math.sqrt(res / n); if (pass === 2) break;
    const lim = Math.max(.012, rms * 1.5), keep = [];
    for (let i = 0; i < rim.length; i += 3) if (Math.abs(rim[i + 2] - a * rim[i] - b * rim[i + 1] - c) < lim) keep.push(rim[i], rim[i + 1], rim[i + 2]);
    rim = keep;
  }
  const nrm = new THREE.Vector3(-a, -b, 1).normalize(), tilt = Math.acos(nrm.z);
  // tekislik ishonchli bo'lishi uchun: gardish to'liq aylana (24 bo'lakdan 20 tasi), nuqtalar tekislikka yaqin, burchak kichik.
  // Aks holda o'qqa tegmaymiz (Onix'da noto'g'ri tekislik chiqardi), faqat markaz to'g'rilanadi.
  const tiltOK = planeOK && coverage(rim) >= 20 && rms <= .02 && tilt <= .2;

  if (!tiltOK) { a = b = 0; nrm.set(0, 0, 1); c = 0; for (let i = 2; i < rim0.length; i += 3) c += rim0[i]; c /= rim0.length / 3; }
  // markaz: gardish nuqtalariga aylana (Kasa usuli), chetdagi bo'rtiqlar (richag, tugma) 2 marta chiqarib tashlanadi
  let cx = 0, cy = 0;
  { let ring = rim0;
    for (let pass = 0; pass < 3; pass++) {
      let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0, m = 0;
      for (let i = 0; i < ring.length; i += 3) { const x = ring[i], y = ring[i + 1], z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z; m++; }
      const K = new THREE.Matrix3().set(Sxx, Sxy, Sx, Sxy, Syy, Sy, Sx, Sy, m); if (m < 60 || Math.abs(K.determinant()) < 1e-12) break;
      const q = new THREE.Vector3(Sxz, Syz, Sz).applyMatrix3(K.invert()), kx = q.x / 2, ky = q.y / 2, kr = Math.sqrt(Math.max(0, q.z + kx * kx + ky * ky));
      if (Math.hypot(kx, ky) > .05) break; cx = kx; cy = ky;
      let e2 = 0; for (let i = 0; i < ring.length; i += 3) e2 += (Math.hypot(ring[i] - kx, ring[i + 1] - ky) - kr) ** 2;
      const lim = Math.max(.006, Math.sqrt(e2 / m) * 1.5), keep = [];
      for (let i = 0; i < ring.length; i += 3) if (Math.abs(Math.hypot(ring[i] - kx, ring[i + 1] - ky) - kr) < lim) keep.push(ring[i], ring[i + 1], ring[i + 2]);
      ring = keep;
    } }
  if ((!tiltOK || tilt < .012) && Math.hypot(cx, cy) < .003) return false;
  const p0 = new THREE.Vector3(cx, cy, tiltOK ? a * cx + b * cy + c : 0);
  // bolalar dunyodagi joyida qoladi, faqat aylanish guruhining o'qi va markazi o'zgaradi
  const kids = [...sw.children]; for (const ch of kids) outer.attach(ch);
  sw.position.add(p0.applyQuaternion(sw.quaternion));
  sw.quaternion.multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm));
  outer.updateMatrixWorld(true); for (const ch of kids) sw.attach(ch);
  return true;
}
// Rul gardishini "aylana ovi" bilan topish: markaz, egilish burchagi va radius bo'yicha
// eng to'liq aylana (24 bo'lakdan nechtasida gardish nuqtasi bor) tanlanadi.
function ringSearch(outer, spec) {
  outer.updateMatrixWorld(true);
  const H = spec.H, L = spec.L, v = new THREE.Vector3(), raw = [];
  outer.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || /__w_/.test(chainName(o))) return;
    const pos = o.geometry.attributes.position; if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (Math.abs(v.x) < .75 && v.y > H * .42 && v.y < H * .95 && v.z > -L * .22 && v.z < L * .3) raw.push(v.x, v.y, v.z);
    }
  });
  let n = raw.length / 3; if (n < 200) return null;
  const step = Math.max(1, Math.ceil(n / 12000)), P = []; for (let i = 0; i < n; i += step) P.push(raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]); n = P.length / 3;
  const bins = new Uint8Array(24), loc = new Float32Array(n * 3); let ln = 0, lc = null;
  const local = (cx, cy, cz) => { // markaz atrofidagi nuqtalar (har markaz uchun bir marta)
    const k = cx + ',' + cy + ',' + cz; if (k === lc) return; lc = k; ln = 0;
    for (let i = 0; i < n * 3; i += 3) { const dx = P[i] - cx, dy = P[i + 1] - cy, dz = P[i + 2] - cz;
      if (dx < .26 && dx > -.26 && dy < .26 && dy > -.26 && dz < .26 && dz > -.26) { loc[ln++] = dx; loc[ln++] = dy; loc[ln++] = dz; } }
  };
  const score = (cx, cy, cz, t, R) => {
    const ay = Math.sin(t), az = -Math.cos(t), uy = -az, uz = ay; // a = (0, sin t, -cos t); u = x o'qi; w = a × x
    local(cx, cy, cz); bins.fill(0); let cnt = 0;
    for (let i = 0; i < ln; i += 3) {
      const dx = loc[i], dy = loc[i + 1], dz = loc[i + 2];
      const al = dy * ay + dz * az; if (al > .03 || al < -.03) continue;
      const pw = dy * uy + dz * uz, r = Math.sqrt(dx * dx + pw * pw);
      if (r < R - .025 || r > R + .025) continue;
      bins[((Math.atan2(pw, dx) + Math.PI) / (2 * Math.PI) * 24 | 0) % 24] = 1; cnt++;
    }
    let b = 0; for (let k = 0; k < 24; k++) b += bins[k]; return b * 10000 + Math.min(cnt, 9999);
  };
  const tilts = [10, 16, 22, 28, 34, 40].map(d => d * Math.PI / 180), radii = [.165, .18, .195];
  let best = null;
  const test = (x, y, z, t, R) => { const sc = score(x, y, z, t, R); if (!best || sc > best.sc) best = { sc, x, y, z, t, R }; };
  for (let x = -.55; x <= .55; x += .05) { if (Math.abs(x) < .15) continue;
    for (let y = H * .5; y <= H * .85; y += .05) for (let z = -L * .15; z <= L * .22; z += .05) for (const t of tilts) for (const R of radii) test(x, y, z, t, R); }
  if (!best || best.sc < 18 * 10000) return null;
  const b0 = { ...best };
  for (let x = b0.x - .03; x <= b0.x + .031; x += .01) for (let y = b0.y - .03; y <= b0.y + .031; y += .01) for (let z = b0.z - .03; z <= b0.z + .031; z += .01)
    for (const dt of [-.05, 0, .05]) for (const R of [b0.R - .015, b0.R - .0075, b0.R, b0.R + .0075, b0.R + .015]) test(x, y, z, b0.t + dt, R);
  if (best.sc < 21 * 10000) return null; // to'liq aylana emas
  return { c: new THREE.Vector3(best.x, best.y, best.z), a: new THREE.Vector3(0, Math.sin(best.t), -Math.cos(best.t)), R: best.R };
}

// Qo'lda berilgan joy (models.json: "steerAt": [x, y, z, radius]) bo'yicha rulni olish
function hintSteer(outer, spec, rig, at) {
  const hub = new THREE.Vector3(at[0], at[1], at[2]), R = (at[3] || .19) + .03, meshes = steerMeshes(outer);
  let axis = new THREE.Vector3(0, .38, -.92).normalize();
  outer.updateMatrixWorld(true);
  for (let it = 0; it < 2; it++) { // o'qni aniqlashtirish: olingan nuqtalarning eng yupqa yo'nalishi
    const { pick } = pickSteer(meshes, hub, axis, R, .12, .08), pts = [];
    for (const { take, P } of pick) for (let k = 0; k < take.length; k += 3) { const i = take[k]; pts.push(new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); }
    if (pts.length < 30) break;
    const a = thinAxis(pts.length > 3000 ? pts.filter((_, i) => i % Math.ceil(pts.length / 3000) === 0) : pts, hub);
    if (a.z < -.5) axis = a;
  }
  captureSteer(outer, spec, rig, hub, axis, R, meshes);
}

const tireGeos = {};
function wheelGeo(wr) {
  const k = wr.toFixed(2);
  if (!tireGeos[k]) {
    const t = new THREE.CylinderGeometry(wr, wr, .26, 18); t.rotateZ(Math.PI / 2);
    const r = new THREE.CylinderGeometry(wr * .62, wr * .62, .28, 10); r.rotateZ(Math.PI / 2);
    tireGeos[k] = [t, r];
  }
  return tireGeos[k];
}

// Oddiy rul (modelda rul bo'lmasa yoki oddiy mashina uchun)
function procWheel(parent, eye) {
  const sw = new THREE.Group(); sw.position.set(eye.x, eye.y - .3, eye.z + .5);
  const base = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, .45, -.9).normalize());
  sw.quaternion.copy(base); parent.add(sw);
  sw.add(new THREE.Mesh(new THREE.TorusGeometry(.19, .025, 8, 28), M.dark));
  sw.add(new THREE.Mesh(new THREE.BoxGeometry(.36, .04, .02), M.dark));
  const sp2 = new THREE.Mesh(new THREE.BoxGeometry(.04, .19, .02), M.dark); sp2.position.y = -.09; sw.add(sp2);
  sw.add(new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .04, 12).rotateX(Math.PI / 2), M.chrome));
  return [sw, base];
}
// Mashina 3D obyektini yasaydi. Qaytaradi: {root, wheels, front, tail, sign, spec}
export function buildCar(spec, color, plate = randomPlate(), detail = false) {
  const t = T[spec.type], L = spec.L, W = spec.W;
  const k = (spec.H - t.gc) / (t.hb + t.ch), hb = t.hb * k, ch = t.ch * k, gc = t.gc, wr = t.wr;
  const root = new THREE.Group(); root.userData.spec = spec;
  const body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshStandardMaterial({ color, metalness: .55, roughness: .3, envMap: envTex, envMapIntensity: .7 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff1418, emissiveIntensity: 1.3 });
  const paintMats = [paint];
  const out = { root, body, wheels: [], front: [], tail, paint, spec, sign: null, model: false, paintMats, wr,
    steerWheel: null, steerBase: null, eye: null,
    setColor(c) { for (const m of paintMats) m.color.set(c); },
    setBrake(on) { this.tail.emissiveIntensity = on ? 4.5 : 1.3; if (this.tailMats) for (const m of this.tailMats) m.emissiveIntensity = on ? 3 : .6; },
    // rul burilishi: s = -1..1 (musbat = chapga)
    setSteer(s) { if (this.steerWheel) { this.steerWheel.quaternion.copy(this.steerBase); this.steerWheel.rotateZ(s * 2.4); } for (const f of this.front) f.rotation.y = s * .45; } };
  const z0 = -L / 2;

  const mkey = detail === 'lod' ? spec.id + '@lod' : spec.id;
  if (detail && detail !== 'far' && modelCache[mkey]) {
    const m = modelCache[mkey].clone(true), swap = new Map();
    out.tailMats = [];
    m.traverse(o => {
      if (!o.isMesh) return;
      const fix = mt => {
        if (TAIL_RE.test(mt.name) && !mt.transparent && mt.emissive) { // tormoz chiroqlari
          if (!swap.has(mt)) { const c = mt.clone(); c.emissive.set(0xff1418); c.emissiveIntensity = .6; swap.set(mt, c); out.tailMats.push(c); } return swap.get(mt);
        }
        if (!mt.userData.paint) return mt; if (!swap.has(mt)) { const c = mt.clone(); c.map = null; c.color.set(color); c.metalness = Math.max(c.metalness, .5); c.roughness = Math.min(c.roughness, .35); c.needsUpdate = true; swap.set(mt, c); paintMats.push(c); } return swap.get(mt); };
      o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
    });
    body.add(m); out.model = true;
    const rig = modelCache[mkey].userData.rig || { wheels: {} };
    for (const k in rig.wheels) {
      const s = m.getObjectByName('__w_' + k + '_s'), r = m.getObjectByName('__w_' + k + '_r');
      if (!s || !r) continue; out.wheels.push(r); if (k[1] === 'F') out.front.push(s); out.wr = rig.wheels[k];
    }
    if (rig.steer) { out.steerWheel = m.getObjectByName('__steer'); out.steerBase = rig.steer.base.clone(); out.eye = rig.steer.eye.clone(); }
    else out.eye = defaultEye(spec); // rul topilmasa ustidan ikkinchi rul qo'yilmaydi (Porsche dagi "ikkita rul" xatosi)
  } else {
    const B = { paint: [], glass: [], dark: [], chrome: [], head: [], tail: [], plate: [] };
    const box = (b, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); B[b].push(g); };
    let g = prism(z0, L / 2, z0 + L * .02, L / 2 - L * (spec.type === 'van' ? .015 : spec.type === 'boxy' ? .02 : .06), W, W * .97, hb);
    g.translate(0, gc, 0); B.paint.push(g);
    const [a, b, c, d] = t.cab, cw = W * t.tw, ctw = t.boxy ? cw * .98 : cw * .84;
    g = prism(z0 + L * a, z0 + L * b, z0 + L * c, z0 + L * d, cw, ctw, ch); g.translate(0, gc + hb, 0); B.glass.push(g);
    box('paint', ctw * 1.02, .06, L * (d - c), 0, gc + hb + ch, z0 + L * (c + d) / 2);
    box('paint', cw * 1.01, .07, L * (b - a), 0, gc + hb + .03, z0 + L * (a + b) / 2);
    // ustunlar (B-stoyka)
    const pz = z0 + L * ((a + b) / 2 + (c + d) / 2) / 2;
    for (const s of [-1, 1]) box('paint', .06, ch * .96, .16, s * ((cw + ctw) / 4 + .005), gc + hb + ch / 2, pz);
    box('dark', W * 1.01, hb * .3, .14, 0, gc + hb * .18, L / 2);
    box('dark', W * 1.01, hb * .3, .14, 0, gc + hb * .18, -L / 2);
    if (!spec.ev) box('dark', W * .42, hb * .26, .06, 0, gc + hb * .55, L / 2 + .005);
    else box('chrome', W * .34, .035, .04, 0, gc + hb * .6, L / 2 + .01);
    const hy = gc + hb * .74;
    for (const s of [-1, 1]) {
      if (spec.round) { const cg = new THREE.CylinderGeometry(.12, .12, .08, 16); cg.rotateX(Math.PI / 2); cg.translate(s * W * .36, hy, L / 2 + .02); B.head.push(cg); }
      else box('head', W * .24, hb * .14, .06, s * W * .33, hy, L / 2 + .005);
      box('tail', W * .22, hb * .15, .06, s * W * .35, gc + hb * .76, -L / 2 - .005);
      box('paint', .16, .12, .1, s * (cw / 2 + .08), gc + hb + ch * .22, z0 + L * b - .2);
      box('dark', .16, wr * .5, L * .27, s * (W / 2 + .005), gc + .05, L / 2 - L * .18);
      box('dark', .16, wr * .5, L * .27, s * (W / 2 + .005), gc + .05, -L / 2 + L * .19);
    }
    if (spec.bar) { box('head', W * .55, .03, .05, 0, hy + .07, L / 2 + .01); box('tail', W * .92, .05, .05, 0, gc + hb * .76, -L / 2 - .012); }
    if (['suv', 'boxy', 'cross'].includes(spec.type)) for (const s of [-1, 1]) box('dark', .05, .05, L * (d - c) * .9, s * ctw * .42, gc + hb + ch + .07, z0 + L * (c + d) / 2);
    if (spec.spare) { const sg = new THREE.CylinderGeometry(wr * .95, wr * .95, .25, 18); sg.rotateX(Math.PI / 2); sg.translate(0, gc + hb * .7, z0 - .14); B.dark.push(sg); }
    if (detail !== 'far') for (const s of [1, -1]) { const pg = new THREE.PlaneGeometry(.52, .12); if (s < 0) pg.rotateY(Math.PI); pg.translate(0, gc + hb * .3, s * (L / 2 + .075)); B.plate.push(pg); }
    const mats = { paint, glass: M.glass, dark: M.dark, chrome: M.chrome, head: M.head, tail, plate: detail === 'far' ? (farPlate || (farPlate = plateMat('01A000AA'))) : plateMat(plate) };
    for (const key in B) if (B[key].length) body.add(new THREE.Mesh(mergeGeometries(B[key]), mats[key]));
    // g'ildiraklar
    const [tg, rg] = wheelGeo(wr), wx = W / 2 - .15;
    if (detail === 'far') { // uzoqdagi o'rinbosar: 4 g'ildirak 2 ta meshga birlashadi
      const ts = [], rs = [];
      for (const [s, zz] of [[-1, L / 2 - L * .18], [1, L / 2 - L * .18], [-1, -L / 2 + L * .19], [1, -L / 2 + L * .19]]) { ts.push(tg.clone().translate(s * wx, wr, zz)); rs.push(rg.clone().translate(s * wx, wr, zz)); }
      root.add(new THREE.Mesh(mergeGeometries(ts), M.tire), new THREE.Mesh(mergeGeometries(rs), M.rim));
    } else
    for (const [s, zz, fr] of [[-1, L / 2 - L * .18, 1], [1, L / 2 - L * .18, 1], [-1, -L / 2 + L * .19, 0], [1, -L / 2 + L * .19, 0]]) {
      const piv = new THREE.Group(); piv.position.set(s * wx, wr, zz);
      const spin = new THREE.Group(); spin.add(new THREE.Mesh(tg, M.tire), new THREE.Mesh(rg, M.rim)); piv.add(spin);
      root.add(piv); out.wheels.push(spin); if (fr) out.front.push(piv);
    }
    // salon: panel va rul (faqat o'yinchi mashinasida, ichki kamera uchun)
    const ws = z0 + L * b, dy = gc + hb;
    out.eye = new THREE.Vector3(cw * .24, dy + ch * .5, ws - 1.0);
    if (detail && detail !== 'far') {
      const ey = out.eye.y, ez = out.eye.z;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(cw * .96, .3, .5), M.dark); dash.position.set(0, ey - .36, ws - .22); body.add(dash);
      [out.steerWheel, out.steerBase] = procWheel(body, out.eye);
    }
  }
  // soya, fara nuri, taksi belgisi
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, L * 1.2), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; root.add(sh);
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(7, 16), beamMat); bm.rotation.set(-Math.PI / 2, 0, Math.PI); bm.position.set(0, .06, L / 2 + 8.2); // tor tomoni mashinada, keng tomoni oldinda root.add(bm);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(.6, .22, .28), M.sign);
  sign.position.set(0, spec.H + .12, -L * .05); sign.visible = false; root.add(sign); out.sign = sign;
  if (detail === 'lod' && out.model) { // yo'ldagi mashina: uzoqda yengil o'rinbosar ko'rinadi
    const far = buildCar(spec, color, plate, 'far'), g = new THREE.Group();
    for (const ch of [...far.root.children]) if (ch !== far.sign && ch.material !== shadowMat && ch.material !== beamMat) g.add(ch);
    g.visible = false; root.add(g); out.far = g; paintMats.push(far.paint); out.tailMats.push(far.tail); out.near = true;
    out.setLod = function (near) { if (near !== this.near) { this.near = near; this.body.visible = near; g.visible = !near; } };
  }
  return out;
}

export function disposeCar(o) {
  const keep = new Set(Object.values(tireGeos).flat());
  o.root.traverse(m => { if (m.isMesh && !m.userData.shared && !keep.has(m.geometry)) m.geometry.dispose(); });
  for (const m of o.paintMats) m.dispose(); o.tail.dispose();
}
