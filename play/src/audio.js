// Ovozlar: dvigatel, signal, urilish, radar — hammasi WebAudio bilan, fayl kerak emas.
export class Sound {
  constructor() { this.ctx = null; this.vol = .7; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.vol; this.master.connect(c.destination);
    this.eg = c.createGain(); this.eg.gain.value = 0;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 600; this.lp.Q.value = 2;
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = c.createOscillator(); this.o2.type = 'square';
    const g2 = c.createGain(); g2.gain.value = .3;
    this.o1.connect(this.lp); this.o2.connect(g2); g2.connect(this.lp); this.lp.connect(this.eg); this.eg.connect(this.master);
    this.o1.start(); this.o2.start();
    // shahar shovqini
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3; }
    this.noiseBuf = buf;
    const amb = c.createBufferSource(); amb.buffer = buf; amb.loop = true; const ag = c.createGain(); ag.gain.value = .12; amb.connect(ag); ag.connect(this.master); amb.start();
    this.hornG = c.createGain(); this.hornG.gain.value = 0; this.hornG.connect(this.master);
    for (const f of [392, 494]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.frequency.value = 1800; o.connect(lp); lp.connect(this.hornG); o.start(); }
    // boshqa o'yinchilarning signali (biroz boshqacha ohang)
    this.rHornG = c.createGain(); this.rHornG.gain.value = 0; this.rHornG.connect(this.master);
    for (const f of [370, 466]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.frequency.value = 1500; o.connect(lp); lp.connect(this.rHornG); o.start(); }
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  // pitch: mashina turiga qarab ohang (kichik mashina — ingichka, SUV/sport — yo'g'on). Telefon dinamigida ham eshitilsin deb
  // ikkinchi ovoz bir oktava yuqorida
  engine(speed, throttle, ev, on = true, pitch = 1, loud = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const v = Math.abs(speed), gears = [0, 6, 13, 21, 30, 42, 99]; let g = 1; while (v > gears[g]) g++;
    const span = gears[g] - gears[g - 1], rpm = .25 + .75 * Math.min(1, (v - gears[g - 1]) / span);
    const base = (ev ? 180 + v * 14 : 55 + rpm * 110 + g * 7) * pitch;
    this.o1.frequency.setTargetAtTime(base, t, .05); this.o2.frequency.setTargetAtTime(base * (ev ? 1.5 : 2), t, .05);
    this.lp.frequency.setTargetAtTime(ev ? 900 + v * 20 : 600 + throttle * 1100 + rpm * 500, t, .08);
    this.eg.gain.setTargetAtTime(on ? (ev ? .05 + v * .003 : (.12 + throttle * .12) * loud) : 0, t, .1);
    return g;
  }
  horn(on) { if (this.ctx) this.hornG.gain.setTargetAtTime(on ? .14 : 0, this.ctx.currentTime, .01); }
  remoteHorn(v) { if (this.ctx && Math.abs((this.rh || 0) - v) > .002) { this.rh = v; this.rHornG.gain.setTargetAtTime(v, this.ctx.currentTime, .02); } }
  beepHorn(dist = 20) { if (!this.ctx) return; const t = this.ctx.currentTime, v = Math.min(.12, 2 / (dist + 5)); this.hornG.gain.setTargetAtTime(v, t, .01); this.hornG.gain.setTargetAtTime(0, t + .35, .02); }
  crash(power) {
    if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(Math.min(.9, power * .07), c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .5);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); s.stop(c.currentTime + .6);
  }
  tone(freqs, dur = .12, type = 'sine', vol = .15) {
    if (!this.ctx) return; const c = this.ctx; let t = c.currentTime;
    for (const f of freqs) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur); t += dur * .8; }
  }
  coin() { this.tone([880, 1175, 1568], .1, 'triangle', .18); }
  radar() { this.tone([1400, 1400, 1400], .09, 'square', .08); }
}
