// NIGHT TASHKENT — asosiy o'yin fayli
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CARS, CAR_BY_ID, buildCar, disposeCar, setEnv, loadCarModels, loadModel, loadRes, hasModel, fmt, LODD, lodNear } from './cars.js';
const parked = []; // avtoparkovkadagi turgan mashinalar (uzoqda yengil shaklda)
import { buildCity, collide, LANDMARKS, streetAt, CELL, N, LANES, WALL, glowTex } from './city.js';
import { Traffic, People, makePerson, animatePerson, WEIGHTS } from './life.js';
import { modelCache } from './cars.js';
const modelCacheHas = id => !!modelCache[id + '@lod'];
import { Highway, LANES as SKL, SK_EDGES } from './shashki.js';
import { Sound } from './audio.js';
import { Net, Account, Server } from './net.js';
import { Tablet } from './tablet.js';
import { makeHero, LOOKS, HERO_IDS } from './hero.js';
import { buildPlaces, buildGarageRoom } from './places.js';
import { buildWorld, surface, placeName, nearestRoad, roadQuery, WORLD_MARKS, PATHS } from './world.js';

const $ = id => document.getElementById(id);
const loadBar = (p, t) => { $('loadBar').style.width = p + '%'; if (t) $('loadTxt').textContent = t; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

// ---------- saqlash ----------
const KEY = 'nightTashkent.v1';
const isTouch = matchMedia('(pointer: coarse)').matches;
const S = { money: 100000, owned: ['matiz'], car: 'matiz', colors: {}, name: '', q: isTouch ? 0 : 1, vol: .7, dmg: 0, rides: 0, best: 0, hero: 'm', ctl: 'wheel' };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
// Lacetti endi Gentra nomi bilan yuradi (eski saqlanganlarni ko'chiramiz)
if (S.car === 'lacetti') S.car = 'gentra'; S.owned = [...new Set(S.owned.map(id => id === 'lacetti' ? 'gentra' : id))]; if (S.colors.lacetti) { S.colors.gentra = S.colors.lacetti; delete S.colors.lacetti; }
// Saqlash: shu qurilmada (localStorage) va serverdagi hisobga (nik bo'yicha) — boshqa qurilmadan kirsa ham davom etadi
const SAVE_KEYS = ['money', 'owned', 'car', 'colors', 'best', 'rides', 'dmg', 'hero'];
let cloudT = 0;
const persist = () => { S.ts = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } if (Account.ok && Account.me) { clearTimeout(cloudT); cloudT = setTimeout(cloudSave, 2500); } };
const saveObj = () => { const o = {}; for (const k of SAVE_KEYS) o[k] = S[k]; return o; };
function cloudSave() { cloudT = 0; if (Account.ok && Account.me) Account.save(saveObj(), S.ts).catch(() => { }); }
addEventListener('pagehide', () => { if (cloudT && Account.me) { clearTimeout(cloudT); cloudT = 0; try { navigator.sendBeacon(Server.base + 'api/save', new Blob([JSON.stringify({ ...Account.me, save: saveObj(), ts: S.ts })], { type: 'application/json' })); } catch { } } });
const myName = () => Account.me?.name || 'Haydovchi';
const carColor = id => S.colors[id] || CAR_BY_ID[id].colors[0];

// ---------- render ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: S.q > 0, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b1222, .0024);
const camera = new THREE.PerspectiveCamera(62, 1, .3, 3200);
scene.add(new THREE.HemisphereLight(0x5b6f9c, 0x1a140e, 1.25));
const moon = new THREE.DirectionalLight(0x9db4ff, .55); moon.position.set(-300, 500, -400); scene.add(moon);
const pm = new THREE.PMREMGenerator(renderer); setEnv(pm.fromScene(new RoomEnvironment(), .04).texture);

// Bloom (yorqinlik effekti) olib tashlandi: ba'zi GPU larda ekranning katta qismi qop-qora bo'lib qolardi.

// ---------- avtomatik grafika ----------
// Qurilma kuchi: grafik protsessor nomi (Adreno / Mali / Apple / NVIDIA ...), xotira va yadro soni bo'yicha boshlang'ich daraja.
// O'yin davomida FPS o'lchanadi: sekinlashsa daraja pasayadi, juda tez bo'lsa (bir marta) ko'tariladi.
const GPU = (() => { try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''); } catch { return ''; } })();
function guessQuality() {
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (!isTouch) return /NVIDIA|GeForce|RTX|GTX|Radeon RX|Radeon Pro|Apple M\d/i.test(GPU) ? 2 : 1;
  let q = 0; const ad = /Adreno[^0-9]*(\d{3})/i.exec(GPU), ma = /Mali-?G(\d+)/i.exec(GPU), xc = /Xclipse/i.test(GPU);
  if (ad) q = +ad[1] >= 730 ? 2 : +ad[1] >= 640 ? 1 : 0;
  else if (ma) { const n = +ma[1]; q = n >= 100 ? (n % 100 >= 10 && n >= 610 ? 1 : 0) + (n >= 720 ? 1 : 0) : n >= 76 ? 1 : 0; }
  else if (xc || /Apple/i.test(GPU)) q = 1;
  if (mem <= 3 || cores <= 4) q = 0; // kuchsiz telefon
  return Math.min(2, q);
}
const Q_GUESS = guessQuality();
if (S.qAuto === undefined) { S.qAuto = true; S.q = Q_GUESS; }
if (S.fpsCap === undefined) S.fpsCap = isTouch ? 60 : 0; // telefon qizib ketmasin: 60 FPS dan oshmaydi
const QN = ['Past', "O'rta", 'Yuqori'];
const fpsM = { acc: 0, n: 0, t: 0, good: 0, down: false, fps: 0 };
function autoQuality(ms) {
  if (!(mode === 'drive' || mode === 'foot') || ms > 250) return;
  fpsM.acc += ms; fpsM.n++; fpsM.t += ms; if (fpsM.t < 4000) return;
  const fps = 1000 / (fpsM.acc / fpsM.n); fpsM.fps = fps; fpsM.acc = fpsM.n = fpsM.t = 0;
  if (!S.qAuto) return;
  const cap = S.fpsCap || 60;
  if (fps < Math.min(27, cap * .8) && S.q > 0) { fpsM.down = true; fpsM.good = 0; setQuality(S.q - 1, true); toast('Grafika: ' + QN[S.q], "O'yin silliq yurishi uchun avtomatik pasaytirildi"); }
  else if (fps > cap * .93 && prScale >= 1 && S.q < Math.min(2, Q_GUESS + 1) && !fpsM.down) { if (++fpsM.good >= 3) { fpsM.good = 0; setQuality(S.q + 1, true); } }
  else fpsM.good = 0;
}
function setQuality(q, auto) {
  S.q = clamp(q, 0, 2); if (!auto) S.qAuto = false; persist(); applyQuality();
  if (traffic) { traffic.setCount(trafficN(), P.x, P.z); people.setCount(PEOPLE_N(), P); }
  syncSettings();
}
function applyQuality() {
  LODD.d = [isTouch ? 35 : 70, 110, 170][S.q];
  renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.5, 2][S.q]) * (typeof prScale === 'number' ? prScale : 1)); resize();
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- o'yin holati ----------
let city, world, traffic, people;
const sound = new Sound(); sound.vol = S.vol;
const P = { x: 20, z: 5.5, y: .02, vy: 0, sp: 0, sr: 0, air: false, surf: 'road', h: Math.PI / 2, vx: 0, vz: 0, steer: 0, speed: 0, pitch: 0, o: null, spec: null, gear: 1 };
// Piyoda o'yinchi (mashinadan tushganda)
const WK = { on: false, x: 0, z: 0, y: .2, h: 0, sp: 0, o: null, kind: null, room: null, out: null, camYaw: 0 };
let mode = 'load', camMode = 0, camH = P.h, shake = 0, t = 0, bigMap = false;
const keys = {};
const touch = {};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- kamerani sichqoncha / barmoq bilan aylantirish ----------
// Surish: aylantirish. G'ildirakcha yoki ikki barmoq: yaqinlashtirish. Qo'yib yuborilgach, yurganda kamera asta orqaga qaytadi.
const orbit = { yaw: 0, pitch: 0, zoom: 1, idle: 99, pts: new Map(), pd: 0 };
const orbitOK = () => mode === 'drive' || mode === 'garage' || mode === 'over' || mode === 'foot';
canvas.addEventListener('pointerdown', e => {
  if (!orbitOK()) return;
  try { canvas.setPointerCapture(e.pointerId); } catch { }
  orbit.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); orbit.idle = 0;
  if (orbit.pts.size === 2) { const [a, b] = [...orbit.pts.values()]; orbit.pd = Math.hypot(a.x - b.x, a.y - b.y); }
});
canvas.addEventListener('pointermove', e => {
  const p = orbit.pts.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; orbit.idle = 0;
  if (orbit.pts.size >= 2) { const [a, b] = [...orbit.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (orbit.pd > 0 && d > 0) orbit.zoom = clamp(orbit.zoom * orbit.pd / d, .5, 2.4); orbit.pd = d; return; }
  const k = isTouch ? .008 : .005;
  orbit.yaw -= dx * k; orbit.pitch = clamp(orbit.pitch + dy * k * .8, -.6, 1);
});
const endPtr = e => { orbit.pts.delete(e.pointerId); orbit.pd = 0; };
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, endPtr);
canvas.addEventListener('wheel', e => { if (!orbitOK()) return; e.preventDefault(); orbit.zoom = clamp(orbit.zoom * (e.deltaY > 0 ? 1.1 : .91), .5, 2.4); orbit.idle = 0; }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());

function setPlayerCar(id, color = carColor(id)) {
  if (P.o) { scene.remove(P.o.root); disposeCar(P.o); }
  P.spec = CAR_BY_ID[id]; P.o = buildCar(P.spec, color, '01A777AA', true); scene.add(P.o.root);
  P.o.root.add(headL, headL.target); headL.position.set(0, 1, P.spec.L / 2); headL.target.position.set(0, 0, 30);
  P.o.sign.visible = taxi.stage !== 'off';
  $('carname').textContent = P.spec.brand + ' ' + P.spec.name;
  P.carColor = color; P.br = null;
  // Haqiqiy 3D model bo'lsa, yuklanib bo'lgach almashtiramiz
  if (hasModel(id) && !P.o.model) {
    $('carname').textContent += ' · 3D model yuklanmoqda…';
    loadModel(id).then(m => { if (m && P.spec.id === id && !P.o.model) setPlayerCar(id, P.carColor); else if (P.spec.id === id) $('carname').textContent = P.spec.brand + ' ' + P.spec.name; });
  }
}
const headL = new THREE.SpotLight(0xfff1dc, 900, 90, .5, .55, 1.6);

// ---------- taksi ----------
const taxi = { stage: 'off', pick: null, dest: null, fare: 0, t0: 0, dmg0: 0, person: null };
const markerMat = c => new THREE.MeshBasicMaterial({ map: (() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); const tx = new THREE.CanvasTexture(cv); return tx; })(), color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
function makeMarker(color) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 26, 24, 1, true).translate(0, 13, 0), markerMat(color)));
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: .9 }));
  ring.position.y = .12; g.add(ring); g.visible = false; return g;
}
const pickM = makeMarker(new THREE.Color(2.4, 1.8, .2)), destM = makeMarker(new THREE.Color(.3, 2.4, .9));
const arrow = new THREE.Mesh(new THREE.ConeGeometry(.32, 1.1, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .8, .15) }));
arrow.visible = false;
scene.add(pickM, destM, arrow);

const LINES_IN = ["Assalomu alaykum! {d}ga olib boring, iltimos.", "Uka, {d}ga. Tezroq bo'lsa yaxshi bo'lardi!", "Aka, {d}ga. Konditsioner ishlaydimi?", "To'yga kechikyapman! {d}ga, tezroq!", "Metroga ulgurmadim, {d}gacha olib borasizmi?", "{d}ga. Yo'lda samsa olib ketsak bo'ladimi?", "Ishdan chiqdim, charchadim… {d}ga, iltimos.", "Opa kutyapti, {d}ga shoshilyapman!"];
const LINES_OUT = ['Rahmat, aka! Yaxshi yetib keldik.', "Zo'r haydaysiz! Ma, qaytimi kerak emas.", 'Rahmat, omad!', "Xudo xohlasa yana sizni chaqiraman."];

