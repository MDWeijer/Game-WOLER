/* WOLER — HUD, prompts, toasts, modal windows, minimap, phone menu */
'use strict';
(function () {
  const { U } = W;
  const $ = (s) => document.querySelector(s);
  const UI = (W.UI = { stack: [] });

  UI.init = function () {
    UI.hud = $('#hud');
    UI.prompt = $('#prompt');
    UI.toasts = $('#toasts');
    UI.modalRoot = $('#modal-root');
    UI.mini = $('#minimap');
    UI.miniCtx = UI.mini.getContext('2d');
    UI.objective = $('#objective');
    UI.jobPanel = $('#jobpanel');
    UI.alertBar = $('#alertbar');
  };

  /* ---------------- HUD */
  UI.updateHUD = function () {
    const S = W.S;
    const m = S.minutes, h = m / 60;
    const icon = h >= 6 && h < 20 ? (h < 8 ? '🌅' : h >= 18 ? '🌇' : '☀️') : '🌙';
    const due = W.quotaDue();
    const have = S.cash + S.bank;
    const pct = U.clamp((have / due) * 100, 0, 100);
    const daysLeft = 7 - ((S.day - 1) % 7);
    const stars = W.Police.wanted;
    const job = S.job ? { cashier: 'Cashier @ FreshMart', courier: 'Courier @ SwiftParcel', police: 'Police officer' }[S.job] : 'Unemployed';
    UI.hud.innerHTML = `
      <div class="hud-left glass">
        <div class="hud-day"><span class="logo">WOLER</span> Week ${Math.min(W.week(), 5)}/5 · Day ${S.day}</div>
        <div class="hud-time">${icon} <b>${U.fmtTime(m)}</b> <span class="muted">${W.dayName()}</span></div>
        <div class="hud-job">💼 ${job}${S.job === 'police' ? (S.policeDuty ? ' <span class="tag good">ON DUTY</span>' : ' <span class="tag">off duty</span>') : ''}</div>
      </div>
      <div class="hud-right glass">
        <div class="money-row"><span>💶 Cash</span><b id="hud-cash">${U.money(S.cash)}</b></div>
        <div class="money-row"><span>🏦 Bank</span><b>${U.money(S.bank)}</b></div>
        ${S.loot > 0 ? `<div class="money-row loot"><span>👜 Loot (unstashed)</span><b>${U.money(S.loot)}</b></div>` : ''}
        <div class="quota">
          <div class="quota-top"><span>Kraaij payment</span><b>${U.money(due)}</b></div>
          <div class="bar"><i style="width:${pct}%;background:${pct >= 100 ? '#22c55e' : pct > 60 ? '#eab308' : '#ef4444'}"></i></div>
          <div class="muted small">Due Sunday 24:00 · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left${S.quotaMult > 1 ? ` · <span class="bad">×${S.quotaMult} (arrest penalty)</span>` : ''}</div>
        </div>
        <div class="wanted">${'★'.repeat(stars)}<span class="dim">${'★'.repeat(5 - stars)}</span></div>
        <div class="heat"><span>Suspicion</span><div class="bar small"><i style="width:${S.heat}%;background:linear-gradient(90deg,#eab308,#ef4444)"></i></div></div>
        ${W.Player.inCar && S.car ? `<div class="car-row">🚗 ${W.PCar.model().name} · ${Math.round(Math.abs(W.PCar.spd) * 0.45)} km/h · ❤ ${Math.round((S.car.health / W.PCar.model().health) * 100)}%</div>` : ''}
        <div class="stamina"><div class="bar small"><i style="width:${W.Player.stamina}%;background:#38bdf8"></i></div></div>
      </div>`;
  };

  UI.flashMoney = function (n, why) {
    const el = document.createElement('div');
    el.className = 'money-flash ' + (n >= 0 ? 'good' : 'bad');
    el.textContent = (n >= 0 ? '+' : '−') + U.money(Math.abs(n)) + (why ? '  ' + why : '');
    $('#flashes').appendChild(el);
    setTimeout(() => el.remove(), 2200);
  };

  UI.setPrompt = function (text) {
    if (UI._prompt === text) return;
    UI._prompt = text;
    UI.prompt.innerHTML = text ? text.replace(/\[(\w+)\]/g, '<kbd>$1</kbd>') : '';
    UI.prompt.style.display = text ? 'block' : 'none';
  };
  UI.setObjective = function (html) {
    if (UI._obj === html) return;
    UI._obj = html;
    UI.objective.innerHTML = html || '';
    UI.objective.style.display = html ? 'block' : 'none';
  };
  UI.setJobPanel = function (html) {
    if (UI._jp === html) return;
    UI._jp = html;
    UI.jobPanel.innerHTML = html || '';
    UI.jobPanel.style.display = html ? 'block' : 'none';
  };
  UI.setAlert = function (html) {
    if (UI._al === html) return;
    UI._al = html;
    UI.alertBar.innerHTML = html || '';
    UI.alertBar.style.display = html ? 'block' : 'none';
  };

  UI.toast = function (msg, kind = 'info', ms = 3800) {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = msg;
    UI.toasts.appendChild(el);
    while (UI.toasts.children.length > 4) UI.toasts.firstChild.remove();
    if (kind === 'bad') W.Audio.sfx('error'); else W.Audio.sfx('notify');
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms);
  };

  /* ---------------- modal windows */
  UI.isOpen = () => UI.stack.length > 0;
  UI.timeFlows = () => UI.stack.length > 0 && UI.stack.every((m) => m.timeFlows);
  UI.modal = function (opts) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    const box = document.createElement('div');
    box.className = 'modal glass ' + (opts.cls || '') + (opts.wide ? ' wide' : '');
    box.innerHTML = `<div class="modal-head"><h2>${opts.title || ''}</h2>${opts.noClose ? '' : '<button class="x" title="Close (Esc)">✕</button>'}</div><div class="modal-body"></div><div class="modal-foot"></div>`;
    wrap.appendChild(box);
    UI.modalRoot.appendChild(wrap);
    const body = box.querySelector('.modal-body');
    if (typeof opts.html === 'string') body.innerHTML = opts.html; else if (opts.html) body.appendChild(opts.html);
    const m = { el: box, wrap, body, timeFlows: !!opts.timeFlows, opts, closed: false };
    m.close = function (silent) {
      if (m.closed) return;
      m.closed = true;
      wrap.remove();
      UI.stack = UI.stack.filter((x) => x !== m);
      if (opts.onClose && !silent) opts.onClose();
      W.Input.clear();
    };
    m.setButtons = function (buttons) {
      const foot = box.querySelector('.modal-foot');
      foot.innerHTML = '';
      (buttons || []).forEach((b) => {
        const btn = document.createElement('button');
        btn.className = 'btn ' + (b.cls || '');
        btn.innerHTML = b.label;
        if (b.disabled) btn.disabled = true;
        btn.onclick = () => { W.Audio.sfx('click'); if (b.onClick) b.onClick(m); if (b.close !== false && !b.onClick) m.close(); };
        foot.appendChild(btn);
      });
    };
    m.setButtons(opts.buttons);
    const x = box.querySelector('.x');
    if (x) x.onclick = () => { W.Audio.sfx('click'); m.close(); };
    UI.stack.push(m);
    W.Input.clear();
    return m;
  };
  UI.alert = (title, html, onOk, okLabel = 'OK') => UI.modal({ title, html, buttons: [{ label: okLabel, cls: 'primary', onClick: (m) => { m.close(true); onOk && onOk(); } }], onClose: onOk });
  UI.confirm = (title, html, yes, no, yesLabel = 'Yes', noLabel = 'No') => UI.modal({ title, html, buttons: [{ label: noLabel, onClick: (m) => { m.close(true); no && no(); } }, { label: yesLabel, cls: 'primary', onClick: (m) => { m.close(true); yes && yes(); } }], onClose: no });
  UI.closeAll = () => [...UI.stack].forEach((m) => m.close(true));

  // ESC closes top modal (unless noClose)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && UI.stack.length) {
      const top = UI.stack[UI.stack.length - 1];
      if (!top.opts.noClose) { e.preventDefault(); top.close(); }
    }
  });

  /* ---------------- minimap */
  UI.drawMinimap = function (markers) {
    const c = UI.miniCtx, cv = UI.mini;
    const S = W.S, WD = W.World;
    const sz = cv.width;
    c.clearRect(0, 0, sz, sz);
    if (W.Game.sceneId !== 'city') {
      c.fillStyle = 'rgba(10,12,20,0.85)'; c.fillRect(0, 0, sz, sz);
      c.fillStyle = '#cbd5e1'; c.font = 'bold 13px Segoe UI, Arial'; c.textAlign = 'center';
      c.fillText('INDOORS', sz / 2, sz / 2 - 4);
      c.font = '11px Segoe UI, Arial'; c.fillStyle = '#94a3b8';
      c.fillText(W.Game.scene.def.name, sz / 2, sz / 2 + 14);
      return;
    }
    if (!UI.miniBase) {
      const b = document.createElement('canvas'); b.width = WD.MW * 4; b.height = WD.MH * 4;
      const bc = b.getContext('2d');
      const col = { 0: '#3d6b2e', 1: '#2a2c30', 2: '#8d8a83', 3: '#6b5a4e', 4: '#4a8a3a', 5: '#2b5a24', 6: '#b8a88a', 7: '#2f6f8f', 8: '#3b3e43', 9: '#facc15', 10: '#2b5a24' };
      for (let y = 0; y < WD.MH; y++) for (let x = 0; x < WD.MW; x++) { bc.fillStyle = col[WD.grid[y][x]]; bc.fillRect(x * 4, y * 4, 4, 4); }
      WD.buildings.forEach((bd) => { bc.fillStyle = bd.sign || (bd.type === 'house' ? '#7a5a4a' : '#6b6b6b'); bc.globalAlpha = 0.75; bc.fillRect(bd.x * 4, bd.y * 4, bd.w * 4, bd.h * 4); bc.globalAlpha = 1; });
      UI.miniBase = b;
    }
    // centre on player, show ~44 tiles
    const scale = sz / (40 * 4);
    const px = W.Player.x / W.TS * 4, py = W.Player.y / W.TS * 4;
    c.save();
    c.beginPath(); c.arc(sz / 2, sz / 2, sz / 2 - 2, 0, 7); c.clip();
    c.fillStyle = '#1a2a1a'; c.fillRect(0, 0, sz, sz);
    c.translate(sz / 2, sz / 2); c.scale(scale, scale); c.translate(-px, -py);
    c.drawImage(UI.miniBase, 0, 0);
    // markers
    (markers || []).forEach((mk) => {
      c.fillStyle = mk.color; c.beginPath(); c.arc(mk.x / W.TS * 4, mk.y / W.TS * 4, 5, 0, 7); c.fill();
      c.strokeStyle = '#000'; c.lineWidth = 1.5; c.stroke();
    });
    W.Police.cops.forEach((cp) => { c.fillStyle = Math.floor(performance.now() / 250) % 2 ? '#3b82f6' : '#ef4444'; c.beginPath(); c.arc(cp.x / W.TS * 4, cp.y / W.TS * 4, 4, 0, 7); c.fill(); });
    if (S.car && !W.Player.inCar) { c.fillStyle = '#38bdf8'; c.fillRect(S.car.x / W.TS * 4 - 3, S.car.y / W.TS * 4 - 3, 6, 6); }
    // home icon
    const home = WD.byId('home'); c.fillStyle = '#fff'; c.font = 'bold 10px Arial'; c.fillText('⌂', home.out.x * 4 - 3, home.out.y * 4 + 3);
    c.restore();
    // player arrow
    const ang = W.Player.inCar && S.car ? S.car.angle : W.Player.angle;
    c.save(); c.translate(sz / 2, sz / 2); c.rotate(ang);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(8, 0); c.lineTo(-6, -5); c.lineTo(-3, 0); c.lineTo(-6, 5); c.closePath(); c.fill(); c.stroke();
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3; c.beginPath(); c.arc(sz / 2, sz / 2, sz / 2 - 2, 0, 7); c.stroke();
    c.fillStyle = '#e2e8f0'; c.font = 'bold 10px Arial'; c.textAlign = 'center'; c.fillText('N', sz / 2, 13);
  };

  /* ---------------- big map (phone) */
  UI.bigMap = function () {
    const cv = document.createElement('canvas');
    const WD = W.World;
    cv.width = WD.MW * 9; cv.height = WD.MH * 9;
    cv.className = 'bigmap';
    const c = cv.getContext('2d');
    c.drawImage(W.World.canvas, 0, 0, cv.width, cv.height);
    WD.buildings.forEach((b) => {
      if (b.type === 'house') return;
      const x = (b.x + b.w / 2) * 9, y = (b.y + b.h / 2) * 9;
      c.font = 'bold 12px Segoe UI, Arial'; c.textAlign = 'center';
      const tw = c.measureText(b.name).width + 10;
      c.fillStyle = 'rgba(0,0,0,0.75)'; c.fillRect(x - tw / 2, y - 9, tw, 18);
      c.fillStyle = b.sign || '#fff'; c.fillText(b.name, x, y + 4);
    });
    const p = W.Game.sceneId === 'city' ? W.Player : { x: (W.Game.scene.building.out.x + 0.5) * W.TS, y: (W.Game.scene.building.out.y + 0.5) * W.TS };
    c.fillStyle = '#ef4444'; c.strokeStyle = '#fff'; c.lineWidth = 3;
    c.beginPath(); c.arc(p.x / W.TS * 9, p.y / W.TS * 9, 8, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 12px Arial'; c.fillText('YOU', p.x / W.TS * 9, p.y / W.TS * 9 - 14);
    (W.Game.markers() || []).forEach((mk) => { c.fillStyle = mk.color; c.beginPath(); c.arc(mk.x / W.TS * 9, mk.y / W.TS * 9, 7, 0, 7); c.fill(); c.stroke(); });
    return cv;
  };

  /* ---------------- phone / pause menu */
  UI.phone = function (tab = 'status') {
    if (UI.stack.some((m) => m.opts.cls === 'phone')) return;
    const S = W.S;
    const wrap = document.createElement('div');
    const tabs = { status: '📊 Status', map: '🗺️ Map', inv: '🎒 Items', help: '❓ Help', settings: '⚙️ Settings' };
    wrap.innerHTML = `<div class="tabs">${Object.entries(tabs).map(([k, v]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${v}</button>`).join('')}</div><div class="tab-body"></div>`;
    const m = UI.modal({ title: '📱 Phone', html: wrap, cls: 'phone', wide: true, buttons: [{ label: 'Back to game', cls: 'primary' }] });
    const body = wrap.querySelector('.tab-body');
    const show = (t) => {
      wrap.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
      body.innerHTML = '';
      if (t === 'status') {
        const st = S.stats;
        body.innerHTML = `
          <div class="grid2">
            <div class="card"><h3>This week</h3>
              <p>Payment due: <b>${U.money(W.quotaDue())}</b> on Sunday 24:00 (week ${Math.min(W.week(), 5)} of 5)</p>
              <p>Cash + bank: <b>${U.money(S.cash + S.bank)}</b></p>
              <p>Weeks paid: <b>${S.paidWeeks}</b> / 5</p>
              <p>Arrests: <b>${S.arrests}</b> · Criminal record: <b>${S.record ? 'Yes' : 'Clean'}</b></p>
              <p>Suspicion: <b>${Math.round(S.heat)}%</b> <span class="muted">(drops every day)</span></p></div>
            <div class="card"><h3>Career</h3>
              <p>Earned from jobs: <b>${U.money(st.earnedJobs)}</b></p>
              <p>Casino won / lost: <b class="good">${U.money(st.wonCasino)}</b> / <b class="bad">${U.money(st.lostCasino)}</b></p>
              <p>Stolen: <b>${U.money(st.stolen)}</b> · Heists: <b>${st.heists}</b> · Pickpockets: <b>${st.pickpockets}</b></p>
              <p>Deliveries: <b>${st.deliveries}</b> · Customers served: <b>${st.customers}</b> · Police calls: <b>${st.calls}</b></p>
              <p>Times hit by a car: <b>${st.hits}</b></p></div>
          </div>`;
      } else if (t === 'map') {
        body.appendChild(UI.bigMap());
      } else if (t === 'inv') {
        const car = S.car ? `${W.CARS.find((c) => c.id === S.car.id).name} (condition ${Math.round((S.car.health / W.CARS.find((c) => c.id === S.car.id).health) * 100)}%)` : 'No car';
        body.innerHTML = `<div class="items">${Object.entries(W.SHOP_ITEMS).map(([k, it]) => `<div class="item ${S.inv[k] ? 'have' : ''}"><b>${it.name}</b><span>${S.inv[k] ? '✔ owned' : '✘ not owned'}</span><small>${it.desc}</small></div>`).join('')}</div><p>🚗 ${car}</p>`;
      } else if (t === 'help') {
        body.innerHTML = W.HELP_HTML;
      } else if (t === 'settings') {
        body.innerHTML = `<div class="card">
          <label>Volume <input type="range" id="vol" min="0" max="1" step="0.05" value="${W.Audio.vol}"></label>
          <label><input type="checkbox" id="mute" ${W.Audio.muted ? 'checked' : ''}> Mute</label>
          <div class="row"><button class="btn" id="sv">💾 Save game</button><button class="btn" id="ld">📂 Load last save</button>${S.job ? '<button class="btn danger" id="quit">Quit my job</button>' : ''}<button class="btn danger" id="title">Quit to title</button></div>
          <p class="muted small">Saving is only possible outside and not while the police are chasing you. The game also auto-saves when you sleep.</p></div>`;
        body.querySelector('#vol').oninput = (e) => W.Audio.setVolume(+e.target.value);
        body.querySelector('#mute').onchange = (e) => W.Audio.setMuted(e.target.checked);
        body.querySelector('#sv').onclick = () => W.Game.save(true);
        body.querySelector('#ld').onclick = () => { m.close(); W.Game.load(); };
        const q = body.querySelector('#quit'); if (q) q.onclick = () => UI.confirm('Quit job?', 'Are you sure you want to quit your job? You will not get paid for today.', () => { W.Jobs.quit(); m.close(); });
        body.querySelector('#title').onclick = () => UI.confirm('Quit to title?', 'Unsaved progress will be lost.', () => { m.close(); W.Game.toTitle(); });
      }
    };
    wrap.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { W.Audio.sfx('click'); show(b.dataset.t); }));
    show(tab);
  };

  W.HELP_HTML = `<div class="help">
    <h3>The story</h3><p>Your brother Sam owes the Kraaij family <b>€11,300</b>. You agreed to pay it off in 5 weekly payments. Every <b>Sunday at 24:00</b> they collect. Miss one payment and it is over. Survive 5 weeks to win.</p>
    <h3>Controls</h3><p><kbd>W A S D</kbd> / arrows: walk or drive · <kbd>Shift</kbd>: run · <kbd>E</kbd>: interact / enter / car in-out · <kbd>F</kbd>: pickpocket · <kbd>Space</kbd>: handbrake · <kbd>Tab</kbd> or <kbd>P</kbd>: phone · <kbd>Esc</kbd>: close windows</p>
    <h3>Three ways to make money</h3>
    <p><b>💼 Jobs</b> — Work 09:00–17:00 (Mon–Sat). Apply at FreshMart (cashier), SwiftParcel (courier) or take the police exam. You must actually do the work: no work done = no salary. Leave your shift early and you lose the day's pay. Police officers work 24/7 by answering dispatch calls.</p>
    <p><b>🎰 Casino</b> — Grand Lion Casino, open 12:00–04:00. Slots, Blackjack, Roulette, Baccarat and Video Poker with real rules and table limits. The house always has an edge…</p>
    <p><b>🦹 Robbing</b> — Pickpocket people <kbd>F</kbd> (risky in daylight, never near police). Heists happen at night (22:00–05:00) on closed shops: FreshMart, Goud & Co and the Nationale Bank. Buy tools at Bakker Gereedschap, wear a mask, disable the alarm, crack the safe, get out and bring the loot <b>home</b> to stash it. A getaway car is a must. The more you steal, the higher your suspicion and the faster you get caught.</p>
    <h3>Getting caught</h3><p>If the police catch you: you lose the loot you carry and your tools, you spend the night in a cell (1 day passes) and the Kraaij family <b>doubles this week's payment</b>.</p>
    <h3>Traffic</h3><p>Cars are real danger. Cross at zebra crossings when the pedestrian light shows 🚶. Drivers brake when they see you, but they can't stop in time if you jump in front of them. Getting hit means hospital bills and lost hours.</p>
    <h3>Tips</h3><p>Put money in the bank — the police can't take it. Sleep at home to skip the night (auto-save). Coffee at home or a meal at Joe's Diner boosts your stamina.</p>
  </div>`;
})();
