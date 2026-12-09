/* WOLER — crime: pickpocketing and night-time heists (lockpick, alarm wires, safe dial, vault drill) */
'use strict';
(function () {
  const { U, UI } = W;
  const TS = W.TS;
  const S = () => W.S;

  const TARGETS = {
    market: { name: 'FreshMart', response: 50, stars: 3, need: [] },
    jewelry: { name: 'Goud & Co', response: 40, stars: 3, need: ['crowbar'] },
    bank: { name: 'Nationale Bank', response: 55, stars: 4, need: ['drill', 'gloves'] },
  };

  /* ================= PICKPOCKET ================= */
  W.Crime = {
    pickpocket() {
      const s = S(), P = W.Player;
      if (P.inCar || W.Game.sceneId !== 'city') return;
      const ped = W.Peds.list.filter((p) => W.Peds.active(p)).map((p) => ({ p, d: U.dist(p.x, p.y, P.x, P.y) })).sort((a, b) => a.d - b.d)[0];
      if (!ped || ped.d > 26) return UI.toast('Get close behind someone to pickpocket them.', 'info', 2200);
      const p = ped.p;
      if (p.robbed) return UI.toast('This person has nothing left worth stealing.', 'info', 2200);
      if (s.job === 'police' && s.policeDuty) return UI.toast("You're an officer on duty. Don't even think about it.", 'bad');
      // behind the victim? (they face away from you)
      const toPlayer = Math.atan2(P.y - p.y, P.x - p.x);
      const behind = Math.abs(U.angDiff(p.angle, toPlayer)) > Math.PI * 0.6;
      const day = !W.isNight();
      let chance = 0.7 + (behind ? 0.12 : -0.15) - (day ? 0.08 : 0) - s.heat / 250;
      chance = U.clamp(chance, 0.1, 0.9);
      const policeNear = W.Police.witness(P.x, P.y, 300);
      W.Clock.advance(1);
      if (Math.random() < chance) {
        const amt = p.wallet;
        p.robbed = true;
        W.addMoney(amt, 'wallet'); s.stats.stolen += amt; s.stats.pickpockets++;
        s.heat = U.clamp(s.heat + 4, 0, 100);
        UI.toast(`👛 You slipped ${U.money(amt)} out of their pocket unnoticed.`, 'good', 2500);
        if (policeNear && Math.random() < 0.5) W.Police.crime('pickpocket', 1);
        if (s.job === 'police') W.Jobs.fire('police', 'An off-duty officer was seen pickpocketing. You are fired.');
      } else {
        p.alertT = 3.5; p.fleeT = 3; p.robbed = true;
        s.heat = U.clamp(s.heat + 8, 0, 100);
        UI.toast('😱 They felt your hand! “HEY! THIEF!”', 'bad');
        if (policeNear || Math.random() < 0.55) W.Police.crime('pickpocket', policeNear ? 2 : 1);
      }
    },
  };

  /* ================= HEIST ================= */
  const Heist = (W.Heist = { active: false });

  Heist.prompt = function (b) {
    const s = S(), t = TARGETS[b.robbable];
    if (s.job === 'police' && s.policeDuty) return UI.toast('You are on duty, officer.', 'bad');
    if (!W.isNight()) {
      return UI.alert('🔒 ' + b.name, W.hourIn(...b.hours) ? 'Way too many witnesses and cameras now. Heists can only happen at night (22:00 – 05:00) when the place is closed.' : 'The place is closed, but the streets are still busy. Come back between 22:00 and 05:00.');
    }
    if (s.robbedAt[b.id] != null && s.day - s.robbedAt[b.id] < 7) return UI.alert('🔒 ' + b.name, 'After the last break-in they installed new locks and extra security. Try again in a week.');
    if (W.Police.wanted > 0) return UI.toast('Lose the police first!', 'bad');
    if (W.Police.witness(W.Player.x, W.Player.y, 280)) return UI.toast('🚓 A police patrol is nearby. Wait until it is gone.', 'bad');
    const inv = s.inv;
    const carNear = s.car && U.dist(s.car.x, s.car.y, W.Player.x, W.Player.y) < 10 * TS;
    const row = (ok, txt, warn) => `<li class="${ok ? 'good' : warn ? 'warn' : 'bad'}">${ok ? '✔' : warn ? '⚠' : '✘'} ${txt}</li>`;
    const entryOK = inv.lockpick || inv.crowbar;
    const reqOK = t.need.every((k) => inv[k]);
    UI.modal({
      title: '🦹 Plan the break-in: ' + b.name, wide: true,
      html: `<p>Response time once the alarm goes off: about <b>${t.response} seconds</b>. Expected loot: <b>${b.robbable === 'bank' ? '€4,000 – €9,000' : b.robbable === 'jewelry' ? '€1,500 – €3,500' : '€500 – €1,200'}</b>.</p>
        <ul class="checklist">
          ${row(entryOK, inv.lockpick ? 'Lockpick set — quiet entry' : inv.crowbar ? 'Crowbar — loud forced entry (may trigger the alarm)' : 'You need a lockpick set or crowbar to get in')}
          ${row(inv.mask, inv.mask ? 'Balaclava — cameras won\'t recognise you' : 'No mask: cameras will identify you (police will come for you)', true)}
          ${row(inv.cutters, inv.cutters ? 'Wire cutters — you can disarm the alarm panel' : 'No wire cutters: you cannot disarm the alarm', true)}
          ${row(inv.gloves, inv.gloves ? 'Gloves — no fingerprints' : 'No gloves: you leave fingerprints (more suspicion)', b.robbable !== 'bank')}
          ${b.robbable === 'jewelry' ? row(inv.crowbar, 'Crowbar to smash the display cases') : ''}
          ${b.robbable === 'bank' ? row(inv.drill, 'Thermal drill for the vault') : ''}
          ${row(inv.bag, inv.bag ? 'Duffel bag — carry everything' : 'No bag: you can carry at most €800', true)}
          ${row(carNear, carNear ? 'Getaway car parked nearby' : 'No getaway car nearby — escaping on foot is very hard', b.robbable !== 'bank')}
        </ul>
        <p class="muted small">Current suspicion ${Math.round(s.heat)}% — higher suspicion means a bigger chance of a silent alarm.</p>`,
      buttons: [{ label: 'Abort' }, { label: 'Break in', cls: 'danger', disabled: !entryOK || !reqOK || (b.robbable === 'bank' && !carNear), onClick: (m) => { m.close(true); begin(b); } }],
    });
  };

  function begin(b) {
    const s = S();
    Heist.active = true;
    Heist.b = b; Heist.t = TARGETS[b.robbable];
    Heist.alarm = false; Heist.silent = false; Heist.disarmed = false; Heist.respT = Heist.t.response; Heist.entryT = 18; Heist.loot = 0; Heist.cases = 0; Heist.vaultOpen = false; Heist.safeOpen = false; Heist.warned = false;
    const silentChance = s.heat / 250;
    const enter = () => {
      if (Math.random() < silentChance) { Heist.alarm = true; Heist.silent = true; }
      W.Game.enterInterior(b, true);
      UI.toast(Heist.disarmed ? 'You are inside.' : '🚨 The alarm panel is beeping — find it and disarm it within 18 seconds!', 'info', 4000);
    };
    if (s.inv.lockpick) lockpickGame((ok, broke) => {
      if (ok) return enter();
      if (broke) { s.inv.lockpick = false; UI.toast('🔧 Your lockpick snapped!', 'bad'); }
      if (s.inv.crowbar) UI.confirm('Force the door?', 'The lock won\'t give. Use the crowbar to force the door? It is <b>loud</b> — the alarm may go off immediately.', () => forceDoor(enter), () => (Heist.active = false), 'Force it', 'Give up');
      else { Heist.active = false; UI.toast('You give up on the lock.', 'info'); }
    });
    else forceDoor(enter);
  }
  function forceDoor(enter) {
    W.Audio.sfx('crash');
    S().heat = U.clamp(S().heat + 5, 0, 100);
    if (Math.random() < 0.4) { Heist.alarm = true; UI.toast('🚨 The forced door triggered the alarm!', 'bad'); }
    enter();
  }

  Heist.update = function (dt) {
    if (!Heist.active) return;
    const inside = W.Game.sceneId !== 'city';
    if (!inside) return;
    if (!Heist.disarmed && !(Heist.alarm && !Heist.silent)) {
      Heist.entryT -= dt;
      if (Heist.entryT <= 0) triggerAlarm('You did not disarm the alarm in time!');
    }
    if (Heist.alarm) {
      Heist.respT -= dt;
      if (Heist.silent && !Heist.warned && Heist.respT < 15) { Heist.warned = true; UI.toast('🚓 You hear sirens getting closer… a silent alarm must have been tripped!', 'bad', 5000); W.Audio.loop('siren', true); }
      if (Heist.respT <= 0) { UI.closeAll(); W.Game.arrest('The police surrounded the building. There was no way out.'); }
    }
  };
  function triggerAlarm(msg) {
    if (Heist.alarm && !Heist.silent) return;
    Heist.alarm = true; Heist.silent = false;
    W.Audio.loop('alarm', true);
    UI.toast('🚨 ' + msg + ' The police are on their way!', 'bad', 5000);
  }
  Heist.hud = function () {
    if (!Heist.active || W.Game.sceneId === 'city') return '';
    if (Heist.alarm && !Heist.silent) return `🚨 ALARM — police arrive in <b>${Math.max(0, Math.ceil(Heist.respT))}s</b> · loot ${U.money(Heist.loot)}`;
    if (!Heist.disarmed) return `⏱️ Disarm the alarm panel: <b>${Math.max(0, Math.ceil(Heist.entryT))}s</b>`;
    return `🤫 Quiet… loot ${U.money(Heist.loot)} — press <kbd>E</kbd> on the exit to leave`;
  };
  const capacity = () => (S().inv.bag ? 1e9 : 800);
  function addLoot(v) {
    const room = Math.max(0, capacity() - (S().loot + Heist.loot));
    const got = Math.min(v, room);
    Heist.loot += got;
    if (got < v) UI.toast('Your pockets are full — you need a duffel bag to carry more.', 'bad');
    return got;
  }

  // leaving the building
  Heist.exit = function () {
    const s = S(), t = Heist.t, b = Heist.b;
    W.Audio.loop('alarm', false);
    s.loot += Heist.loot;
    s.stats.stolen += Heist.loot;
    if (Heist.loot > 0) { s.stats.heists++; s.robbedAt[b.id] = s.day; }
    s.heat = U.clamp(s.heat + (Heist.loot > 0 ? 18 : 6) + (s.inv.gloves ? 0 : 15), 0, 100);
    Heist.active = false;
    if (Heist.alarm) {
      W.Police.crime('heist', t.stars + (s.inv.mask ? 0 : 1));
      UI.toast(`🚓 Cops are coming! Get to your car and bring the loot home to stash it.`, 'bad', 5000);
    } else if (!s.inv.mask && Heist.loot > 0) {
      W.Police.crime('heist', 2);
      UI.toast('📹 The cameras got a clear shot of your face. The police know who you are!', 'bad', 5000);
    } else if (Heist.loot > 0) UI.toast(`🤫 Clean job. ${U.money(Heist.loot)} in the bag. Bring it home to stash it.`, 'good', 5000);
    if (s.job === 'police' && Heist.loot > 0 && !s.inv.mask) W.Jobs.fire('police', 'An officer robbing stores? You are fired and reported.');
  };

  /* ---------------- interactions inside */
  Heist.interact = function (ob) {
    const s = S();
    switch (ob.action) {
      case 'alarm':
        if (Heist.disarmed) return UI.toast('Alarm already disarmed.', 'info');
        if (Heist.alarm && !Heist.silent) return UI.toast('Too late, the alarm is already going off!', 'bad');
        if (!s.inv.cutters) return UI.toast('You need wire cutters to open the panel!', 'bad');
        wiresGame((ok) => {
          if (ok) { Heist.disarmed = true; UI.toast('✂️ Alarm disarmed. Nice and quiet.', 'good'); W.Audio.sfx('unlock'); }
          else triggerAlarm('Wrong wire!');
        });
        break;
      case 'marketSafe':
        if (Heist.safeOpen) return UI.toast('The safe is empty.', 'info');
        dialGame((ok) => {
          if (!ok) return;
          Heist.safeOpen = true;
          const v = addLoot(U.randi(500, 1200));
          UI.toast(`💰 Safe open: ${U.money(v)} in cash!`, 'good'); W.Audio.sfx('cash');
        });
        break;
      case 'jcase':
        if (ob.broken) return UI.toast('Already smashed.', 'info');
        if (!s.inv.crowbar) return UI.toast('You need a crowbar to smash the glass.', 'bad');
        ob.broken = true; W.Audio.sfx('glass'); W.Camera.shake = 4;
        if (!Heist.alarm || Heist.silent) triggerAlarm('Glass-break sensors!');
        setTimeout(() => { const v = addLoot(U.randi(350, 800)); UI.toast(`💍 Grabbed jewelry worth ${U.money(v)}`, 'good', 2200); }, 400);
        W.Clock.advance(1);
        break;
      case 'vault':
        if (Heist.vaultOpen) return grabGame();
        if (!s.inv.drill) return UI.toast('You need a thermal drill for this vault.', 'bad');
        drillGame((ok, broke) => {
          if (broke) { s.inv.drill = false; UI.toast('💥 The drill overheated and broke!', 'bad'); return; }
          if (ok) { Heist.vaultOpen = true; W.Audio.sfx('unlock'); grabGame(); }
        });
        break;
      default: UI.toast('Focus. You are here to rob the place.', 'info', 1500);
    }
  };

  /* ================= MINI-GAMES ================= */
  function lockpickGame(done) {
    const html = document.createElement('div');
    html.className = 'mg lockpick';
    let pin = 0, pos = 0, dir = 1, slips = 0, zone = 0.5, zw = 0.16, raf, finished = false;
    const pins = 5;
    html.innerHTML = `<p>Press <kbd>Space</kbd> (or click) when the pick is in the <span class="good">green zone</span> to set each pin. 3 slips and the pick breaks.</p>
      <div class="pins">${Array.from({ length: pins }, (_, i) => `<div class="pin" id="pin${i}"></div>`).join('')}</div>
      <div class="lp-bar"><div class="lp-zone"></div><div class="lp-needle"></div></div><div class="lp-info"></div>`;
    const m = UI.modal({ title: '🔓 Picking the lock', html, noClose: true, buttons: [{ label: 'Give up', onClick: () => end(false) }] });
    const zoneEl = html.querySelector('.lp-zone'), needle = html.querySelector('.lp-needle'), info = html.querySelector('.lp-info');
    const newZone = () => { zw = 0.17 - pin * 0.018; zone = U.rand(0.1 + zw / 2, 0.9 - zw / 2); zoneEl.style.left = (zone - zw / 2) * 100 + '%'; zoneEl.style.width = zw * 100 + '%'; };
    newZone();
    let last = performance.now();
    const loop = (now) => {
      if (finished) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      pos += dir * dt * (0.55 + pin * 0.14);
      if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
      needle.style.left = pos * 100 + '%';
      info.textContent = `Pin ${Math.min(pin + 1, pins)}/${pins} · slips ${slips}/3`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const tryPin = () => {
      if (finished) return;
      if (Math.abs(pos - zone) <= zw / 2) {
        html.querySelector('#pin' + pin).classList.add('set'); W.Audio.sfx('pick'); pin++;
        if (pin >= pins) { W.Audio.sfx('unlock'); end(true); return; }
        newZone();
      } else { slips++; W.Audio.sfx('error'); html.querySelector('.lp-bar').classList.add('shake'); setTimeout(() => html.querySelector('.lp-bar').classList.remove('shake'), 300); if (slips >= 3) end(false, true); }
    };
    const key = (e) => { if (e.code === 'Space') { e.preventDefault(); tryPin(); } };
    window.addEventListener('keydown', key);
    html.querySelector('.lp-bar').onclick = tryPin;
    function end(ok, broke) { if (finished) return; finished = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', key); m.close(true); W.Clock.advance(3); done(ok, broke); }
  }

  const WCOL = { red: '#ef4444', blue: '#3b82f6', yellow: '#facc15', white: '#f8fafc', black: '#111' };
  function solveWires(ws) {
    const n = ws.length, cnt = (c) => ws.filter((w) => w === c).length, lastIdx = (c) => ws.lastIndexOf(c);
    if (n === 3) {
      if (!cnt('red')) return 1;
      if (ws[2] === 'white') return 2;
      if (cnt('blue') > 1) return lastIdx('blue');
      return 2;
    }
    if (n === 4) {
      if (cnt('red') > 1) return lastIdx('red');
      if (ws[3] === 'yellow' && !cnt('red')) return 0;
      if (cnt('blue') === 1) return 0;
      if (cnt('yellow') > 1) return 3;
      return 1;
    }
    // 5
    if (ws[4] === 'black') return 3;
    if (cnt('red') === 1 && cnt('yellow') > 1) return 0;
    if (!cnt('black')) return 1;
    return 0;
  }
  function wiresGame(done) {
    const n = U.randi(3, 5);
    const ws = Array.from({ length: n }, () => U.pick(Object.keys(WCOL)));
    const ans = solveWires(ws);
    const html = document.createElement('div');
    html.className = 'mg wires';
    const manual = {
      3: ['If there are no red wires, cut the <b>second</b> wire.', 'Otherwise, if the last wire is white, cut the <b>last</b> wire.', 'Otherwise, if there is more than one blue wire, cut the <b>last blue</b> wire.', 'Otherwise, cut the <b>last</b> wire.'],
      4: ['If there is more than one red wire, cut the <b>last red</b> wire.', 'Otherwise, if the last wire is yellow and there are no red wires, cut the <b>first</b> wire.', 'Otherwise, if there is exactly one blue wire, cut the <b>first</b> wire.', 'Otherwise, if there is more than one yellow wire, cut the <b>last</b> wire.', 'Otherwise, cut the <b>second</b> wire.'],
      5: ['If the last wire is black, cut the <b>fourth</b> wire.', 'Otherwise, if there is exactly one red wire and more than one yellow wire, cut the <b>first</b> wire.', 'Otherwise, if there are no black wires, cut the <b>second</b> wire.', 'Otherwise, cut the <b>first</b> wire.'],
    }[n];
    html.innerHTML = `<div class="wire-wrap"><div class="panel">${ws.map((c, i) => `<div class="wire" data-i="${i}"><span class="post"></span><i style="background:${WCOL[c]}"></i><span class="post"></span><small>${i + 1}</small></div>`).join('')}</div>
      <div class="manual"><h4>📄 Installer's manual — ${n}-wire panel</h4><ol>${manual.map((r) => `<li>${r}</li>`).join('')}</ol></div></div><p class="muted">Click the wire to cut. The panel timer keeps running!</p><div class="lp-info" id="wt"></div>`;
    const m = UI.modal({ title: '✂️ Alarm panel', html, wide: true, noClose: true, timeFlows: false });
    let fin = false;
    const iv = setInterval(() => { if (fin) return; const t = html.querySelector('#wt'); if (t) t.textContent = `⏱️ ${Math.max(0, Math.ceil(Heist.entryT))}s`; if (Heist.alarm && !Heist.silent) { fin = true; clearInterval(iv); m.close(true); } }, 200);
    W.Heist.panelOpen = true;
    html.querySelectorAll('.wire').forEach((el) => (el.onclick = () => {
      if (fin) return; fin = true; clearInterval(iv);
      el.classList.add('cut'); W.Audio.sfx('pick');
      setTimeout(() => { m.close(true); W.Heist.panelOpen = false; done(+el.dataset.i === ans); }, 500);
    }));
  }

  function dialGame(done) {
    const combo = [U.randi(0, 99), U.randi(0, 99), U.randi(0, 99)];
    let val = 0, step = 0, fin = false;
    const html = document.createElement('div');
    html.className = 'mg dial';
    html.innerHTML = `<p>Turn the dial with <kbd>←</kbd> <kbd>→</kbd> (hold <kbd>Shift</kbd> for fast) and listen. When the stethoscope 🩺 lights up you hit a number — press <kbd>Enter</kbd> to set it.</p>
      <div class="dial-wrap"><div class="dial-face"><div class="dial-num">00</div></div><div class="steth">🩺</div></div>
      <div class="combo">${[0, 1, 2].map((i) => `<span id="cb${i}">--</span>`).join('')}</div>
      <div class="row center"><button class="btn" id="dl">◀ −1</button><button class="btn" id="dr">+1 ▶</button><button class="btn primary" id="dset">Set number</button></div>`;
    const m = UI.modal({ title: '🔐 Cracking the safe', html, noClose: true, buttons: [{ label: 'Give up', onClick: () => end(false) }] });
    const face = html.querySelector('.dial-face'), num = html.querySelector('.dial-num'), st = html.querySelector('.steth');
    const upd = () => {
      face.style.transform = `rotate(${-val * 3.6}deg)`; num.style.transform = `rotate(${val * 3.6}deg)`;
      num.textContent = U.pad(val);
      const near = Math.abs(val - combo[step]);
      st.className = 'steth ' + (near === 0 ? 'hit' : near <= 3 ? 'warm' : '');
      if (near === 0) W.Audio.sfx('pick'); else W.Audio.sfx('tick');
    };
    const turn = (d) => { val = (val + d + 100) % 100; upd(); };
    const set = () => {
      if (fin) return;
      if (val === combo[step]) { html.querySelector('#cb' + step).textContent = U.pad(val); html.querySelector('#cb' + step).classList.add('good'); step++; W.Audio.sfx('unlock'); if (step >= 3) { setTimeout(() => end(true), 400); } else upd(); }
      else { W.Audio.sfx('error'); step = 0; [0, 1, 2].forEach((i) => { const e = html.querySelector('#cb' + i); e.textContent = '--'; e.classList.remove('good'); }); UI.toast('Wrong number — the mechanism resets.', 'bad', 1500); W.Clock.advance(1); }
    };
    const key = (e) => {
      if (e.code === 'ArrowLeft') { e.preventDefault(); turn(e.shiftKey ? -5 : -1); }
      if (e.code === 'ArrowRight') { e.preventDefault(); turn(e.shiftKey ? 5 : 1); }
      if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); set(); }
    };
    window.addEventListener('keydown', key);
    html.querySelector('#dl').onclick = () => turn(-1); html.querySelector('#dr').onclick = () => turn(1); html.querySelector('#dset').onclick = set;
    upd();
    function end(ok) { if (fin) return; fin = true; window.removeEventListener('keydown', key); m.close(true); W.Clock.advance(4); done(ok); }
  }

  function drillGame(done) {
    let prog = 0, heat = 0, drilling = false, fin = false, raf;
    const html = document.createElement('div');
    html.className = 'mg drill';
    html.innerHTML = `<p>Hold the button (or <kbd>Space</kbd>) to drill. Let go to cool down — if the drill overheats it breaks!</p>
      <div class="meter"><label>Lock</label><div class="bar"><i id="dp" style="background:#22c55e"></i></div></div>
      <div class="meter"><label>Heat</label><div class="bar"><i id="dh" style="background:linear-gradient(90deg,#facc15,#ef4444)"></i></div></div>
      <div class="row center"><button class="btn primary big" id="hold">HOLD TO DRILL</button></div>`;
    const m = UI.modal({ title: '🔩 Drilling the vault', html, noClose: true, buttons: [{ label: 'Stop', onClick: () => end(false) }] });
    const btn = html.querySelector('#hold');
    const on = () => (drilling = true), off = () => (drilling = false);
    btn.onpointerdown = on; btn.onpointerup = off; btn.onpointerleave = off;
    const kd = (e) => { if (e.code === 'Space') { e.preventDefault(); on(); } }, ku = (e) => { if (e.code === 'Space') off(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    let last = performance.now(), snd = 0;
    const loop = (now) => {
      if (fin) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (drilling) { prog += dt * 9; heat += dt * (22 + Math.random() * 12); snd -= dt; if (snd <= 0) { W.Audio.sfx('drill'); snd = 0.12; } }
      else heat = Math.max(0, heat - dt * 40);
      html.querySelector('#dp').style.width = Math.min(100, prog) + '%';
      html.querySelector('#dh').style.width = Math.min(100, heat) + '%';
      btn.classList.toggle('hot', heat > 75);
      if (heat >= 100) return end(false, true);
      if (prog >= 100) return end(true);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    function end(ok, broke) { if (fin) return; fin = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); m.close(true); W.Clock.advance(6); done(ok, broke); }
  }

  function grabGame() {
    const html = document.createElement('div');
    html.className = 'mg grab';
    const stacks = Array.from({ length: 14 }, () => ({ v: U.randi(300, 700), taken: false }));
    html.innerHTML = `<p>The vault is open. Click stacks of cash to bag them — each one takes a moment. Mind the police timer!</p><div class="stacks">${stacks.map((s, i) => `<button class="stack" data-i="${i}">💶<small>${U.money(s.v)}</small></button>`).join('')}</div><div class="lp-info" id="gi"></div>`;
    const m = UI.modal({ title: '💰 The vault', html, wide: true, buttons: [{ label: 'Leave the vault', cls: 'primary' }] });
    let busy = false;
    const info = () => { const e = html.querySelector('#gi'); if (e) e.innerHTML = `In bag: <b>${U.money(Heist.loot)}</b>${Heist.alarm && !Heist.silent ? ` · police in <b>${Math.max(0, Math.ceil(Heist.respT))}s</b>` : ''}`; };
    const iv = setInterval(() => { if (m.closed) return clearInterval(iv); info(); }, 250);
    info();
    html.querySelectorAll('.stack').forEach((el) => (el.onclick = () => {
      const st = stacks[+el.dataset.i];
      if (busy || st.taken) return;
      busy = true; el.classList.add('taking');
      setTimeout(() => {
        busy = false; if (m.closed) return;
        st.taken = true; el.classList.add('taken'); el.disabled = true;
        addLoot(st.v); W.Audio.sfx('cash'); info();
      }, 650);
    }));
  }
})();