function blockSidePoint(b, side, along) {
  // side: 0 shimol, 1 janub, 2 g'arb, 3 sharq. Qaytaradi: yo'lak (piyoda) va yo'l (mashina) nuqtasi
  const [nx, nz] = [[0, -1], [0, 1], [-1, 0], [1, 0]][side];
  const tx = nz ? along : 0, tz = nx ? along : 0;
  return { px: b.cx + nx * 37.5 + tx, pz: b.cz + nz * 37.5 + tz, x: b.cx + nx * 42.5 + tx, z: b.cz + nz * 42.5 + tz, face: Math.atan2(nx, nz) };
}
function startTaxi() {
  if (taxi.stage !== 'off') { endTaxi("Taksi ishi tugadi"); return; }
  taxi.stage = 'seek'; P.o.sign.visible = true; newPickup(); sound.tone([660, 880], .1);
}
function endTaxi(msg) {
  taxi.stage = 'off'; P.o.sign.visible = false; pickM.visible = destM.visible = arrow.visible = false;
  if (taxi.person) { scene.remove(taxi.person.g); taxi.person = null; }
  $('mission').classList.add('hide'); if (msg) toast(msg);
}
function newPickup() {
  const cand = city.blocks.filter(b => { const d = Math.hypot(b.cx - P.x, b.cz - P.z); return d > 90 && d < 330; });
  const b = cand[Math.random() * cand.length | 0] || city.blocks[0];
  const p = blockSidePoint(b, Math.random() * 4 | 0, (Math.random() - .5) * 40);
  taxi.pick = p; pickM.position.set(p.x, .02, p.z); pickM.visible = true; destM.visible = false;
  if (taxi.person) scene.remove(taxi.person.g);
  taxi.person = makePerson(); taxi.person.g.position.set(p.px, .2, p.pz); taxi.person.g.rotation.y = p.face; scene.add(taxi.person.g);
  mission(`Yo'lovchi kutmoqda: <span class="k">${esc(streetAt(p.x, p.z))}</span>. Yoniga borib to'xtang.`);
}
function pickupDone() {
  let dest;
  if (Math.random() < .55) {
    const L = LANDMARKS.filter(l => Math.hypot(l.x - P.x, l.z - P.z) > 180); const l = L[Math.random() * L.length | 0] || LANDMARKS[0];
    const b = city.blocks.find(b => b.cx === l.x && b.cz === l.z) || city.blocks[0];
    dest = { ...blockSidePoint(b, Math.random() * 4 | 0, 0), name: l.n };
  } else {
    const cand = city.blocks.filter(b => Math.hypot(b.cx - P.x, b.cz - P.z) > 200); const b = cand[Math.random() * cand.length | 0] || city.blocks[0];
    const p = blockSidePoint(b, Math.random() * 4 | 0, (Math.random() - .5) * 40);
    dest = { ...p, name: streetAt(p.x, p.z).replace(" ko'chasi", '') + ` ko'chasi, ${2 + Math.random() * 90 | 0}-uy` };
    if (!/ko'chasi,/.test(dest.name)) dest.name = streetAt(p.x, p.z);
  }
  const dist = Math.hypot(dest.x - P.x, dest.z - P.z);
  taxi.dest = dest; taxi.stage = 'ride'; taxi.t0 = t; taxi.dmg0 = S.dmg; taxi.limit = dist / 9 + 25;
  taxi.fare = Math.round((9000 + dist * 85) / 500) * 500;
  scene.remove(taxi.person.g); taxi.person = null;
  pickM.visible = false; destM.position.set(dest.x, .02, dest.z); destM.visible = true;
  const line = LINES_IN[Math.random() * LINES_IN.length | 0].replace('{d}', dest.name);
  toast('Yo\'lovchi o\'tirdi', line); sound.tone([523, 659, 784], .1);
  mission(`<span class="k">${esc(dest.name)}</span> · narxi ${fmt(taxi.fare)} so'm · <span id="tleft"></span>`);
}
function rideDone() {
  const time = t - taxi.t0, fast = time < taxi.limit, dmg = S.dmg - taxi.dmg0;
  let pay = taxi.fare; if (fast) pay += Math.round(taxi.fare * .3 / 500) * 500; pay -= Math.min(pay * .5, Math.round(dmg * 400 / 500) * 500);
  pay = Math.max(5000, pay); S.money += pay; S.rides++; persist();
  toast(`+${fmt(pay)} so'm`, (fast ? 'Tez yetkazdingiz, choychaqa ham berdi! ' : '') + LINES_OUT[Math.random() * LINES_OUT.length | 0], 'var(--gold)');
  sound.coin(); destM.visible = false; taxi.stage = 'seek'; setTimeout(() => { if (taxi.stage === 'seek') newPickup(); }, 1200);
}
function updateTaxi() {
  if (taxi.stage === 'off') return;
  const tg = taxi.stage === 'seek' ? taxi.pick : taxi.dest; if (!tg) return;
  const d = Math.hypot(tg.x - P.x, tg.z - P.z), sp = Math.abs(P.speed) * 3.6;
  arrow.visible = true; arrow.position.set(P.x, P.y + P.spec.H + 1.6 + Math.sin(t * 4) * .15, P.z); arrow.rotation.y = Math.atan2(tg.x - P.x, tg.z - P.z);
  for (const m of [pickM, destM]) m.children[0].scale.set(1 + Math.sin(t * 3) * .06, 1, 1 + Math.sin(t * 3) * .06);
  if (taxi.person) animatePerson(taxi.person, 1 / 60, 0, d < 70, t);
  if (taxi.stage === 'ride') { const left = Math.max(0, taxi.limit - (t - taxi.t0)); const el = $('tleft'); if (el) el.textContent = left > 0 ? `bonus uchun ${left | 0} s` : 'bonus vaqti tugadi'; }
  $('dist').textContent = `Manzilgacha ${d < 1000 ? (d | 0) + ' m' : (d / 1000).toFixed(1) + ' km'}`;
  if (d < 7 && sp < 10) { if (taxi.stage === 'seek') pickupDone(); else rideDone(); }
}

// ---------- UI yordamchilari ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastT = 0;
function toast(big, small = '', col = 'var(--ink)') { const el = $('toast'); el.innerHTML = `<span style="color:${col}">${esc(big)}</span>${small ? `<small>${esc(small)}</small>` : ''}`; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => el.style.opacity = 0, 3200); }
function mission(html) { const m = $('mission'); m.innerHTML = html; m.classList.remove('hide'); }
function flash() { const f = $('flash'); f.style.opacity = .85; setTimeout(() => f.style.opacity = 0, 90); }
function moneyUI() { const s = fmt(S.money) + " so'm"; $('hMoney').textContent = s; $('mMoney').textContent = s; $('gMoney').textContent = s; }

// ---------- boshqaruv ----------
addEventListener('keydown', e => {
  sound.init();
  if (document.activeElement === $('chatIn')) {
    if (e.key === 'Enter') { const v = $('chatIn').value.trim(); if (v) net.send({ t: 'chat', text: v }); $('chatIn').value = ''; $('chatIn').classList.add('hide'); $('chatIn').blur(); }
    else if (e.key === 'Escape') { $('chatIn').classList.add('hide'); $('chatIn').blur(); }
    return;
  }
  if (document.activeElement?.tagName === 'INPUT' && document.activeElement.type === 'text') return;
  keys[e.code] = true;
  if (mode === 'over' && e.code === 'Escape') { exitShashki(); openMenu(); }
  else if (mode === 'over' && (e.code === 'Enter' || e.code === 'KeyR')) startShashki();
  else if (mode === 'drive' && SK.on) {
    if (e.code === 'KeyC') camMode = (camMode + 1) % 3;
    if (e.code === 'KeyR') startShashki();
    if (e.code === 'Escape') { exitShashki(); openMenu(); }
  } else if (mode === 'foot') {
    if (e.code === 'KeyF') { const a = nearAct(); if (a && a.type !== 'car' && a.type !== 'door') footAction(); else toggleFoot(); }
    if (e.code === 'KeyE' || e.code === 'Enter') footAction();
    if (e.code === 'KeyM' && !WK.room) toggleMap();
    if (e.code === 'KeyT' && net.online) { e.preventDefault(); $('chatIn').classList.remove('hide'); $('chatIn').focus(); }
    if (e.code === 'Escape') { if (bigMap) toggleMap(); else openMenu(); }
  } else if (mode === 'drive') {
    if (e.code === 'KeyY') tablet.toggle();
    if (e.code === 'Escape' && tablet.open) { tablet.toggle(); return; }
    if (e.code === 'KeyF') toggleFoot();
    if (e.code === 'KeyE') startTaxi();
    if (e.code === 'KeyC') camMode = (camMode + 1) % 3;
    if (e.code === 'KeyM') toggleMap();
    if (e.code === 'KeyG') openGarage();
    if (e.code === 'KeyR') respawn();
    if ((e.code === 'KeyT' || e.code === 'Enter') && net.online) { e.preventDefault(); $('chatIn').classList.remove('hide'); $('chatIn').focus(); }
    if (e.code === 'Escape') { if (bigMap) toggleMap(); else openMenu(); }
  } else if (mode === 'garage' && e.code === 'Escape') closeGarage();
  else if (mode === 'menu' && e.code === 'Escape' && P.started) play();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('pointerdown', () => sound.init());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
// --- sensorli boshqaruv: har bir barmoq alohida kuzatiladi (bir vaqtda rul + gaz ishlaydi) ---
const hold = (el, k) => {
  const on = e => { e.preventDefault(); touch[k] = true; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch { } };
  const off = () => { touch[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, off);
};
for (const [id, k] of [['tL', 'left'], ['tR', 'right'], ['tHand', 'hand'], ['tSig', 'horn']]) hold($(id), k);
// Analog pedal: barmoq pedalning qanchalik pastini bossa, shuncha kuchli (tepasi ~30%, pasti 100%). Barmoq surilsa kuch o'zgaradi.
// Telefon bosim kuchini bermagani uchun "chuqurlik" barmoq joyi bilan o'lchanadi; pedal ichida to'ldirilgan chiziq ko'rinadi.
const pedal = (el, k) => {
  let id = null; const fill = el.querySelector('i');
  const amt = e => { const r = el.getBoundingClientRect(); return clamp(.3 + .7 * (e.clientY - r.top) / r.height, .3, 1); };
  const set = v => { touch[k] = v > 0; touch[k + 'A'] = v; el.classList.toggle('on', v > 0); if (fill) fill.style.transform = `scaleY(${v})`; };
  el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch { } set(amt(e)); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) set(amt(e)); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => { if (e.pointerId === id) { id = null; set(0); } });
};
pedal($('tGas'), 'gas'); pedal($('tBrk'), 'brake');
// Rul: barmoq bilan aylantiriladi (±135°), qo'yib yuborilganda o'zi to'g'rilanadi
const wheelUI = { id: null, a0: 0, w0: 0, ang: 0, el: $('tWheel'), g: $('tWheelG') };
const wAng = e => { const r = wheelUI.el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
wheelUI.el.addEventListener('pointerdown', e => { e.preventDefault(); wheelUI.id = e.pointerId; wheelUI.a0 = wAng(e); wheelUI.w0 = wheelUI.ang; try { wheelUI.el.setPointerCapture(e.pointerId); } catch { } });
wheelUI.el.addEventListener('pointermove', e => { if (e.pointerId !== wheelUI.id) return; let d = wAng(e) - wheelUI.a0; d = Math.atan2(Math.sin(d), Math.cos(d)); wheelUI.ang = clamp(wheelUI.w0 + d, -2.36, 2.36); wheelUI.a0 = wAng(e); wheelUI.w0 = wheelUI.ang; });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) wheelUI.el.addEventListener(ev, e => { if (e.pointerId === wheelUI.id) wheelUI.id = null; });
function updateWheelUI(dt) {
  if (wheelUI.id === null && wheelUI.ang) { const k = Math.min(1, dt * 7); wheelUI.ang -= wheelUI.ang * k; if (Math.abs(wheelUI.ang) < .01) wheelUI.ang = 0; }
  wheelUI.g.setAttribute('transform', 'rotate(' + (wheelUI.ang * 180 / Math.PI).toFixed(1) + ')');
}
// Piyoda yurish uchun joystik
const joy = { id: null, x: 0, y: 0, el: $('tJoy'), k: $('tJoy').firstElementChild };
const joyMove = e => { const r = joy.el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } joy.x = x; joy.y = y; joy.k.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
joy.el.addEventListener('pointerdown', e => { e.preventDefault(); joy.id = e.pointerId; try { joy.el.setPointerCapture(e.pointerId); } catch { } joyMove(e); });
joy.el.addEventListener('pointermove', e => { if (e.pointerId === joy.id) joyMove(e); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.el.addEventListener(ev, e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; joy.k.style.transform = ''; });
const tap = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); fn(); });
tap('tTaxi', () => { if (!SK.on && mode === 'drive') startTaxi(); }); tap('tCam', () => camMode = (camMode + 1) % 3);
tap('tMenu', () => { if (SK.on) exitShashki(); openMenu(); }); tap('tMap', () => { if (!SK.on && !WK.room) toggleMap(); }); tap('tDoor', () => toggleFoot()); tap('tAct', () => footAction());
tap('tSet', () => { show('settings', true); syncSettings(); });
// planshet: YouTube. Online rejimda kim nima qo'yganini boshqalar chatda ko'radi
const tablet = new Tablet({ onPlay: v => { if (net.online && v.title) net.send({ t: 'chat', text: '♪ ' + v.title.slice(0, 100) }); } });
tap('tTv', () => tablet.toggle());
function setTouchMode() {
  const t = $('touch'); t.classList.toggle('arrows', S.ctl === 'arrows'); t.classList.toggle('foot', mode === 'foot');
  $('tDoor').classList.toggle('in', mode === 'foot'); $('tDoor').setAttribute('aria-label', mode === 'foot' ? 'Mashinaga minish' : 'Mashinadan tushish');
  $('tDoor').style.display = SK.on ? 'none' : ''; $('tTaxi').style.display = SK.on || mode === 'foot' ? 'none' : ''; $('tMap').style.display = SK.on ? 'none' : '';
  $('tTv').style.display = SK.on || mode === 'foot' ? 'none' : '';
}
// Telefon tik turgan bo'lsa — "yotqizing" oynasi
function checkRotate() { show('rotate', isTouch && !portraitOK && innerHeight > innerWidth * 1.05 && (mode === 'drive' || mode === 'foot')); }
addEventListener('resize', checkRotate); addEventListener('orientationchange', () => setTimeout(checkRotate, 300));
async function goLandscape() { if (!isTouch) return; try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { } }
$('big').onclick = () => toggleMap();
$('bigMap').onclick = e => { e.stopPropagation(); bigWorld = !bigWorld; drawBig(WK.on ? { x: WK.x, z: WK.z, h: WK.h } : P); };
function input() {
  const wheelOn = isTouch && S.ctl !== 'arrows' && (wheelUI.id !== null || wheelUI.ang);
  return {
    up: keys.KeyW || keys.ArrowUp || touch.gas, down: keys.KeyS || keys.ArrowDown || touch.brake,
    left: keys.KeyA || keys.ArrowLeft || touch.left, right: keys.KeyD || keys.ArrowRight || touch.right,
    steer: wheelOn ? -wheelUI.ang / 2.36 : null, // ekrandagi rul: soat yo'nalishida = o'ngga
    // gaz/tormoz kuchi 0..1 (klaviaturada doim to'liq, telefonda analog pedal)
    gas: keys.KeyW || keys.ArrowUp ? 1 : touch.gasA || 0, brk: keys.KeyS || keys.ArrowDown ? 1 : touch.brakeA || 0,
    hand: keys.Space || touch.hand, horn: keys.KeyH || touch.horn
  };
}

