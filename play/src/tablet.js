// Mashina ichidagi planshet: haqiqiy YouTube pleeri (youtube.com/embed). Qidiruv server orqali rasmiy YouTube Data API
// bilan ishlaydi (serverda kalit bo'lsa). Kalit bo'lmasa ham YouTube havolasini qo'yib qo'shiq/klip yoqsa bo'ladi.
// Holatlar: yopiq · ochiq (katta panel) · kichik (video o'ynab turadi, burchakda kichik oyna). Pleer DOM'da
// ko'chirilmaydi — shuning uchun kichraytirib-kattalashtirganda qo'shiq to'xtamaydi.
import { Server } from './net.js';

const HKEY = 'nightTashkent.ytHistory';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Havoladan video kodini ajratish: youtu.be/ID, watch?v=ID, shorts/ID, embed/ID yoki to'g'ridan-to'g'ri 11 belgili kod
export function ytId(s) {
  s = String(s || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/.exec(s);
  return m ? m[1] : null;
}

export class Tablet {
  constructor({ onPlay, onState } = {}) {
    this.onPlay = onPlay; this.onState = onState;
    this.el = $('tab'); this.frame = $('tabIf'); this.list = $('tabList'); this.q = $('tabQ');
    this.state = 'closed'; this.cur = null; this.noKey = !!window.NT_STATIC; this.loaded = false; // NT_STATIC: serversiz sayt (GitHub Pages)
    try { this.hist = JSON.parse(localStorage.getItem(HKEY)) || []; } catch { this.hist = []; }
    $('tabF').addEventListener('submit', e => { e.preventDefault(); this.search(this.q.value); this.q.blur(); });
    $('tabMin').onclick = () => this.cur ? this.set('mini') : this.set('closed');
    $('tabX').onclick = () => this.stop();
    $('tabBack').onclick = () => this.showList();
    $('tabMiniOpen').onclick = () => this.set('open');
    $('tabNowBtn').onclick = () => this.showPlayer();
    $('tabMiniX').onclick = () => this.stop();
    this.list.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) this.play({ id: b.dataset.id, title: b.dataset.t || '', ch: b.dataset.c || '' }); else { const s = e.target.closest('[data-q]'); if (s) { this.q.value = s.dataset.q; this.search(s.dataset.q); } } });
  }
  get open() { return this.state === 'open'; }
  toggle() { this.set(this.open ? (this.cur ? 'mini' : 'closed') : 'open'); }
  set(st) {
    this.state = st;
    this.el.classList.toggle('hide', st === 'closed');
    this.el.classList.toggle('mini', st === 'mini');
    if (st === 'mini') { $('tabPlay').classList.remove('under'); this.list.classList.add('hide'); }
    if (st === 'open' && this.cur && this.list.classList.contains('hide')) $('tabBack').classList.remove('hide');
    if (st !== 'open') this.q.blur();
    if (st === 'open' && !this.loaded) { this.loaded = true; this.home(); }
    this.onState?.(st);
  }
  // pleerni to'xtatish va yopish
  stop() { this.cur = null; this.frame.src = 'about:blank'; $('tabPlay').classList.add('hide'); $('tabNowBtn').classList.add('hide'); this.list.classList.remove('hide'); $('tabBack').classList.add('hide'); this.set('closed'); }
  showList() { this.list.classList.remove('hide'); $('tabBack').classList.add('hide'); if (this.cur) { $('tabPlay').classList.add('under'); $('tabNowBtn').classList.remove('hide'); } }
  showPlayer() { if (!this.cur) return; $('tabPlay').classList.remove('under'); this.list.classList.add('hide'); $('tabBack').classList.remove('hide'); $('tabNowBtn').classList.add('hide'); }
  async home() {
    // boshlang'ich sahifa: serverda kalit bo'lsa — mashhur o'zbek qo'shiqlari, aks holda yo'riqnoma va tarix
    this.render([], '');
    if (this.noKey) return;
    try { const r = await fetch(Server.base + 'api/yt/search?q=' + encodeURIComponent("o'zbek qo'shiqlari 2025"), { cache: 'no-store' }); if (r.status === 501 || r.status === 404) { this.noKey = true; this.render([], ''); return; } const d = await r.json(); if (r.ok) this.render(d, ''); else this.render([], d.err); }
    catch { this.render([], "Serverga ulanib bo'lmadi — havolani qo'yib ham yoqish mumkin"); }
  }
  async search(text) {
    const id = ytId(text);
    if (id) { this.play({ id, title: '', ch: '' }); return; }
    text = String(text || '').trim(); if (!text) return this.home();
    if (this.noKey) { this.render([], "Qidiruv hozircha yoqilmagan. YouTube ilovasida videoni toping, «Ulashish → Havolani nusxalash» qilib, shu yerga qo'ying."); return; }
    this.list.innerHTML = '<p class="tabMsg">Qidirilmoqda…</p>'; this.showList();
    try { const r = await fetch(Server.base + 'api/yt/search?q=' + encodeURIComponent(text), { cache: 'no-store' }); if (r.status === 501 || r.status === 404) { this.noKey = true; return this.search(text); } const d = await r.json(); this.render(r.ok ? d : [], r.ok ? (d.length ? '' : 'Hech narsa topilmadi') : d.err); }
    catch { this.render([], "Serverga ulanib bo'lmadi"); }
  }
  render(items, msg) {
    const card = v => `<button class="ytc" data-id="${esc(v.id)}" data-t="${esc(v.title)}" data-c="${esc(v.ch || '')}"><img src="${esc(v.th || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`)}" alt="" loading="lazy"><b>${esc(v.title || v.id)}</b><small>${esc(v.ch || '')}</small></button>`;
    let h = '';
    if (msg) h += `<p class="tabMsg">${esc(msg)}</p>`;
    if (this.noKey && !items.length) h += `<p class="tabMsg">YouTube havolasini yuqoridagi qatorga qo'ying (masalan <b>youtu.be/…</b>) — qo'shiq yoki klip shu yerda o'ynaydi, haydayverasiz.</p>`;
    if (!this.noKey && !items.length && !msg) h += `<p class="tabMsg">Yuklanmoqda…</p>`;
    if (items.length) h += `<div class="ytg">${items.map(card).join('')}</div>`;
    if (!this.noKey) h += `<div class="ytq">${["O'zbek qo'shiqlari", 'Shahzoda', 'Ozodbek Nazarbekov', 'Jaloliddin Ahmadaliyev', 'Lola Yuldasheva', 'Rayhon', 'Phonk drift', 'Remix 2025'].map(q => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`;
    if (this.hist.length) h += `<h4>Oxirgi ko'rilganlar</h4><div class="ytg">${this.hist.map(card).join('')}</div>`;
    this.list.innerHTML = h;
  }
  async play(v) {
    this.cur = v; this.set('open');
    const origin = /^https?:/.test(location.protocol) ? '&origin=' + encodeURIComponent(location.origin) : '';
    this.frame.src = `https://www.youtube.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0&modestbranding=1&fs=0${origin}`;
    $('tabPlay').classList.remove('hide'); this.showPlayer();
    if (!v.title && !window.NT_STATIC) { try { const r = await fetch(Server.base + 'api/yt/info?id=' + v.id); if (r.ok) { const d = await r.json(); v.title = d.title; v.ch = d.ch; } } catch { } }
    $('tabNow').textContent = v.title || 'YouTube';
    this.hist = [v, ...this.hist.filter(h => h.id !== v.id)].slice(0, 12);
    try { localStorage.setItem(HKEY, JSON.stringify(this.hist)); } catch { }
    this.onPlay?.(v);
  }
}
