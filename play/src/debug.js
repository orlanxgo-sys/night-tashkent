// Faqat ishlab chiquvchi uchun sinov yordamchilari (o'yin buni yuklamaydi).
// Brauzer konsolida: const D = await import('/src/debug.js'); await D.steerGrid(['han','p911'])
import * as THREE from 'three';
import * as C from './cars.js';

const n = () => window.__nt;
function overlay(url) {
  let img = document.getElementById('dbgimg');
  if (!img) { img = document.createElement('img'); img.id = 'dbgimg'; img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:999;object-fit:fill'; document.body.appendChild(img); }
  img.src = url; img.style.display = '';
}
export const hide = () => { const i = document.getElementById('dbgimg'); if (i) i.style.display = 'none'; };

// Har bir mashina uchun ikki kadr: yuqorida rul to'g'ri, pastda to'liq chapga burilgan
export async function steerGrid(ids, steer = 1) {
  const N = n(), cars = [];
  for (const [i, id] of ids.entries()) for (const s of [0, steer]) {
    await C.loadModel(id);
    const o = C.buildCar(C.CAR_BY_ID[id], '#2a6b45', 'X', true); o.root.position.set(i * 25 + (s ? 300 : 0), 0, 1500); o.setSteer(s); N.scene.add(o.root); cars.push(o);
  }
  const r = N.renderer, cv = r.domElement, W = cv.width, H = cv.height, cols = ids.length, w = W / cols | 0, h = H / 2 | 0, pr = r.getPixelRatio();
  const cam = new THREE.PerspectiveCamera(45, w / h, .05, 200);
  r.setScissorTest(true);
  cars.forEach((o, j) => {
    const i = j >> 1, s = j & 1; o.root.updateMatrixWorld(true);
    let tgt; if (o.steerWheel) { tgt = new THREE.Vector3(); o.steerWheel.getWorldPosition(tgt); } else { tgt = o.eye.clone(); tgt.z += 1; tgt.y -= .3; o.root.localToWorld(tgt); }
    const e = o.eye.clone(); o.root.localToWorld(e); cam.position.copy(e); cam.lookAt(tgt);
    const x = i * w, y = H - (s + 1) * h; r.setViewport(x / pr, y / pr, w / pr, h / pr); r.setScissor(x / pr, y / pr, w / pr, h / pr); r.render(N.scene, cam);
  });
  const url = cv.toDataURL('image/jpeg', .85);
  r.setScissorTest(false); r.setViewport(0, 0, cv.width / pr, cv.height / pr);
  cars.forEach(o => { N.scene.remove(o.root); C.disposeCar(o); });
  overlay(url);
  return ids.map((id, i) => id + (cars[i * 2].steerWheel ? '' : '(rul yo\'q)')).join(' ');
}

// Mashinalar oldidan ko'rinish (tormoz chiroqlari yoniq): qizil chiroq ko'rinsa — mashina teskari
export async function frontRow(ids, lod = false) {
  const N = n(), cars = [];
  for (const [i, id] of ids.entries()) {
    await C.loadModel(id, lod ? 'lod' : undefined);
    const o = C.buildCar(C.CAR_BY_ID[id], '#9aa0a6', 'X', lod ? 'lod' : true); o.root.position.set(-(i - (ids.length - 1) / 2) * 3.2, 0, 1500); o.setBrake(true); N.scene.add(o.root); cars.push(o);
  }
  N.view(0, 2.2, 1517, 0, .9, 1500); N.camera.fov = 70; N.camera.updateProjectionMatrix();
  N.renderer.render(N.scene, N.camera); overlay(N.renderer.domElement.toDataURL('image/jpeg', .85));
  cars.forEach(o => { N.scene.remove(o.root); C.disposeCar(o); });
  return 'o\'ngdan chapga: ' + ids.join(' ');
}

// Bitta mashina, istalgan burchakdan
export async function look(id, ang = 0, lod = false, dist = 7) {
  const N = n(); await C.loadModel(id, lod ? 'lod' : undefined);
  const o = C.buildCar(C.CAR_BY_ID[id], '#9aa0a6', 'X', lod ? 'lod' : true); o.root.position.set(0, 0, 1500); N.scene.add(o.root);
  N.view(Math.sin(ang) * dist, 1.6, 1500 + Math.cos(ang) * dist, 0, .7, 1500); N.camera.fov = 50; N.camera.updateProjectionMatrix();
  N.renderer.render(N.scene, N.camera); overlay(N.renderer.domElement.toDataURL('image/jpeg', .85));
  N.scene.remove(o.root); C.disposeCar(o); return id;
}

export async function ready() {
  await new Promise(r => { const i = setInterval(() => { if (window.__nt && document.getElementById('load').classList.contains('hide')) { clearInterval(i); r(); } }, 300); });
  n().view(0, 50, 1400, 0, 0, 1500); return 'tayyor';
}

// Rul markazini qo'lda topish: mashina sahnada qoladi, kamera haydovchi o'rnidan qaraydi.
let held = null;
export async function cabin(id, dx = 0, dy = 0, dz = -.1, fov = 70) {
  const N = n(); if (held) { N.scene.remove(held.root); C.disposeCar(held); }
  await C.loadModel(id); const o = C.buildCar(C.CAR_BY_ID[id], '#2a6b45', 'X', true); o.root.position.set(0, 0, 1500); N.scene.add(o.root); held = o;
  const e = o.eye.clone().add(new THREE.Vector3(dx, dy, dz)).add(o.root.position);
  N.view(e.x, e.y, e.z, e.x, e.y - 1.2, e.z + 3); N.camera.near = .02; N.camera.fov = fov; N.camera.updateProjectionMatrix();
  N.renderer.render(N.scene, N.camera); overlay(N.renderer.domElement.toDataURL('image/jpeg', .85)); return id;
}
// Ekrandagi nuqta (800x600 koordinatalarda) orqali mashina ichidagi 3D nuqta
export function hit(px, py, W = 800, H = 600) {
  const N = n(), rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(px / W * 2 - 1, -(py / H * 2 - 1)), N.camera);
  const h = rc.intersectObject(held.root, true)[0]; if (!h) return null;
  const p = held.root.worldToLocal(h.point.clone()); return p.toArray().map(v => +v.toFixed(3));
}
// Gardishning 4 nuqtasi (tepa, past, chap, o'ng — ekranda) orqali markaz va radius
export function rim(top, bot, left, right) {
  const P = [top, bot, left, right].map(([x, y]) => hit(x, y)); if (P.some(p => !p)) return 'nur tegmadi: ' + JSON.stringify(P);
  const V = P.map(p => new THREE.Vector3(...p)), c = V.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(.25);
  const r = V.reduce((a, b) => a + b.distanceTo(c), 0) / 4;
  return [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3), +r.toFixed(3)];
}