// ---------- fizika ----------
// Har bir mashinaning o'z xarakteri: 0-100 vaqti (haqiqiyga yaqin), massa, tormoz, rul tezligi, kuzov og'ishi.
const T100 = { matiz: 13.5, spark: 12.5, nexia2: 11.5, gentra: 10.5, onix: 10, sparkeuv: 8.5, tracker: 10, captiva: 10.5, malibu: 8, equinox: 8.5, traverse: 7.6, corvette: 2.9, chazor: 7.9, song: 8.5, champion: 7.9, han: 3.9, jetour: 9.5, integra: 7.3, passat: 7.5, tiguan: 7.8, camry: 8.2, lc300: 6.7, rangerover: 5.4, x5: 5.3, m5e60: 4.7, m5f10: 4.3, m5cs: 3.3, m4: 3.9, c63: 3.9, panamera: 3.1, p911: 2.7 };
const MASS = { micro: 850, hatch: 1000, sedan: 1350, cross: 1450, suv: 1850, boxy: 2500, sport: 1800, coupe: 1650 };
function phys(sp) {
  if (sp._ph) return sp._ph;
  const m = { corvette: 1650, p911: 1640, lc300: 2600, traverse: 2050, han: 2100, champion: 1950 }[sp.id] || MASS[sp.type] || 1400;
  const t100 = T100[sp.id] || 27.78 / sp.acc * 1.6, sport = sp.type === 'sport' || sp.type === 'coupe';
  return sp._ph = { m, t100, a0: 27.78 / t100 * 1.45, brake: 15 - m / 500 + (sport ? 2 : 0), steerK: sp.type === 'micro' ? 6.5 : m > 1900 ? 3.8 : sport ? 6 : 5, slip: Math.pow(1350 / m, .25), roll: m > 1900 ? .065 : sport ? .022 : .04, ev: !!sp.ev };
}
const tmpP = { x: 0, z: 0 };
function respawn() {
  if (Math.abs(P.x) > 415 || Math.abs(P.z) > 415) { // shahar tashqarisida: eng yaqin yo'lga
    const q = nearestRoad(P.x, P.z); if (q) { P.x = q.x; P.z = q.z; P.h = q.h; P.y = surface(P.x, P.z, 999); P.vx = P.vz = P.vy = 0; camH = P.h; } return;
  }
  const ix = Math.max(-N, Math.min(N, Math.round(P.x / CELL))), iz = Math.max(-N, Math.min(N, Math.round(P.z / CELL)));
  const dx = Math.abs(P.x - ix * CELL), dz = Math.abs(P.z - iz * CELL);
  if (dx < dz) { P.x = ix * CELL - LANES[1]; P.z = Math.max(-380, Math.min(380, P.z)); P.h = 0; }
  else { P.z = iz * CELL + LANES[1]; P.x = Math.max(-380, Math.min(380, P.x)); P.h = Math.PI / 2; }
  P.vx = P.vz = 0; camH = P.h;
}
function updatePlayer(dt, inp) {
  const sp = P.spec, ph = phys(sp), vmax = sp.vmax / 3.6 * (1 - S.dmg / 300);
  let fx = Math.sin(P.h), fz = Math.cos(P.h), rx = -fz, rz = fx;
  let f = P.vx * fx + P.vz * fz, l = P.vx * rx + P.vz * rz;
  const curve = 1 - Math.min(1, (f / vmax) ** 2), torque = ph.ev ? Math.min(1, curve * 1.15) : curve * (.8 + .2 * Math.min(1, Math.abs(f) / 8));
  const ga = inp.gas ?? (inp.up ? 1 : 0), ba = inp.brk ?? (inp.down ? 1 : 0); // analog pedal kuchi
  if (inp.up) f += f < -.5 ? ph.brake * ga * dt : ph.a0 * torque * ga * dt;
  if (inp.down) f -= f > .5 ? ph.brake * ba * dt : ph.a0 * .5 * ba * (1 - Math.min(1, (-f / (vmax * .3)) ** 2)) * dt;
  P.pitch += ((inp.down && f > .5 ? .028 * ba : 0) - (inp.up && f > 0 ? .014 * torque * ga : 0) - P.pitch) * Math.min(1, dt * 5);
  if (!inp.up && !inp.down) f -= Math.sign(f) * Math.min(Math.abs(f), (1.1 + Math.abs(f) * .035) * dt);
  if (inp.hand) f -= Math.sign(f) * Math.min(Math.abs(f), 5 * dt);
  // qiyalik: tepaga chiqishda sekinlashadi, pastga tushishda tezlashadi; o't/tuproqda qarshilik ko'proq
  if (!P.air && !SK.on) {
    const sg = Math.sin(P.sp); if (!inp.up && !inp.down && Math.abs(f) < .5 && Math.abs(sg) < .16) f = 0; else f += 9.8 * sg * dt;
    if (P.surf === 'grass') f -= f * .35 * dt; else if (P.surf === 'dirt') f -= f * .1 * dt;
  }
  const st = inp.steer ?? (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  P.steer += (st - P.steer) * Math.min(1, dt * (inp.steer != null ? 14 : st ? ph.steerK : 9));
  const yaw = P.steer * 1.9 / (1 + Math.abs(f) * .032) * Math.min(1, Math.abs(f) / 3.5) * Math.sign(f) * sp.grip;
  const sg2 = P.air ? .15 : P.surf === 'grass' ? .72 : P.surf === 'dirt' ? .86 : 1; // havoda yoki o'tda yon tomonga ko'proq sirpanadi
  l *= Math.exp(-(inp.hand ? 1.1 : 8.5 * sp.grip * ph.slip * sg2) * dt);
  P.vx = fx * f + rx * l; P.vz = fz * f + rz * l;
  P.h += yaw * dt * (inp.hand ? 1.35 : 1);
  P.x += P.vx * dt; P.z += P.vz * dt; P.speed = f; P.drift = Math.abs(l);
  if (SK.on) { P.y = .02; P.sp = P.sr = 0; P.air = false; return; }
  // to'siqlar
  fx = Math.sin(P.h); fz = Math.cos(P.h);
  const R = sp.W * .55, off = sp.L * .28;
  for (const s of [1, -1]) {
    tmpP.x = P.x + fx * off * s; tmpP.z = P.z + fz * off * s;
    const hit = collide(city.hash, tmpP, R, P.y + .5);
    if (hit) { P.x += tmpP.x - (P.x + fx * off * s); P.z += tmpP.z - (P.z + fz * off * s); impact(hit.nx, hit.nz); }
  }
  for (const c of traffic.cars) if (c.o.root.visible && Math.abs((c.ly ?? .02) - P.y) < 2.5) carHit(c.lx, c.lz, c.lh, c.spec, () => { c.stun = 2; c.v = 0; });
  for (const r of remotes.values()) if (Math.abs((r.y ?? .02) - P.y) < 2.5) carHit(r.x, r.z, r.h, r.spec);
  updateHeight(dt);
}
// Balandlik: yer, tog', estakada, tunnel. G'ildiraklar ostidagi 4 nuqtadan kuzov qiyaligi; tepalikdan tez o'tsa — sakraydi
const SURF = { deck: null };
function updateHeight(dt) {
  const sp = P.spec, fx = Math.sin(P.h), fz = Math.cos(P.h), lx = Math.cos(P.h), lz = -Math.sin(P.h), yr = P.y + .9;
  const s0 = surface(P.x, P.z, yr, SURF), a = sp.L * .36, b = sp.W * .42;
  const yF = surface(P.x + fx * a, P.z + fz * a, yr), yB = surface(P.x - fx * a, P.z - fz * a, yr);
  const yL = surface(P.x + lx * b, P.z + lz * b, yr), yR = surface(P.x - lx * b, P.z - lz * b, yr);
  if (P.y > s0 + .12) { // havoda
    P.vy -= 16 * dt; P.y += P.vy * dt; P.air = true;
    if (P.y <= s0) { if (P.vy < -6) { shake = Math.min(1, -P.vy / 18); sound.crash(-P.vy * .5); } P.y = s0; P.vy = 0; P.air = false; }
    P.sp += (Math.min(.5, P.sp + .2) - P.sp) * Math.min(1, dt * .8);
  } else {
    P.vy = dt > 0 ? clamp((s0 - P.y) / dt, -25, 25) : 0; P.y = s0; P.air = false;
    P.sp += (Math.atan2(yB - yF, 2 * a) - P.sp) * Math.min(1, dt * 14);
    P.sr += (Math.atan2(yL - yR, 2 * b) - P.sr) * Math.min(1, dt * 14);
  }
  if (Math.abs(P.x) < 412 && Math.abs(P.z) < 412 || SURF.deck) P.surf = 'road';
  else { const q = roadQuery(P.x, P.z); P.surf = q.s && q.d < q.s.hw + .5 ? (q.s.type === 'dirt' ? 'dirt' : 'road') : 'grass'; }
}
function carHit(x, z, h, spec, onHit) {
  const fx = Math.sin(P.h), fz = Math.cos(P.h), ox = Math.sin(h), oz = Math.cos(h);
  const R = P.spec.W * .55 + spec.W * .55;
  for (const a of [1, -1]) for (const b of [1, -1]) {
    const px = P.x + fx * P.spec.L * .28 * a, pz = P.z + fz * P.spec.L * .28 * a, qx = x + ox * spec.L * .28 * b, qz = z + oz * spec.L * .28 * b;
    const dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz);
    if (d < R && d > 1e-3) { const nx = dx / d, nz = dz / d; P.x += nx * (R - d); P.z += nz * (R - d); impact(nx, nz); onHit?.(); return; }
  }
}
function impact(nx, nz) {
  const vn = P.vx * nx + P.vz * nz; if (vn >= 0) return;
  P.vx -= nx * vn * 1.35; P.vz -= nz * vn * 1.35; P.vx *= .8; P.vz *= .8;
  const p = -vn; if (p > 3) { sound.crash(p); shake = Math.min(1, p / 18); S.dmg = Math.min(100, S.dmg + p * .45); }
}
// radarlar
function updateRadars() {
  const kmh = Math.abs(P.speed) * 3.6;
  for (const r of city.radars) {
    if (r.cd > 0 || Math.hypot(r.x - P.x, r.z - P.z) > 10) continue;
    r.cd = 6; if (kmh <= 75) continue;
    const fine = kmh > 110 ? 60000 : kmh > 90 ? 40000 : 20000; S.money = Math.max(0, S.money - fine); persist();
    flash(); sound.radar(); toast(`Radar: ${kmh | 0} km/soat`, `Tezlik oshirildi. Jarima ${fmt(fine)} so'm`, 'var(--bad)');
  }
}

