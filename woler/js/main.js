/* WOLER — main loop, scenes, rendering, interactions, shops, arrests, hospital, weekly payment, save/load */
'use strict';
(function () {
  const { U, UI, Input, World, Traffic, Peds, Player, PCar, Camera, Police, Lights, Jobs, Heist } = W;
  const TS = W.TS;
  const T = W.T;
  const $ = (s) => document.querySelector(s);

  const Game = (W.Game = { state: 'title', sceneId: 'city', scene: null, over: false, server: false, hudT: 0 });
  W.Scenes = {};

  /* ---------------- city scene collision */
  function parkedRects() {
    return World.obstacles.map((o) => {
      const horiz = Math.abs(Math.cos(o.angle)) > 0.7;
      const w = horiz ? o.len : o.wid, h = horiz ? o.wid : o.len;
      return { x: o.x - w / 2, y: o.y - h / 2, w, h };
    });
  }
  let parkedCache = null;
  W.Scenes.city = {
    solidPx: (px, py) => World.solidFoot(Math.floor(px / TS), Math.floor(py / TS)),
    rects: () => {
      parkedCache = parkedCache || parkedRects();
      const r = parkedCache.slice();
      const car = W.S.car, m = PCar.model();
      if (car && m && !Player.inCar) { const horiz = Math.abs(Math.cos(car.angle)) > 0.7; const w = horiz ? m.len : m.wid, h = horiz ? m.wid : m.len; r.push({ x: car.x - w / 2 + 2, y: car.y - h / 2 + 2, w: w - 4, h: h - 4 }); }
      return r;
    },
  };

  /* ---------------- canvas */
  const cv = $('#game'), ctx = cv.getContext('2d');
  const light = document.createElement('canvas'), lctx = light.getContext('2d');
  let dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(innerWidth * dpr); cv.height = Math.floor(innerHeight * dpr);
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    light.width = cv.width; light.height = cv.height;
    Camera.w = innerWidth; Camera.h = innerHeight;
    Camera.zoom = U.clamp(Math.min(innerWidth / (TS * 30), innerHeight / (TS * 18)), 0.9, 2.4);
  }
  window.addEventListener('resize', resize);

  /* ---------------- darkness & weather */
  function darkness() {
    const h = W.S.minutes / 60;
    if (h >= 7 && h < 18.5) return 0;
    if (h >= 18.5 && h < 21.5) return ((h - 18.5) / 3) * 0.8;
    if (h >= 5 && h < 7) return ((7 - h) / 2) * 0.8;
    return 0.8;
  }
  const isRainy = () => { const d = W.S.day; const r = U.seeded(d * 31 + 7)(); const h = W.S.minutes / 60; return r < 0.35 && h > (r * 40) % 12 + 6 && h < (r * 40) % 12 + 13; };
  const raindrops = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.6 }));

  /* ---------------- markers & objective */
  Game.markers = function () {
    const out = Jobs.markers();
    if (W.S.loot > 0) { const h = World.byId('home'); out.push({ x: (h.out.x + 0.5) * TS, y: (h.out.y + 0.5) * TS, color: '#facc15', label: 'Home — stash the loot' }); }
    return out;
  };
  function objective() {
    const S = W.S;
    if (Heist.active && Game.sceneId !== 'city') return '';
    if (Police.wanted > 0) return `🚨 <b>Lose the police!</b> Stay out of their sight${S.loot > 0 ? ' and bring the loot home' : ''}.`;
    if (S.loot > 0) return `👜 Bring <b>${U.money(S.loot)}</b> loot home to stash it (yellow marker). If you get caught or hit, it's gone.`;
    if (S.day === 1 && S.minutes < 12 * 60 && !S.job && S.stats.earnedJobs === 0) return '💡 Explore Woler. Get a job (FreshMart, SwiftParcel, Police), visit the Casino or plan something darker… <kbd>Tab</kbd> opens your phone.';
    return '';
  }

  /* ---------------- interactions */
  let promptAction = null;
  function nearestDoor() {
    let best = null, bd = 30;
    World.buildings.forEach((b) => b.doors.forEach((d) => {
      const dd = U.dist(Player.x, Player.y, d.x * TS + 16 + b.doorDir.x * 10, d.y * TS + 16 + b.doorDir.y * 10);
      if (dd < bd) { bd = dd; best = b; }
    }));
    return best;
  }
  const hoursTxt = (b) => (b.hours ? `${U.pad(b.hours[0])}:00–${U.pad(b.hours[1])}:00` : 'open 24/7');
  function cityPrompt() {
    const S = W.S;
    promptAction = null;
    if (Player.inCar) {
      if (Math.abs(PCar.spd) < 25) { promptAction = () => PCar.exit(); return '[E] Get out of the car'; }
      return '';
    }
    const b = nearestDoor();
    if (b) {
      if (b.type === 'house' || (b.delivery && !b.interior)) {
        const parcel = Jobs.onShift() && S.shift.job === 'courier' && S.shift.parcels.some((p) => p.bid === b.id && !p.done && !p.broken);
        const noise = Jobs.call && Jobs.call.type === 'noise' && Jobs.call.bid === b.id;
        promptAction = () => { if (!Jobs.tryDeliver(b) && !Jobs.noiseCall(b)) { W.Audio.sfx('click'); UI.toast(`🔔 You ring the bell at ${b.address}. Nobody opens.`, 'info', 2200); } };
        return parcel ? `[E] Deliver parcel to ${b.address}` : noise ? `[E] Knock on the door (noise complaint)` : `[E] Ring the doorbell — ${b.address}`;
      }
      const open = !b.hours || W.hourIn(...b.hours);
      promptAction = () => Game.tryEnter(b);
      if (b.delivery && Jobs.onShift() && S.shift.job === 'courier' && S.shift.parcels.some((p) => p.bid === b.id && !p.done && !p.broken)) { promptAction = () => Jobs.tryDeliver(b); return `[E] Deliver parcel to ${b.name}`; }
      if (!open && b.robbable && W.isNight()) return `[E] ${b.name} — closed. Plan a break-in?`;
      return `[E] ${open ? 'Enter' : 'Closed:'} ${b.name} <span class="muted">(${hoursTxt(b)})</span>`;
    }
    if (S.car && U.dist(S.car.x, S.car.y, Player.x, Player.y) < 46) { promptAction = () => PCar.enter(); return '[E] Get in your car'; }
    const ped = Peds.list.find((p) => Peds.active(p) && U.dist(p.x, p.y, Player.x, Player.y) < 26);
    if (ped && !(S.job === 'police' && S.policeDuty)) return '[F] Pickpocket';
    return '';
  }
  function interiorPrompt() {
    const sc = Game.scene;
    promptAction = null;
    let best = null, bd = 26;
    sc.objects.forEach((ob) => {
      if (!ob.action) return;
      if (ob.heistOnly && !Heist.active) return;
      const r = { x: ob.x * TS, y: ob.y * TS, w: ob.w * TS, h: ob.h * TS };
      const cx = U.clamp(Player.x, r.x, r.x + r.w), cy = U.clamp(Player.y, r.y, r.y + r.h);
      const d = U.dist(Player.x, Player.y, cx, cy);
      if (d < bd) { bd = d; best = ob; }
    });
    if (!best) return '';
    if (Heist.active) { promptAction = () => Heist.interact(best); return `[E] ${best.label}`; }
    promptAction = () => Game.action(best);
    return `[E] ${best.label}`;
  }

  Game.action = function (ob) {
    const S = W.S;
    switch (ob.action) {
      case 'sleep': return Game.sleepMenu();
      case 'kitchen': W.Clock.advance(10); Player.boostUntil = S.day * 1440 + S.minutes + 180; Player.stamina = 100; return UI.toast('☕ Fresh coffee. Stamina boosted for 3 hours.', 'good');
      case 'laptop': return UI.phone('status');
      case 'stash': return S.loot > 0 ? stash() : UI.toast('The safe holds your savings. Loot is stashed automatically when you come home.', 'info');
      case 'manager': return managerMenu();
      case 'cashier': return Jobs.cashier();
      case 'shop': return hardwareShop();
      case 'buycar': return dealerShop();
      case 'policeDesk': return Jobs.policeDesk();
      case 'locker': return Jobs.locker();
      case 'reception': return UI.alert('🏥 Reception', '“If you get hit by a car, the ambulance brings you here. Please look both ways — and use the zebra crossings when the little green man is on!”');
      case 'slots': case 'blackjack': case 'roulette': case 'baccarat': case 'poker': return W.Casino.open(ob.action);
      case 'bar': return W.Casino.bar();
      case 'cage': return W.Casino.rules();
      case 'teller': return bankMenu(ob.type === 'atm');
      case 'jeweler': return UI.alert('💍 Goud & Co', '“Welcome! These pieces start at €2,000. Just looking? Of course.” The jeweler keeps a close eye on you.');
      case 'dispatch': return Jobs.dispatch();
      case 'diner': return dinerMenu();
    }
  };

  /* ---------------- shops & services */
  function hardwareShop() {
    const S = W.S;
    const html = document.createElement('div');
    const render = () => {
      html.innerHTML = `<p>“Goedemiddag! Building something? Everything you need.”</p><div class="shop">${Object.entries(W.SHOP_ITEMS).map(([k, it]) => `<div class="shop-item ${S.inv[k] ? 'have' : ''}"><div><b>${it.name}</b><small>${it.desc}</small></div><button class="btn ${S.inv[k] ? '' : 'primary'}" data-k="${k}" ${S.inv[k] ? 'disabled' : ''}>${S.inv[k] ? 'Owned' : U.money(it.price)}</button></div>`).join('')}</div><div class="balance">Cash: <b>${U.money(S.cash)}</b></div>`;
      html.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
        const it = W.SHOP_ITEMS[b.dataset.k];
        if (S.cash < it.price) return UI.toast('Not enough cash.', 'bad');
        W.addMoney(-it.price, it.name); S.inv[b.dataset.k] = true;
        if (['mask', 'crowbar', 'drill', 'lockpick'].includes(b.dataset.k)) S.heat = U.clamp(S.heat + 2, 0, 100);
        render();
      }));
    };
    render();
    UI.modal({ title: '🔧 Bakker Gereedschap', html, wide: true, buttons: [{ label: 'Leave', cls: 'primary' }] });
  }
  function dealerShop() {
    const S = W.S;
    const html = document.createElement('div');
    const render = () => {
      const cur = PCar.model();
      const repair = S.car ? Math.ceil((cur.health - S.car.health) * 4) : 0;
      html.innerHTML = `<p>“Van Dam Autos — honest cars at honest prices. Mostly.”</p><div class="shop">${W.CARS.map((c) => `<div class="shop-item ${S.car && S.car.id === c.id ? 'have' : ''}"><div><b>${c.name}</b><small>Top speed ~${Math.round(c.maxSpd * 0.45)} km/h · acceleration ${c.accel >= 250 ? '★★★' : c.accel >= 200 ? '★★' : '★'} · strength ${c.health}</small></div><button class="btn primary" data-id="${c.id}" ${S.car && S.car.id === c.id ? 'disabled' : ''}>${S.car && S.car.id === c.id ? 'Yours' : U.money(c.price)}</button></div>`).join('')}</div>
        ${S.car ? `<p>Your ${cur.name}: condition ${Math.round((S.car.health / cur.health) * 100)}%. ${repair > 0 ? `<button class="btn" id="rep">Repair for ${U.money(repair)}</button>` : 'No repairs needed.'} <span class="muted">Trade-in value: ${U.money(cur.price * 0.4)}</span></p>` : ''}
        <div class="balance">Cash: <b>${U.money(S.cash)}</b></div>`;
      html.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => {
        const c = W.CARS.find((x) => x.id === b.dataset.id);
        const trade = cur ? cur.price * 0.4 : 0;
        const cost = Math.max(0, c.price - trade);
        if (S.cash < cost) return UI.toast(`Not enough cash (${U.money(cost)} after trade-in).`, 'bad');
        W.addMoney(-cost, c.name);
        S.car = { id: c.id, x: 19.5 * TS, y: 18.5 * TS, angle: 0, health: c.health };
        UI.toast(`🚗 You bought the ${c.name}! It is parked on the lot outside.`, 'good');
        render();
      }));
      const rp = html.querySelector('#rep');
      if (rp) rp.onclick = () => { if (S.cash < repair) return UI.toast('Not enough cash.', 'bad'); W.addMoney(-repair, 'repair'); S.car.health = cur.health; W.Clock.advance(60); UI.toast('🔧 Car repaired (took an hour).', 'good'); render(); };
    };
    render();
    UI.modal({ title: '🚗 Van Dam Autos', html, wide: true, buttons: [{ label: 'Leave', cls: 'primary' }] });
  }
  function bankMenu(atm) {
    const S = W.S;
    if (!atm && !W.hourIn(9, 17)) return UI.toast('The tellers are gone for the day. Use the ATM.', 'info');
    const html = document.createElement('div');
    const render = () => {
      html.innerHTML = `<p>${atm ? 'ATM — withdraw only, max €500 per day.' : '“Good day! Money in the bank is safe — even the police can\'t touch it.”'}</p>
        <div class="grid2"><div class="card"><h3>💶 Cash</h3><b class="big">${U.money(S.cash)}</b></div><div class="card"><h3>🏦 Account</h3><b class="big">${U.money(S.bank)}</b></div></div>
        <div class="row center"><input type="number" id="amt" min="1" step="1" placeholder="Amount (€)" value="100">
        ${atm ? '' : '<button class="btn primary" id="dep">Deposit</button><button class="btn" id="depall">Deposit all</button>'}
        <button class="btn" id="wd">Withdraw</button></div>`;
      const amt = () => Math.floor(Math.max(0, +html.querySelector('#amt').value || 0));
      if (!atm) {
        html.querySelector('#dep').onclick = () => { const a = Math.min(amt(), S.cash); if (a <= 0) return; S.cash -= a; S.bank += a; W.Audio.sfx('cash'); render(); };
        html.querySelector('#depall').onclick = () => { S.bank += S.cash; S.cash = 0; W.Audio.sfx('cash'); render(); };
      }
      html.querySelector('#wd').onclick = () => {
        let a = Math.min(amt(), S.bank);
        if (atm) { const used = S.atmDay === S.day ? S.atmUsed : 0; a = Math.min(a, 500 - used); if (a <= 0) return UI.toast('Daily ATM limit reached.', 'bad'); S.atmDay = S.day; S.atmUsed = used + a; }
        if (a <= 0) return;
        S.bank -= a; S.cash += a; W.Audio.sfx('cash'); render();
      };
    };
    render();
    UI.modal({ title: atm ? '🏧 ATM' : '🏦 Nationale Bank', html, buttons: [{ label: 'Done', cls: 'primary' }] });
  }
  function dinerMenu() {
    const S = W.S;
    const buy = (price, mins, txt) => (m) => {
      if (S.cash < price) return UI.toast('Not enough cash.', 'bad');
      W.addMoney(-price); W.Clock.advance(mins); Player.stamina = 100; Player.boostUntil = S.day * 1440 + S.minutes + (price > 5 ? 360 : 120);
      UI.toast(txt, 'good'); m.close();
    };
    UI.modal({ title: "🍔 Joe's Diner", html: "<p>“What'll it be, hon?”</p>", buttons: [{ label: 'Coffee €3', onClick: buy(3, 10, '☕ Stamina boost for 2 hours.') }, { label: 'Burger & fries €12', onClick: buy(12, 30, '🍔 Full and energised for 6 hours.') }, { label: 'Uitsmijter €9', onClick: buy(9, 25, '🍳 Classic. Energised for 6 hours.') }, { label: 'Nothing' }] });
  }
  function managerMenu() {
    const S = W.S;
    if (S.job === 'cashier') return UI.alert('🛒 Manager', `“Shift is 09:00 to 17:00, Monday to Saturday. Clock in at register 1 before 09:15. Serve 8 customers with fewer than 3 mistakes and you get ${U.money(Jobs.INFO.cashier.wage)}. Check ID for alcohol — 18+!”`);
    UI.modal({
      title: '🛒 FreshMart — Manager', html: `<p>“Looking for work? We need a cashier. You scan products, check ID for alcohol, take payments and give the correct change. Mistakes cost us money.”</p><p>Pay: <b>${U.money(Jobs.INFO.cashier.wage)}</b>/day if you serve 8 customers with fewer than 3 mistakes. Mon–Sat, 09:00–17:00.</p>`,
      buttons: [{ label: 'Not now' }, { label: 'Sign contract', cls: 'primary', onClick: (m) => { m.close(true); Jobs.apply('cashier'); } }],
    });
  }
  function stash() {
    const S = W.S;
    if (S.loot <= 0) return;
    const v = S.loot; S.loot = 0; S.cash += v;
    W.Audio.sfx('cash');
    UI.toast(`🔐 You stashed ${U.money(v)} in your safe at home. It's yours now.`, 'good', 5000);
  }

  /* ---------------- entering / leaving buildings */
  Game.tryEnter = function (b) {
    const S = W.S;
    if (Police.wanted > 0) {
      if (Police.seen) return UI.toast('🚓 The police are right behind you — they would follow you inside!', 'bad');
      Police.reset();
      UI.toast('You slip inside unseen. The police lose your trail.', 'good');
    }
    const open = !b.hours || W.hourIn(...b.hours);
    if (!open) {
      if (b.robbable) return Heist.prompt(b);
      return UI.toast(`${b.name} is closed. Opening hours: ${hoursTxt(b)}.`, 'info');
    }
    if (b.id === 'casino' && W.Police.wanted > 0) return UI.toast('Security blocks the door.', 'bad');
    const go = () => Game.enterInterior(b, false);
    const onCourier = Jobs.onShift() && S.shift.job === 'courier';
    if (onCourier && b.id !== 'depot') return Jobs.guardLeave(go, `Going into ${b.name} during your delivery shift`);
    go();
  };
  Game.enterInterior = function (b, heist) {
    const sc = W.makeInterior(b.interior, b);
    sc.render();
    sc.hideNPCs = !!heist;
    if (Player.inCar) PCar.exit();
    Game.scene = sc; Game.sceneId = b.interior;
    Player.x = sc.spawn.x; Player.y = sc.spawn.y; Player.angle = -Math.PI / 2;
    Camera.follow(0, Player.x, Player.y, { w: sc.w, h: sc.h }, true);
    W.Audio.sfx('door');
    if (b.id === 'casino') W.Audio.loop('casino', true);
    if (b.id === 'home') { if (W.S.loot > 0) stash(); }
    Game.doorCooldown = 0.6;
  };
  Game.exitInterior = function () {
    const sc = Game.scene;
    if (!sc) return;
    const b = sc.building;
    const doExit = () => {
      if (Heist.active) Heist.exit();
      W.Audio.loop('casino', false);
      Game.scene = null; Game.sceneId = 'city';
      Player.x = (b.out.x + 0.5) * TS + b.doorDir.x * 4; Player.y = (b.out.y + 0.5) * TS + b.doorDir.y * 4;
      Player.angle = Math.atan2(b.doorDir.y, b.doorDir.x);
      Camera.follow(0, Player.x, Player.y, { w: World.MW * TS, h: World.MH * TS }, true);
      W.Audio.sfx('door');
      Game.doorCooldown = 0.8;
    };
    if (Jobs.onShift() && W.S.shift.job === 'cashier' && b.id === 'market') return Jobs.guardLeave(doExit, 'Leaving FreshMart');
    doExit();
  };

  /* ---------------- sleeping */
  Game.sleepMenu = function () {
    const S = W.S;
    if (Jobs.onShift()) return UI.toast('You are on shift!', 'bad');
    const toMorning = ((24 * 60 - S.minutes) + 8 * 60) % (24 * 60) || 24 * 60;
    UI.modal({
      title: '🛏️ Bed', html: `<p>It is ${U.fmtTime(S.minutes)} on ${W.dayName()}. ${(S.day % 7 === 0 && S.minutes > 8 * 60) ? '<b class="bad">Careful: tonight at 24:00 the Kraaij brothers collect ' + U.money(W.quotaDue()) + '!</b>' : ''}</p><p class="muted">Sleeping saves your game automatically.</p>`,
      buttons: [{ label: 'Cancel' }, { label: 'Nap 2 hours', onClick: (m) => { m.close(true); sleep(120); } }, { label: `Sleep until 08:00 (${Math.round(toMorning / 60)}h)`, cls: 'primary', onClick: (m) => { m.close(true); sleep(toMorning); } }],
    });
  };
  function sleep(mins) {
    const S = W.S;
    fade(() => {
      // advance in steps so the weekly payment happens at midnight
      let left = mins;
      while (left > 0 && !Game.over) { const st = Math.min(60, left); W.Clock.advance(st); left -= st; }
      if (Game.over) return;
      Player.stamina = 100;
      if (S.job === 'police') S.policeDuty = false;
      Traffic.init(); Peds.init();
      UI.toast(`😴 You wake up at ${U.fmtTime(S.minutes)}, ${W.dayName()}.`, 'info');
      Game.save(false);
    });
  }
  function fade(mid) {
    const f = $('#fade');
    f.classList.add('on');
    setTimeout(() => { mid(); setTimeout(() => f.classList.remove('on'), 300); }, 700);
  }

  /* ---------------- accidents & arrests */
  Game.hit = function (car) {
    const S = W.S;
    if (Game.hitCooldown > 0) return;
    Game.hitCooldown = 3;
    const hitSpeed = car.spd;
    W.Audio.sfx('hit'); W.Audio.sfx('horn');
    Camera.shake = 14;
    S.stats.hits++;
    car.stopT = 4;
    Jobs.onHit();
    const lostLoot = S.loot;
    const bill = 180;
    UI.closeAll();
    fade(() => {
      const paid = Math.min(S.cash, bill); S.cash -= paid;
      if (paid < bill) S.bank = Math.max(0, S.bank - (bill - paid));
      S.loot = 0;
      if (Heist.active) Heist.active = false;
      Police.reset();
      W.Clock.advance(240);
      if (Game.over) return;
      const h = World.byId('hospital');
      if (Player.inCar) PCar.exit();
      Player.x = (h.out.x + 0.5) * TS; Player.y = (h.out.y + 0.5) * TS;
      Game.scene = null; Game.sceneId = 'city';
      Camera.follow(0, Player.x, Player.y, null, true);
      UI.alert('🚑 Hit by a car', `A ${car.kind === 'bus' ? 'bus' : car.kind === 'taxi' ? 'taxi' : 'car'} hit you at ${Math.round(hitSpeed * 0.45)} km/h. You wake up in St. Lucas Hospital four hours later with bruised ribs.<br><br>Hospital bill: <b>${U.money(bill)}</b>.${lostLoot > 0 ? `<br><span class="bad">The ${U.money(lostLoot)} in loot you carried was handed to the police.</span>` : ''}<br><br><span class="muted">Tip: cross at zebra crossings when the 🚶 light is on, and never step out right in front of a moving car.</span>`);
      if (lostLoot > 0) S.heat = U.clamp(S.heat + 15, 0, 100);
    });
  };

  Game.arrest = function (reason) {
    const S = W.S;
    if (Game.arresting) return;
    Game.arresting = true;
    const stars = Math.max(1, Police.wanted);
    UI.closeAll();
    W.Audio.stopAll(); W.Audio.sfx('busted');
    $('#busted').classList.add('on');
    setTimeout(() => {
      $('#busted').classList.remove('on');
      const lostLoot = S.loot + (Heist.active ? Heist.loot : 0);
      const fine = Math.min(S.cash, 100 * stars);
      const tools = Object.keys(S.inv).filter((k) => S.inv[k]).map((k) => W.SHOP_ITEMS[k].name);
      S.cash -= fine; S.loot = 0;
      Object.keys(S.inv).forEach((k) => (S.inv[k] = false));
      S.quotaMult *= 2; S.record++; S.arrests++; S.heat = 35;
      Heist.active = false;
      const wasPolice = S.job === 'police';
      if (wasPolice) { S.job = null; S.policeDuty = false; S.firedFrom.police = S.day; }
      if (Player.inCar && S.car) { PCar.exit(); }
      if (S.car && U.dist(S.car.x, S.car.y, Player.x, Player.y) < 200) { S.car.x = 38.5 * TS; S.car.y = 19 * TS; S.car.angle = 0; }
      Police.reset();
      Game.scene = null; Game.sceneId = 'city';
      // night in a cell: next day 08:00
      const mins = (24 * 60 - S.minutes) + 8 * 60;
      let left = mins;
      while (left > 0 && !Game.over) { const st = Math.min(60, left); W.Clock.advance(st); left -= st; }
      Game.arresting = false;
      if (Game.over) return;
      const p = World.byId('police');
      Player.x = (p.out.x + 0.5) * TS; Player.y = (p.out.y + 0.5) * TS + 4;
      Camera.follow(0, Player.x, Player.y, null, true);
      Traffic.init(); Peds.init();
      UI.alert('🚔 Arrested', `${reason ? reason + '<br><br>' : ''}You spent the night in a cell at the Politiebureau.<ul class="checklist">
        ${lostLoot > 0 ? `<li class="bad">Loot confiscated: ${U.money(lostLoot)}</li>` : ''}
        <li class="bad">Fine: ${U.money(fine)}</li>
        ${tools.length ? `<li class="bad">Confiscated: ${tools.join(', ')}</li>` : ''}
        <li class="bad">The Kraaij brothers heard about it. This week's payment is <b>doubled</b>: ${U.money(W.quotaDue())}</li>
        <li class="bad">A day has passed. You now have a criminal record.</li>
        ${wasPolice ? '<li class="bad">You have been fired from the police force.</li>' : ''}</ul>`);
    }, 1800);
  };

  /* ---------------- weekly payment */
  Game.weekEnd = function (week) {
    const S = W.S;
    const due = W.quotaDue();
    if (S.cash + S.bank >= due) {
      const fromCash = Math.min(S.cash, due);
      S.cash -= fromCash; S.bank -= due - fromCash;
      S.paidWeeks++; S.lastPaid = due; S.totalPaid = (S.totalPaid || 0) + due; S.quotaMult = 1;
      if (week >= W.TOTAL_WEEKS) {
        Game.over = true;
        UI.closeAll();
        setTimeout(() => { Game.state = 'cinema'; W.Story.finale(); }, 300);
        return;
      }
      setTimeout(() => UI.alert(`💼 Week ${week} — paid`, `Sunday, 24:00. Two men in long coats are waiting at your door. You hand over <b>${U.money(due)}</b>.<br><br>“See you next Sunday,” says the older Kraaij brother. “It'll be <b>${U.money(W.QUOTAS[week])}</b>.”`), 50);
      W.Audio.sfx('notify');
    } else {
      Game.over = true;
      UI.closeAll();
      S.failReason = `You had ${U.money(S.cash + S.bank)} of the ${U.money(due)} you owed.`;
      setTimeout(() => { Game.state = 'cinema'; W.Story.gameOver(`You only had ${U.money(S.cash + S.bank)} of the ${U.money(due)}.\nThe Kraaij brothers don't accept excuses.\nSam pays the price — and you'll never forgive yourself.`); }, 300);
    }
  };

  /* ---------------- save / load */
  const SAVE_KEY = 'woler_save_v3';
  function snapshot() {
    const S = W.S;
    let px = Player.x, py = Player.y;
    if (Game.sceneId !== 'city' && Game.scene) { const b = Game.scene.building; px = (b.out.x + 0.5) * TS; py = (b.out.y + 0.5) * TS; }
    if (Player.inCar && S.car) { px = S.car.x; py = S.car.y; }
    return JSON.parse(JSON.stringify(Object.assign({}, S, { player: { x: px, y: py }, savedAt: new Date().toISOString() })));
  }
  Game.save = async function (manual) {
    if (Police.wanted > 0 || Heist.active) { if (manual) UI.toast('You cannot save while the police are after you or during a heist.', 'bad'); return; }
    if (Player.inCar) { if (manual) UI.toast('Park and get out of your car to save.', 'bad'); return; }
    const data = snapshot();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) {}
    if (Game.server) {
      try { await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: 'main', data }) }); } catch (e) {}
    }
    UI.toast('💾 Game saved.', 'good', 1800);
  };
  async function readSave() {
    if (Game.server) {
      try { const r = await fetch('/api/load?slot=main'); if (r.ok) { const j = await r.json(); if (j && j.data) return j.data; } } catch (e) {}
    }
    try { const s = localStorage.getItem(SAVE_KEY); if (s) return JSON.parse(s); } catch (e) {}
    return null;
  }
  Game.load = async function () {
    const d = await readSave();
    if (!d) return UI.toast('No saved game found.', 'bad');
    const fresh = W.newState();
    W.S = Object.assign(fresh, d);
    W.S.inv = Object.assign(fresh.inv, d.inv || {});
    W.S.stats = Object.assign(W.newState().stats, d.stats || {});
    start(false);
    Player.x = W.S.player.x; Player.y = W.S.player.y;
    Camera.follow(0, Player.x, Player.y, { w: World.MW * TS, h: World.MH * TS }, true);
    UI.toast(`📂 Loaded: Day ${W.S.day}, ${U.fmtTime(W.S.minutes)}.`, 'good');
  };

  /* ---------------- start / title / end */
  function start(fresh) {
    UI.closeAll();
    Game.over = false; Game.arresting = false;
    if (fresh) W.S = W.newState();
    Police.reset(); Heist.active = false; Jobs.call = null; Jobs.suspect = null;
    Player.inCar = false; PCar.spd = 0;
    Game.scene = null; Game.sceneId = 'city';
    Traffic.init(); Peds.init();
    Player.x = W.S.player.x; Player.y = W.S.player.y;
    Camera.follow(0, Player.x, Player.y, { w: World.MW * TS, h: World.MH * TS }, true);
    $('#title').style.display = 'none'; $('#endscreen').style.display = 'none';
    $('#ui').style.display = 'block';
    Game.state = 'play';
  }
  Game.newGame = function () {
    W.Audio.unlock();
    W.S = W.newState();
    $('#title').style.display = 'none';
    Game.state = 'cinema';
    W.Story.intro(() => { start(true); UI.toast('Welcome to Woler. Press <kbd>Tab</kbd> for your phone (map, help).', 'info', 6000); });
  };
  Game.toTitle = function () {
    UI.closeAll(); W.Audio.stopAll();
    Game.state = 'title';
    $('#ui').style.display = 'none'; $('#endscreen').style.display = 'none';
    $('#title').style.display = 'flex';
    refreshContinue();
    W.Story.titleLoop();
  };
  async function refreshContinue() { $('#btn-continue').disabled = !(await readSave()); }
  Game.showEnd = async function (win, path) {
    const S = W.S, st = S.stats;
    Game.state = 'end';
    $('#ui').style.display = 'none';
    const el = $('#endscreen');
    el.style.display = 'flex';
    const score = Math.round((S.paidWeeks * 1000) + S.cash + S.bank - S.arrests * 500 + (win ? 5000 : 0));
    el.innerHTML = `<div class="end-box glass">
      <h1 class="${win ? 'good' : 'bad'}">${win ? 'YOU MADE IT' : 'GAME OVER'}</h1>
      ${win ? `<h3>Ending: ${path}</h3>` : `<p>${U.esc(S.failReason || '')}</p>`}
      <div class="grid2 small">
        <div>Weeks paid <b>${S.paidWeeks}/5</b></div><div>Days survived <b>${S.day}</b></div>
        <div>Earned at work <b>${U.money(st.earnedJobs)}</b></div><div>Casino net <b>${U.money(st.wonCasino - st.lostCasino)}</b></div>
        <div>Stolen <b>${U.money(st.stolen)}</b></div><div>Arrests <b>${S.arrests}</b></div>
        <div>Hit by cars <b>${st.hits}</b></div><div>Score <b>${score.toLocaleString('nl-NL')}</b></div>
      </div>
      ${Game.server ? `<div class="row center"><input id="hsname" maxlength="16" placeholder="Your name" value="${U.esc(S.playerName || '')}"><button class="btn primary" id="hssub">Submit score</button></div><div id="hslist"></div>` : '<p class="muted small">Run the game with server.py to keep a high-score list.</p>'}
      <div class="row center"><button class="btn primary big" id="again">Play again</button><button class="btn" id="totitle">Title screen</button></div></div>`;
    el.querySelector('#again').onclick = () => Game.newGame();
    el.querySelector('#totitle').onclick = () => Game.toTitle();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    if (Game.server) {
      fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: 'main', data: null }) }).catch(() => {});
      const list = async () => { try { const r = await fetch('/api/scores'); const j = await r.json(); el.querySelector('#hslist').innerHTML = '<ol class="scores">' + j.scores.slice(0, 10).map((s) => `<li><span>${U.esc(s.name)}</span><b>${(+s.score).toLocaleString('nl-NL')}</b><small>${s.win ? '🏆' : '💀'} ${U.esc(s.ending || '')}</small></li>`).join('') + '</ol>'; } catch (e) {} };
      list();
      el.querySelector('#hssub').onclick = async (ev) => {
        ev.target.disabled = true;
        try { await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: el.querySelector('#hsname').value || 'Anonymous', score, win, ending: win ? path : 'Missed payment', weeks: S.paidWeeks }) }); } catch (e) {}
        list();
      };
    }
  };

  /* ---------------- rendering */
  function drawMarkerArrows(ctx2, view, markers) {
    markers.forEach((mk) => {
      const inside = mk.x > view.x && mk.x < view.x + view.w && mk.y > view.y && mk.y < view.y + view.h;
      const t = performance.now() / 1000;
      if (inside) {
        ctx2.strokeStyle = mk.color; ctx2.lineWidth = 3; ctx2.globalAlpha = 0.6 + Math.sin(t * 5) * 0.3;
        ctx2.beginPath(); ctx2.arc(mk.x, mk.y, 16 + Math.sin(t * 5) * 3, 0, 7); ctx2.stroke(); ctx2.globalAlpha = 1;
        ctx2.fillStyle = mk.color; ctx2.beginPath(); ctx2.moveTo(mk.x, mk.y - 22); ctx2.lineTo(mk.x - 7, mk.y - 34 - Math.sin(t * 5) * 3); ctx2.lineTo(mk.x + 7, mk.y - 34 - Math.sin(t * 5) * 3); ctx2.fill();
      } else {
        const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
        const a = Math.atan2(mk.y - cy, mk.x - cx);
        const rx = view.w / 2 - 26, ry = view.h / 2 - 26;
        const k = Math.min(rx / Math.abs(Math.cos(a) || 1e-6), ry / Math.abs(Math.sin(a) || 1e-6));
        const ax = cx + Math.cos(a) * k, ay = cy + Math.sin(a) * k;
        ctx2.save(); ctx2.translate(ax, ay); ctx2.rotate(a);
        ctx2.fillStyle = mk.color; ctx2.strokeStyle = '#000'; ctx2.lineWidth = 2;
        ctx2.beginPath(); ctx2.moveTo(14, 0); ctx2.lineTo(-8, -10); ctx2.lineTo(-4, 0); ctx2.lineTo(-8, 10); ctx2.closePath(); ctx2.fill(); ctx2.stroke();
        ctx2.restore();
      }
    });
  }
  function drawLamps(c, view) {
    World.lamps.forEach((l) => {
      if (l.x < view.x - 20 || l.x > view.x + view.w + 20 || l.y < view.y - 20 || l.y > view.y + view.h + 20) return;
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(l.x + 3, l.y + 3, 4, 0, 7); c.fill();
      c.fillStyle = '#2f3237'; c.beginPath(); c.arc(l.x, l.y, 3.5, 0, 7); c.fill();
      c.fillStyle = darkness() > 0.2 ? '#fff4c2' : '#9aa0a6'; c.beginPath(); c.arc(l.x, l.y, 2, 0, 7); c.fill();
    });
  }
  function renderCity() {
    const view = Camera.view();
    const z = Camera.zoom * dpr;
    const sx = Camera.shake ? (Math.random() - 0.5) * Camera.shake : 0, sy = Camera.shake ? (Math.random() - 0.5) * Camera.shake : 0;
    ctx.setTransform(z, 0, 0, z, -(view.x + sx) * z, -(view.y + sy) * z);
    ctx.fillStyle = '#2d4a24'; ctx.fillRect(view.x - 50, view.y - 50, view.w + 100, view.h + 100);
    const RS = World.RS;
    const vx = Math.max(0, view.x), vy = Math.max(0, view.y);
    const vw = Math.min(World.MW * TS - vx, view.w + 2), vh = Math.min(World.MH * TS - vy, view.h + 2);
    if (vw > 0 && vh > 0) ctx.drawImage(World.canvas, vx * RS, vy * RS, vw * RS, vh * RS, vx, vy, vw, vh);
    // water shimmer
    const t = performance.now() / 1000;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 12; i++) ctx.fillRect(31 * TS + ((i * 37 + t * 12) % (8 * TS)), 47 * TS + ((i * 53) % (6 * TS)), 14, 1.5);
    drawLamps(ctx, view);
    Lights.draw(ctx, view);
    Peds.draw(ctx, view);
    Traffic.draw(ctx, view);
    PCar.draw(ctx);
    Police.draw(ctx, view);
    Jobs.draw(ctx);
    Player.draw(ctx);
    drawMarkerArrows(ctx, view, Game.markers());
    // lighting
    const dk = darkness();
    const rainy = isRainy();
    if (dk > 0.01 || rainy) {
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, light.width, light.height);
      lctx.fillStyle = `rgba(6,10,28,${Math.min(0.85, dk + (rainy ? 0.18 : 0))})`;
      lctx.fillRect(0, 0, light.width, light.height);
      lctx.setTransform(z, 0, 0, z, -view.x * z, -view.y * z);
      lctx.globalCompositeOperation = 'destination-out';
      const glow = (x, y, r, a = 1) => {
        if (x < view.x - r || x > view.x + view.w + r || y < view.y - r || y > view.y + view.h + r) return;
        const g = lctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g; lctx.beginPath(); lctx.arc(x, y, r, 0, 7); lctx.fill();
      };
      const cone = (x, y, ang, len, spread, a) => {
        const g = lctx.createRadialGradient(x, y, 0, x, y, len);
        g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g; lctx.beginPath(); lctx.moveTo(x, y); lctx.arc(x, y, len, ang - spread, ang + spread); lctx.closePath(); lctx.fill();
      };
      if (dk > 0.15) {
        World.lamps.forEach((l) => glow(l.x, l.y, 95, 0.95));
        World.buildings.forEach((b) => { if (b.type !== 'house' && (!b.hours || W.hourIn(...b.hours))) b.doors.forEach((d) => glow(d.x * TS + 16, d.y * TS + 16, 60, 0.8)); });
        glow(35 * TS, 37.5 * TS, 70, 0.7);
        const carLights = (x, y, a, len) => { cone(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2, a, 150, 0.35, 0.9); glow(x, y, 30, 0.4); };
        Traffic.cars.forEach((c) => { const p = Traffic.carXY(c); carLights(p.x, p.y, c.angle, c.len); });
        Police.cops.forEach((c) => { carLights(c.x, c.y, c.angle, 46); if (Police.wanted > 0) glow(c.x, c.y, 60, 0.8); });
        if (W.S.car) { const m = PCar.model(); if (Player.inCar) carLights(W.S.car.x, W.S.car.y, W.S.car.angle, m.len); }
      }
      glow(Player.x, Player.y, 55, 0.55);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(light, 0, 0);
      // warm additive glow
      if (dk > 0.15) {
        ctx.setTransform(z, 0, 0, z, -view.x * z, -view.y * z);
        ctx.globalCompositeOperation = 'lighter';
        World.lamps.forEach((l) => {
          if (l.x < view.x - 60 || l.x > view.x + view.w + 60 || l.y < view.y - 60 || l.y > view.y + view.h + 60) return;
          const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 60);
          g.addColorStop(0, `rgba(255,190,90,${0.22 * dk})`); g.addColorStop(1, 'rgba(255,190,90,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.x, l.y, 60, 0, 7); ctx.fill();
        });
        // casino neon
        const cn = World.byId('casino');
        const g2 = ctx.createRadialGradient((cn.x + 8) * TS, cn.y * TS, 0, (cn.x + 8) * TS, cn.y * TS, 140);
        g2.addColorStop(0, `rgba(250,180,40,${0.25 * dk * (0.8 + Math.sin(t * 5) * 0.2)})`); g2.addColorStop(1, 'rgba(250,180,40,0)');
        ctx.fillStyle = g2; ctx.beginPath(); ctx.arc((cn.x + 8) * TS, cn.y * TS, 140, 0, 7); ctx.fill();
        if (Police.wanted > 0) Police.cops.forEach((c) => { const on = Math.floor(performance.now() / 160) % 2; const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 80); g.addColorStop(0, on ? 'rgba(60,120,255,0.35)' : 'rgba(255,40,40,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, 80, 0, 7); ctx.fill(); });
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (rainy) {
      ctx.strokeStyle = 'rgba(180,200,230,0.35)'; ctx.lineWidth = 1 * dpr;
      const W2 = cv.width, H2 = cv.height;
      raindrops.forEach((r) => { const y = ((r.y + t * r.s * 1.4) % 1) * H2, x = ((r.x + t * 0.04) % 1) * W2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4 * dpr, y + 16 * dpr * r.s); ctx.stroke(); });
    }
    if (Police.wanted > 0) { const on = Math.floor(performance.now() / 300) % 2; ctx.fillStyle = on ? 'rgba(59,130,246,0.07)' : 'rgba(239,68,68,0.07)'; ctx.fillRect(0, 0, cv.width, cv.height); }
  }
  function renderInterior() {
    const sc = Game.scene;
    const view = Camera.view();
    const z = Camera.zoom * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0b10'; ctx.fillRect(0, 0, cv.width, cv.height);
    const sx = Camera.shake ? (Math.random() - 0.5) * Camera.shake : 0;
    ctx.setTransform(z, 0, 0, z, -(view.x + sx) * z, -view.y * z);
    ctx.drawImage(sc.canvas, 0, 0, sc.w, sc.h);
    sc.drawDynamic(ctx);
    W.drawInteriorNPCs(ctx, sc, Heist.active);
    // interaction highlights
    if (Heist.active) sc.objects.forEach((ob) => { if (ob.heistOnly && !ob.broken) { ctx.strokeStyle = 'rgba(250,204,21,0.6)'; ctx.setLineDash([4, 3]); ctx.strokeRect(ob.x * TS - 3, ob.y * TS - 3, ob.w * TS + 6, ob.h * TS + 6); ctx.setLineDash([]); } });
    Player.draw(ctx);
    if (Heist.active) {
      // dark building, flashlight
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, light.width, light.height);
      lctx.fillStyle = 'rgba(3,4,10,0.93)'; lctx.fillRect(0, 0, light.width, light.height);
      lctx.setTransform(z, 0, 0, z, -view.x * z, -view.y * z);
      lctx.globalCompositeOperation = 'destination-out';
      const g = lctx.createRadialGradient(Player.x, Player.y, 0, Player.x, Player.y, 190);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.moveTo(Player.x, Player.y); lctx.arc(Player.x, Player.y, 190, Player.angle - 0.45, Player.angle + 0.45); lctx.closePath(); lctx.fill();
      const g2 = lctx.createRadialGradient(Player.x, Player.y, 0, Player.x, Player.y, 46);
      g2.addColorStop(0, 'rgba(0,0,0,0.8)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g2; lctx.beginPath(); lctx.arc(Player.x, Player.y, 46, 0, 7); lctx.fill();
      // emergency exit sign glow
      const d = sc.doorRect; lctx.fillStyle = 'rgba(0,0,0,0.5)'; lctx.fillRect(d.x, d.y - 20, d.w, 30);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(light, 0, 0);
      if (Heist.alarm && !Heist.silent) { const on = Math.floor(performance.now() / 350) % 2; ctx.fillStyle = on ? 'rgba(239,68,68,0.18)' : 'rgba(0,0,0,0)'; ctx.fillRect(0, 0, cv.width, cv.height); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ---------------- update */
  function update(dt) {
    const S = W.S;
    const open = UI.isOpen();
    if (Game.hitCooldown > 0) Game.hitCooldown -= dt;
    if (Game.doorCooldown > 0) Game.doorCooldown -= dt;
    // keys
    if (!open && !Game.arresting) {
      if (Input.wasPressed('Tab', 'KeyP')) UI.phone();
      else if (Input.wasPressed('KeyE', 'Enter') && promptAction) { const a = promptAction; promptAction = null; a(); }
      else if (Input.wasPressed('KeyF')) W.Crime.pickpocket();
      else if (Input.wasPressed('KeyM')) UI.phone('map');
    }
    const paused = (UI.isOpen() && !UI.timeFlows()) || Game.arresting;
    if (!paused && !Game.over) W.Clock.advance(dt * W.CLOCK_RATE);
    if (Game.over) return;
    if (!Game.arresting) Heist.update(dt);
    if (!paused) Jobs.update(dt);
    if (Game.over || Game.state !== 'play') return;
    if (!UI.isOpen() && !Game.arresting) {
      Lights.update(dt);
      if (Game.sceneId === 'city') {
        Traffic.update(dt, {
          player: { x: Player.x, y: Player.y, onFoot: !Player.inCar },
          obstacles: [].concat(
            Player.inCar && S.car ? PCar.circles(S.car.x, S.car.y, S.car.angle, PCar.model()).map((c) => ({ x: c.x, y: c.y, r: c.r })) : [{ x: Player.x, y: Player.y, r: 9, isPlayer: true }],
            S.car && !Player.inCar ? [{ x: S.car.x, y: S.car.y, r: 14 }] : [],
            Police.cops.map((c) => ({ x: c.x, y: c.y, r: 14 })),
            Peds.list.filter((p) => Peds.active(p) && World.tile(Math.floor(p.x / TS), Math.floor(p.y / TS)) === T.ROAD).map((p) => ({ x: p.x, y: p.y, r: 8 })),
          ),
          onScreen: (x, y) => { const v = Camera.view(); return x > v.x && x < v.x + v.w && y > v.y && y < v.y + v.h; },
        });
        Peds.update(dt, { x: Player.x, y: Player.y, onFoot: !Player.inCar });
        if (Player.inCar) PCar.update(dt); else Player.update(dt, W.Scenes.city);
        Police.update(dt);
        const hitBy = Player.trafficCheck();
        if (hitBy) Game.hit(hitBy);
        // standing on a door tile walks you in (only with E) – but block cars
        UI.setPrompt(cityPrompt());
        Camera.follow(dt, Player.x, Player.y, { w: World.MW * TS, h: World.MH * TS });
      } else {
        const sc = Game.scene;
        Player.update(dt, sc);
        const d = sc.doorRect;
        if (Game.doorCooldown <= 0 && Player.y > d.y - 6 && Player.x > d.x && Player.x < d.x + d.w) Game.exitInterior();
        UI.setPrompt(Game.sceneId !== 'city' ? interiorPrompt() : '');
        Camera.follow(dt, Player.x, Player.y, { w: sc.w, h: sc.h });
      }
    } else UI.setPrompt('');
    // HUD (throttled)
    Game.hudT -= dt;
    if (Game.hudT <= 0) {
      Game.hudT = 0.15;
      UI.updateHUD();
      UI.setObjective(objective());
      UI.setJobPanel(Jobs.panel());
      UI.setAlert(Heist.active && Game.sceneId !== 'city' ? Heist.hud() : '');
      UI.drawMinimap(Game.markers());
    }
  }

  /* ---------------- touch controls */
  function setupTouch() {
    if (!('ontouchstart' in window) && !navigator.maxTouchPoints) return;
    const tc = $('#touch');
    tc.style.display = 'block';
    W.Touch = { x: 0, y: 0, run: false };
    const pad = tc.querySelector('.stick'), knob = tc.querySelector('.knob');
    let id = null, cx = 0, cy = 0;
    pad.addEventListener('pointerdown', (e) => { id = e.pointerId; const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; pad.setPointerCapture(id); move(e); });
    const move = (e) => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const L = Math.hypot(dx, dy), max = 46; if (L > max) { dx *= max / L; dy *= max / L; } knob.style.transform = `translate(${dx}px,${dy}px)`; W.Touch.x = dx / max; W.Touch.y = dy / max; };
    pad.addEventListener('pointermove', move);
    const up = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; W.Touch.x = 0; W.Touch.y = 0; };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    tc.querySelectorAll('[data-key]').forEach((b) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); const k = b.dataset.key; if (k === 'run') W.Touch.run = true; else { Input.pressed.add(k); Input.down.add(k); } });
      b.addEventListener('pointerup', () => { const k = b.dataset.key; if (k === 'run') W.Touch.run = false; else Input.down.delete(k); });
    });
  }

  /* ---------------- boot */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    try {
      if (Game.state === 'play') {
        update(dt);
        if (Game.state === 'play') { if (Game.sceneId === 'city') renderCity(); else renderInterior(); }
      }
    } catch (err) {
      console.error(err);
    }
    Input.endFrame();
    requestAnimationFrame(frame);
  }
  async function boot() {
    resize();
    UI.init();
    World.build();
    W.Story.titleLoop();
    setupTouch();
    try { const r = await fetch('/api/ping', { cache: 'no-store' }); Game.server = r.ok; } catch (e) { Game.server = false; }
    $('#btn-new').onclick = () => { W.Audio.sfx('click'); Game.newGame(); };
    $('#btn-continue').onclick = () => { W.Audio.unlock(); W.Audio.sfx('click'); Game.load(); };
    $('#btn-help').onclick = () => { W.Audio.unlock(); UI.modal({ title: '❓ How to play', html: W.HELP_HTML, wide: true, buttons: [{ label: 'Close', cls: 'primary' }] }); };
    $('#btn-credits').onclick = () => UI.alert('🎬 Credits', '<p><b>WOLER</b> — a game by Michiel, Hashmatullah, Majed, Max and Mathijs.</p><p>All graphics and sounds are generated in code — no external assets.</p>');
    refreshContinue();
    $('#loading').style.display = 'none';
    requestAnimationFrame(frame);
  }
  window.addEventListener('load', boot);
})();
