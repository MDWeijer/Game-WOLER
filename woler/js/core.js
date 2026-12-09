/* WOLER — core: namespace, utilities, input, audio, game state, clock */
'use strict';
const W = (window.WOLER = {});
const TS = 32; // tile size in world pixels
W.TS = TS;

/* ---------------------------------------------------------------- utils */
const U = (W.U = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a, b) => a + Math.random() * (b - a),
  randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
  chance: (p) => Math.random() < p,
  dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
  money: (n) => '€' + Math.round(n).toLocaleString('nl-NL'),
  pad: (n) => (n < 10 ? '0' : '') + n,
  fmtTime(min) {
    min = ((Math.floor(min) % 1440) + 1440) % 1440;
    return U.pad(Math.floor(min / 60)) + ':' + U.pad(min % 60);
  },
  shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },
  seeded(seed) {
    // mulberry32 – deterministic decoration
    let t = seed >>> 0;
    return function () {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  },
  angDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  },
  esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  shade(hex, amt) {
    // lighten (+) / darken (-) a #rrggbb colour
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => U.clamp(Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt), 0, 255);
    r = f(r); g = f(g); b = f(b);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  },
  roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },
});

/* ---------------------------------------------------------------- input */
const Input = (W.Input = {
  down: new Set(),
  pressed: new Set(),
  mouse: { x: 0, y: 0, down: false },
  isDown(...codes) { return codes.some((c) => this.down.has(c)); },
  wasPressed(...codes) { return codes.some((c) => this.pressed.has(c)); },
  endFrame() { this.pressed.clear(); },
  clear() { this.down.clear(); this.pressed.clear(); },
});
const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];
window.addEventListener('keydown', (e) => {
  const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
  if (typing) return;
  if (GAME_KEYS.includes(e.code)) e.preventDefault();
  if (!Input.down.has(e.code)) Input.pressed.add(e.code);
  Input.down.add(e.code);
  W.Audio && W.Audio.unlock();
});
window.addEventListener('keyup', (e) => Input.down.delete(e.code));
window.addEventListener('blur', () => Input.clear());
window.addEventListener('pointerdown', () => W.Audio && W.Audio.unlock());

/* ---------------------------------------------------------------- audio (synthesised, no files needed) */
const Audio = (W.Audio = {
  ctx: null, master: null, vol: 0.6, muted: false, loops: {},
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.vol;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  },
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = this.muted ? 0 : v; },
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : this.vol; },
  tone(freq, dur = 0.1, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur = 0.2, vol = 0.2, filterFreq = 1200, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'click': this.tone(900, 0.04, 'square', 0.05); break;
      case 'beep': this.tone(1800, 0.09, 'square', 0.08); break;
      case 'coin': this.tone(1300, 0.08, 'square', 0.1); this.tone(1900, 0.18, 'square', 0.1, 0, 0.07); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.15, 0, i * 0.09)); break;
      case 'bigwin': [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.25, 'square', 0.12, 0, i * 0.08)); break;
      case 'lose': this.tone(300, 0.35, 'sawtooth', 0.08, -150); break;
      case 'card': this.noise(0.06, 0.25, 4000); break;
      case 'chip': this.tone(2400, 0.03, 'triangle', 0.1); this.tone(2100, 0.04, 'triangle', 0.08, 0, 0.03); break;
      case 'tick': this.tone(2600, 0.015, 'square', 0.05); break;
      case 'door': this.noise(0.15, 0.3, 600); this.tone(180, 0.1, 'sine', 0.15); break;
      case 'horn': this.tone(392, 0.32, 'square', 0.07); this.tone(466, 0.32, 'square', 0.05); break;
      case 'crash': this.noise(0.5, 0.6, 900); this.tone(90, 0.3, 'sawtooth', 0.2, -40); break;
      case 'hit': this.noise(0.4, 0.7, 500); this.tone(70, 0.5, 'sine', 0.4, -30); break;
      case 'glass': for (let i = 0; i < 6; i++) this.tone(2500 + Math.random() * 3000, 0.12, 'triangle', 0.06, 0, i * 0.03); this.noise(0.3, 0.3, 6000); break;
      case 'drill': this.tone(140, 0.12, 'sawtooth', 0.08, 30); break;
      case 'pick': this.tone(3000, 0.02, 'square', 0.06); break;
      case 'unlock': this.tone(600, 0.06, 'square', 0.1); this.tone(900, 0.08, 'square', 0.1, 0, 0.06); break;
      case 'busted': [400, 300, 200].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.12, 0, i * 0.25)); break;
      case 'cash': this.noise(0.08, 0.2, 3000); this.tone(1500, 0.06, 'square', 0.06, 0, 0.05); this.tone(2000, 0.12, 'square', 0.06, 0, 0.1); break;
      case 'step': this.noise(0.03, 0.05, 700); break;
      case 'error': this.tone(200, 0.2, 'square', 0.08); break;
      case 'spin': for (let i = 0; i < 12; i++) this.tone(1200 + i * 30, 0.02, 'square', 0.03, 0, i * 0.06); break;
      case 'notify': this.tone(880, 0.1, 'sine', 0.12); this.tone(1320, 0.15, 'sine', 0.12, 0, 0.1); break;
      case 'radio': this.noise(0.25, 0.15, 2500); this.tone(1000, 0.08, 'square', 0.04, 0, 0.25); break;
    }
  },
  loop(name, on) {
    // continuous sounds: siren, alarm, engine
    if (!this.ctx) return;
    const L = this.loops[name];
    if (on && !L) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
      if (name === 'siren') { o.type = 'sawtooth'; o.frequency.value = 750; lfo.frequency.value = 1.3; lg.gain.value = 260; g.gain.value = 0.025; }
      else if (name === 'alarm') { o.type = 'square'; o.frequency.value = 950; lfo.frequency.value = 4; lg.gain.value = 300; g.gain.value = 0.03; }
      else if (name === 'engine') { o.type = 'sawtooth'; o.frequency.value = 50; lfo.frequency.value = 18; lg.gain.value = 6; g.gain.value = 0.035; }
      else if (name === 'casino') { o.type = 'sine'; o.frequency.value = 220; lfo.frequency.value = 0.2; lg.gain.value = 40; g.gain.value = 0.012; }
      lfo.connect(lg); lg.connect(o.frequency);
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = name === 'engine' ? 400 : 3000;
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start(); lfo.start();
      this.loops[name] = { o, g, lfo };
    } else if (!on && L) {
      try { L.o.stop(); L.lfo.stop(); } catch (e) {}
      delete this.loops[name];
    }
  },
  engineRpm(speedFrac) {
    const L = this.loops.engine;
    if (L) L.o.frequency.setTargetAtTime(45 + speedFrac * 120, this.ctx.currentTime, 0.1);
  },
  stopAll() { Object.keys(this.loops).forEach((k) => this.loop(k, false)); },
});