// ---------- piyoda: mashinadan tushish, yurish, binolarga kirish ----------
let places = null;
const doorMk = makeMarker(new THREE.Color(.3, 2.2, 1.1)); doorMk.scale.set(.45, .3, .45); scene.add(doorMk);
function heroModel() {
  if (!WK.o || WK.kind !== S.hero) { if (WK.o) scene.remove(WK.o.g); WK.o = makeHero(S.hero); WK.kind = S.hero; scene.add(WK.o.g); }
  return WK.o;
}
const carNear = () => Math.hypot(WK.x - P.x, WK.z - P.z) < P.spec.L / 2 + 2;
function toggleFoot() {
  if (SK.on || bigMap) return;
  if (mode === 'drive') {
    if (Math.abs(P.speed) > 2.5) { toast("Avval to'xtang", "Mashinadan faqat to'xtaganda tushiladi"); return; }
    heroModel(); const d = P.spec.W / 2 + .6, side = Math.sign(P.o.eye ? P.o.eye.x : 1) || 1;
    for (const sd of [side, -side]) { // haydovchi eshigi tomoni; u yerda devor bo'lsa, narigi tomon
      WK.x = P.x + Math.cos(P.h) * sd * d; WK.z = P.z - Math.sin(P.h) * sd * d; WK.y = P.y;
      const t0 = { x: WK.x, z: WK.z }; if (!collide(city.hash, t0, .35, P.y + .5)) break;
    }
    WK.h = P.h; WK.camYaw = P.h; WK.sp = 0; WK.on = true; WK.o.g.visible = true; orbit.yaw = orbit.pitch = 0; orbit.zoom = 1;
    P.vx = P.vz = P.speed = 0; P.steer = 0; mode = 'foot'; sound.tone([300, 220], .05); setTouchMode();
  } else if (mode === 'foot') {
    if (WK.room) { toast('Avval tashqariga chiqing'); return; }
    if (!carNear()) { toast('Mashinangizga yaqinlashing', 'Xaritada oq strelka — mashinangiz'); return; }
    WK.on = false; WK.o.g.visible = false; mode = 'drive'; camH = P.h; orbit.yaw = orbit.pitch = 0; sound.tone([220, 300], .05); setTouchMode();
  }
}
function nearAct() {
  if (mode !== 'foot') return null;
  if (WK.room) {
    const R = WK.room, lx = WK.x - R.g.position.x, lz = WK.z - R.g.position.z;
    if (Math.hypot(lx - R.exit.x, lz - R.exit.z) < 1.7) return { type: 'exit', label: 'Tashqariga chiqish' };
    for (const a of R.acts) if (Math.hypot(lx - a.x, lz - a.z) < a.r) return { type: 'act', a, label: a.label };
    return null;
  }
  for (const d of city.doors) if (Math.hypot(WK.x - d.x, WK.z - d.z) < 2.4) return { type: 'door', d, label: d.name + ' — kirish' };
  if (carNear()) return { type: 'car', label: "Mashinaga o'tirish", key: 'F' };
  return null;
}
function footAction() {
  const a = nearAct(); if (!a) return;
  if (a.type === 'door') enterRoom(a.d); else if (a.type === 'exit') exitRoom(); else if (a.type === 'car') toggleFoot();
  else if (a.type === 'act') {
    const it = a.a;
    if (it.atm) { toast('Balans: ' + fmt(S.money) + " so'm", 'Milliy bank bankomati', 'var(--tile)'); return; }
    if (it.price) { if (S.money < it.price) { toast('Pul yetarli emas', 'Taksi yoki shashki orqali pul ishlang', 'var(--bad)'); return; } S.money -= it.price; persist(); sound.coin(); moneyUI(); }
    toast(it.msg[0], it.msg[1] + (it.price ? ' · −' + fmt(it.price) + " so'm" : ''), 'var(--gold)');
  }
}
function lifeVisible(on) { for (const c of traffic.cars) c.o.root.visible = on && c.o.root.visible; for (const it of people.list) it.p.g.visible = on && it.p.g.visible; P.o.root.visible = on; for (const r of remotes.values()) r.o.root.visible = on; }
function enterRoom(d) {
  const R = places.rooms[d.kind]; if (!R) return;
  if (R.minMoney && S.money < R.minMoney) {
    if (!DEV) { toast("Qo'riqchi: kechirasiz", `Bu restoran faqat boylar uchun — hamyonda kamida ${fmt(R.minMoney)} so'm bo'lishi kerak`, 'var(--bad)'); sound.tone([300, 200], .1); return; }
    setTimeout(() => toast('Sinov rejimi', `Odatda kirish uchun ${fmt(R.minMoney)} so'm kerak`), 3300);
  }
  WK.out = { x: d.x, z: d.z, h: d.h }; WK.room = R; R.g.visible = true;
  WK.x = R.g.position.x + R.spawn.x; WK.z = R.g.position.z + R.spawn.z; WK.y = R.g.position.y; WK.h = R.spawn.h; WK.camYaw = WK.h; WK.sp = 0; orbit.yaw = orbit.pitch = 0;
  if (R.keepCity) city.setTower(false); else { city.root.visible = false; lifeVisible(false); scene.fog.density = .0006; }
  doorMk.visible = false; camera.position.set(WK.x, WK.y + 2, WK.z + 3);
  lightsAt(R.lights.map(p => [p[0] + R.g.position.x, p[1] + R.g.position.y, p[2] + R.g.position.z]), R.li, 0);
  sound.tone([520, 660], .06); toast(R.name, R.keepCity ? 'Lift sizni 100 metr balandlikka olib chiqdi' : 'Xush kelibsiz!');
}
function exitRoom() {
  const R = WK.room; if (!R) return; R.g.visible = false; WK.room = null;
  WK.x = WK.out.x; WK.z = WK.out.z; WK.y = .2; WK.h = WK.out.h; WK.camYaw = WK.h; WK.sp = 0;
  if (R.keepCity) city.setTower(true); else { city.root.visible = true; lifeVisible(true); scene.fog.density = .0024; }
  lightsOff(); sound.tone([660, 520], .06); camera.position.set(WK.x - Math.sin(WK.h) * 4, WK.y + 2, WK.z - Math.cos(WK.h) * 4);
}
function leaveFoot() { if (WK.room) exitRoom(); if (WK.on) { WK.on = false; if (WK.o) WK.o.g.visible = false; } }
const tmpW = { x: 0, z: 0 };
function updateFoot(dt) {
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  if (joy.id !== null) { mx = joy.x; mz = -joy.y; }
  const mag = Math.min(1, Math.hypot(mx, mz)), run = keys.ShiftLeft || keys.ShiftRight || (joy.id !== null && mag > .93);
  if (!orbit.pts.size && orbit.yaw) { WK.camYaw += orbit.yaw; orbit.yaw = 0; } // surilgan kamera o'sha holatda qoladi
  const yaw = WK.camYaw + orbit.yaw;
  let target = 0;
  if (mag > .08) {
    const dx = Math.sin(yaw) * mz - Math.cos(yaw) * mx, dz = Math.cos(yaw) * mz + Math.sin(yaw) * mx;
    WK.h += wrapA(Math.atan2(dx, dz) - WK.h) * Math.min(1, dt * 12); target = (run ? 5.4 : 2.1) * mag;
    if (mz > .3 && !orbit.pts.size) WK.camYaw += wrapA(WK.h - WK.camYaw) * Math.min(1, dt * 1.5);
  }
  WK.sp += (target - WK.sp) * Math.min(1, dt * 9);
  WK.x += Math.sin(WK.h) * WK.sp * dt; WK.z += Math.cos(WK.h) * WK.sp * dt;
  if (WK.room) {
    const R = WK.room, ox = R.g.position.x, oz = R.g.position.z; tmpW.x = WK.x - ox; tmpW.z = WK.z - oz;
    collide(R.coll, tmpW, .3);
    if (R.round) { const d = Math.hypot(tmpW.x, tmpW.z) || 1e-3, dd = clamp(d, R.core + .4, R.round - .5); tmpW.x *= dd / d; tmpW.z *= dd / d; WK.x = tmpW.x + ox; WK.z = tmpW.z + oz; }
    else { WK.x = clamp(tmpW.x, -R.w / 2 + .35, R.w / 2 - .35) + ox; WK.z = clamp(tmpW.z, -R.d / 2 + .35, R.d / 2 - .35) + oz; }
    WK.y = R.g.position.y;
  } else {
    collide(city.hash, WK, .32, WK.y + .5);
    const fx = Math.sin(P.h), fz = Math.cos(P.h), rr = P.spec.W * .5 + .3;
    if (Math.abs(P.y - WK.y) < 2) for (const a of [1, 0, -1]) { const cx = P.x + fx * P.spec.L * .3 * a, cz = P.z + fz * P.spec.L * .3 * a, dx = WK.x - cx, dz = WK.z - cz, dd = Math.hypot(dx, dz); if (dd < rr && dd > 1e-3) { WK.x = cx + dx / dd * rr; WK.z = cz + dz / dd * rr; } }
    for (const c of traffic.cars) { if (Math.abs((c.ly ?? .02) - WK.y) > 2) continue; const dx = WK.x - c.lx, dz = WK.z - c.lz, dd = Math.hypot(dx, dz), rr2 = c.spec.W * .5 + .6; if (dd < rr2 && dd > 1e-3) { WK.x = c.lx + dx / dd * rr2; WK.z = c.lz + dz / dd * rr2; } }
    const gy = surface(WK.x, WK.z, WK.y + .6); WK.y = gy > WK.y ? gy : Math.max(gy, WK.y - dt * 9);
  }
  WK.o.g.position.set(WK.x, WK.y, WK.z); WK.o.g.rotation.y = WK.h; WK.o.update(dt, WK.sp, t);
}
// yaqin atrofdagi eshik belgisi va "E — kirish" yozuvi
let promptT = 0, promptTxt = '';
function updatePrompt(now) {
  if (now - promptT < 120) return; promptT = now;
  let txt = '', key = 'E', act = null;
  if (mode === 'foot') { act = nearAct(); if (act) { txt = act.label; key = act.key || 'E'; } }
  else if (mode === 'drive' && !SK.on) {
    const gs = city.spots.garage; if (gs && Math.hypot(P.x - gs.dx, P.z - gs.dz) < 16) { txt = 'Garaj — ichkariga kiring'; key = 'G'; }
    else if (Math.abs(P.speed) < 1) for (const d of city.doors) if (Math.hypot(P.x - d.x, P.z - d.z) < 14) { txt = d.name + ' — mashinadan tushing'; key = 'F'; break; }
  }
  const full = txt ? (isTouch ? txt : `<kbd>${key}</kbd>${esc(txt)}`) : '';
  if (full !== promptTxt) { promptTxt = full; $('prompt').innerHTML = full; show('prompt', !!full && !isTouch); }
  if (isTouch) { $('tAct').style.display = mode === 'foot' && act && act.type !== 'car' ? '' : 'none'; if (act) $('tAct').textContent = act.type === 'exit' ? 'CHIQISH' : act.type === 'act' ? 'OLISH' : 'KIRISH';
    $('tDoor').style.display = SK.on || (mode === 'foot' && !carNear()) ? 'none' : ''; }
  // eng yaqin eshik ustida yashil belgi
  let best = null, bd = 70; const fx = mode === 'foot' ? WK.x : P.x, fz = mode === 'foot' ? WK.z : P.z;
  if (!WK.room && !SK.on && (mode === 'foot' || mode === 'drive')) for (const d of city.doors) { const dd = Math.hypot(fx - d.x, fz - d.z); if (dd < bd) { bd = dd; best = d; } }
  doorMk.visible = !!best; if (best) doorMk.position.set(best.x, .25, best.z);
}

