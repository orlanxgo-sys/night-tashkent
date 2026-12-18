// Online rejim: server.js bilan WebSocket orqali bog'lanadi. O'yinchi server (xona) tanlagandagina ulanadi.
// Server manzili: brauzerda — sahifa qaysi serverdan ochilgan bo'lsa o'sha. APK ichida (window.NT_APP) — ilova yig'ilganda
// yozilgan manzil yoki sozlamalarda o'yinchi kiritgan manzil.
const SKEY = 'nightTashkent.server';
export const Server = {
  app: !!window.NT_APP,
  get url() { return this.app ? (localStorage.getItem(SKEY) || window.NT_APP.server || '').replace(/\/+$/, '') : location.origin; },
  set(u) { u = String(u || '').trim().replace(/\/+$/, ''); if (u && !/^https?:\/\//.test(u)) u = 'http://' + u; try { u ? localStorage.setItem(SKEY, u) : localStorage.removeItem(SKEY); } catch { } },
  get base() { return this.app ? this.url + '/' : ''; }, // API uchun: brauzerda nisbiy yo'l
  get ws() { const u = this.app ? this.url : location.origin; return u.replace(/^http/, 'ws') + '/ws'; },
  get ok() { return this.app ? /^https?:\/\//.test(this.url) : /^https?:$/.test(location.protocol); }
};
export class Net {
  constructor(h) { this.h = h; this.ws = null; this.id = 0; this.online = false; this.last = 0; this.ping = 0; this.want = null; this.retry = 0; this.timer = 0; }
  // room: xona id si; who: {name, token}
  join(room, who) { this.leave(); this.want = { room, ...who }; this.retry = 0; this.open(); }
  leave() { this.want = null; clearTimeout(this.timer); if (this.ws) { this.ws.onclose = null; try { this.ws.close(); } catch { } } this.ws = null; if (this.online) { this.online = false; this.h.status?.('offline'); } }
  open() {
    if (!this.want || !Server.ok) return;
    let ws; try { ws = this.ws = new WebSocket(Server.ws); } catch { this.h.status?.('offline'); return; }
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: this.want.room, name: this.want.name, token: this.want.token }));
    ws.onclose = () => {
      const was = this.online; this.online = false; this.ws = null; this.h.status?.('offline');
      if (!this.want) return; // o'zimiz chiqdik
      if (was) this.h.lost?.();
      this.retry = Math.min(20000, (this.retry || 1500) * 1.6); this.timer = setTimeout(() => this.open(), this.retry);
    };
    ws.onerror = () => {};
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hello') this.id = m.id;
      else if (m.t === 'joined') { this.online = true; this.retry = 0; this.room = m.room; this.roomName = m.n; this.h.status?.('online', m); }
      else if (m.t === 'deny') { this.want = null; this.h.deny?.(m.why); }
      else if (m.t === 'w') this.h.world?.(m.p.filter(p => p.id !== this.id));
      else if (m.t === 'chat') this.h.chat?.(m.name, m.text);
      else if (m.t === 'leave') this.h.leave?.(m.id);
    };
  }
  send(o) { if (this.online && this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  state(now, s) {
    if (now - this.last > 90) { this.last = now; this.ping = now; this.send({ t: 's', ...s }); }
    else if (now - this.ping > 15000) { this.ping = now; this.send({ t: 'p' }); }
  }
}
// Hisob: takrorlanmas nik + maxfiy kalit (shu qurilmada saqlanadi). Server bo'lmasa o'yin hisobsiz ishlayveradi.
const AKEY = 'nightTashkent.acct';
export const Account = {
  me: (() => { try { return JSON.parse(localStorage.getItem(AKEY)) || null; } catch { return null; } })(),
  ok: false, // server hisoblarni qo'llaydimi
  set(a) { this.me = a; try { a ? localStorage.setItem(AKEY, JSON.stringify(a)) : localStorage.removeItem(AKEY); } catch { } },
  async api(path, body) {
    const r = await fetch(Server.base + 'api/' + path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    let d = {}; try { d = await r.json(); } catch { } if (!r.ok) throw Object.assign(new Error(d.err || 'Server javob bermadi'), { code: r.status }); return d;
  },
  async probe() { if (!Server.ok) return this.ok = false; try { await this.api('servers'); this.ok = true; } catch { this.ok = false; } return this.ok; },
  servers() { return this.api('servers'); },
  async register(name) { const d = await this.api('register', { name }); this.set({ name: d.name, token: d.token }); return d; },
  async rename(to) { const d = await this.api('rename', { ...this.me, to }); this.set({ ...this.me, name: d.name }); return d; },
  load() { return this.api('load', this.me); },
  save(save, ts) { return this.api('save', { ...this.me, save, ts }); }
};