/* ---------------------------------------------------------------- game constants */
W.DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
W.QUOTAS = [600, 1200, 2000, 3000, 4500]; // weekly payments to the Kraaij family
W.TOTAL_WEEKS = 5;
W.CLOCK_RATE = 3; // game minutes per real second

W.SHOP_ITEMS = {
  mask: { name: 'Balaclava', price: 40, desc: 'Hides your face from cameras. Without it, you are identified.' },
  gloves: { name: 'Work gloves', price: 15, desc: 'No fingerprints. Required for the bank vault.' },
  lockpick: { name: 'Lockpick set', price: 60, desc: 'Open locked back doors quietly.' },
  crowbar: { name: 'Crowbar', price: 35, desc: 'Force doors (loud) and smash display glass.' },
  cutters: { name: 'Wire cutters', price: 20, desc: 'Needed to disarm alarm panels.' },
  drill: { name: 'Thermal drill', price: 260, desc: 'Drills through a bank vault lock. Can overheat and break.' },
  bag: { name: 'Duffel bag', price: 30, desc: 'Carry big amounts of cash. Without it you can only carry €800.' },
};

W.CARS = [
  { id: 'corsa', name: "Opel Corsa '04", price: 900, maxSpd: 190, accel: 150, color: '#7a8a99', len: 42, wid: 21, health: 80 },
  { id: 'bmw', name: "BMW 320i '09", price: 2800, maxSpd: 240, accel: 200, color: '#1b2a4a', len: 48, wid: 22, health: 110 },
  { id: 'audi', name: "Audi RS4 '15", price: 7500, maxSpd: 300, accel: 260, color: '#b3121b', len: 50, wid: 23, health: 140 },
];

/* ---------------------------------------------------------------- state */
W.newState = function () {
  return {
    version: 3,
    day: 1, minutes: 8 * 60, // Monday 08:00
    cash: 250, bank: 0, loot: 0,
    quotaMult: 1, paidWeeks: 0,
    inv: { mask: false, gloves: false, lockpick: false, crowbar: false, cutters: false, drill: false, bag: false },
    car: null, // {id,x,y,angle,health}
    heat: 0, record: 0, arrests: 0,
    job: null, // 'cashier' | 'courier' | 'police'
    policeDuty: false, policeCallsToday: 0, examFailedDay: -1,
    firedFrom: {}, // job -> day fired
    robbedAt: {}, // building id -> day
    player: { x: 6.5 * TS, y: 10.5 * TS }, scene: 'city',
    stats: { earnedJobs: 0, wonCasino: 0, lostCasino: 0, stolen: 0, hits: 0, deliveries: 0, customers: 0, calls: 0, heists: 0, pickpockets: 0 },
    flags: {},
    playerName: 'Alex',
  };
};
W.S = W.newState();

W.week = () => Math.ceil(W.S.day / 7);
W.dayName = (d = W.S.day) => W.DAYS[(d - 1) % 7];
W.quotaDue = () => Math.round(W.QUOTAS[Math.min(W.week(), W.TOTAL_WEEKS) - 1] * W.S.quotaMult);
W.isNight = () => W.S.minutes >= 22 * 60 || W.S.minutes < 5 * 60;
W.hourIn = (open, close) => {
  // open/close in hours, close may be < open (overnight)
  const h = W.S.minutes / 60;
  if (open === close) return true;
  return open < close ? h >= open && h < close : h >= open || h < close;
};
W.addMoney = function (n, why) {
  W.S.cash = Math.max(0, W.S.cash + n);
  if (n > 0) W.Audio.sfx('cash');
  if (W.UI) W.UI.flashMoney(n, why);
};

/* ---------------------------------------------------------------- clock */
W.Clock = {
  listeners: [],
  advance(mins) {
    const S = W.S;
    S.minutes += mins;
    while (S.minutes >= 1440) {
      S.minutes -= 1440;
      W.Clock.endOfDay();
      if (W.Game && W.Game.over) return;
    }
    W.Clock.listeners.forEach((fn) => fn(mins));
  },
  endOfDay() {
    const S = W.S;
    const finished = S.day;
    // daily things
    S.heat = Math.max(0, S.heat - 12);
    if (W.Jobs) W.Jobs.endOfDay(finished);
    if (finished % 7 === 0) {
      if (W.Game) W.Game.weekEnd(finished / 7);
      if (W.Game && W.Game.over) return;
    }
    S.day++;
  },
};