// ---------- kamera ----------
const camPos = new THREE.Vector3(), look = new THREE.Vector3();
function updateCamera(dt) {
  if (mode === 'view') return; // sinov uchun erkin kamera (__nt.view)
  if (mode === 'menu' || mode === 'load') {
    if (SK.on || !city.root.visible) { camera.position.set(P.x + 9, 4, P.z - 12); camera.lookAt(P.x, 1, P.z + 10); return; }
    const a = t * .04; camera.position.set(60 + Math.sin(a) * 170, 70 + Math.sin(t * .1) * 10, -60 + Math.cos(a) * 170);
    camera.lookAt(120, 40, -120); camera.fov = 58; camera.updateProjectionMatrix(); return;
  }
  orbit.idle += dt;
  // ixcham (telefon yotiq) garajda mashina ro'yxat va karta orasidagi bo'sh joyda (o'ng-tepada) ko'rinsin
  const gOff = mode === 'garage' && innerHeight < 520 && innerWidth > innerHeight;
  if (gOff) camera.setViewOffset(innerWidth, innerHeight, -Math.min(120, innerWidth * .14), innerHeight * .17, innerWidth, innerHeight);
  else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  if (mode === 'garage') {
    if (orbit.idle > 4) P.h += dt * .25;
    orbit.zoom = Math.min(orbit.zoom, 1.3); const a = .7 + orbit.yaw, r0 = (P.spec.L + 7) * orbit.zoom * (gOff ? .72 : 1), e = clamp(.3 + orbit.pitch * .8, .02, .75);
    camera.position.set(P.x + Math.sin(a) * r0 * Math.cos(e), P.y + .8 + r0 * Math.sin(e), P.z + Math.cos(a) * r0 * Math.cos(e));
    camera.lookAt(P.x, P.y + .8, P.z); camera.fov = 50; camera.near = .3; camera.updateProjectionMatrix(); return;
  }
  if (mode === 'foot') {
    const yaw = WK.camYaw + orbit.yaw, e = clamp((WK.room ? .16 : .3) + orbit.pitch, -.25, 1.2), r0 = (WK.room ? 3.2 : 4.3) * orbit.zoom;
    look.set(WK.x, WK.y + 1.45, WK.z);
    camPos.set(look.x - Math.sin(yaw) * r0 * Math.cos(e), look.y + r0 * Math.sin(e), look.z - Math.cos(yaw) * r0 * Math.cos(e));
    if (WK.room) { const R = WK.room, ox = R.g.position.x, oz = R.g.position.z, oy = R.g.position.y;
      if (R.round) { const dx = camPos.x - ox, dz = camPos.z - oz, d = Math.hypot(dx, dz) || 1e-3, dd = Math.min(d, R.round - .3); camPos.x = ox + dx * dd / d; camPos.z = oz + dz * dd / d; }
      else { camPos.x = clamp(camPos.x, ox - R.w / 2 + .3, ox + R.w / 2 - .3); camPos.z = clamp(camPos.z, oz - R.d / 2 + .3, oz + R.d / 2 - .3); }
      camPos.y = clamp(camPos.y, oy + .4, oy + R.h - .3); }
    else { camPos.y = Math.max(camPos.y, WK.y + .4, surface(camPos.x, camPos.z, WK.y + 2) + .4); if (WK.y < -1.5) camPos.y = Math.min(camPos.y, WK.y + 4.6); }
    camera.position.lerp(camPos, Math.min(1, dt * (orbit.pts.size ? 18 : 10))); camera.lookAt(look);
    camera.near = .1; camera.fov += (62 - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); return;
  }
  // qo'yib yuborilgach kamera asta joyiga qaytadi (yurganda)
  if (!orbit.pts.size && orbit.idle > 1.6 && (Math.abs(P.speed) > 2 || orbit.idle > 6)) {
    const k = 1 - Math.exp(-dt * 2.2); orbit.yaw = wrapA(orbit.yaw); orbit.yaw -= orbit.yaw * k; orbit.pitch -= orbit.pitch * k;
  }
  const back = P.speed < -1 && !keys.KeyW && !touch.gas ? Math.PI : 0;
  let d = P.h + back - camH; d = Math.atan2(Math.sin(d), Math.cos(d)); camH += d * Math.min(1, dt * 3.2);
  const sp = P.spec, fwd = Math.max(0, Math.cos(orbit.yaw)), fx = Math.sin(camH), fz = Math.cos(camH);
  if (camMode === 2) {
    // haydovchi o'rindig'i: chap tomonda, rul orqasida. Surib atrofga qarash mumkin
    P.o.root.updateMatrixWorld(true); camPos.copy(P.o.eye); P.o.root.localToWorld(camPos); camera.position.copy(camPos);
    const yw = clamp(wrapA(orbit.yaw), -2.4, 2.4), pt = clamp(orbit.pitch, -.7, .8);
    look.set(Math.sin(yw) * Math.cos(pt) * 20, -.6 - Math.sin(pt) * 20, Math.cos(yw) * Math.cos(pt) * 20).add(P.o.eye); P.o.root.localToWorld(look);
  } else {
    const dist = camMode ? 13 + sp.L : 5 + sp.L * .9, hgt = camMode ? 6 : 1.8 + sp.H * .75;
    const r0 = Math.hypot(dist, hgt) * orbit.zoom, e = clamp(Math.atan2(hgt, dist) + orbit.pitch, .03, 1.4), a = camH + orbit.yaw;
    camPos.set(P.x - Math.sin(a) * r0 * Math.cos(e), P.y + r0 * Math.sin(e), P.z - Math.cos(a) * r0 * Math.cos(e));
    if (!SK.on) { camPos.y = Math.max(camPos.y, surface(camPos.x, camPos.z, P.y + 2) + .7); if (P.y < -1.5) camPos.y = Math.min(camPos.y, P.y + 4.6); } // tog' ichiga / tunnel shipiga kirmasin
    camera.position.lerp(camPos, Math.min(1, dt * (orbit.pts.size ? 16 : 8)));
    look.set(P.x + fx * 4 * fwd, P.y + 1.1, P.z + fz * 4 * fwd);
  }
  if (shake > 0) { camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake * .5; shake = Math.max(0, shake - dt * 2.5); }
  camera.lookAt(look);
  camera.near = camMode === 2 ? .05 : .3;
  const fov = camMode === 2 ? 68 + Math.min(5, Math.abs(P.speed) * .08) : 60 + Math.min(18, Math.abs(P.speed) * .3); camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
}

// ---------- xarita ----------
const mini = $('mini').getContext('2d'), big = $('bigMap').getContext('2d');
function toggleMap() { bigMap = !bigMap; if (bigMap) { const F = WK.on ? WK : P; bigWorld = Math.abs(F.x) > 440 || Math.abs(F.z) > 440; } $('big').classList.toggle('hide', !bigMap); }
function drawMini() {
  const F = WK.on ? { x: WK.x, z: WK.z, h: WK.h } : P, WM = world.map;
  const W = 380, Rr = W / 2, ppm = 1.15;
  mini.save(); mini.clearRect(0, 0, W, W); mini.beginPath(); mini.arc(Rr, Rr, Rr, 0, 7); mini.clip();
  mini.fillStyle = '#0a101c'; mini.fillRect(0, 0, W, W);
  // metr birligida chizamiz: avval butun hudud, ustidan shahar (aniqroq)
  mini.save(); mini.translate(Rr, Rr); mini.scale(ppm, ppm); mini.translate(-F.x, -F.z);
  mini.drawImage(WM.c, WM.x0, WM.z0, WM.size, WM.size); mini.drawImage(city.mapC, -450, -450, 900, 900); mini.restore();
  const pt = (x, z, c, r) => { const sx = Rr + (x - F.x) * ppm, sy = Rr + (z - F.z) * ppm; const dx = sx - Rr, dy = sy - Rr, dd = Math.hypot(dx, dy), lim = Rr - 10; const k = dd > lim ? lim / dd : 1; mini.fillStyle = c; mini.beginPath(); mini.arc(Rr + dx * k, Rr + dy * k, r, 0, 7); mini.fill(); };
  for (const l of LANDMARKS) pt(l.x, l.z, '#9a9a9a', 4);
  for (const r of remotes.values()) pt(r.fo ? r.fx : r.x, r.fo ? r.fz : r.z, '#ff6ad5', 7);
  if (WK.on) pt(P.x, P.z, '#4ae0ff', 8);
  for (const d of city.doors) pt(d.x, d.z, '#4be38f', 4);
  if (city.spots.garage) pt(city.spots.garage.dx, city.spots.garage.dz, '#ffb347', 6);
  if (taxi.stage === 'seek' && taxi.pick) pt(taxi.pick.x, taxi.pick.z, '#ffd21f', 10);
  if (taxi.stage === 'ride' && taxi.dest) pt(taxi.dest.x, taxi.dest.z, '#4be38f', 10);
  mini.translate(Rr, Rr); mini.rotate(Math.PI - F.h); mini.fillStyle = '#fff'; mini.strokeStyle = '#000'; mini.lineWidth = 3;
  mini.beginPath(); mini.moveTo(0, -16); mini.lineTo(11, 12); mini.lineTo(0, 6); mini.lineTo(-11, 12); mini.closePath(); mini.fill(); mini.stroke();
  mini.restore();
  if (bigMap) drawBig(F);
}
// Katta xarita: "shahar" yoki "butun hudud" (tog'lar, dachalar, halqa yo'li). Xaritaga bosilsa almashadi
let bigWorld = false;
function drawBig(F) {
  const WM = world.map, V = bigWorld ? { x0: WM.x0, z0: WM.z0, size: WM.size } : { x0: -450, z0: -450, size: 900 }, S = 1024, k = S / V.size;
  const mx = x => (x - V.x0) * k, mz = z => (z - V.z0) * k;
  big.fillStyle = '#0a101c'; big.fillRect(0, 0, S, S);
  big.save(); big.scale(k, k); big.translate(-V.x0, -V.z0); big.drawImage(WM.c, WM.x0, WM.z0, WM.size, WM.size); big.drawImage(city.mapC, -450, -450, 900, 900); big.restore();
  big.textAlign = 'center';
  // nomlar ustma-ust tushmasin: yaqin turganlari pastga suriladi
  const placed = []; big.font = '700 15px Montserrat, sans-serif'; big.lineWidth = 4; big.strokeStyle = 'rgba(5,8,16,.9)';
  const marks = bigWorld ? WORLD_MARKS : LANDMARKS;
  for (const l of marks) {
    const x = mx(l.x), w = big.measureText(l.n).width; let y = mz(l.z) - 14;
    for (let i = 0; i < 4 && placed.some(p => Math.abs(p.x - x) < (p.w + w) / 2 + 4 && Math.abs(p.y - y) < 17); i++) y += 18;
    placed.push({ x, y, w });
    big.fillStyle = '#ffd27a'; big.beginPath(); big.arc(x, mz(l.z), 6, 0, 7); big.fill();
    big.strokeText(l.n, x, y); big.fillStyle = '#fff'; big.fillText(l.n, x, y);
  }
  for (const r of remotes.values()) { const rx = r.fo ? r.fx : r.x, rz = r.fo ? r.fz : r.z; big.fillStyle = '#ff6ad5'; big.beginPath(); big.arc(mx(rx), mz(rz), 9, 0, 7); big.fill(); big.fillText(r.n, mx(rx), mz(rz) + 26); }
  const tg = taxi.stage === 'seek' ? taxi.pick : taxi.stage === 'ride' ? taxi.dest : null;
  if (tg) { big.fillStyle = taxi.stage === 'seek' ? '#ffd21f' : '#4be38f'; big.beginPath(); big.arc(mx(tg.x), mz(tg.z), 12, 0, 7); big.fill(); }
  big.save(); big.translate(mx(F.x), mz(F.z)); big.rotate(Math.PI - F.h); big.fillStyle = '#fff'; big.strokeStyle = '#000'; big.lineWidth = 3; big.beginPath(); big.moveTo(0, -18); big.lineTo(12, 13); big.lineTo(0, 7); big.lineTo(-12, 13); big.closePath(); big.fill(); big.stroke(); big.restore();
  big.font = '700 17px Montserrat, sans-serif'; big.fillStyle = 'rgba(5,8,16,.75)'; big.fillRect(S / 2 - 210, S - 44, 420, 32);
  big.fillStyle = '#ffd27a'; big.fillText(bigWorld ? 'Butun hudud · bosing: shahar' : 'Shahar · bosing: butun hudud', S / 2, S - 22);
}

// ---------- online ----------
const remotes = new Map();
function nameTag(n) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(5,8,18,.7)'; g.beginPath(); g.roundRect(8, 10, 240, 44, 22); g.fill(); g.fillStyle = '#fff'; g.font = '800 26px Montserrat, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 33);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(4, 1, 1); return s;
}
const net = new Net({
  status(st, m) {
    for (const el of [$('mNet'), $('onl')]) el.classList.toggle('on', st === 'online');
    if (st === 'online' && m) { joinedOK(m); } netLabel();
  },
  deny(why) { net.leave(); clearRemotes(); if (!$('modeQ').classList.contains('hide')) $('srvErr').textContent = why; else { toast('Onlayn: ' + why, '', 'var(--bad)'); setNetMode('off'); } },
  lost() { clearRemotes(); toast("Aloqa uzildi", 'Qayta ulanmoqda…', 'var(--bad)'); },
  world(list) {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.id); const spec = CAR_BY_ID[p.car] || CAR_BY_ID.matiz;
      let r = remotes.get(p.id);
      if (!r || r.car !== spec.id || r.col !== p.col || r.n !== p.n) {
        if (r) { scene.remove(r.o.root); disposeCar(r.o); }
        r = { ...(r || {}), car: spec.id, col: p.col, n: p.n, spec, o: buildCar(spec, /^#[0-9a-f]{6}$/i.test(p.col) ? p.col : '#ffffff', undefined, true), x: p.x, z: p.z, h: p.h };
        const tag = nameTag(p.n); tag.position.y = spec.H + 1.3; r.o.root.add(tag); scene.add(r.o.root); remotes.set(p.id, r);
        if (hasModel(spec.id) && !r.o.model) { const pid = p.id; loadModel(spec.id).then(m => { const q = remotes.get(pid); if (m && q && q.car === spec.id) q.n = null; }); }
      }
      r.tx = p.x; r.tz = p.z; r.ty = p.y ?? .02; r.y ??= r.ty; r.th = p.h; r.v = p.v; r.o.sign.visible = p.taxi; r.hn = p.hn; r.rm = p.rm || ''; r.tfy = p.fy || 0;
      // piyoda bo'lsa personajini ko'rsatamiz
      r.fo = !!p.fo; if (r.fo) { if (!r.hero || r.hero.kind !== p.ch) { if (r.hero) scene.remove(r.hero.g); r.hero = makeHero(p.ch); const tg = nameTag(p.n); tg.position.y = 2.3; r.hero.g.add(tg); scene.add(r.hero.g); r.fx ??= p.fx; r.fz ??= p.fz; r.fh ??= p.fh; } r.tfx = p.fx; r.tfz = p.fz; r.tfh = p.fh; r.fs = p.fs; }
      if (r.hero) r.hero.g.visible = r.fo;
    }
    for (const [id, r] of remotes) if (!seen.has(id)) { scene.remove(r.o.root); disposeCar(r.o); if (r.hero) scene.remove(r.hero.g); remotes.delete(id); }
    netLabel();
  },
  chat(n, text) { const log = $('chatLog'), d = document.createElement('div'); d.className = 'm'; const b = document.createElement('b'); b.textContent = n + ': '; d.append(b, text); log.append(d); while (log.children.length > 6) log.firstChild.remove(); setTimeout(() => d.remove(), 30000); },
  leave(id) { const r = remotes.get(id); if (r) { scene.remove(r.o.root); disposeCar(r.o); if (r.hero) scene.remove(r.hero.g); remotes.delete(id); netLabel(); } }
});
function clearRemotes() { for (const r of remotes.values()) { scene.remove(r.o.root); disposeCar(r.o); if (r.hero) scene.remove(r.hero.g); } remotes.clear(); netLabel(); }
// Boshqa o'yinchilarning signali: eng yaqin chalayotgan o'yinchi eshitiladi (masofaga qarab ovoz pasayadi)
function remoteHorns() {
  let v = 0; const lx = WK.on ? WK.x : P.x, lz = WK.on ? WK.z : P.z;
  if (!SK.on) for (const r of remotes.values()) if (r.hn) v = Math.max(v, 2.2 / (Math.hypot(r.x - lx, r.z - lz) + 6));
  sound.remoteHorn(Math.min(.14, v));
}
function netLabel() { const s = net.online ? `${net.roomName} · ${remotes.size + 1} o'yinchi` : netMode === 'on' ? 'Ulanmoqda…' : 'Offline rejim'; for (const el of [$('mNet'), $('onl')]) el.lastElementChild.textContent = s; }
function updateRemotes(dt) {
  const k = Math.min(1, dt * 10);
  for (const r of remotes.values()) {
    r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k; r.y += ((r.ty ?? .02) - (r.y ?? .02)) * k; let d = r.th - r.h; d = Math.atan2(Math.sin(d), Math.cos(d)); r.h += d * k;
    r.o.root.position.set(r.x, r.y ?? .02, r.z); r.o.root.rotation.y = r.h; r.o.root.visible = !SK.on && !(WK.room && !WK.room.keepCity); for (const w of r.o.wheels) w.rotation.x += (r.v || 0) * dt / r.o.wr;
    if (r.hero && r.fo) { r.fx += (r.tfx - r.fx) * k; r.fz += (r.tfz - r.fz) * k; r.fh += wrapA(r.tfh - r.fh) * k; r.fy = r.fy ?? r.tfy; r.fy += (r.tfy - r.fy) * k; r.hero.g.position.set(r.fx, r.fy, r.fz); r.hero.g.rotation.y = r.fh; r.hero.update(dt, r.fs || 0, t); r.hero.g.visible = !SK.on && r.rm === (WK.room ? WK.room.kind : ''); }
  }
}

// ---------- TRAFFIC SHASHKI ----------
const SK = { on: false, score: 0, combo: 0, comboT: 0, near: 0, top: 0, cd: 0, nons: 0, endT: 0 };
let hw = null, citySaved = null, comboPopT = 0;
function startShashki() {
  leaveFoot(); sound.init();
  if (taxi.stage !== 'off') endTaxi();
  if (bigMap) toggleMap();
  if (!SK.on) citySaved = { x: P.x, z: P.z, h: P.h };
  SK.on = true; Object.assign(SK, { score: 0, combo: 0, comboT: 0, near: 0, top: 0, cd: 3, nons: 0, endT: 0 });
  city.root.visible = false; for (const c of traffic.cars) c.o.root.visible = false; for (const it of people.list) it.p.g.visible = false;
  pickM.visible = destM.visible = arrow.visible = false;
  P.x = SKL[2]; P.z = 0; P.h = 0; P.vx = P.vz = 0; P.steer = 0; P.speed = 0; P.y = .02; camH = 0; orbit.yaw = orbit.pitch = 0;
  hw.start(P); scene.fog.density = .0034;
  camera.position.set(P.x, 3, P.z - 9);
  mode = 'drive'; P.started = true;
  show('menu', false); show('over', false); show('hud', true); show('touch', isTouch); show('garage', false); setTouchMode(); checkRotate(); goLandscape();
  show('sk', true); show('mapWrap', false); show('mission', false); show('hint', false);
  $('street').textContent = 'Traffic shashki'; $('dist').textContent = S.best ? 'Rekord: ' + fmt(S.best) : '';
  $('skCombo').textContent = ''; moneyUI();
}
function exitShashki() {
  if (!SK.on) return; SK.on = false; hw.stop(); city.root.visible = true; scene.fog.density = .0024;
  if (citySaved) { P.x = citySaved.x; P.z = citySaved.z; P.h = citySaved.h; } P.vx = P.vz = P.speed = 0; camH = P.h;
  show('sk', false); show('mapWrap', true); show('over', false); show('count', false); show('hint', !isTouch);
}
function comboUI(txt) { const el = $('skCombo'); el.textContent = txt; el.classList.add('pop'); clearTimeout(comboPopT); comboPopT = setTimeout(() => el.classList.remove('pop'), 140); }
const mult = () => 1 + Math.min(SK.combo, 20) * .25;
function updateShashki(dt) {
  if (SK.cd > 0) {
    const prev = Math.ceil(SK.cd); SK.cd -= dt; const n = Math.ceil(SK.cd);
    show('count', true); $('count').textContent = SK.cd > 0 ? n : 'HAYDA!'; $('count').style.fontSize = SK.cd > 0 ? '' : 'min(16vw,110px)';
    if (n !== prev && n > 0) sound.tone([440], .12);
    if (SK.cd <= 0) { sound.tone([880], .2); setTimeout(() => show('count', false), 600); }
  }
  hw.update(dt, P, t, {
    nearMiss(gap) {
      if (mode !== 'drive' || P.speed * 3.6 < 70) return;
      SK.combo++; SK.comboT = 5; SK.near++;
      const pts = Math.round((gap < .6 ? 160 : 90) * mult()); SK.score += pts;
      comboUI((gap < .6 ? 'Xavfli! ' : 'Yaqin! ') + '+' + pts + (SK.combo > 1 ? ' · x' + SK.combo : ''));
      sound.tone([gap < .6 ? 990 : 740, 1320], .06);
    },
    pickup() { const pts = Math.round(300 * mult()); SK.score += pts; SK.nons++; comboUI('Non +' + pts); sound.coin(); }
  });
  if (mode !== 'drive') { P.vx *= Math.exp(-dt * 2); P.vz *= Math.exp(-dt * 2); P.x += P.vx * dt; P.z += P.vz * dt; P.speed = P.vx * Math.sin(P.h) + P.vz * Math.cos(P.h); return; }
  // yo'l chetlari: o'ngda panjara, chapda beton ajratgich
  const half = P.spec.W / 2 + Math.abs(Math.sin(P.h)) * P.spec.L * .45;
  for (const [lim, nx] of [[SK_EDGES.R - half, -1], [SK_EDGES.L + half, 1]]) {
    if ((nx < 0 && P.x > lim) || (nx > 0 && P.x < lim)) {
      P.x = lim; const vn = P.vx * nx; if (vn < 0) { P.vx -= nx * vn * 1.4; P.vz *= .93; if (-vn > 3) { sound.crash(-vn); shake = Math.min(.6, -vn / 20); SK.combo = 0; SK.comboT = 0; comboUI('Ishqalanish!'); } }
      P.h += wrapA(0 - P.h) * Math.min(1, dt * 6);
    }
  }
  // mashinalar bilan to'qnashuv
  const h = hw.hit(P);
  if (h) {
    P.x += h.nx * h.pen; P.z += h.nz * h.pen;
    const rel = P.vx * h.nx + (P.vz - h.c.v) * h.nz;
    if (rel < -2.6) crashShashki(-rel, h.c);
    else if (rel < 0) { P.vx -= h.nx * rel * 1.3; P.vz -= h.nz * rel * 1.3; SK.combo = 0; }
  }
  const kmh = P.speed * 3.6; SK.top = Math.max(SK.top, kmh);
  if (SK.comboT > 0) { SK.comboT -= dt; if (SK.comboT <= 0) { SK.combo = 0; $('skCombo').textContent = ''; } }
  if (kmh > 60 && SK.cd <= 0) SK.score += dt * (kmh - 60) * .45 * mult();
  hw.dist = Math.max(hw.dist, hw.shifted + P.z);
}
function crashShashki(p, c) {
  mode = 'over'; sound.crash(Math.max(p, 12)); shake = 1; flash(); c.v *= .3; c.vt = 0;
  P.vx *= .25; P.vz = Math.min(P.vz, c.v + 1);
  const score = Math.round(SK.score), pay = Math.round(score * 4 / 500) * 500, rec = score > S.best;
  if (rec) S.best = score; S.money += pay; persist();
  setTimeout(() => {
    if (mode !== 'over') return;
    $('oTitle').textContent = rec ? 'Yangi rekord' : 'Avariya';
    $('oSub').textContent = rec ? 'Siz o\'z rekordingizni yangiladingiz.' : 'Mashinaga urilib ketdingiz.';
    $('oScore').textContent = fmt(score); $('oDist').textContent = (hw.dist / 1000).toFixed(2) + ' km';
    $('oNear').textContent = SK.near; $('oTop').textContent = (SK.top | 0) + ' km/soat';
    $('oBest').textContent = fmt(S.best); $('oPay').textContent = '+' + fmt(pay) + " so'm";
    show('over', true); show('touch', false); moneyUI();
  }, 1100);
}
$('oAgain').onclick = () => startShashki();
$('oMenu').onclick = () => { exitShashki(); openMenu(); };
$('bShashki').onclick = () => startShashki();

// ---------- menyu, garaj, sozlamalar ----------
function show(id, on) { $(id).classList.toggle('hide', !on); }
function openMenu() { if (SK.on) exitShashki(); show('prompt', false); promptTxt = ''; $('mBest').textContent = S.best ? 'Rekord ' + fmt(S.best) : "Cheksiz yo'l"; mode = 'menu'; show('menu', true); show('hud', false); show('touch', false); show('garage', false); if (bigMap) toggleMap(); moneyUI(); $('mCar').textContent = P.spec.brand + ' ' + P.spec.name; sound.horn(false); }
function play(withTaxi) {
  if (SK.on) exitShashki(); show('hint', !isTouch);
  sound.init();
  if (withTaxi) leaveFoot();
  mode = WK.on ? 'foot' : 'drive'; if (WK.on) heroModel().g.visible = true;
  P.started = true; show('menu', false); show('hud', true); show('touch', isTouch); show('garage', false); moneyUI();
  setTouchMode(); checkRotate(); goLandscape();
  if (withTaxi && taxi.stage === 'off') startTaxi();
}
// Sinov (o'z kompyuteringiz yoki uydagi Wi-Fi) — hamma mashina bepul. Internetga joylanganda mashinalar pullik bo'ladi.
// Majburan bepul: manzil oxiriga ?dev qo'shing.
const DEV = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname) || /[?&]dev\b/.test(location.search);
const FREE_CARS = DEV;
const owns = id => FREE_CARS || S.owned.includes(id);
let gSel = 'matiz', gCol = null, saved = null;
// Ko'rgazma zali: shahardan tashqarida, yoritilgan aylanuvchi maydoncha
const SHOW = { x: 0, z: 1500 };
const showroom = new THREE.Group(); showroom.position.set(SHOW.x, 0, SHOW.z); scene.add(showroom);
showroom.add(new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.8, .3, 48), new THREE.MeshStandardMaterial({ color: 0x1b2030, metalness: .6, roughness: .3 })));
showroom.children[0].position.y = .15;
const ringM = new THREE.Mesh(new THREE.TorusGeometry(5.6, .06, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, 1.8, 2.2), toneMapped: false }));
ringM.position.y = .3; showroom.add(ringM);
// Yorug'liklar sahnada doim turadi (shader qayta yig'ilmasligi uchun), faqat joyi va kuchi o'zgaradi
const g1 = new THREE.PointLight(0xbfe6ff, 0, 30, 1.2), g2 = new THREE.PointLight(0xffd0a0, 0, 30, 1.2); scene.add(g1, g2);
function lightsAt(list, inten, dist) { [g1, g2].forEach((l, i) => { l.position.set(...list[i]); l.intensity = inten; l.distance = dist; }); }
const lightsOff = () => { g1.intensity = g2.intensity = 0; };
buildGarageRoom(showroom); showroom.visible = false;
let garageDoor = false, garageCd = 0;
function openGarage(viaDoor = false) {
  if (SK.on || WK.on) return;
  if (!viaDoor && Math.abs(P.speed) > 3) { toast('Avval to\'xtang', 'Garajga faqat to\'xtagan holda kirish mumkin'); return; }
  mode = 'garage'; gSel = S.car; gCol = carColor(S.car); garageDoor = viaDoor; orbit.zoom = 1; orbit.yaw = orbit.pitch = 0;
  saved = { x: P.x, z: P.z, h: P.h }; P.x = SHOW.x; P.z = SHOW.z; P.vx = P.vz = 0; P.speed = 0; P.steer = 0;
  showroom.visible = true; city.root.visible = false; lightsAt([[SHOW.x + 6, 7, SHOW.z + 5], [SHOW.x - 6, 6, SHOW.z - 5]], 45, 40);
  show('menu', false); show('hud', false); show('touch', false); show('garage', true); renderGarage();
}
function closeGarage() {
  if (gSel !== S.car || gCol !== carColor(S.car)) setPlayerCar(S.car);
  if (saved) { P.x = saved.x; P.z = saved.z; P.h = saved.h; saved = null; }
  const gs = city.spots.garage; if (garageDoor && gs) { P.x = gs.dx - 9; P.z = gs.dz; P.h = gs.h; } garageCd = 3;
  showroom.visible = false; city.root.visible = true; lightsOff(); camH = P.h; play();
}
function renderGarage() {
  const brands = [...new Set(CARS.map(c => c.brand))];
  $('glist').innerHTML = brands.map(b => `<h3>${esc(b)}</h3>` + CARS.filter(c => c.brand === b).map(c => {
    const own = owns(c.id);
    return `<button class="car${c.id === gSel ? ' sel' : ''}" data-id="${c.id}"><b>${esc(c.name)}</b><em class="${own ? 'own' : ''}">${own ? (c.id === S.car ? 'Sizda · tanlangan' : 'Sizda') : fmt(c.price) + " so'm"}</em><span>${c.vmax} km/soat · ${c.ev ? 'elektr' : 'benzin'}${hasModel(c.id) ? ' · <b style="color:var(--tile)">3D model</b>' : ''}</span></button>`;
  }).join('')).join('');
  const c = CAR_BY_ID[gSel], own = owns(c.id);
  $('gBrand').textContent = c.brand; $('gName').textContent = c.name;
  const bar = (id, tid, v, max, txt) => { $(id).style.width = Math.min(100, v / max * 100) + '%'; $(tid).textContent = txt; };
  bar('sV', 'tV', c.vmax, 310, c.vmax + ' km'); bar('sA', 'tA', 15 - phys(c).t100, 13, phys(c).t100.toFixed(1) + ' s'); bar('sG', 'tG', c.grip - .75, .4, Math.round((c.grip - .75) / .4 * 10) + '/10');
  $('gCols').innerHTML = c.colors.map(col => `<button style="background:${col}" data-col="${col}" class="${col === gCol ? 'sel' : ''}" aria-label="Rang ${col}"></button>`).join('') + `<input type="color" id="gPick" value="${gCol}" aria-label="Boshqa rang">`;
  const buy = $('gBuy');
  if (own) { buy.textContent = c.id === S.car && gCol === carColor(c.id) ? 'Tanlangan' : 'Tanlash'; buy.disabled = c.id === S.car && gCol === carColor(c.id); }
  else { buy.textContent = `Sotib olish · ${fmt(c.price)}`; buy.disabled = S.money < c.price; }
  const fix = Math.round(S.dmg * 3000 / 1000) * 1000; $('gFix').textContent = S.dmg < 1 ? 'Mashina butun' : `Ta'mirlash · ${fmt(fix)}`; $('gFix').disabled = S.dmg < 1 || S.money < fix;
  moneyUI();
}
$('glist').onclick = e => { const b = e.target.closest('.car'); if (!b) return; gSel = b.dataset.id; gCol = carColor(gSel); setPlayerCar(gSel, gCol); renderGarage(); };
$('gCols').onclick = e => { const b = e.target.closest('button'); if (!b) return; gCol = b.dataset.col; P.o.setColor(gCol); P.carColor = gCol; renderGarage(); };
$('gCols').addEventListener('input', e => { if (e.target.id === 'gPick') { gCol = e.target.value; P.o.setColor(gCol); P.carColor = gCol; } });
$('gCols').addEventListener('change', e => { if (e.target.id === 'gPick') renderGarage(); });
$('gBuy').onclick = () => {
  const c = CAR_BY_ID[gSel];
  if (!owns(c.id)) { if (S.money < c.price) return; S.money -= c.price; S.owned.push(c.id); sound.coin(); toast(`${c.brand} ${c.name}`, 'Tabriklaymiz, yangi mashina!', 'var(--gold)'); }
  S.car = c.id; S.colors[c.id] = gCol; persist(); renderGarage();
};
$('gFix').onclick = () => { const fix = Math.round(S.dmg * 3000 / 1000) * 1000; if (S.money < fix) return; S.money -= fix; S.dmg = 0; persist(); sound.tone([440, 660], .1); renderGarage(); };
$('gBack').onclick = closeGarage;
$('bPlay').onclick = () => askPlay(false); $('bTaxi').onclick = () => askPlay(true); $('bGarage').onclick = () => { play(); openGarage(); };
$('bSet').onclick = () => { show('settings', true); syncSettings(); };
$('bSetClose').onclick = () => show('settings', false);
function syncSettings() {
  for (const b of $('qSeg').children) b.classList.toggle('sel', b.dataset.q === 'a' ? !!S.qAuto : !S.qAuto && +b.dataset.q === S.q);
  for (const b of $('ctlSeg').children) b.classList.toggle('sel', b.dataset.c === (S.ctl || 'wheel'));
  for (const b of $('fpsSeg').children) b.classList.toggle('sel', +b.dataset.f === (S.fpsCap || 0));
  for (const b of $('fpsShow').children) b.classList.toggle('sel', (b.dataset.v === '1') === !!S.showFps);
  $('vol').value = S.vol;
  const gpu = GPU.replace(/ANGLE \(|\)$|Direct3D.*|OpenGL.*|vs_\d.*|, or similar/gi, '').replace(/\s+/g, ' ').trim().slice(0, 38);
  $('qInfo').textContent = (S.qAuto ? 'Avto · hozir: ' : 'Hozir: ') + QN[S.q] + (fpsM.fps ? ` · ${fpsM.fps | 0} FPS` : '') + (gpu ? ' · ' + gpu : '');
}
// APK: server manzilini o'zgartirish (online va YouTube qidiruv shu server orqali)
if (Server.app) {
  show('srvRow', true); $('srvIn').value = Server.url;
  const chk = async () => { $('srvInfo').textContent = 'Tekshirilmoqda…'; const ok = await Account.probe(); $('srvInfo').textContent = ok ? 'Server topildi ✓' : "Server javob bermadi — manzil va Wi-Fi'ni tekshiring"; netLabel?.(); };
  $('srvIn').addEventListener('change', () => { Server.set($('srvIn').value); $('srvIn').value = Server.url; chk(); });
}
$('fpsSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.fpsCap = +b.dataset.f; persist(); syncSettings(); };
$('fpsShow').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.showFps = b.dataset.v === '1'; persist(); show('fps', S.showFps); syncSettings(); };
$('ctlSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.ctl = b.dataset.c; persist(); syncSettings(); setTouchMode(); };
if (!LOOKS[S.hero]) S.hero = 'm';
$('heroSeg').innerHTML = HERO_IDS.map(id => `<button data-h="${id}">${esc(LOOKS[id].n)}</button>`).join('');
function syncHero() { for (const b of $('heroSeg').children) b.classList.toggle('sel', b.dataset.h === S.hero); }
$('heroSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.hero = b.dataset.h; persist(); syncHero(); if (WK.on) { const v = true; heroModel().g.visible = v; } };
syncHero();
let portraitOK = false;
$('rotOk').onclick = () => { portraitOK = true; show('rotate', false); };
$('qSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.q === 'a') { S.qAuto = true; fpsM.down = false; setQuality(Q_GUESS, true); } else setQuality(+b.dataset.q); };
$('vol').oninput = e => { S.vol = +e.target.value; sound.setVolume(S.vol); persist(); };
const trafficN = () => netMode === 'on' ? 0 : TRAFFIC_N(); // onlaynda botlar yo'q — faqat haqiqiy o'yinchilar
const TRAFFIC_N = () => [isTouch ? 9 : 14, 24, 36][S.q], PEOPLE_N = () => [isTouch ? 8 : 14, 24, 40][S.q];
let resetArm = 0;
$('bReset').onclick = () => {
  if (Date.now() - resetArm > 4000) { resetArm = Date.now(); $('bReset').textContent = 'Ishonchingiz komilmi? Yana bosing'; return; }
  try { localStorage.removeItem(KEY); } catch { } location.reload();
};

// ---------- hisob (nik) va rejim: Offline / Onlayn serverlar ----------
let netMode = 'off', modeAsked = false, profResolve = null, profRename = false;
function nickUI() { $('mNick').textContent = Account.me ? Account.me.name : (Account.ok ? 'tanlanmagan' : 'server yo\'q'); $('bNick').style.display = Account.ok ? '' : 'none'; }
function askNick(rename = false) {
  profRename = rename; $('profErr').textContent = ''; $('profIn').value = rename && Account.me ? Account.me.name : '';
  $('profCancel').textContent = rename ? 'Bekor qilish' : 'Keyinroq (faqat offline)';
  show('prof', true); setTimeout(() => $('profIn').focus(), 50);
  return new Promise(r => profResolve = r);
}
const profDone = ok => { show('prof', false); nickUI(); const f = profResolve; profResolve = null; f?.(ok); };
async function profSubmit() {
  const v = $('profIn').value.replace(/\s+/g, ' ').trim(); $('profErr').textContent = '';
  if (v.length < 3) { $('profErr').textContent = "Nik kamida 3 belgi bo'lsin"; return; }
  $('profGo').disabled = true;
  try {
    if (profRename && Account.me) await Account.rename(v); else { await Account.register(v); cloudSave(); }
    profDone(true); toast('Nik: ' + Account.me.name, profRename ? "O'zgartirildi" : 'Xush kelibsiz!');
  } catch (e) { $('profErr').textContent = e.message; } finally { $('profGo').disabled = false; }
}
$('profGo').onclick = profSubmit; $('profIn').addEventListener('keydown', e => { if (e.key === 'Enter') profSubmit(); });
$('profCancel').onclick = () => profDone(false);
$('bNick').onclick = () => askNick(!!Account.me);
// serverdagi saqlangan o'yin yangiroq bo'lsa, o'shani olamiz; aks holda shu qurilmadagini yuboramiz
async function syncCloud() {
  try {
    const d = await Account.load();
    if (d.save && (d.ts || 0) > (S.ts || 0)) { const car0 = S.car; Object.assign(S, d.save); S.ts = d.ts; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } if (!LOOKS[S.hero]) S.hero = 'm'; syncHero(); if (S.car !== car0 || !CAR_BY_ID[S.car]) { if (!CAR_BY_ID[S.car]) S.car = 'matiz'; setPlayerCar(S.car); } moneyUI(); toast("O'yiningiz tiklandi", fmt(S.money) + " so'm · " + S.owned.length + ' ta mashina'); }
    else if (!d.save || (S.ts || 0) > (d.ts || 0)) cloudSave();
  } catch (e) { if (e.code === 401) Account.set(null); }
}
async function startFlow() {
  await Account.probe();
  if (Account.ok && Account.me) await syncCloud(); // nik onlayn rejim tanlanganda so'raladi
  nickUI();
}
// O'yin turi (Erkin sayr / Taksi) tanlangach so'raladi: Offline yoki Onlayn
let pendingPlay = null;
function askPlay(taxi) { pendingPlay = { taxi }; openModeQ(); }
function goPlay() { show('modeQ', false); const p = pendingPlay; pendingPlay = null; if (p) play(p.taxi); }
function openModeQ() {
  $('srvErr').textContent = ''; show('mqPick', true); show('mqSrv', false); $('mqTitle').textContent = "Qanday o'ynaysiz?";
  $('qOnSub').textContent = net.online && net.roomName ? `Hozir: ${net.roomName} serveri · davom etish` : "Boshqa o'yinchilar bilan · botlarsiz";
  show('modeQ', true);
}
function setNetMode(m) {
  if (m === 'off') { net.leave(); clearRemotes(); }
  netMode = m; if (traffic) traffic.setCount(trafficN(), P.x, P.z); showParked(m !== 'on'); nickUI(); netLabel();
}
// Onlaynda parkovkadagi turgan mashinalar yo'q: joy o'yinchilarning o'z mashinalari uchun bo'sh
function showParked(on) { for (const o of parked) { o.root.visible = on; for (const c of o.coll || []) c.off = !on; } }
$('qOff').onclick = () => { setNetMode('off'); goPlay(); };
$('qBack').onclick = () => { pendingPlay = null; show('modeQ', false); };
$('qOn').onclick = async () => {
  if (net.online) { setNetMode('on'); goPlay(); return; }
  if (!Account.ok) { await Account.probe(); if (!Account.ok) { toast('Server topilmadi', "Onlayn o'ynash uchun o'yin server orqali ochilishi kerak", 'var(--bad)'); return; } }
  if (!Account.me) { show('modeQ', false); const ok = await askNick(); show('modeQ', true); if (!ok) return; }
  $('mqTitle').textContent = 'Onlayn serverlar'; show('mqPick', false); show('mqSrv', true); loadServers();
};
$('srvBack').onclick = () => { net.leave(); openModeQ(); };
async function loadServers() {
  $('srvList').innerHTML = '<p class="sub">Yuklanmoqda…</p>';
  try {
    const list = await Account.servers();
    $('srvList').innerHTML = list.map(r => `<button class="srv" data-id="${esc(r.id)}" ${r.count >= r.max ? 'disabled' : ''}>${esc(r.n)} <small>${r.count}/${r.max} o'yinchi</small></button>`).join('');
  } catch (e) { $('srvList').innerHTML = ''; $('srvErr').textContent = e.message; }
}
$('srvList').onclick = e => {
  const b = e.target.closest('.srv'); if (!b || b.disabled) return;
  $('srvErr').textContent = ''; b.querySelector('small').textContent = 'Ulanmoqda…';
  clearRemotes(); netMode = 'on'; net.join(b.dataset.id, Account.me);
};
function joinedOK(m) {
  const first = !$('modeQ').classList.contains('hide');
  setNetMode('on');
  if (first) { toast(m.n + ' serveri', "Ulandingiz! Botlar o'chirildi — faqat haqiqiy o'yinchilar"); goPlay(); }
}

// ---------- asosiy sikl ----------
let last = performance.now(), hudT = 0;
// Telefonlarda qotmaslik uchun: kadr sekinlashsa, ekran o'lchami avtomatik kamayadi
let ftAvg = 16, drT = 0, prScale = 1;
function dynRes(ms, dt) {
  if (ms < 200) ftAvg += (ms - ftAvg) * .05; drT += dt; if (drT < 1.2) return; drT = 0;
  const base = Math.min(devicePixelRatio, [1, 1.5, 2][S.q]), tgt = 1000 / (S.fpsCap || 60); // maqsad: tanlangan FPS
  if (ftAvg > tgt * 1.3 && prScale > .6) prScale = Math.max(.6, prScale - .1);
  else if (ftAvg < tgt * (S.fpsCap ? 1.06 : .8) && prScale < 1) prScale = Math.min(1, prScale + .05);
  else return;
  renderer.setPixelRatio(base * prScale); resize();
}
let fpsShowT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // kadr chegarasi (30/60): 90-120 Hz ekranli telefonlarda ortiqcha kadr chizilmaydi — qizimaydi, batareya tejaladi
  if (S.fpsCap && now - last < 1000 / S.fpsCap - 2) return;
  const ms = now - last, dt = Math.min(.05, ms / 1000); last = now;
  if (!document.hidden) { dynRes(ms, dt); autoQuality(ms); }
  tick(dt, now);
  renderer.render(scene, camera);
  if (S.showFps && now - fpsShowT > 500) { fpsShowT = now; $('fps').textContent = `${Math.round(1000 / ftAvg)} FPS · ${QN[S.q]}${S.qAuto ? ' (avto)' : ''}`; }
}
// motor ovozi: [ohang, balandlik] kuzov turiga qarab
const ENGINE = { micro: [1.35, .9], hatch: [1.25, .95], sedan: [1.12, 1], cross: [1.05, 1], suv: [.95, 1.05], boxy: [.85, 1.1], sport: [.9, 1.25], coupe: [.95, 1.2], van: [1, 1], wagon: [1.1, 1] };
function tick(dt, now) {
  t += dt;
  const inp = mode === 'drive' && !bigMap && !(SK.on && SK.cd > 0) ? input() : {};
  if (mode === 'drive') updatePlayer(dt, inp);
  else if (mode === 'garage') { P.speed = 0; P.vx = P.vz = 0; P.y = .3; }
  else if (mode === 'foot') { updateFoot(dt); P.speed = 0; P.vx = P.vz = 0; }
  if (isTouch) updateWheelUI(dt);
  if (garageCd > 0) garageCd -= dt;
  if (mode === 'drive' && !SK.on && garageCd <= 0 && city.spots.garage) { const gs = city.spots.garage; if (Math.hypot(P.x - gs.dx, P.z - gs.dz) < 4.5 && Math.abs(P.speed) < 9) openGarage(true); }
  if (mode === 'foot' || mode === 'drive') updatePrompt(now); else if (promptTxt) { promptTxt = ''; show('prompt', false); doorMk.visible = false; }
  const R = P.o.root; R.position.set(P.x, P.y, P.z); R.rotation.order = 'YXZ'; R.rotation.y = P.h;
  const cock = camMode === 2 && mode === 'drive'; // salondan haydaganda kuzov burilishda chayqalmaydi (faqat yo'l qiyaligi bilan egiladi)
  const slope = mode === 'drive' || mode === 'foot';
  R.rotation.z = (slope ? P.sr : 0) + (cock ? 0 : -P.steer * Math.min(1, Math.abs(P.speed) / 20) * phys(P.spec).roll); R.rotation.x = (slope ? P.sp : 0) + (cock ? 0 : P.pitch * (mode === 'drive' ? 1 : 0));
  for (const w of P.o.wheels) w.rotation.x += P.speed * dt / P.o.wr;
  P.o.setSteer(P.steer);
  const br = !!((inp.down && P.speed > .5) || inp.hand); if (br !== P.br) { P.br = br; P.o.setBrake(br); }
  if (SK.on) { if (mode === 'drive' || mode === 'over') updateShashki(dt); }
  else {
    if (!WK.room || WK.room.keepCity) {
      LODD.x = camera.position.x; LODD.z = camera.position.z; for (const o of parked) o.setLod && o.setLod(lodNear(o, isTouch ? .45 : .7)); // turgan mashinalar yaqinroqdan to'liq ko'rinadi
      traffic.update(dt, P, WK.on ? [P, WK, ...remotes.values()] : [P, ...remotes.values()], c => { const d = Math.hypot(c.lx - P.x, c.lz - P.z); sound.beepHorn(d); });
      people.update(dt, WK.on ? { x: WK.x, z: WK.z, speed: 0 } : P, t); city.update(dt, t);
    }
    if (WK.room) places.update(dt, t, WK.room);
    if (mode === 'drive') { updateTaxi(); updateRadars(); }
  }
  updateRemotes(dt);
  // shahar tashqarisida tuman siyrakroq: tog'lar uzoqdan ko'rinadi
  if (!SK.on && !(WK.room && !WK.room.keepCity) && mode !== 'garage') { const F = WK.on ? WK : P, out = Math.max(0, Math.max(Math.abs(F.x), Math.abs(F.z)) - 420); scene.fog.density = .0024 - Math.min(.0012, out * .000005); }
  sound.horn(!!inp.horn); remoteHorns();
  const ep = ENGINE[P.spec.type] || ENGINE.sedan;
  P.gear = sound.engine(P.speed, inp.up ? inp.gas ?? 1 : 0, P.spec.ev, mode !== 'load' && mode !== 'foot' && mode !== 'menu', ep[0], ep[1]);
  updateCamera(dt);
  city.sky.position.set(camera.position.x, 0, camera.position.z); // osmon kamera bilan yuradi (uzoqda qirqilmasin)
  if ((mode === 'drive' || mode === 'foot') && now - hudT > 80) {
    hudT = now; $('spd').textContent = Math.abs(P.speed * 3.6) | 0; $('gear').textContent = P.speed < -.5 ? 'R' : Math.abs(P.speed) < .3 ? 'N' : P.spec.ev ? 'D' : P.gear || 1;
    if (SK.on) { $('skScore').textContent = fmt(SK.score); $('skInfo').textContent = `${(hw.dist / 1000).toFixed(1)} km · x${mult().toFixed(2)}`; }
    else { const F = WK.on ? WK : P; $('street').textContent = WK.room ? WK.room.name : placeName(F.x, F.z, F.y) || streetAt(F.x, F.z); if (taxi.stage === 'off') $('dist').textContent = ''; }
    const hp = 100 - S.dmg; $('hp').style.width = hp + '%'; $('hp').style.background = hp > 60 ? 'var(--good)' : hp > 30 ? 'var(--gold)' : 'var(--bad)'; $('hpT').textContent = `Holati ${hp | 0}%`;
    moneyUI(); if (!SK.on) drawMini();
  }
  if (!SK.on && mode !== 'garage') net.state(now, { x: +P.x.toFixed(2), z: +P.z.toFixed(2), y: +P.y.toFixed(2), h: +P.h.toFixed(3), v: +P.speed.toFixed(1), car: P.spec.id, col: carColor(P.spec.id), n: myName(), hn: inp.horn ? 1 : 0, taxi: taxi.stage !== 'off',
    fo: WK.on ? 1 : 0, fx: +WK.x.toFixed(2), fz: +WK.z.toFixed(2), fh: +WK.h.toFixed(2), fs: +WK.sp.toFixed(1), ch: S.hero, fy: +WK.y.toFixed(2), rm: WK.room ? WK.room.kind : '' });
}

// ---------- ishga tushirish ----------
async function boot() {
  applyQuality();
  loadBar(10, 'Mashina modellari tekshirilmoqda…'); await nextFrame();
  const n = await loadCarModels();
  loadBar(30, "Ko'chalar va binolar qurilmoqda…"); await nextFrame();
  city = buildCity(scene, S.q); world = buildWorld(city);
  places = buildPlaces(scene); for (const R of Object.values(places.rooms)) R.coll = { query: () => R.obs };
  if (city.spots.spawn) { const sp = city.spots.spawn; P.x = sp.x + (Math.random() - .5) * 10; P.z = sp.z; P.h = sp.h; camH = P.h; }
  loadBar(55, 'Yo\'l harakati boshlanmoqda…'); await nextFrame();
  // Yo'ldagi mashinalar uchun yengil modellar (telefonda kichikroqlari)
  const LIGHT = ['matiz', 'spark', 'nexia2', 'gentra', 'onix', 'malibu', 'tracker', 'equinox', 'han', 'x5', 'lc300', 'm5f10', 'tiguan', 'passat'];
  const ids = Object.keys(WEIGHTS).filter(id => hasModel(id) && !['captiva', 'champion'].includes(id) && (!isTouch || LIGHT.includes(id)));
  let done = 0;
  await Promise.race([Promise.all(ids.map(id => loadModel(id, true).then(() => loadBar(55 + ++done / ids.length * 35, `Yo'l harakati: ${done}/${ids.length}`)))), new Promise(r => setTimeout(r, 12000))]);
  const ready = ids.filter(id => modelCacheHas(id));
  traffic = new Traffic(scene); traffic.setPaths(PATHS); traffic.setModels(ready); people = new People(scene, city.blocks);
  hw = new Highway(scene, city.kit, isTouch); hw.setModels(ready); hw.onShift = dz => { camera.position.z += dz; camPos.z += dz; };
  setPlayerCar(S.car);
  // Avtoparkovkadagi turgan mashinalar (yengil modellar)
  for (const sp of city.parkSpots) {
    if (Math.random() > (isTouch ? .22 : .38) || !ready.length) continue;
    const spec = CAR_BY_ID[ready[Math.random() * ready.length | 0]], o = buildCar(spec, spec.colors[Math.random() * spec.colors.length | 0], undefined, 'lod');
    o.root.position.set(sp.x, sp.y ?? .24, sp.z); o.root.rotation.y = sp.h; city.root.add(o.root); parked.push(o);
    o.coll = [1, -1].map(a => city.hash.circle(sp.x + Math.sin(sp.h) * spec.L * .28 * a, sp.z + Math.cos(sp.h) * spec.L * .28 * a, spec.W * .55));
  }
  showParked(netMode !== 'on');
  traffic.setCount(trafficN(), P.x, P.z); people.setCount(PEOPLE_N(), P);
  city.decorate(loadRes);
  loadBar(95, 'Tayyor!'); await nextFrame();
  netLabel();
  show('load', false); openMenu(); mode = 'menu'; show('fps', !!S.showFps);
  startFlow();

  requestAnimationFrame(t0 => { last = t0; requestAnimationFrame(frame); });
}
boot().catch(e => { console.error(e); loadBar(100, 'Xatolik: ' + e.message); });
window.__nt = { view(x, y, z, lx, ly, lz) { mode = 'view'; show('hud', false); show('menu', false); camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); camera.fov = 60; camera.updateProjectionMatrix(); }, P, S, SK, orbit, get hw() { return hw; }, startShashki, get city() { return city; }, get traffic() { return traffic; }, get people() { return people; }, scene, camera, renderer, keys, taxi,
  sim(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt, performance.now()); renderer.render(scene, camera); },
  WK, toggleFoot, footAction, nearAct, openGarage, setCar: setPlayerCar, get P_o() { return P.o; }, closeGarage, remotes, sound, net, enterRoom, get camMode() { return camMode; }, set camMode(v) { camMode = v; }, get places() { return places; }, get mode() { return mode; },
  shot(w = 800, h = 600) { renderer.render(scene, camera); const src = renderer.domElement, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h); let el = document.getElementById('dbgimg'); if (!el) { el = document.createElement('img'); el.id = 'dbgimg'; el.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:999;object-fit:contain;background:#000'; document.body.append(el); } el.src = c.toDataURL('image/jpeg', .85); el.style.display = ''; } };
